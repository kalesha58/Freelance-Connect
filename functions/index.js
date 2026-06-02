const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

const FCM_CHUNK = 500;

async function getTokensForUser(db, userId) {
    const snap = await db.collection('users').doc(userId).collection('fcmTokens').get();
    return snap.docs
        .map((doc) => ({ id: doc.id, token: doc.data()?.token }))
        .filter((e) => typeof e.token === 'string' && e.token.length > 0);
}

async function pruneInvalidTokens(db, userId, entries, responses) {
    const batch = db.batch();
    let hasDeletes = false;
    responses.forEach((resp, index) => {
        if (
            !resp.success &&
            (resp.error?.code === 'messaging/invalid-registration-token' ||
                resp.error?.code === 'messaging/registration-token-not-registered')
        ) {
            const entry = entries[index];
            if (entry?.id) {
                batch.delete(db.collection('users').doc(userId).collection('fcmTokens').doc(entry.id));
                hasDeletes = true;
            }
        }
    });
    if (hasDeletes) await batch.commit();
}

async function sendChatPush({ recipientId, title, body, data }) {
    const db = getFirestore();
    const entries = await getTokensForUser(db, recipientId);
    const tokens = entries.map((e) => e.token);
    if (tokens.length === 0) return;

    const messaging = getMessaging();
    const payload = {
        notification: { title: title || 'Kaam Hub Connect', body: body || 'New message' },
        data: {
            type: 'chat',
            ...Object.fromEntries(
                Object.entries(data || {}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])
            ),
        },
    };

    for (let i = 0; i < tokens.length; i += FCM_CHUNK) {
        const chunk = tokens.slice(i, i + FCM_CHUNK);
        const result = await messaging.sendEachForMulticast({ ...payload, tokens: chunk });
        await pruneInvalidTokens(db, recipientId, entries.slice(i, i + FCM_CHUNK), result.responses);
    }
}

/**
 * Push notification when a new chat message is created.
 * In-app Mongo notifications remain server-side; this handles chat only.
 */
exports.onChatMessageCreated = onDocumentCreated(
    'conversations/{conversationId}/messages/{messageId}',
    async (event) => {
        const message = event.data?.data();
        if (!message?.senderId || !message?.text) return;

        const conversationId = event.params.conversationId;
        const db = getFirestore();
        const convSnap = await db.collection('conversations').doc(conversationId).get();
        if (!convSnap.exists) return;

        const conv = convSnap.data();
        const participants = conv.participants || [];
        const recipientId = participants.find((id) => id !== message.senderId);
        if (!recipientId) return;

        const senderName =
            conv.participantNames?.[message.senderId] || 'Someone';
        const preview =
            String(message.text).length > 120
                ? `${String(message.text).slice(0, 117)}...`
                : String(message.text);

        await sendChatPush({
            recipientId,
            title: senderName,
            body: preview,
            data: {
                conversationId,
                senderId: message.senderId,
            },
        });
    }
);

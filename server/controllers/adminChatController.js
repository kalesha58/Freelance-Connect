const { getFirestore } = require('../config/firebaseAdmin');

const DELETE_BATCH_SIZE = 400;
const DEFAULT_MSG_LIMIT = 100;
const MAX_MSG_LIMIT = 200;

function requireFirestore(res) {
    const db = getFirestore();
    if (!db) {
        res.status(503).json({ message: 'Firebase is not configured on the server' });
        return null;
    }
    return db;
}

/**
 * @route GET /api/admin/chat/conversations
 */
const listConversations = async (req, res) => {
    const db = requireFirestore(res);
    if (!db) return;

    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
        const { userId, startAfter } = req.query;

        let snap;
        if (userId) {
            snap = await db
                .collection('conversations')
                .where('participants', 'array-contains', String(userId))
                .limit(limit * 2)
                .get();
        } else {
            let q = db.collection('conversations').orderBy('lastMessageTime', 'desc');
            if (startAfter) {
                const cursor = await db.collection('conversations').doc(String(startAfter)).get();
                if (cursor.exists) {
                    q = q.startAfter(cursor);
                }
            }
            snap = await q.limit(limit).get();
        }

        let conversations = snap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));

        if (userId) {
            conversations.sort(
                (a, b) => (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0)
            );
            conversations = conversations.slice(0, limit);
        }

        res.json({
            conversations,
            nextCursor: conversations.length === limit ? conversations[conversations.length - 1]?.id : null,
        });
    } catch (error) {
        console.error('[Admin Chat] listConversations:', error.message);
        res.status(500).json({ message: error.message });
    }
};

/**
 * @route GET /api/admin/chat/conversations/:id/messages
 */
const getConversationMessages = async (req, res) => {
    const db = requireFirestore(res);
    if (!db) return;

    try {
        const { id } = req.params;
        const convRef = db.collection('conversations').doc(id);
        const convSnap = await convRef.get();

        if (!convSnap.exists) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        const limit = Math.min(parseInt(req.query.limit, 10) || DEFAULT_MSG_LIMIT, MAX_MSG_LIMIT);
        let q = convRef.collection('messages').orderBy('createdAt', 'asc');

        if (req.query.startAfter) {
            const cursor = await convRef.collection('messages').doc(String(req.query.startAfter)).get();
            if (cursor.exists) {
                q = q.startAfter(cursor);
            }
        }

        const messagesSnap = await q.limit(limit).get();
        const messages = messagesSnap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));

        const last = messages[messages.length - 1];

        res.json({
            conversation: { id: convSnap.id, ...convSnap.data() },
            messages,
            nextCursor: messages.length === limit ? last?.id : null,
            hasMore: messages.length === limit,
        });
    } catch (error) {
        console.error('[Admin Chat] getConversationMessages:', error.message);
        res.status(500).json({ message: error.message });
    }
};

async function deleteMessagesInBatches(convRef) {
    const db = convRef.firestore;
    let totalDeleted = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
        const snap = await convRef.collection('messages').limit(DELETE_BATCH_SIZE).get();
        if (snap.empty) break;

        const batch = db.batch();
        snap.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
        totalDeleted += snap.docs.length;

        if (snap.docs.length < DELETE_BATCH_SIZE) break;
    }

    return totalDeleted;
}

/**
 * @route DELETE /api/admin/chat/conversations/:id
 */
const deleteConversation = async (req, res) => {
    const db = requireFirestore(res);
    if (!db) return;

    try {
        const { id } = req.params;
        const convRef = db.collection('conversations').doc(id);
        const convSnap = await convRef.get();

        if (!convSnap.exists) {
            return res.status(404).json({ message: 'Conversation not found' });
        }

        const messagesDeleted = await deleteMessagesInBatches(convRef);
        await convRef.delete();

        res.json({ message: 'Conversation deleted', id, messagesDeleted });
    } catch (error) {
        console.error('[Admin Chat] deleteConversation:', error.message);
        res.status(500).json({ message: error.message });
    }
};

/**
 * @route DELETE /api/admin/chat/conversations/:id/messages/:msgId
 */
const deleteMessage = async (req, res) => {
    const db = requireFirestore(res);
    if (!db) return;

    try {
        const { id, msgId } = req.params;
        const msgRef = db.collection('conversations').doc(id).collection('messages').doc(msgId);
        const msgSnap = await msgRef.get();

        if (!msgSnap.exists) {
            return res.status(404).json({ message: 'Message not found' });
        }

        await msgRef.delete();
        res.json({ message: 'Message deleted', id: msgId });
    } catch (error) {
        console.error('[Admin Chat] deleteMessage:', error.message);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    listConversations,
    getConversationMessages,
    deleteConversation,
    deleteMessage,
};

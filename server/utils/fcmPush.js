const { getFirestore, getFirebaseAdmin, isFirebaseAdminReady } = require('../config/firebaseAdmin');
const User = require('../models/User');

const TYPE_TO_PREF = {
    referral_joined: 'activity',
    referral_milestone: 'activity',
    referral_rewarded: 'activity',
    referral_rejected: 'activity',
    post_like: 'activity',
    post_comment: 'activity',
    post_reply: 'activity',
    new_post: 'activity',
    like: 'activity',
    comment: 'activity',
    message: 'messages',
    chat: 'messages',
    job: 'jobAlerts',
    job_alert: 'jobAlerts',
    job_application: 'jobAlerts',
    job_hired: 'jobAlerts',
    job_rejected: 'jobAlerts',
    job_posted: 'jobAlerts',
    hire: 'jobAlerts',
    review: 'activity',
    system: 'activity',
};

function shouldSendPushForType(prefs, type) {
    const key = TYPE_TO_PREF[type] || 'activity';
    if (key === 'jobAlerts') return prefs?.jobAlerts !== false;
    if (key === 'messages') return prefs?.messages !== false;
    return prefs?.activity !== false;
}

function stringifyDataPayload(data) {
    const out = {};
    Object.entries(data || {}).forEach(([key, value]) => {
        out[key] = typeof value === 'string' ? value : JSON.stringify(value);
    });
    return out;
}

/**
 * Read FCM tokens from Firestore: users/{userId}/fcmTokens/*
 * @param {string|import('mongoose').Types.ObjectId} userId
 */
async function getFcmTokensForUser(userId) {
    const db = getFirestore();
    if (!db) return [];

    const uid = userId.toString();
    const snap = await db.collection('users').doc(uid).collection('fcmTokens').get();
    return snap.docs
        .map((doc) => ({ id: doc.id, token: doc.data()?.token }))
        .filter((entry) => typeof entry.token === 'string' && entry.token.length > 0);
}

async function removeInvalidTokens(userId, tokenEntries, responses) {
    const db = getFirestore();
    if (!db) return;

    const uid = userId.toString();
    const batch = db.batch();
    let hasDeletes = false;

    responses.forEach((resp, index) => {
        if (
            !resp.success &&
            (resp.error?.code === 'messaging/invalid-registration-token' ||
                resp.error?.code === 'messaging/registration-token-not-registered')
        ) {
            const entry = tokenEntries[index];
            if (entry?.id) {
                batch.delete(db.collection('users').doc(uid).collection('fcmTokens').doc(entry.id));
                hasDeletes = true;
            }
        }
    });

    if (hasDeletes) {
        await batch.commit();
    }
}

/**
 * Send push notification using tokens stored in Firestore.
 */
async function sendFcmToUser({ userId, title, body, data, type }) {
    if (!isFirebaseAdminReady()) return { sent: 0 };

    const app = getFirebaseAdmin();
    if (!app?.messaging) return { sent: 0 };

    try {
        const user = await User.findById(userId).select('notificationPrefs').lean();
        if (user && type && !shouldSendPushForType(user.notificationPrefs, type)) {
            return { sent: 0, skipped: 'prefs' };
        }

        const tokenEntries = await getFcmTokensForUser(userId);
        const tokens = tokenEntries.map((e) => e.token);
        if (tokens.length === 0) return { sent: 0 };

        const result = await app.messaging().sendEachForMulticast({
            tokens,
            notification: {
                title: title || 'Kaam Hub Connect',
                body: body || '',
            },
            data: stringifyDataPayload({
                ...(data || {}),
                type: type || 'system',
            }),
        });

        await removeInvalidTokens(userId, tokenEntries, result.responses);

        return { sent: result.successCount, failureCount: result.failureCount };
    } catch (err) {
        console.error('[FCM] sendFcmToUser error:', err.message);
        return { sent: 0, error: err.message };
    }
}

module.exports = {
    getFcmTokensForUser,
    sendFcmToUser,
    shouldSendPushForType,
};

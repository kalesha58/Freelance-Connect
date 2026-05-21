const Notification = require('../models/Notification');
const { sendFcmToUser } = require('./fcmPush');

/**
 * In-app Mongo notification + optional FCM push (tokens from Firestore).
 */
const notifyUser = async ({ userId, type, title, body, data }) => {
    try {
        await Notification.create({
            userId,
            type,
            title,
            body: body || '',
            data: data || {},
        });
    } catch (err) {
        console.error('Notification create failed:', err.message);
    }

    try {
        await sendFcmToUser({ userId, type, title, body, data });
    } catch (err) {
        console.error('FCM push failed:', err.message);
    }
};

module.exports = { notifyUser };

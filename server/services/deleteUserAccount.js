const mongoose = require('mongoose');
const User = require('../models/User');
const Job = require('../models/Job');
const Post = require('../models/Post');
const Application = require('../models/Application');
const Status = require('../models/Status');
const Notification = require('../models/Notification');
const PaymentMethod = require('../models/PaymentMethod');
const Block = require('../models/Block');
const Follow = require('../models/Follow');
const Referral = require('../models/Referral');
const Report = require('../models/Report');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { cloudinary } = require('../config/cloudinary');
const { getFirestore, getAuth, isFirebaseAdminReady } = require('../config/firebaseAdmin');

const DELETE_BATCH_SIZE = 400;

function extractCloudinaryPublicId(url) {
    if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) {
        return null;
    }
    const uploadIdx = url.indexOf('/upload/');
    if (uploadIdx === -1) return null;
    let rest = url.slice(uploadIdx + '/upload/'.length);
    if (/^v\d+\//.test(rest)) {
        rest = rest.replace(/^v\d+\//, '');
    }
    const withoutQuery = rest.split('?')[0];
    const withoutExt = withoutQuery.replace(/\.[^/.]+$/, '');
    try {
        return decodeURIComponent(withoutExt);
    } catch {
        return withoutExt;
    }
}

async function destroyCloudinaryAsset(publicId, resourceType = 'image') {
    if (!publicId) return;
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (err) {
        console.warn(
            `[deleteUserAccount] Cloudinary destroy (${resourceType}) failed for ${publicId}:`,
            err?.message || err
        );
    }
}

async function destroyCloudinaryUrl(url, resourceType = 'image') {
    const publicId = extractCloudinaryPublicId(url);
    if (publicId) {
        await destroyCloudinaryAsset(publicId, resourceType);
    }
}

async function deleteUserMedia(user) {
    if (!user) return;
    if (user.resumePublicId) {
        const { destroyResumeAsset } = require('../utils/resumeDelivery');
        await destroyResumeAsset(user.resumePublicId);
    } else if (user.resumeUrl) {
        await destroyCloudinaryUrl(user.resumeUrl, 'raw');
        await destroyCloudinaryUrl(user.resumeUrl, 'image');
    }
    const imageUrls = [user.avatar, user.profilePic].filter(Boolean);
    for (const url of imageUrls) {
        await destroyCloudinaryUrl(url, 'image');
    }
    const portfolio = Array.isArray(user.portfolioItems) ? user.portfolioItems : [];
    for (const item of portfolio) {
        if (item?.imageUrl) {
            await destroyCloudinaryUrl(item.imageUrl, 'image');
        }
    }
}

async function deleteFirestoreMessagesInBatches(convRef) {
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

async function deleteFirestoreDataForUser(userId) {
    const db = getFirestore();
    if (!db) return;

    const uid = userId.toString();

    const convSnap = await db
        .collection('conversations')
        .where('participants', 'array-contains', uid)
        .get();

    for (const convDoc of convSnap.docs) {
        await deleteFirestoreMessagesInBatches(convDoc.ref);
        await convDoc.ref.delete();
    }

    const tokenSnap = await db.collection('users').doc(uid).collection('fcmTokens').get();
    if (!tokenSnap.empty) {
        const batch = db.batch();
        tokenSnap.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
    }

    try {
        await db.collection('users').doc(uid).delete();
    } catch (err) {
        console.warn('[deleteUserAccount] users doc delete:', err?.message || err);
    }
}

async function deleteFirebaseAuthUser(userId) {
    if (!isFirebaseAdminReady()) return;
    const auth = getAuth();
    if (!auth) return;
    try {
        await auth.deleteUser(userId.toString());
    } catch (err) {
        if (err?.code === 'auth/user-not-found') return;
        console.warn('[deleteUserAccount] Firebase Auth delete:', err?.message || err);
    }
}

/**
 * Permanently deletes a user and associated data. Mongo user document is removed last.
 * @param {string|import('mongoose').Types.ObjectId} userId
 */
async function deleteUserAccountById(userId) {
    const userObjectId =
        userId instanceof mongoose.Types.ObjectId
            ? userId
            : new mongoose.Types.ObjectId(String(userId));

    const user = await User.findById(userObjectId);
    if (!user) {
        const err = new Error('User not found');
        err.statusCode = 404;
        throw err;
    }

    await deleteUserMedia(user);

    const jobIds = await Job.find({ clientId: userObjectId }).distinct('_id');

    await Application.deleteMany({
        $or: [{ applicantId: userObjectId }, { jobId: { $in: jobIds } }],
    });
    await Job.deleteMany({ clientId: userObjectId });

    const userPosts = await Post.find({ userId: userObjectId }).select('imageUrl').lean();
    for (const post of userPosts) {
        if (post.imageUrl) {
            await destroyCloudinaryUrl(post.imageUrl, 'image');
        }
    }
    await Post.deleteMany({ userId: userObjectId });

    const userStatuses = await Status.find({ userId: userObjectId }).select('imageUrl').lean();
    for (const status of userStatuses) {
        if (status.imageUrl) {
            await destroyCloudinaryUrl(status.imageUrl, 'image');
        }
    }
    await Status.deleteMany({ userId: userObjectId });
    await Notification.deleteMany({ userId: userObjectId });
    await PaymentMethod.deleteMany({ userId: userObjectId });
    await Block.deleteMany({
        $or: [{ blockerId: userObjectId }, { blockedId: userObjectId }],
    });
    await Follow.deleteMany({
        $or: [{ followerId: userObjectId }, { followingId: userObjectId }],
    });
    await Referral.deleteMany({
        $or: [{ referrerId: userObjectId }, { referredUserId: userObjectId }],
    });
    await Report.deleteMany({ reporterId: userObjectId });
    await User.updateMany({ referredBy: userObjectId }, { $unset: { referredBy: 1 } });

    const mongoConvs = await Conversation.find({ participants: userObjectId }).select('_id');
    const mongoConvIds = mongoConvs.map((c) => c._id);
    if (mongoConvIds.length > 0) {
        await Message.deleteMany({ conversationId: { $in: mongoConvIds } });
        await Conversation.deleteMany({ _id: { $in: mongoConvIds } });
    }
    await Message.deleteMany({ senderId: userObjectId });

    await deleteFirestoreDataForUser(userObjectId);
    await deleteFirebaseAuthUser(userObjectId);

    await User.deleteOne({ _id: userObjectId });

    return { deleted: true };
}

module.exports = { deleteUserAccountById };

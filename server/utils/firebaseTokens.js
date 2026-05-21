const { getAuth, isFirebaseAdminReady } = require('../config/firebaseAdmin');

/**
 * Issue a Firebase custom token so the mobile client can sign in with uid = Mongo user._id.
 * @param {import('../models/User')} user
 * @returns {Promise<string>}
 */
async function createFirebaseCustomToken(user) {
    if (!isFirebaseAdminReady()) {
        throw new Error('Firebase Admin is not configured');
    }

    const auth = getAuth();
    if (!auth) {
        throw new Error('Firebase Auth is unavailable');
    }

    const uid = user._id.toString();
    const claims = {};

    if (user.role === 'admin') {
        claims.admin = true;
    }

    return auth.createCustomToken(uid, Object.keys(claims).length ? claims : undefined);
}

module.exports = { createFirebaseCustomToken };

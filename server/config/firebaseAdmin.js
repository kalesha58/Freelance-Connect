const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

let initialized = false;

const DEFAULT_CREDENTIALS_PATH = path.join(__dirname, '..', 'skil-lynk-admin-sdk.json');

function parseServiceAccount() {
    const json = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (json) {
        try {
            return JSON.parse(json);
        } catch (err) {
            throw new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
        }
    }
    const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (credPath) {
        if (credPath.trim().startsWith('{')) {
            try {
                return JSON.parse(credPath);
            } catch (err) {
                // Ignore parsing error and fallback to treating it as a file path
            }
        }
        return credPath;
    }
    if (fs.existsSync(DEFAULT_CREDENTIALS_PATH)) {
        return DEFAULT_CREDENTIALS_PATH;
    }
    return null;
}

function initFirebaseAdmin() {
    if (initialized) {
        return admin;
    }

    const credential = parseServiceAccount();
    if (!credential) {
        console.warn(
            '[Firebase Admin] Not configured. Set FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS.'
        );
        return null;
    }

    let serviceAccount;
    if (typeof credential === 'string') {
        if (credential.trim().startsWith('{')) {
            try {
                serviceAccount = JSON.parse(credential);
            } catch (err) {
                throw new Error('Credential string starting with { is not valid JSON');
            }
        } else {
            serviceAccount = require(require('path').resolve(credential));
        }
    } else {
        serviceAccount = credential;
    }

    const options = {
        credential: admin.credential.cert(serviceAccount),
    };

    if (process.env.FIREBASE_DATABASE_URL) {
        options.databaseURL = process.env.FIREBASE_DATABASE_URL;
    }

    admin.initializeApp(options);
    initialized = true;
    return admin;
}

function getFirebaseAdmin() {
    return initFirebaseAdmin();
}

function isFirebaseAdminReady() {
    if (initialized) return true;
    const credential = parseServiceAccount();
    if (!credential) return false;
    try {
        return !!initFirebaseAdmin();
    } catch {
        return false;
    }
}

function getAuth() {
    const app = getFirebaseAdmin();
    if (!app) return null;
    return app.auth();
}

function getFirestore() {
    const app = getFirebaseAdmin();
    if (!app) return null;
    return app.firestore();
}

function getDatabase() {
    const app = getFirebaseAdmin();
    if (!app) return null;
    return app.database();
}

module.exports = {
    getFirebaseAdmin,
    isFirebaseAdminReady,
    getAuth,
    getFirestore,
    getDatabase,
};

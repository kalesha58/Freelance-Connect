import { getApps as firebaseGetApps, initializeApp, FirebaseApp } from 'firebase/app';
import { firebaseWebConfig } from '@/config/firebase.web';

let defaultApp: FirebaseApp | null = null;

function ensureDefaultApp(): FirebaseApp {
    const existing = firebaseGetApps();
    if (existing.length > 0) {
        defaultApp = existing[0]!;
        return defaultApp;
    }
    if (!defaultApp) {
        defaultApp = initializeApp(firebaseWebConfig);
    }
    return defaultApp;
}

/** Mirrors @react-native-firebase/app getApps() for web. */
export function getApps(): FirebaseApp[] {
    ensureDefaultApp();
    return firebaseGetApps();
}

export { ensureDefaultApp };

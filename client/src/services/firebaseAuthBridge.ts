import { FirebaseAuthTypes, getAuth, onAuthStateChanged, signInWithCustomToken } from '@react-native-firebase/auth';
import { apiClient } from '@/utils/apiClient';
import {
    registerFcmToken,
    setupFcmTokenRefresh,
    unregisterFcmToken,
    teardownFcmTokenRefresh,
} from '@/services/fcmTokenService';

let syncInFlight: Promise<FirebaseAuthTypes.User | null> | null = null;

/**
 * Exchange backend JWT for a Firebase custom token and sign in.
 * Firebase auth.uid will match MongoDB user._id.
 */
export async function syncFirebaseAuthWithBackend(
    firebaseTokenFromAuth?: string
): Promise<FirebaseAuthTypes.User | null> {
    if (syncInFlight) {
        return syncInFlight;
    }

    syncInFlight = (async () => {
        try {
            let token = firebaseTokenFromAuth;
            if (!token) {
                const data = await apiClient('/auth/firebase-token');
                token = data.firebaseToken;
            }
            if (!token) {
                console.warn('[Firebase Auth] No custom token returned from API');
                return null;
            }

            const credential = await signInWithCustomToken(getAuth(), token);
            const user = credential.user;
            if (user?.uid) {
                await registerFcmToken(user.uid);
                setupFcmTokenRefresh(user.uid);
            }
            return user;
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            console.warn('[Firebase Auth] sync failed:', message);
            return null;
        } finally {
            syncInFlight = null;
        }
    })();

    return syncInFlight;
}

export async function signOutFirebase(): Promise<void> {
    try {
        const authInstance = getAuth();
        const uid = authInstance.currentUser?.uid;
        if (uid) {
            await unregisterFcmToken(uid);
        } else {
            teardownFcmTokenRefresh();
        }
        if (authInstance.currentUser) {
            await authInstance.signOut();
        }
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('[Firebase Auth] signOut:', message);
    }
}

export function getFirebaseAuthUid(): string | null {
    return getAuth().currentUser?.uid ?? null;
}

/**
 * Resolves when Firebase Auth uid matches expected Mongo user id, or null if not signed in.
 */
export function waitForFirebaseAuth(expectedUid: string): Promise<FirebaseAuthTypes.User | null> {
    return new Promise((resolve) => {
        const authInstance = getAuth();
        let settled = false;
        let unsub = () => {};
        const current = authInstance.currentUser;
        if (current?.uid === expectedUid) {
            resolve(current);
            return;
        }

        const finish = (user: FirebaseAuthTypes.User | null) => {
            if (settled) return;
            settled = true;
            unsub();
            resolve(user);
        };

        unsub = onAuthStateChanged(authInstance, (user) => {
            if (user?.uid === expectedUid) {
                finish(user);
            }
        });

        setTimeout(() => {
            const latest = authInstance.currentUser;
            finish(latest?.uid === expectedUid ? latest : null);
        }, 10000);
    });
}

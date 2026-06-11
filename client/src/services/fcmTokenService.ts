import { Platform, PermissionsAndroid } from 'react-native';
import auth from '@react-native-firebase/auth';
import messaging from '@react-native-firebase/messaging';
import { getFirestore, doc, setDoc, deleteDoc } from '@react-native-firebase/firestore';
import { getDeviceId } from '@/utils/deviceId';

let tokenRefreshUnsub: (() => void) | null = null;

/** FCM is native-only; skip all token registration on web. */
function isWebPlatform(): boolean {
    return Platform.OS === 'web';
}

async function ensureNotificationPermission(): Promise<boolean> {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            return false;
        }
    }

    const authStatus = await messaging().requestPermission();
    return (
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL
    );
}

async function writeTokenToFirestore(userId: string, token: string): Promise<void> {
    const authUid = auth().currentUser?.uid;
    if (authUid !== userId) {
        console.warn('[FCM] Skipping token write — Firebase auth uid mismatch');
        return;
    }

    const deviceId = await getDeviceId();
    const db = getFirestore();
    const tokenRef = doc(db, 'users', userId, 'fcmTokens', deviceId);

    await setDoc(
        tokenRef,
        {
            token,
            platform: Platform.OS,
            updatedAt: Date.now(),
        },
        { merge: true }
    );
}

/**
 * Register this device's FCM token under Firestore:
 * `users/{userId}/fcmTokens/{deviceId}`
 */
export async function registerFcmToken(userId: string): Promise<void> {
    if (isWebPlatform()) return;
    try {
        const permitted = await ensureNotificationPermission();
        if (!permitted) {
            console.warn('[FCM] Notification permission not granted');
            return;
        }

        const token = await messaging().getToken();
        if (!token) {
            console.warn('[FCM] No FCM token available');
            return;
        }

        await writeTokenToFirestore(userId, token);
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('[FCM] registerFcmToken failed:', message);
    }
}

/**
 * Listen for token rotation and keep Firestore in sync.
 */
export function setupFcmTokenRefresh(userId: string): void {
    if (isWebPlatform()) return;
    if (tokenRefreshUnsub) {
        tokenRefreshUnsub();
        tokenRefreshUnsub = null;
    }

    tokenRefreshUnsub = messaging().onTokenRefresh(async (newToken: string) => {
        try {
            await writeTokenToFirestore(userId, newToken);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            console.warn('[FCM] onTokenRefresh write failed:', message);
        }
    });
}

export function teardownFcmTokenRefresh(): void {
    if (tokenRefreshUnsub) {
        tokenRefreshUnsub();
        tokenRefreshUnsub = null;
    }
}

/**
 * Remove this device's token doc on sign-out.
 */
export async function unregisterFcmToken(userId: string): Promise<void> {
    if (isWebPlatform()) return;
    teardownFcmTokenRefresh();
    try {
        const deviceId = await getDeviceId();
        const db = getFirestore();
        await deleteDoc(doc(db, 'users', userId, 'fcmTokens', deviceId));
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('[FCM] unregisterFcmToken failed:', message);
    }
}

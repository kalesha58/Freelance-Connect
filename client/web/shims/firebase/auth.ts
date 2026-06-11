import {
    getAuth as firebaseGetAuth,
    onAuthStateChanged as firebaseOnAuthStateChanged,
    signInWithCustomToken as firebaseSignInWithCustomToken,
    signOut as firebaseSignOut,
    User,
} from 'firebase/auth';
import { ensureDefaultApp } from './app';

export type FirebaseAuthTypes = {
    User: User;
};

export function getAuth() {
    ensureDefaultApp();
    return firebaseGetAuth();
}

export function onAuthStateChanged(
    auth: ReturnType<typeof getAuth>,
    callback: (user: User | null) => void
) {
    return firebaseOnAuthStateChanged(auth, callback);
}

export function signInWithCustomToken(
    auth: ReturnType<typeof getAuth>,
    customToken: string
) {
    return firebaseSignInWithCustomToken(auth, customToken);
}

export function signOut(auth: ReturnType<typeof getAuth>) {
    return firebaseSignOut(auth);
}

/** Namespaced API used by fcmTokenService: auth().currentUser */
export default function auth() {
    return getAuth();
}

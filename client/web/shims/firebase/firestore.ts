import {
    getFirestore as firebaseGetFirestore,
    collection,
    doc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    addDoc,
    setDoc,
    updateDoc,
    writeBatch,
    increment,
    getDocs,
    getDoc as firebaseGetDoc,
    startAfter,
    DocumentSnapshot,
    Firestore,
} from 'firebase/firestore';
import { ensureDefaultApp } from './app';

export function getFirestore(): Firestore {
    ensureDefaultApp();
    return firebaseGetFirestore();
}

/** RN Firebase uses `.exists` property; JS SDK uses `.exists()` method. */
export async function getDoc(
    ...args: Parameters<typeof firebaseGetDoc>
): Promise<DocumentSnapshot> {
    const snap = await firebaseGetDoc(...args);
    return Object.defineProperty(snap, 'exists', {
        get() {
            return snap.exists();
        },
        enumerable: true,
    }) as DocumentSnapshot;
}

export {
    collection,
    doc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    addDoc,
    setDoc,
    updateDoc,
    writeBatch,
    increment,
    getDocs,
    startAfter,
};

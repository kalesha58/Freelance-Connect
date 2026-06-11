import {
    getDatabase as firebaseGetDatabase,
    ref as firebaseRef,
    onValue as firebaseOnValue,
    set,
    onDisconnect,
    serverTimestamp,
    Database,
    DatabaseReference,
} from 'firebase/database';
import { ensureDefaultApp } from './app';

/** Sentinel compatible with RN Firebase ServerValue.TIMESTAMP usage in set(). */
export const ServerValue = {
    get TIMESTAMP() {
        return serverTimestamp();
    },
};

type Unsubscribe = () => void;

const listenerMap = new WeakMap<
    DatabaseReference,
    Map<string, Map<unknown, Unsubscribe>>
>();

function trackListener(
    dbRef: DatabaseReference,
    event: string,
    callback: unknown,
    unsub: Unsubscribe
) {
    if (!listenerMap.has(dbRef)) {
        listenerMap.set(dbRef, new Map());
    }
    const byEvent = listenerMap.get(dbRef)!;
    if (!byEvent.has(event)) {
        byEvent.set(event, new Map());
    }
    byEvent.get(event)!.set(callback, unsub);
}

function wrapRef(db: Database, path: string) {
    const dbRef = firebaseRef(db, path);

    return {
        ...dbRef,
        on(event: string, callback: (snapshot: { val: () => unknown }) => void) {
            if (event !== 'value') {
                console.warn('[Firebase Web RTDB] Unsupported event:', event);
                return;
            }
            const unsub = onValue(dbRef, callback);
            trackListener(dbRef, event, callback, unsub);
        },
        off(event: string, callback?: unknown) {
            const byEvent = listenerMap.get(dbRef);
            if (!byEvent) return;
            const callbacks = byEvent.get(event);
            if (!callbacks) return;
            if (callback) {
                const unsub = callbacks.get(callback);
                unsub?.();
                callbacks.delete(callback);
            } else {
                callbacks.forEach((unsub) => unsub());
                callbacks.clear();
            }
        },
    };
}

export function getDatabase(): Database {
    ensureDefaultApp();
    return firebaseGetDatabase();
}

export function ref(db: Database, path: string) {
    return firebaseRef(db, path);
}

type OnValueCallback = (snapshot: { val: () => unknown }) => void;

/**
 * Wraps Firebase onValue — supports optional error callback (RN Firebase API).
 */
export function onValue(
    dbRef: ReturnType<typeof firebaseRef>,
    callback: OnValueCallback,
    onError?: (err: unknown) => void
) {
    return firebaseOnValue(
        dbRef,
        (snapshot) => callback({ val: () => snapshot.val() }),
        onError
            ? (err) => {
                  onError(err);
              }
            : undefined
    );
}

export { set, onDisconnect };

/** Namespaced API: database().ref(path) for AppContext sign-out cleanup */
export default function database() {
    const db = getDatabase();
    return {
        ref: (path: string) => wrapRef(db, path),
    };
}

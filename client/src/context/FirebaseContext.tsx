import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import { getApps } from '@react-native-firebase/app';
import { FirebaseAuthTypes, getAuth, onAuthStateChanged } from '@react-native-firebase/auth';
import { 
    getFirestore, 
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
    getDoc,
    startAfter,
} from '@react-native-firebase/firestore';
import { 
    getDatabase, 
    ref, 
    onValue, 
    set, 
    onDisconnect, 
    ServerValue 
} from '@react-native-firebase/database';
import {
    syncFirebaseAuthWithBackend,
    waitForFirebaseAuth,
} from '@/services/firebaseAuthBridge';

const NATIVE_INIT_POLL_MS = 200;
const NATIVE_INIT_MAX_MS = 3000;

// React Native Firebase usually auto-initializes the '[DEFAULT]' app 
// from GoogleService-Info.plist / google-services.json via native code.
const isAppInitialized = getApps().length > 0;
if (!isAppInitialized) {
    console.log('[Firebase] Default app not found yet. Ensure native initialization is configured.');
}

function logRtdbError(context: string, err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[Firebase RTDB] ${context}:`, message);
}

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export interface FirebaseMessage {
    id: string;
    senderId: string;
    text: string;
    createdAt: number; // ms timestamp
    read: boolean;
}

export interface FirebaseConversation {
    id: string;                                 // "<uid1>_<uid2>" (sorted)
    participants: string[];                     // [uid1, uid2]
    lastMessage: string;
    lastMessageTime: number;                    // ms timestamp
    unreadCounts: Record<string, number>;       // { uid: count }
    /** Participant display names keyed by userId */
    participantNames?: Record<string, string>;
    /** Participant avatar URLs keyed by userId */
    participantAvatars?: Record<string, string>;
    /** The job this conversation is about, when it started from a job */
    jobContext?: { id: string; title: string };
}

interface FirebaseContextType {
    // Conversations
    conversations: FirebaseConversation[];
    // Messages
    getMessages: (conversationId: string, onUpdate: (msgs: FirebaseMessage[]) => void) => () => void;
    loadOlderMessages: (conversationId: string) => Promise<boolean>;
    hasMoreOlderMessages: (conversationId: string) => boolean;
    // Send
    sendMessage: (
        senderId: string,
        receiverId: string,
        text: string,
        senderName?: string,
        senderAvatar?: string,
        receiverName?: string,
        receiverAvatar?: string,
        jobContext?: { id: string; title: string }
    ) => Promise<string>;
    // Online (presence for current user is automatic via currentUserId)
    setOffline: (userId: string) => void;
    onlineUsers: Record<string, boolean>;
    // Typing
    setTyping: (conversationId: string, userId: string, isTyping: boolean) => void;
    getTypingStatus: (conversationId: string, otherUserId: string, onUpdate: (isTyping: boolean) => void) => () => void;
    /** Clear this user's typing flag in RTDB when the client disconnects (server-side). */
    registerTypingOnDisconnect: (conversationId: string, userId: string) => void;
    // Mark read
    markConversationRead: (conversationId: string, userId: string) => Promise<void>;
    // Subscribe to a single user's conversations (call with current user id)
    subscribeToConversations: (userId: string) => void;
    /** Loads older conversations (Messages list paging) */
    loadMoreConversations: () => void;
    hasMoreConversations: boolean;
    /** Ensure RTDB listener for /status/{userId} (e.g. open chat partner); idempotent */
    watchUserPresence: (userId: string) => void;
    // Initialization state
    isFirebaseReady: boolean;
    /** Wait for native Firebase + custom-token auth (uid = Mongo user id) before chat ops */
    ensureFirebaseReady: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | null>(null);

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

/** Deterministic conversation ID — sorted join of both participant IDs */
export function buildConversationId(uid1: string, uid2: string): string {
    return [uid1, uid2].sort().join('_');
}

const CONVERSATIONS_PAGE_SIZE = 30;
const MESSAGES_PAGE_SIZE = 50;
const MARK_READ_BATCH_SIZE = 450;

type MessagePageState = {
    older: FirebaseMessage[];
    oldestDoc: any | null;
    hasMoreOlder: boolean;
    onUpdate: ((msgs: FirebaseMessage[]) => void) | null;
};

const messagePagesRef: { current: Map<string, MessagePageState> } = { current: new Map() };

function mapMessageDocs(docs: { id: string; data: () => object }[]): FirebaseMessage[] {
    return docs
        .map(docSnapshot => ({
            id: docSnapshot.id,
            ...(docSnapshot.data() as Omit<FirebaseMessage, 'id'>),
        }))
        .sort((a, b) => a.createdAt - b.createdAt);
}

function emitMergedMessages(conversationId: string, latestAsc: FirebaseMessage[]) {
    const state = messagePagesRef.current.get(conversationId);
    if (!state?.onUpdate) return;
    const merged = [...state.older, ...latestAsc].sort((a, b) => a.createdAt - b.createdAt);
    const deduped = Array.from(new Map(merged.map(m => [m.id, m])).values());
    state.onUpdate(deduped);
}

/** Poll until the native default Firebase app is available. */
async function initNativeFirebaseWithRetry(): Promise<{ db: ReturnType<typeof getFirestore>; rtdb: ReturnType<typeof getDatabase> } | null> {
    const attempt = () => {
        if (getApps().length > 0) {
            return { db: getFirestore(), rtdb: getDatabase() };
        }
        return null;
    };

    let result = attempt();
    if (result) return result;

    const start = Date.now();
    while (Date.now() - start < NATIVE_INIT_MAX_MS) {
        await new Promise<void>((resolve) => setTimeout(resolve, NATIVE_INIT_POLL_MS));
        result = attempt();
        if (result) return result;
    }

    return null;
}

function isChatReady(
    nativeReady: boolean,
    db: unknown,
    rtdb: unknown,
    mongoUserId: string | null,
    firebaseUid: string | null
): boolean {
    return (
        nativeReady &&
        !!db &&
        !!rtdb &&
        !!mongoUserId &&
        firebaseUid === mongoUserId
    );
}

// ─────────────────────────────────────────────────────────────
// Provider
// ─────────────────────────────────────────────────────────────

export function FirebaseProvider({ children, currentUserId }: { children: React.ReactNode; currentUserId: string | null }) {
    const [conversations, setConversations] = useState<FirebaseConversation[]>([]);
    const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
    const convoUnsubRef = useRef<(() => void) | null>(null);
    const statusListenersRef = useRef<Set<string>>(new Set());
    const ensureReadyInFlightRef = useRef<Promise<void> | null>(null);
    const currentUserIdRef = useRef<string | null>(currentUserId);
    const nativeReadyRef = useRef(false);
    const firebaseAuthUidRef = useRef<string | null>(null);
    const dbRef = useRef<any>(null);
    const rtdbRef = useRef<any>(null);

    const [nativeReady, setNativeReady] = useState(false);
    const [firebaseAuthUid, setFirebaseAuthUid] = useState<string | null>(null);
    const [db, setDb] = useState<any>(null);
    const [rtdb, setRtdb] = useState<any>(null);

    currentUserIdRef.current = currentUserId;
    nativeReadyRef.current = nativeReady;
    firebaseAuthUidRef.current = firebaseAuthUid;
    dbRef.current = db;
    rtdbRef.current = rtdb;

    const setReadyInstances = useCallback((instances: { db: any; rtdb: any }) => {
        dbRef.current = instances.db;
        rtdbRef.current = instances.rtdb;
        nativeReadyRef.current = true;
        setDb(instances.db);
        setRtdb(instances.rtdb);
        setNativeReady(true);
    }, []);

    const isFirebaseReady =
        nativeReady &&
        !!db &&
        !!rtdb &&
        !!currentUserId &&
        firebaseAuthUid === currentUserId;

    // ── Native Firebase app + auth state ───────────────────────
    useEffect(() => {
        let cancelled = false;

        const bootNative = async () => {
            try {
                const instances = await initNativeFirebaseWithRetry();
                if (cancelled || !instances) {
                    if (!instances) {
                        console.log('[Firebase] Native app not ready after retry.');
                    }
                    return;
                }
                setReadyInstances(instances);
            } catch (err) {
                console.error('[Firebase] Provider init error:', err);
            }
        };

        void bootNative();
        return () => {
            cancelled = true;
        };
    }, [setReadyInstances]);

    useEffect(() => {
        const unsub = onAuthStateChanged(getAuth(), (user: FirebaseAuthTypes.User | null) => {
            const uid = user?.uid ?? null;
            firebaseAuthUidRef.current = uid;
            setFirebaseAuthUid(uid);
        });
        return unsub;
    }, []);

    // Auto-sync Firebase Auth when Mongo user is logged in but Auth uid does not match
    useEffect(() => {
        if (!currentUserId || firebaseAuthUid === currentUserId) return;
        void syncFirebaseAuthWithBackend();
    }, [currentUserId, firebaseAuthUid]);

    const ensureFirebaseReady = useCallback(async (): Promise<void> => {
        if (ensureReadyInFlightRef.current) {
            return ensureReadyInFlightRef.current;
        }

        const run = async () => {
            const expectedUserId = currentUserIdRef.current;
            if (!expectedUserId) {
                throw new Error('You must be signed in to use chat.');
            }

            const instances = await initNativeFirebaseWithRetry();
            if (!instances) {
                if (__DEV__) {
                    console.warn('[Firebase] ensureFirebaseReady: native init failed', {
                        nativeReady,
                        hasDb: !!db,
                        hasRtdb: !!rtdb,
                        currentUserId,
                        firebaseAuthUid,
                    });
                }
                throw new Error('Could not connect to chat. Check your internet connection and try again.');
            }

            setReadyInstances(instances);

            let uid = getAuth().currentUser?.uid ?? null;

            // Retry auth sync up to 3 times in case of transient failures
            // (Android cold-start, network blip, token fetch delay)
            if (uid !== expectedUserId) {
                const MAX_SYNC_RETRIES = 3;
                for (let attempt = 0; attempt < MAX_SYNC_RETRIES; attempt++) {
                    const syncedUser = await syncFirebaseAuthWithBackend();
                    uid = syncedUser?.uid ?? getAuth().currentUser?.uid ?? null;
                    if (uid === expectedUserId) break;

                    if (attempt < MAX_SYNC_RETRIES - 1) {
                        // Small back-off before next retry
                        await new Promise<void>((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
                        uid = getAuth().currentUser?.uid ?? null;
                        if (uid === expectedUserId) break;
                    }
                }

                // If still not matching after retries, wait for auth state change
                if (uid !== expectedUserId) {
                    const authUser = await waitForFirebaseAuth(expectedUserId);
                    uid = authUser?.uid ?? null;
                }
            }

            firebaseAuthUidRef.current = uid;
            setFirebaseAuthUid(uid);

            if (
                !isChatReady(true, instances.db, instances.rtdb, expectedUserId, uid)
            ) {
                if (__DEV__) {
                    console.warn('[Firebase] ensureFirebaseReady: auth or native gate failed', {
                        nativeReady: true,
                        hasDb: !!instances.db,
                        hasRtdb: !!instances.rtdb,
                        currentUserId: expectedUserId,
                        firebaseAuthUid: uid,
                    });
                }
                throw new Error(
                    'Chat is still connecting. Please wait a moment and try again.'
                );
            }
        };

        const promise = run().finally(() => {
            ensureReadyInFlightRef.current = null;
        });
        ensureReadyInFlightRef.current = promise;
        return promise;
    }, [nativeReady, db, rtdb, firebaseAuthUid, setReadyInstances]);

    // ── Real-time messages (latest page + optional older pages) ──
    const getMessages = useCallback((conversationId: string, onUpdate: (msgs: FirebaseMessage[]) => void) => {
        if (!isFirebaseReady || !db) return () => {};

        const messagesCol = collection(doc(db, 'conversations', conversationId), 'messages');
        const latestQuery = query(
            messagesCol,
            orderBy('createdAt', 'desc'),
            limit(MESSAGES_PAGE_SIZE)
        );

        messagePagesRef.current.set(conversationId, {
            older: [],
            oldestDoc: null,
            hasMoreOlder: true,
            onUpdate,
        });

        const unsub = onSnapshot(latestQuery, snapshot => {
            const latestAsc = mapMessageDocs(snapshot.docs as any);
            const state = messagePagesRef.current.get(conversationId);
            if (!state) return;
            if (snapshot.docs.length > 0) {
                state.oldestDoc = snapshot.docs[snapshot.docs.length - 1];
            }
            state.hasMoreOlder = snapshot.docs.length >= MESSAGES_PAGE_SIZE;
            emitMergedMessages(conversationId, latestAsc);
        }, err => {
            console.error('[Firebase] messages snapshot error:', err);
        });

        return () => {
            unsub();
            messagePagesRef.current.delete(conversationId);
        };
    }, [db, isFirebaseReady]);

    const loadOlderMessages = useCallback(async (conversationId: string): Promise<boolean> => {
        if (!isFirebaseReady || !db) return false;
        const state = messagePagesRef.current.get(conversationId);
        if (!state?.hasMoreOlder || !state.oldestDoc) return false;

        try {
            const messagesCol = collection(doc(db, 'conversations', conversationId), 'messages');
            const olderQuery = query(
                messagesCol,
                orderBy('createdAt', 'desc'),
                startAfter(state.oldestDoc),
                limit(MESSAGES_PAGE_SIZE)
            );
            const snap = await getDocs(olderQuery);
            if (snap.empty) {
                state.hasMoreOlder = false;
                return false;
            }

            const pageAsc = mapMessageDocs(snap.docs as any);
            state.older = [...pageAsc, ...state.older];
            state.oldestDoc = snap.docs[snap.docs.length - 1];
            state.hasMoreOlder = snap.docs.length >= MESSAGES_PAGE_SIZE;

            const latestQuery = query(
                messagesCol,
                orderBy('createdAt', 'desc'),
                limit(MESSAGES_PAGE_SIZE)
            );
            const latestSnap = await getDocs(latestQuery);
            emitMergedMessages(conversationId, mapMessageDocs(latestSnap.docs as any));
            return state.hasMoreOlder;
        } catch (err) {
            console.error('[Firebase] loadOlderMessages error:', err);
            return false;
        }
    }, [db, isFirebaseReady]);

    const hasMoreOlderMessages = useCallback((conversationId: string) => {
        return messagePagesRef.current.get(conversationId)?.hasMoreOlder ?? false;
    }, []);

    // ── Send a message ────────────────────────────────────────
    const sendMessage = useCallback(async (
        senderId: string,
        receiverId: string,
        text: string,
        senderName?: string,
        senderAvatar?: string,
        receiverName?: string,
        receiverAvatar?: string,
        jobContext?: { id: string; title: string }
    ): Promise<string> => {
        await ensureFirebaseReady();

        const readyDb = dbRef.current;
        const readyRtdb = rtdbRef.current;
        const expectedUserId = currentUserIdRef.current;
        const readyAuthUid = firebaseAuthUidRef.current;

        if (!isChatReady(nativeReadyRef.current, readyDb, readyRtdb, expectedUserId, readyAuthUid)) {
            console.error('[Firebase] sendMessage called before Firebase was ready.');
            throw new Error('Firebase chat is not ready. Please try again.');
        }

        const convId = buildConversationId(senderId, receiverId);
        const convRef = doc(readyDb, 'conversations', convId);
        const now = Date.now();

        // Build metadata maps for participant names & avatars
        const participantNames: Record<string, string> = {};
        const participantAvatars: Record<string, string> = {};
        if (senderName) participantNames[senderId] = senderName;
        if (senderAvatar) participantAvatars[senderId] = senderAvatar;
        if (receiverName) participantNames[receiverId] = receiverName;
        if (receiverAvatar) participantAvatars[receiverId] = receiverAvatar;

        // Upsert conversation doc
        await setDoc(
            convRef,
            {
                participants: [senderId, receiverId],
                lastMessage: text || '',
                lastMessageTime: now,
                ...(Object.keys(participantNames).length > 0 && { participantNames }),
                ...(Object.keys(participantAvatars).length > 0 && { participantAvatars }),
                ...(jobContext?.id ? { jobContext } : {}),
                [`unreadCounts.${receiverId}`]: increment(text ? 1 : 0),
            },
            { merge: true }
        );

        // Add message to subcollection (only if there is actual text)
        if (text.trim()) {
            await addDoc(collection(convRef, 'messages'), {
                senderId,
                text: text.trim(),
                createdAt: now,
                read: false,
            });
        }

        return convId;
    }, [ensureFirebaseReady]);

    // ── Mark conversation as read ─────────────────────────────
    const markConversationRead = useCallback(async (conversationId: string, userId: string) => {
        if (!isFirebaseReady || !db) return;
        try {
            const convRef = doc(db, 'conversations', conversationId);
            const convoSnap = await getDoc(convRef);
            
            if (!convoSnap.exists) return;

            await updateDoc(convRef, { [`unreadCounts.${userId}`]: 0 });

            // Mark individual messages as read (avoid read + senderId != composite index — filter in memory)
            const messagesRef = collection(convRef, 'messages');
            const unreadQuery = query(
                messagesRef,
                where('read', '==', false),
                orderBy('createdAt', 'desc'),
                limit(100)
            );
            const unreadSnap = await getDocs(unreadQuery);

            const toMark = unreadSnap.docs.filter(docSnapshot => {
                const data = docSnapshot.data() as { senderId?: string };
                return data.senderId !== userId;
            });
            if (toMark.length === 0) return;

            for (let i = 0; i < toMark.length; i += MARK_READ_BATCH_SIZE) {
                const chunk = toMark.slice(i, i + MARK_READ_BATCH_SIZE);
                const batch = writeBatch(db);
                chunk.forEach(docSnapshot => batch.update(docSnapshot.ref, { read: true }));
                await batch.commit();
            }
        } catch (err) {
            console.error('[Firebase] markRead error:', err);
        }
    }, [db, isFirebaseReady]);

    // ── Online Presence (Realtime Database) ───────────────────
    const setOffline = useCallback((userId: string) => {
        if (!userId || !rtdb || !isFirebaseReady) return;
        set(ref(rtdb, `/status/${userId}`), { 
            online: false, 
            lastSeen: ServerValue.TIMESTAMP 
        }).catch((err) => logRtdbError('setOffline', err));
    }, [rtdb, isFirebaseReady]);

    // ── Watch a specific user's online status ─────────────────
    const watchOnlineStatus = useCallback((userId: string) => {
        if (!userId || !rtdb || !isFirebaseReady || statusListenersRef.current.has(userId)) return;

        statusListenersRef.current.add(userId);
        const userStatusRef = ref(rtdb, `/status/${userId}`);
        onValue(userStatusRef, snapshot => {
            const val = snapshot.val();
            setOnlineUsers(prev => ({
                ...prev,
                [userId]: val?.online === true,
            }));
        }, (err) => logRtdbError(`watchOnlineStatus/${userId}`, err));
    }, [rtdb, isFirebaseReady]);

    const watchUserPresence = watchOnlineStatus;

    // ── Typing Indicators (Realtime Database) ─────────────────
    const setTyping = useCallback((conversationId: string, userId: string, isTyping: boolean) => {
        if (!rtdb || !isFirebaseReady) return;
        set(ref(rtdb, `/typing/${conversationId}/${userId}`), isTyping).catch((err) =>
            logRtdbError('setTyping', err)
        );
    }, [rtdb, isFirebaseReady]);

    const getTypingStatus = useCallback(
        (conversationId: string, otherUserId: string, onUpdate: (isTyping: boolean) => void) => {
            if (!rtdb || !isFirebaseReady) return () => {};
            const typingRef = ref(rtdb, `/typing/${conversationId}/${otherUserId}`);
            return onValue(typingRef, snapshot => {
                onUpdate(!!snapshot.val());
            }, (err) => logRtdbError('getTypingStatus', err));
        },
        [rtdb, isFirebaseReady]
    );

    const registerTypingOnDisconnect = useCallback((conversationId: string, userId: string) => {
        if (!rtdb || !isFirebaseReady) return;
        const typingRef = ref(rtdb, `/typing/${conversationId}/${userId}`);
        onDisconnect(typingRef)
            .set(false)
            .catch((err) => logRtdbError('registerTypingOnDisconnect', err));
    }, [rtdb, isFirebaseReady]);

    // ── Subscribe to this user's conversations ────────────────
    const convoLimitRef = useRef(CONVERSATIONS_PAGE_SIZE);
    const [hasMoreConversations, setHasMoreConversations] = useState(false);
    const subscribeToConversations = useCallback((userId: string) => {
        if (!isFirebaseReady || !db) return;
        // Unsubscribe previous listener first
        if (convoUnsubRef.current) {
            convoUnsubRef.current();
            convoUnsubRef.current = null;
        }

        if (!userId) return;

        const pageLimit = convoLimitRef.current;
        const listen = (ordered: boolean) => {
            // Newest chats first (uses the participants + lastMessageTime index in firestore.indexes.json).
            // If that index isn't deployed yet, fall back to the unordered query and sort here.
            const convosQuery = ordered
                ? query(
                    collection(db, 'conversations'),
                    where('participants', 'array-contains', userId),
                    orderBy('lastMessageTime', 'desc'),
                    limit(pageLimit),
                )
                : query(
                    collection(db, 'conversations'),
                    where('participants', 'array-contains', userId),
                    limit(pageLimit),
                );
            return onSnapshot(convosQuery, snapshot => {
                const convos: FirebaseConversation[] = snapshot.docs.map(docSnapshot => ({
                    id: docSnapshot.id,
                    ...(docSnapshot.data() as Omit<FirebaseConversation, 'id'>),
                }));
                convos.sort((a, b) => (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0));
                setConversations(convos);
                setHasMoreConversations(snapshot.size >= pageLimit);
            }, err => {
                console.error('[Firebase] conversations snapshot error:', err);
                if (ordered) {
                    convoUnsubRef.current?.();
                    convoUnsubRef.current = listen(false);
                }
            });
        };

        convoUnsubRef.current = listen(true);
    }, [db, isFirebaseReady]);

    const loadMoreConversations = useCallback(() => {
        if (!hasMoreConversations || !currentUserId) return;
        convoLimitRef.current += CONVERSATIONS_PAGE_SIZE;
        subscribeToConversations(currentUserId);
    }, [hasMoreConversations, currentUserId, subscribeToConversations]);

    // Single .info/connected listener: set RTDB presence when connected, clear on logout/user switch
    useEffect(() => {
        if (!isFirebaseReady || !rtdb || !currentUserId) return;

        const userStatusRef = ref(rtdb, `/status/${currentUserId}`);
        const connectedRef = ref(rtdb, '.info/connected');

        const unsub = onValue(connectedRef, snapshot => {
            if (!snapshot.val()) return;

            onDisconnect(userStatusRef)
                .set({
                    online: false,
                    lastSeen: ServerValue.TIMESTAMP,
                })
                .then(() =>
                    set(userStatusRef, {
                        online: true,
                        lastSeen: ServerValue.TIMESTAMP,
                    })
                )
                .catch((err) => logRtdbError('presence onDisconnect/set', err));
        }, (err) => logRtdbError('connected listener', err));

        return () => {
            unsub();
            set(ref(rtdb, `/status/${currentUserId}`), {
                online: false,
                lastSeen: ServerValue.TIMESTAMP,
            }).catch((err) => logRtdbError('presence cleanup', err));
        };
    }, [rtdb, currentUserId, isFirebaseReady]);

    // Resubscribe when the current user changes (login/logout)
    useEffect(() => {
        if (currentUserId && isFirebaseReady) {
            subscribeToConversations(currentUserId);
        } else {
            // Signed out — clear
            if (convoUnsubRef.current) convoUnsubRef.current();
            convoUnsubRef.current = null;
            setConversations([]);
            setOnlineUsers({});
            statusListenersRef.current.clear();
        }
    }, [currentUserId, isFirebaseReady, subscribeToConversations]);

    return (
        <FirebaseContext.Provider
            value={{
                conversations,
                getMessages,
                loadOlderMessages,
                hasMoreOlderMessages,
                sendMessage,
                setOffline,
                onlineUsers,
                setTyping,
                getTypingStatus,
                registerTypingOnDisconnect,
                markConversationRead,
                subscribeToConversations,
                loadMoreConversations,
                hasMoreConversations,
                watchUserPresence,
                isFirebaseReady,
                ensureFirebaseReady,
            }}
        >
            {children}
        </FirebaseContext.Provider>
    );
}

export function useFirebase() {
    const ctx = useContext(FirebaseContext);
    if (!ctx) throw new Error('useFirebase must be used within FirebaseProvider');
    return ctx;
}

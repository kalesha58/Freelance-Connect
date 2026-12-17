import { api } from "./client-api";

const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyBgd4cRQEHdPr651rxYREKEr-mWFWXynnU";
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "skill-link-281a0";
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

export interface ChatConversation {
  id: string;
  participants: string[];
  participantNames: Record<string, string>;
  participantAvatars: Record<string, string>;
  lastMessage: string;
  lastMessageTime: number;
  unreadCounts: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: number;
  read: boolean;
}

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

type JsonLike = string | number | boolean | null | undefined | JsonLike[] | { [key: string]: JsonLike };

export function buildConversationId(uid1: string, uid2: string): string {
  return [uid1, uid2].sort().join("_");
}

function fromFsValue(v: FsValue | undefined): JsonLike {
  if (!v || typeof v !== "object") return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map((item) => fromFsValue(item));
  if ("mapValue" in v) {
    const out: Record<string, JsonLike> = {};
    for (const [k, val] of Object.entries(v.mapValue.fields ?? {})) {
      out[k] = fromFsValue(val);
    }
    return out;
  }
  return undefined;
}

function toFsValue(v: JsonLike): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === "object") {
    const fields: Record<string, FsValue> = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

function parseDocFields(fields: Record<string, FsValue> | undefined): Record<string, JsonLike> {
  const out: Record<string, JsonLike> = {};
  for (const [k, val] of Object.entries(fields ?? {})) {
    out[k] = fromFsValue(val);
  }
  return out;
}

export async function signInFirebaseWeb(): Promise<{ idToken: string; expiresAt: number }> {
  const { firebaseToken } = await api<{ firebaseToken: string }>("auth/firebase-token");
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: firebaseToken, returnSecureToken: true }),
    },
  );
  if (!res.ok) {
    throw new Error("Could not connect to chat service.");
  }
  const data = (await res.json()) as { idToken: string; expiresIn?: string };
  const ttlMs = (Number(data.expiresIn) || 3600) * 1000;
  return { idToken: data.idToken, expiresAt: Date.now() + ttlMs - 60_000 };
}

export async function fetchConversations(idToken: string, userId: string): Promise<ChatConversation[]> {
  const res = await fetch(`${FIRESTORE_BASE}:runQuery`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "conversations" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "participants" },
            op: "ARRAY_CONTAINS",
            value: { stringValue: userId },
          },
        },
        limit: 40,
      },
    }),
  });
  if (!res.ok) throw new Error("Could not load conversations.");
  const rows = (await res.json()) as Array<{ document?: { name: string; fields?: Record<string, FsValue> } }>;
  const convos: ChatConversation[] = [];
  for (const row of rows) {
    if (!row.document) continue;
    const id = row.document.name.split("/").pop() || "";
    const f = parseDocFields(row.document.fields);
    convos.push({
      id,
      participants: Array.isArray(f.participants) ? f.participants.map(String) : [],
      participantNames: (f.participantNames as Record<string, string>) ?? {},
      participantAvatars: (f.participantAvatars as Record<string, string>) ?? {},
      lastMessage: String(f.lastMessage ?? ""),
      lastMessageTime: Number(f.lastMessageTime ?? 0),
      unreadCounts: (f.unreadCounts as Record<string, number>) ?? {},
    });
  }
  return convos.sort((a, b) => b.lastMessageTime - a.lastMessageTime);
}

export async function fetchMessages(idToken: string, conversationId: string): Promise<ChatMessage[]> {
  const res = await fetch(`${FIRESTORE_BASE}/conversations/${encodeURIComponent(conversationId)}:runQuery`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "messages" }],
        orderBy: [{ field: { fieldPath: "createdAt" }, direction: "ASCENDING" }],
        limit: 100,
      },
    }),
  });
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{ document?: { name: string; fields?: Record<string, FsValue> } }>;
  const msgs: ChatMessage[] = [];
  for (const row of rows) {
    if (!row.document) continue;
    const id = row.document.name.split("/").pop() || "";
    const f = parseDocFields(row.document.fields);
    msgs.push({
      id,
      senderId: String(f.senderId ?? ""),
      text: String(f.text ?? ""),
      createdAt: Number(f.createdAt ?? 0),
      read: Boolean(f.read),
    });
  }
  return msgs;
}

export async function sendChatMessage(
  idToken: string,
  params: {
    senderId: string;
    senderName: string;
    senderAvatar?: string;
    receiverId: string;
    receiverName: string;
    receiverAvatar?: string;
    text: string;
    currentUnreadForReceiver?: number;
  },
): Promise<string> {
  const convId = buildConversationId(params.senderId, params.receiverId);
  const now = Date.now();
  const cleanText = params.text.trim();

  const participantNames: Record<string, string> = {
    [params.senderId]: params.senderName,
    [params.receiverId]: params.receiverName,
  };
  const participantAvatars: Record<string, string> = {};
  if (params.senderAvatar) participantAvatars[params.senderId] = params.senderAvatar;
  if (params.receiverAvatar) participantAvatars[params.receiverId] = params.receiverAvatar;

  const docFields: Record<string, FsValue> = {
    participants: toFsValue([params.senderId, params.receiverId]),
    lastMessage: toFsValue(cleanText),
    lastMessageTime: toFsValue(now),
    participantNames: toFsValue(participantNames),
    ...(Object.keys(participantAvatars).length ? { participantAvatars: toFsValue(participantAvatars) } : {}),
  };

  const maskParams = [
    "updateMask.fieldPaths=participants",
    "updateMask.fieldPaths=lastMessage",
    "updateMask.fieldPaths=lastMessageTime",
    "updateMask.fieldPaths=participantNames",
    ...(Object.keys(participantAvatars).length ? ["updateMask.fieldPaths=participantAvatars"] : []),
    `updateMask.fieldPaths=${encodeURIComponent(`unreadCounts.${params.receiverId}`)}`,
  ].join("&");

  docFields.unreadCounts = toFsValue({
    [params.receiverId]: (params.currentUnreadForReceiver ?? 0) + 1,
  });

  const patchRes = await fetch(`${FIRESTORE_BASE}/conversations/${encodeURIComponent(convId)}?${maskParams}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields: docFields }),
  });
  if (!patchRes.ok) throw new Error("Failed to update conversation.");

  if (cleanText) {
    const msgRes = await fetch(`${FIRESTORE_BASE}/conversations/${encodeURIComponent(convId)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: {
          senderId: toFsValue(params.senderId),
          text: toFsValue(cleanText),
          createdAt: toFsValue(now),
          read: toFsValue(false),
        },
      }),
    });
    if (!msgRes.ok) throw new Error("Failed to send message.");
  }

  return convId;
}

export async function clearUnreadCount(idToken: string, conversationId: string, userId: string): Promise<void> {
  const fieldPath = encodeURIComponent(`unreadCounts.${userId}`);
  await fetch(`${FIRESTORE_BASE}/conversations/${encodeURIComponent(conversationId)}?updateMask.fieldPaths=${fieldPath}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: {
        unreadCounts: toFsValue({ [userId]: 0 }),
      },
    }),
  }).catch(() => {});
}

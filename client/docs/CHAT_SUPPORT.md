# Chat & Support — End-to-End Guide

This document explains how messaging and user support are implemented across the Freelance-Connect project: the React Native client, the Node API server, Firebase (Firestore, RTDB, Auth, FCM), and Cloud Functions.

---

## Two Separate Systems

The project has **two distinct features** that are often conflated under "chat support":

| System | What it is | Transport |
|--------|------------|-----------|
| **In-app messaging** | 1:1 chat between users (freelancer ↔ client) | Firebase Firestore + Realtime Database |
| **Help & Support** | Self-service FAQ + email contact | Static UI + `mailto:` links |

There is **no** live support chat widget, **no** Intercom/Zendesk integration, and **no** ticket/workflow system. "Support" in the UI means FAQ and email — not Firebase messaging.

### Key architectural takeaway

**Messages never pass through the Node API.** The server handles authentication, entitlements, blocking, and admin moderation. After those gates pass, the client writes directly to Firestore. Real-time delivery uses Firebase client listeners, not server WebSockets.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph client [Client - React Native]
        UI[Messages / Chat / NewChat screens]
        FC[FirebaseContext]
        Bridge[firebaseAuthBridge]
        UI --> FC
        FC --> Bridge
    end

    subgraph server [Server - Node API]
        Auth["/auth/firebase-token"]
        Entitlement["/subscriptions/chat-entitlement"]
        Block["/users/block/check"]
        Admin["/admin/chat/*"]
    end

    subgraph firebase [Firebase]
        FS[(Firestore conversations + messages)]
        RTDB[(RTDB presence + typing)]
        FCM[FCM push]
        CF[Cloud Function onChatMessageCreated]
    end

    Bridge --> Auth
    UI --> Entitlement
    UI --> Block
    FC --> FS
    FC --> RTDB
    FS --> CF
    CF --> FCM
    Admin --> FS
```

| Layer | Responsibility |
|-------|----------------|
| **Client** | UI, Firebase listeners, direct Firestore writes after server gates |
| **Server** | JWT auth, Firebase custom tokens, subscription limits, block checks, admin moderation |
| **Firestore** | Conversation and message storage |
| **RTDB** | Online presence and typing indicators |
| **Cloud Functions** | FCM push when a new message document is created |
| **MongoDB** | User/subscription state, conversation usage tracking (entitlements), legacy chat cleanup |

---

## Client Layer (`client/`)

### Key files

| File | Role |
|------|------|
| [`src/context/FirebaseContext.tsx`](../src/context/FirebaseContext.tsx) | Core chat engine — Firestore listeners, `sendMessage`, read receipts, typing, presence |
| [`src/services/firebaseAuthBridge.ts`](../src/services/firebaseAuthBridge.ts) | Exchanges backend JWT → Firebase custom token; registers FCM tokens on sign-in |
| [`src/services/fcmTokenService.ts`](../src/services/fcmTokenService.ts) | Stores device FCM tokens in Firestore (`users/{userId}/fcmTokens/{deviceId}`) |
| [`App.tsx`](../App.tsx) | Wraps app in `FirebaseProvider` with `currentUserId={user?._id}` |
| [`src/features/Messages/screens/`](../src/features/Messages/screens/) | Message screens (inbox, thread, compose, search, settings) |
| [`src/features/Common/screens/HelpScreen.tsx`](../src/features/Common/screens/HelpScreen.tsx) | FAQ accordion + email support |
| [`src/navigation/RootNavigator.tsx`](../src/navigation/RootNavigator.tsx) | Registers chat and help routes |
| [`src/navigation/linking.ts`](../src/navigation/linking.ts) | Web deep links: `/messages`, `/chat/:conversationId`, `/help` |
| [`web/shims/firebase/database.ts`](../web/shims/firebase/database.ts) | Web-compatible RTDB shim for presence/typing |

There are **no dedicated chat hooks** (`useChat`, etc.) and **no Redux/Zustand** for messaging. Screens call `useFirebase()` directly.

### Navigation & routes

Stack routes registered in `RootNavigator`:

| Route | Screen | Purpose |
|-------|--------|---------|
| `Messages` | `MessagesScreen` | Conversation inbox |
| `Chat` | `ChatScreen` | Active 1:1 thread |
| `NewChat` | `NewChat` | User search + start new conversation |
| `SearchMessages` | `SearchMessages` | Search across conversations/users (orphaned — see gaps) |
| `MessageSettings` | `MessageSettings` | Toggle UI (orphaned — see gaps) |
| `Help` | `HelpScreen` | FAQ + email support |

**Primary user paths:**

```
MainAppHeader (message icon)
  └─► MessagesScreen
        ├─► Chat (tap conversation)
        └─► NewChat (compose icon / empty state)
              └─► Chat (after selecting user)

NewChat ◄──► MessagesScreen (header toggle between compose and inbox)
```

**Secondary entry points to `Chat`:**

| Source | Navigation |
|--------|------------|
| `FreelancerProfileScreen` | Message button → creates thread via `sendMessage("", ...)` → `Chat` |
| `UserProfileScreen` | Message button → `Chat` directly |
| `MyJobsScreen` | Chat icon on hired freelancer row → `Chat` |
| `HireConfirmScreen` | "Open Chat" after hire → `Chat` |
| `ProfileScreen` | "Message" on another user's profile → `Messages` (not direct `Chat`) |

**Help & Support entry points:**

- `SettingsScreen` → Help & Support → `Help`
- `SideMenuDrawer` → Help & Support → `Help`

**Web deep links** (`linking.ts`):

- `/messages` → `MessagesScreen`
- `/chat/:conversationId` → `ChatScreen`
- `/help` → `HelpScreen`

### State management

**Global state — React Context:**

- **`FirebaseContext`** — `conversations[]`, `onlineUsers`, chat operations (`sendMessage`, `getMessages`, `markConversationRead`, `setTyping`, etc.), `isFirebaseReady`, `ensureFirebaseReady()`
- **`AppContext`** — `user` (Mongo user), `blockedUserIds` (filters conversations), `fetchAllUsers(search)` (powers NewChat)

**Local screen state** — each screen manages its own UI state (`text`, `messages`, `isOtherTyping`, `chatEntitlement`, `paywallMessage`, search input, etc.).

**Unread counts** — computed from `conversation.unreadCounts[userId]`:

- `MainAppHeader` — red dot (not numeric)
- `MessagesScreen` / `NewChat` headers — same dot pattern

### Firebase auth bridge

On login, the client must sync Firebase Auth so `firebaseAuth.uid === MongoDB user._id`:

1. User authenticates to the backend (JWT stored in `AppContext`).
2. `FirebaseProvider` detects when Mongo ID ≠ Firebase UID and calls `syncFirebaseAuthWithBackend()`.
3. `firebaseAuthBridge` calls `GET /api/auth/firebase-token` (or uses token from login response).
4. Client calls `signInWithCustomToken()` with the returned token.
5. On success, `registerFcmToken()` writes the device token to Firestore.

`ensureFirebaseReady()` is called before any chat operation. It retries auth sync until native Firebase is initialized and UIDs match.

### Real-time patterns

**No custom WebSockets.** All real-time behavior uses Firebase SDK listeners.

| Data | Technology | Pattern |
|------|------------|---------|
| Conversation list | Firestore | `onSnapshot` on `conversations` where `participants array-contains userId`, limit 50, client-side sort by `lastMessageTime` |
| Messages in thread | Firestore | `onSnapshot` on subcollection ordered by `createdAt desc`, limit 50; older pages merged via module-level `messagePagesRef` Map |
| Online presence | RTDB | `onValue` on `/status/{userId}`; current user sets `online: true` on `.info/connected`, `onDisconnect` sets offline + `lastSeen` |
| Typing indicators | RTDB | `set` on `/typing/{conversationId}/{userId}`; auto-cleared after 1.8s idle or on unmount via `registerTypingOnDisconnect` |

### Conversation ID

Deterministic, sorted join of both participant Mongo user IDs:

```typescript
export function buildConversationId(uid1: string, uid2: string): string {
    return [uid1, uid2].sort().join('_');
}
```

Example: users `abc123` and `def456` → conversation ID `abc123_def456`.

### Send message flow (client)

`ChatScreen.handleSend()`:

1. `ensureFirebaseReady()`
2. `GET /api/users/block/check/:participantId` — abort if blocked (403)
3. `POST /api/subscriptions/chat-entitlement` with `{ participantId }` — abort if denied (402)
4. `sendMessage()` in `FirebaseContext`:
   - `setDoc(conversations/{convId})` — upsert metadata, increment recipient unread count
   - `addDoc(conversations/{convId}/messages)` — only if text is non-empty

Empty-text `sendMessage("", ...)` is used to **create/ensure a thread** without sending a message (e.g. `NewChat`, `FreelancerProfileScreen`).

### Read receipts

When `ChatScreen` opens:

1. `markConversationRead(convId, userId)` zeros `unreadCounts.{userId}` on the conversation doc.
2. Batch-updates `read: true` on unread messages from the other participant (up to 100 per query, batched in chunks of 450).

Read status is shown in the message bubble footer (checkmark icon, green when read).

### Help & Support UI

[`HelpScreen.tsx`](../src/features/Common/screens/HelpScreen.tsx):

1. FAQ accordion (includes "How do I unlock more client chats?")
2. **Contact Support** — opens email client (`mailto:kaleshabox8@gmail.com`)
3. **Report a Bug** — opens email with bug subject

This is **not** connected to Firebase or the Node API.

### Known gaps

| Gap | Detail |
|-----|--------|
| Orphaned screens | `SearchMessages` and `MessageSettings` are registered in the navigator but have no in-app navigation links |
| Message settings | `MessageSettings` toggles are local React state only — not persisted to Firebase or backend |
| Inbox presence | `MessagesScreen` hardcodes `isOnline = false` in conversation rows; presence is only shown in `ChatScreen` header |
| Inconsistent gates | `UserProfileScreen` and `FreelancerProfileScreen` can open `Chat` without entitlement checks; `ChatScreen` enforces them on send |
| Attachments | Attachment button in `ChatScreen` is UI-only — not implemented |

---

## Server Layer (`server/`)

The Node API does **not** relay messages. It provides gates and admin tools that run **before** the client writes to Firestore.

### Active chat-related endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/auth/firebase-token` | JWT (`protect`) | Mint Firebase custom token (`uid` = Mongo `_id`) |
| `POST` | `/api/subscriptions/chat-entitlement` | JWT | Check if user may start/continue a conversation |
| `GET` | `/api/users/block/check/:userId` | JWT | Block check before send (403 if blocked) |
| `POST` | `/api/users/block/:userId` | JWT | Block a user |
| `DELETE` | `/api/users/block/:userId` | JWT | Unblock a user |
| `GET` | `/api/users/blocked` | JWT | List blocked users |
| `GET` | `/api/admin/chat/conversations` | Admin JWT | List Firestore conversations |
| `GET` | `/api/admin/chat/conversations/:id/messages` | Admin | Paginated messages |
| `DELETE` | `/api/admin/chat/conversations/:id` | Admin | Delete conversation + all messages |
| `DELETE` | `/api/admin/chat/conversations/:id/messages/:msgId` | Admin | Delete single message |

**Key source files:**

| File | Role |
|------|------|
| [`routes/authRoutes.js`](../../server/routes/authRoutes.js) | Firebase custom token endpoint |
| [`routes/subscriptionRoutes.js`](../../server/routes/subscriptionRoutes.js) | Chat entitlement endpoint |
| [`routes/userRoutes.js`](../../server/routes/userRoutes.js) | Block/unblock endpoints |
| [`controllers/adminChatController.js`](../../server/controllers/adminChatController.js) | Admin Firestore conversation/message CRUD |
| [`routes/adminRoutes.js`](../../server/routes/adminRoutes.js) | Mounts `/api/admin/chat/*` |
| [`services/subscriptionService.js`](../../server/services/subscriptionService.js) | `checkChatEntitlement` logic |
| [`utils/firebaseTokens.js`](../../server/utils/firebaseTokens.js) | Custom token creation; adds `admin: true` claim for admins |
| [`config/firebaseAdmin.js`](../../server/config/firebaseAdmin.js) | Firebase Admin SDK init (Firestore, Auth, RTDB, FCM) |

### Chat entitlement logic

`checkChatEntitlement({ userId, participantId })` in [`subscriptionService.js`](../../server/services/subscriptionService.js):

| Condition | Result |
|-----------|--------|
| Invalid `participantId` | 400 |
| Self-chat (`userId === participantId`) | 400 |
| Paid plan + admin approved + not expired | `allowed: true`, unlimited (`limit: -1`) |
| Paid but **pending admin approval** | `allowed: false`, reason `SUBSCRIPTION_PENDING_APPROVAL` |
| Basic plan, existing conversation (Mongo usage or Firestore doc exists) | `allowed: true` |
| Basic plan, new conversation, usage ≥ 3 | `allowed: false`, reason `BASIC_CHAT_LIMIT_REACHED`, HTTP **402** |

**Usage tracking** — Mongo model [`ChatConversationUsage`](../../server/models/ChatConversationUsage.js):

```javascript
{
  userId: ObjectId,
  participantId: ObjectId,
  conversationId: String,       // e.g. "uidA_uidB"
  source: 'entitlement-check' | 'firestore-sync'
}
// unique index: (userId, conversationId)
```

Usage count = `max(Firestore conversation count, ChatConversationUsage count)`. On successful entitlement check for a new conversation, a usage record is upserted.

**Entitlement response example (allowed):**

```json
{
  "allowed": true,
  "conversationId": "abc123_def456",
  "reason": null,
  "plan": "basic",
  "limit": 3,
  "used": 2,
  "remaining": 1
}
```

**Entitlement response example (denied — Basic limit):**

```json
{
  "allowed": false,
  "conversationId": "abc123_def456",
  "reason": "BASIC_CHAT_LIMIT_REACHED",
  "message": "Your Basic plan includes 3 chat conversations. Upgrade to Monthly, Quarterly, or Annually to start more chats.",
  "plan": "basic",
  "limit": 3,
  "used": 3,
  "remaining": 0
}
```

Route handler returns HTTP **402** when `allowed: false`.

### Subscription plans (chat limits)

Defined in [`subscriptionService.js`](../../server/services/subscriptionService.js) `PLAN_DEFINITIONS`:

| Plan | `chatConversationLimit` |
|------|-------------------------|
| Basic (free) | 3 |
| Monthly | -1 (unlimited) |
| Quarterly | -1 (unlimited) |
| Annually | -1 (unlimited) |

Paid plans require **admin approval** after payment before unlimited chat unlocks.

### Blocking

Before send, the client calls `GET /api/users/block/check/:userId`. If either direction is blocked → **403**.

The client also filters blocked users from conversation lists using `blockedUserIds` from `AppContext`.

### Auth bridge

1. User authenticates with JWT (`middleware/authMiddleware.js` → `protect`).
2. `GET /api/auth/firebase-token` mints a Firebase custom token with `uid = user._id.toString()`.
3. Admin users receive `admin: true` in the custom token claims.
4. Client signs in via `signInWithCustomToken`.
5. Firestore/RTDB security rules enforce access based on `request.auth.uid`.

### Deprecated legacy API

[`routes/chatRoutes.js`](../../server/routes/chatRoutes.js) — all routes return **410 Gone**:

| Method | Path |
|--------|------|
| `GET` | `/api/chat/conversations` |
| `GET` | `/api/chat/conversations/:id/messages` |
| `POST` | `/api/chat/messages` |

Legacy Mongo models [`Conversation`](../../server/models/Conversation.js) and [`Message`](../../server/models/Message.js) are kept only for cleanup on account deletion. All live chat goes through Firebase.

### No server WebSockets

There is no `socket.io`, `ws`, or custom WebSocket handler in [`server/index.js`](../../server/index.js). All real-time behavior is Firebase-native on the client.

---

## Firebase Layer

Firebase lives outside `client/` and `server/` but is central to the end-to-end chat flow.

### Key files

| File | Role |
|------|------|
| [`firebase/firestore.rules`](../../firebase/firestore.rules) | Firestore security rules |
| [`firebase/database.rules.json`](../../firebase/database.rules.json) | RTDB rules for presence and typing |
| [`functions/index.js`](../../functions/index.js) | `onChatMessageCreated` Cloud Function → FCM push |
| [`firebase/README.md`](../../firebase/README.md) | Deploy instructions for rules and functions |

### Firestore schema

**`conversations/{conversationId}`** — `conversationId = sorted(uid1, uid2).join('_')`

```typescript
{
  participants: string[];           // [mongoUserId1, mongoUserId2]
  lastMessage: string;
  lastMessageTime: number;          // ms timestamp
  unreadCounts: Record<string, number>;
  participantNames?: Record<string, string>;
  participantAvatars?: Record<string, string>;
}
```

**`conversations/{id}/messages/{messageId}`**

```typescript
{
  senderId: string;
  text: string;
  createdAt: number;   // ms timestamp
  read: boolean;
}
```

**`users/{userId}/fcmTokens/{deviceId}`**

```typescript
{
  token: string;
  platform: 'ios' | 'android';
  updatedAt: number;
}
```

### RTDB paths

| Path | Value |
|------|-------|
| `/status/{userId}` | `{ online: boolean, lastSeen: timestamp }` |
| `/typing/{conversationId}/{userId}` | `boolean` |

### Security rules

**Firestore** ([`firestore.rules`](../../firebase/firestore.rules)):

- Only **participants** (or **admins** via `request.auth.token.admin == true`) can read/write conversations.
- Message **create** requires `request.auth.uid == senderId` and sender must be a participant.
- Message **update** (non-admin) limited to the `read` field only.
- FCM tokens: user can only write their own `users/{uid}/fcmTokens/*`.

**RTDB** ([`database.rules.json`](../../firebase/database.rules.json)):

- `/status/{uid}` — any authenticated user can read; only the owner can write.
- `/typing/{conversationId}/{uid}` — any authenticated user can read; only the owner can write.

### Cloud Function — push notifications

[`functions/index.js`](../../functions/index.js) exports `onChatMessageCreated`:

- **Trigger:** Firestore `onDocumentCreated` on `conversations/{conversationId}/messages/{messageId}`
- **Logic:**
  1. Read message and parent conversation.
  2. Find recipient (the participant who is not `senderId`).
  3. Load recipient's FCM tokens from `users/{recipientId}/fcmTokens`.
  4. Send multicast FCM with `type: 'chat'`, `conversationId`, `senderId`.
  5. Prune invalid/expired tokens.

In-app Mongo notifications (`notifyUser()`) are used for referrals, jobs, etc. — **not** for chat messages.

---

## End-to-End Message Lifecycle

```mermaid
sequenceDiagram
    participant App as MobileApp
    participant API as NodeAPI
    participant FS as Firestore
    participant RTDB as RTDB
    participant CF as CloudFunction
    participant FCM as FCM

    App->>API: GET /auth/firebase-token
    API-->>App: Firebase custom token
    App->>App: signInWithCustomToken

    App->>API: GET /users/block/check/:id
    App->>API: POST /subscriptions/chat-entitlement
    API-->>App: allowed + conversationId

    App->>FS: setDoc conversation + addDoc message
    FS-->>App: onSnapshot updates both users
    FS->>CF: onDocumentCreated trigger
    CF->>FCM: push to recipient tokens

    Note over App,RTDB: Parallel: typing + presence via RTDB
```

### Step-by-step

1. **Login & Firebase bootstrap**
   - User logs in via backend JWT.
   - `firebaseAuthBridge` exchanges JWT for Firebase custom token.
   - Client signs into Firebase Auth; FCM token registered under `users/{uid}/fcmTokens`.

2. **Open inbox**
   - `FirebaseContext` subscribes to `conversations` where `participants array-contains userId`.
   - Blocked users filtered client-side via `blockedUserIds`.

3. **Open or start a thread**
   - Tap existing conversation → `ChatScreen`.
   - Or `NewChat` → search users → entitlement check → `sendMessage("", ...)` to create thread → `ChatScreen`.
   - `ChatScreen` subscribes to messages subcollection and watches partner presence/typing.

4. **Send a message**
   - Block check via API.
   - Entitlement check via API (records usage in Mongo on success).
   - `sendMessage()` writes directly to Firestore (conversation doc + message doc).

5. **Real-time delivery**
   - Recipient's Firestore `onSnapshot` listeners update UI immediately.
   - Typing and presence update in parallel via RTDB.

6. **Push notification (background)**
   - Cloud Function `onChatMessageCreated` sends FCM to recipient's registered devices.

7. **Read receipts**
   - On opening `ChatScreen`, `markConversationRead` resets unread count and batch-updates `read: true` on incoming messages.

---

## Subscription & Paywall

| Plan | Chat limit | Unlock condition |
|------|------------|------------------|
| Basic (free) | 3 distinct conversations | Default for all users |
| Monthly / Quarterly / Annually | Unlimited | Payment + admin approval |

**Client behavior when limit is hit:**

- `ChatScreen` shows a paywall banner when entitlement returns HTTP 402.
- Banner navigates user to `Subscription` screen.
- `HelpScreen` FAQ explains the 3-chat limit and upgrade path.

**Related subscription endpoints** (not chat transport, but affect access):

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/subscriptions/me` | Current plan + `chatConversationLimit` |
| `GET` | `/api/subscriptions/plans` | Available plans |
| `POST` | `/api/subscriptions/create` | Start paid plan |
| `POST` | `/api/subscriptions/upgrade-request` | iOS manual upgrade request |
| `POST` | `/api/subscriptions/verify` | Razorpay payment verify |
| `POST` | `/api/subscriptions/cancel` | Cancel subscription |

---

## Admin & Moderation

### Admin API

[`adminChatController.js`](../../server/controllers/adminChatController.js) provides Firestore-backed moderation:

- List conversations (optionally filtered by `userId`, paginated via `startAfter` cursor).
- Read messages for a conversation (paginated, default limit 100, max 200).
- Delete entire conversations (batched message deletes, then conversation doc).
- Delete individual messages.

Protected by `adminProtect` middleware (JWT + `user.role === 'admin'`).

### Admin Firebase access

Admins receive `admin: true` in their Firebase custom token, allowing direct Firestore access per security rules (read/write/delete bypass for moderation).

### Account deletion cleanup

[`services/deleteUserAccount.js`](../../server/services/deleteUserAccount.js) removes:

- Firestore conversations and messages involving the user
- FCM tokens under `users/{userId}/fcmTokens`
- Firebase Auth user
- Legacy Mongo `Conversation` and `Message` documents
- `ChatConversationUsage` records

---

## What Is NOT in Scope

Explicit absences to avoid confusion when reading or extending this codebase:

| Item | Status |
|------|--------|
| Server WebSockets / Socket.IO | Not implemented |
| Third-party support chat (Intercom, Zendesk, Freshdesk) | Not present |
| Ticket / helpdesk workflow | Not present |
| Message transport through Node API | Deprecated (410); Firebase only |
| `premiumChatUnlocks` referral perk | Stored on `User` but **not consumed** in `checkChatEntitlement` today |
| `Conversation.isLocked` (Mongo) | Exists in legacy schema but unused in Firebase flow |
| Chat attachments / media | UI button present; not implemented |
| `SearchMessages` / `MessageSettings` screens | Registered but not linked from main UI |
| Server-side chat push via `fcmPush.js` | Available utility but chat push is handled by Cloud Function |
| WhatsApp integration | Used for marketing posts only (`openWhatsApp.ts`), not app support |

---

## Quick Reference — File Map

```
client/
  App.tsx                          # FirebaseProvider wrapper
  src/context/FirebaseContext.tsx  # Chat engine
  src/services/firebaseAuthBridge.ts
  src/services/fcmTokenService.ts
  src/features/Messages/screens/   # Chat UI
  src/features/Common/screens/HelpScreen.tsx
  src/navigation/RootNavigator.tsx
  src/navigation/linking.ts

server/
  routes/authRoutes.js             # firebase-token
  routes/subscriptionRoutes.js     # chat-entitlement
  routes/userRoutes.js             # block checks
  routes/chatRoutes.js             # deprecated (410)
  routes/adminRoutes.js            # admin chat mounts
  controllers/adminChatController.js
  services/subscriptionService.js  # checkChatEntitlement
  models/ChatConversationUsage.js
  models/Conversation.js           # legacy
  models/Message.js                # legacy
  utils/firebaseTokens.js
  config/firebaseAdmin.js

firebase/
  firestore.rules
  database.rules.json

functions/
  index.js                         # onChatMessageCreated
```

---

## Deploying Chat Infrastructure

Firebase rules and Cloud Functions are deployed separately from the Node API. See [`firebase/README.md`](../../firebase/README.md) and [`docs/deployment.md`](../../docs/deployment.md):

```bash
npm install --prefix functions
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes,database,functions
```

Server requires `FIREBASE_SERVICE_ACCOUNT` env var for admin chat endpoints and entitlement Firestore checks.

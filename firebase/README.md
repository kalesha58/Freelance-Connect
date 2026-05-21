# Firebase (Skill Link — `skill-link-281a0`)

Chat uses **Firestore** (conversations/messages) and **Realtime Database** (presence, typing). **FCM device tokens** are stored in Firestore at `users/{userId}/fcmTokens/{deviceId}` (one doc per install). Mobile auth is bridged from JWT via custom tokens issued by the API.

## Server environment

Set one of:

- `FIREBASE_SERVICE_ACCOUNT` — full service account JSON as a single-line string
- `GOOGLE_APPLICATION_CREDENTIALS` — absolute path to the service account JSON file

Optional:

- `FIREBASE_DATABASE_URL` — RTDB URL if not using the default instance (e.g. `https://skill-link-281a0-default-rtdb.firebaseio.com`)

Restart the API after changing env vars.

## Deploy security rules

1. Install Firebase CLI: `npm install -g firebase-tools`
2. `firebase login`
3. From repo root, initialize if needed: `firebase use skill-link-281a0`
4. Point `firebase.json` at this folder or copy rules into your Firebase project.
5. Deploy:

```bash
firebase deploy --only firestore:rules,firestore:indexes,database,functions
```

### Firestore indexes

Composite indexes are defined in [`firestore.indexes.json`](firestore.indexes.json):

- `messages`: `createdAt` DESC (paginated chat)
- `messages`: `read` + `createdAt` DESC (mark read)
- `conversations`: `participants` array-contains + `lastMessageTime` DESC (inbox; Phase 4 full pagination)

Paste rule contents from [`firestore.rules`](firestore.rules) and [`database.rules.json`](database.rules.json) in the Firebase Console if you do not use the CLI.

## Mobile flow

1. User logs in via `/api/auth/login` (JWT).
2. App calls `GET /api/auth/firebase-token` (or uses `firebaseToken` from login response).
3. App `signInWithCustomToken` — Firebase `auth.uid` equals MongoDB `user._id`.
4. App registers FCM token under `users/{uid}/fcmTokens/{deviceId}` after permission is granted.

## Push notifications (server)

When the API creates an in-app notification (`notifyUser`), it also reads FCM tokens from Firestore and sends multicast push via `firebase-admin` messaging. Stale tokens are removed automatically. User `notificationPrefs` on MongoDB are respected.

## Admin moderation (JWT only)

- `GET /api/admin/chat/conversations`
- `GET /api/admin/chat/conversations/:id/messages`
- `DELETE /api/admin/chat/conversations/:id`
- `DELETE /api/admin/chat/conversations/:id/messages/:msgId`

Requires admin JWT (`role === 'admin'`). Uses `firebase-admin` on the server; the admin web app does not need a Firebase client.

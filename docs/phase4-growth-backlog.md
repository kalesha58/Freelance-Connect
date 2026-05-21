# Phase 4 — Growth backlog

Post-production items not in Phase 1–3. Track as separate tickets.

## Data model

- **Post comments collection** — Move embedded `comments[]` on [`server/models/Post.js`](../server/models/Post.js) to a `Comment` collection with `GET /api/posts/:id/comments?limit=&cursor=`.
- **Firestore inbox pagination** — Composite index `participants` + `lastMessageTime`; cursor-based `subscribeToConversations` in [`client/src/context/FirebaseContext.tsx`](../client/src/context/FirebaseContext.tsx).

## Auth

- **JWT refresh** — Short-lived access token + refresh token, or rotate on `/profile/me`.
- **FCM prefs in Firestore** — Mirror `notificationPrefs` from Mongo to `users/{uid}` for Cloud Function preference checks.

## Infrastructure (Hostinger)

- **Redis cache** — Optional cache for hot feed endpoints (`GET /posts` first page) when API runs on a persistent host.
- **Background job queue** — Bull/SQS for bulk FCM and admin exports instead of inline request handlers.

## Observability

- Structured logging (request id, user id).
- Firebase usage / billing alerts.
- Atlas performance advisor review after indexes from Phase 1.

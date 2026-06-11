# Deployment: Vercel (now) and Hostinger (target)

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | API JWT signing secret |
| `FIREBASE_SERVICE_ACCOUNT` | For chat/FCM/admin | Service account JSON (single line) |
| `FIREBASE_DATABASE_URL` | Optional | RTDB URL if non-default |
| `CORS_ORIGINS` | Recommended | Comma-separated origins, e.g. `https://freelance-connect.vercel.app,https://admin.example.com` |
| `CLOUDINARY_*` | For uploads | Cloudinary credentials |
| `PORT` | Hostinger | Default `5000` |

## Vercel (current API)

- Entry: [`server/api/index.js`](../server/api/index.js) exports Express app.
- Config: [`server/vercel.json`](../server/vercel.json).
- Mongo: connection cached per warm lambda ([`server/config/db.js`](../server/config/db.js)).
- Deploy Firebase rules/functions separately: see [`firebase/README.md`](../firebase/README.md).

```bash
npm install --prefix functions
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes,database,functions
```

## Hostinger (recommended for production API)

Long-running Node avoids serverless cold starts and fits sustained Mongo connection pooling.

### 1. Upload server

Upload the `server/` folder (with `node_modules` from `npm ci --production` on the server).

### 2. Start with PM2

```bash
cd server
npm ci --production
PORT=5000 NODE_ENV=production pm2 start index.js --name skill-link-api
pm2 save
```

Optional [`server/start.sh`](../server/start.sh):

```bash
#!/bin/sh
export NODE_ENV=production
export PORT=${PORT:-5000}
node index.js
```

### 3. Reverse proxy (Nginx)

Proxy `https://api.yourdomain.com` → `http://127.0.0.1:5000`.

Set `client/src/utils/apiClient.ts` `BASE_URL` to your API host.

### 4. MongoDB Atlas

- Use a dedicated DB user with least privilege.
- Set `maxPoolSize` in connection string (e.g. `...&maxPoolSize=15`) for Hostinger single process.
- Allow Hostinger server IP in Atlas network access.

### 5. Admin static site

Build `admin/` (`npm run build`) and serve `dist/` on Hostinger or keep on Vercel; set `CORS_ORIGINS` to include admin URL.

## Mobile app

- iOS: `cd client/ios && pod install` after Firebase dependency changes.
- Point `BASE_URL` at production API before store builds.

## Health check

`GET /` returns `Kaam Hub Connect API is running...`

## Public platform stats (external websites)

Unauthenticated endpoint for live dashboard metrics (user/job/post/application counts, growth charts, activity feed). Callable from any website; route-level CORS allows all origins.

| Endpoint | Auth |
|----------|------|
| `GET https://freelance-connect.vercel.app/api/KaamhubConnectwebsite/stats` | None |

Example:

```js
const res = await fetch('https://freelance-connect.vercel.app/api/KaamhubConnectwebsite/stats');
const stats = await res.json();
// stats.users, stats.jobs, stats.posts, stats.applications,
// stats.growthData, stats.weeklyJobs, stats.activityFeed
```

Admin dashboard uses the same payload via protected `GET /api/admin/stats` (admin JWT required). Rate limit: 120 requests per 15 minutes per IP on the public route.

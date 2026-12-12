import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { POSTS_TAG } from "../../../lib/api";
import { DEVICE_COOKIE, SESSION_COOKIE, SESSION_MAX_AGE } from "../../../lib/session";
import { API_BASE_URL } from "../../../lib/site";

/**
 * Passes the website's API calls to the same server the mobile app uses (server/ folder).
 * - Adds the login token from the httpOnly session cookie, so page scripts never see it.
 * - Login and email verification replies carry a token: it is moved into the cookie and removed from the reply.
 * - Sends the visitor's IP (with WEB_PROXY_SECRET) so the server's rate limits apply per person.
 * - Sends a per-browser device id, like the app does at sign-up.
 */

/** Replies that contain a login token. */
const TOKEN_ENDPOINTS = new Set(["auth/login", "auth/verify-email"]);
const MAX_BODY_BYTES = 11 * 1024 * 1024; // server accepts uploads up to 10MB

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

function json(status: number, body: unknown) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function visitorIp(req: NextRequest): string {
  return (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "").split(",")[0].trim();
}

async function handle(req: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const { path } = await ctx.params;
  // Only our own pages may call this. Other sites can't add this header without CORS, which we don't allow.
  if (req.headers.get("x-kh-web") !== "1") return json(403, { message: "Forbidden" });
  if (path.some((p) => !p || p === "." || p === ".." || p.includes("\\"))) return json(400, { message: "Bad path" });

  const route = path.join("/");
  const method = req.method.toUpperCase();
  const token = req.cookies.get(SESSION_COOKIE)?.value;

  if (route === "auth/logout" && method === "POST") {
    const res = json(200, { ok: true });
    res.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 });
    return res;
  }

  // Visitors without a session: answer "not signed in" here, instead of a 401 from the server on every page.
  if (route === "auth/me" && method === "GET" && !token) return json(200, { signedIn: false });

  let deviceId = req.cookies.get(DEVICE_COOKIE)?.value;
  const newDevice = !deviceId || !/^[a-f0-9-]{36}$/.test(deviceId);
  if (newDevice) deviceId = crypto.randomUUID();

  const headers = new Headers({ Accept: "application/json", "X-Client-Platform": "web", "X-Device-Id": deviceId! });
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const ip = visitorIp(req);
  if (ip && process.env.WEB_PROXY_SECRET) {
    headers.set("X-Web-Client-Ip", ip);
    headers.set("X-Web-Proxy-Key", process.env.WEB_PROXY_SECRET);
  }

  let body: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const length = Number(req.headers.get("content-length") || 0);
    if (length > MAX_BODY_BYTES) return json(413, { message: "File too large (max 10MB)" });
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return json(413, { message: "File too large (max 10MB)" });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE_URL}/${route}${req.nextUrl.search}`, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return json(502, { message: "Can't reach the server. Check your connection and try again." });
  }

  let res: NextResponse;
  // A like, comment or reply changed a post: drop the cached feed so the next visit shows it
  if (method !== "GET" && upstream.ok && (route === "posts" || route.startsWith("posts/"))) {
    revalidateTag(POSTS_TAG, { expire: 0 });
  }

  if (TOKEN_ENDPOINTS.has(route) && upstream.ok) {
    const data = (await upstream.json()) as Record<string, unknown>;
    const newToken = typeof data.token === "string" ? data.token : "";
    delete data.token;
    delete data.firebaseToken;
    res = json(upstream.status, data);
    // "Remember me" off: the cookie ends when the browser closes.
    const remember = req.headers.get("x-kh-remember") !== "0";
    if (newToken) res.cookies.set(SESSION_COOKIE, newToken, remember ? { ...cookieBase, maxAge: SESSION_MAX_AGE } : cookieBase);
  } else {
    res = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
    // Expired or revoked token, or the account was just deleted: sign this browser out too.
    const signedOut = (route === "auth/me" && upstream.status === 401) || (route === "auth/account" && method === "DELETE" && upstream.ok);
    if (signedOut) res.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 });
  }

  if (newDevice) res.cookies.set(DEVICE_COOKIE, deviceId!, { ...cookieBase, maxAge: 2 * 365 * 24 * 60 * 60 });
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };

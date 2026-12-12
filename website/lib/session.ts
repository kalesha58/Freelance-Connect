/**
 * Sign-in session for the website.
 * The server's login token is kept in an httpOnly cookie that page scripts can't read,
 * and the browser talks to the server only through /api/* on this website (app/api/[...path]).
 */
export const SESSION_COOKIE = "kh_session";
export const DEVICE_COOKIE = "kh_device";

/** Same lifetime as the server's login token (30 days). */
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

/** Pages that need an account. Visitors without a session are sent to /login first. */
export const PROTECTED_PATHS = ["/setup", "/settings", "/profile"];

/** Sign-in pages. Visitors who already have a session go to the app instead. */
export const AUTH_PATHS = ["/login", "/signup", "/join", "/forgot-password"];

/** Where to go after signing in: only paths on this website, never another site. */
export function safeNext(value: string | null | undefined, fallback = "/community"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

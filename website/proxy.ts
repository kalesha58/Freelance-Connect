import { NextResponse, type NextRequest } from "next/server";
import { AUTH_PATHS, PROTECTED_PATHS, SESSION_COOKIE } from "./lib/session";

/**
 * Quick sign-in check before a page renders, like the app's navigator switching between
 * the sign-in screens and the main screens. The server still checks the token on every API call.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = !!request.cookies.get(SESSION_COOKIE)?.value;
  const matches = (list: string[]) => list.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!signedIn && matches(PROTECTED_PATHS)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (signedIn && matches(AUTH_PATHS)) {
    return NextResponse.redirect(new URL("/community", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/setup/:path*", "/settings/:path*", "/profile/:path*", "/login", "/signup", "/join", "/forgot-password"],
};

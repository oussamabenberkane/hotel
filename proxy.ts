import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Redirect convenience ONLY: sends visitors without a session cookie to the
 * login page (the login page itself sends signed-in users on to /admin). A cookie's presence proves nothing, so this is NOT a security
 * boundary: pages and every server action / route handler re-check the real
 * session and role (lib/session.ts, requireRole in lib/authz.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(getSessionCookie(request));
  const isLogin = pathname === "/admin/login";

  if (!hasCookie && !isLogin) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };

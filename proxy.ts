/**
 * Edge auth gate (Next 16 renamed `middleware` -> `proxy`).
 *
 * Guards /app/** — an unauthenticated request is redirected to /login (with
 * ?next=). Only the signed JWT is checked here, no DB call; the /app layout
 * calls getSessionContext() for the authoritative user/org and redirects to
 * /login itself if the token is valid but stale. The auth pages are NOT
 * matched here — they do their own "already signed in" check server-side —
 * so a stale token can't create a redirect loop.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

export const config = {
  matcher: ["/app/:path*"],
};

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    const { pathname } = request.nextUrl;
    if (pathname !== "/app") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

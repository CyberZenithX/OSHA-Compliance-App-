/**
 * Route-handler helpers: resolve the session or bail with 401.
 *
 *   const auth = await requireSession();
 *   if (auth instanceof NextResponse) return auth;   // 401
 *   // auth.orgId, auth.userId are now available
 */

import { NextResponse } from "next/server";
import { getSession, type SessionClaims } from "./auth";

export async function requireSession(): Promise<SessionClaims | NextResponse> {
  const claims = await getSession();
  if (!claims) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  return claims;
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function notFound(message = "Not found."): NextResponse {
  return NextResponse.json({ error: message }, { status: 404 });
}

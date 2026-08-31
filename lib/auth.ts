/**
 * Server-only session helpers (touch `next/headers` and the DB).
 * Edge-safe token primitives live in lib/auth/session.ts and are re-exported.
 */

import { cookies } from "next/headers";
import { getOrg } from "./db/orgs";
import { getUserById } from "./db/users";
import type { OrganizationRow, UserRow } from "./db/types";
import {
  SESSION_COOKIE,
  MAX_AGE_SECONDS,
  createSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "./auth/session";

export { SESSION_COOKIE, createSessionToken, verifySessionToken };
export type { SessionClaims };

/** Server-only: read + verify the session cookie. */
export async function getSession(): Promise<SessionClaims | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export type SessionContext = { claims: SessionClaims; user: UserRow; org: OrganizationRow };

/** Server-only: full session context (user + org loaded from the DB), or null. */
export async function getSessionContext(): Promise<SessionContext | null> {
  const claims = await getSession();
  if (!claims) return null;
  const [user, org] = await Promise.all([getUserById(claims.userId), getOrg(claims.orgId)]);
  if (!user || !org || user.orgId !== org.id) return null;
  return { claims, user, org };
}

export async function setSessionCookie(claims: SessionClaims): Promise<void> {
  const token = await createSessionToken(claims);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

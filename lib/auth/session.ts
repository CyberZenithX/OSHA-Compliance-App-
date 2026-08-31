/**
 * Edge-safe session token primitives — jose only, no `next/headers`, no DB.
 * proxy.ts imports from here so the edge bundle stays clean.
 */

import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "mercury_session";
export const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export type SessionClaims = { userId: string; orgId: string };

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set.");
  return new TextEncoder().encode(value);
}

export async function createSessionToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({ org: claims.orgId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
}

export async function verifySessionToken(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.sub !== "string" || typeof payload.org !== "string") return null;
    return { userId: payload.sub, orgId: payload.org };
  } catch {
    return null;
  }
}

/**
 * Password hashing via Node's built-in scrypt. No external dependency.
 * Format stored in users.password_hash:  scrypt$<saltHex>$<hashHex>
 *
 * This is deliberately minimal (demo-grade). It is a real one-way hash with a
 * per-user salt, but there is no pepper, no rate limiting, and no account
 * lockout — see the plan's "explicitly skipped" list.
 */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(password, salt, expected.length || KEYLEN);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

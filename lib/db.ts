/**
 * Runtime Postgres client (Neon).
 *
 * Uses the POOLED connection string — required behind Neon's PgBouncer, which
 * also means prepared statements must be disabled. Scripts that need a direct
 * connection (schema push, seed) build their own client from DATABASE_URL.
 *
 * A single client is cached across hot reloads in dev so we don't exhaust the
 * connection pool.
 */

import postgres from "postgres";

const connectionString =
  process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL_POOLED (or DATABASE_URL) is not set.");
}

const globalForDb = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

export const sql =
  globalForDb.__sql ??
  postgres(connectionString, {
    prepare: false,
    idle_timeout: 20,
    max: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__sql = sql;
}

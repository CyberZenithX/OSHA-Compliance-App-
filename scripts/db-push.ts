/**
 * Applies schema.sql to the database at DATABASE_URL (direct/unpooled).
 * Idempotent — schema.sql uses `create table if not exists`.
 *
 * Run: npm run db:push
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import postgres from "postgres";

const here = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(here, "..", "schema.sql");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Run with:  node --env-file=.env.local ...");
  process.exit(1);
}

const sql = postgres(url, { prepare: false, max: 1 });

async function main() {
  const schema = readFileSync(schemaPath, "utf8");
  console.log(`Applying ${schemaPath} ...`);
  await sql.unsafe(schema);
  console.log("Schema applied.");
  await sql.end();
}

main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});

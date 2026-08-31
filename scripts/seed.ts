/**
 * Seeds org-level demo data only: one organization, three members, a plan with
 * invoices, and notification channels. NO worksites, readings, or compliance
 * events — those are created live by picking real locations in the app.
 *
 * Safe to re-run: it deletes and recreates the demo org by a fixed marker email.
 *
 * Run: npm run db:seed
 */

import postgres from "postgres";
// @ts-expect-error Node's built-in type-stripping runner requires the explicit .ts extension.
import { hashPassword } from "../lib/auth/password.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Run with:  node --env-file=.env.local ...");
  process.exit(1);
}

const sql = postgres(url, { prepare: false, max: 1 });

const DEMO_OWNER_EMAIL = "demo@mercury.app";
const DEMO_PASSWORD = "demo1234";

/** First day of the month, `n` whole months before the current month (UTC). */
function monthStart(n: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n, 1));
}

/** Last day of the month, `n` whole months before the current month (UTC). */
function monthEnd(n: number): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n + 1, 0));
}

async function main() {
  console.log("Seeding demo organization ...");

  // Idempotency: drop any prior demo org (cascades to its users/invoices/etc.)
  await sql`
    delete from organizations where id in (
      select org_id from users where lower(email) = lower(${DEMO_OWNER_EMAIL})
    )`;

  const renews = new Date();
  renews.setDate(renews.getDate() + 21);

  const [org] = await sql<{ id: string }[]>`
    insert into organizations (name, plan, plan_seats, plan_renews_at)
    values ('Sierra Grading & Concrete', 'pro', 12, ${renews})
    returning id`;

  const ownerHash = hashPassword(DEMO_PASSWORD);
  const memberHash = hashPassword(DEMO_PASSWORD);

  await sql`
    insert into users (org_id, email, password_hash, name, role) values
    (${org.id}, ${DEMO_OWNER_EMAIL}, ${ownerHash}, 'Dana Ortiz', 'owner'),
    (${org.id}, 'marcus@mercury.app', ${memberHash}, 'Marcus Reyes', 'supervisor'),
    (${org.id}, 'priya@mercury.app', ${memberHash}, 'Priya Shah', 'viewer')`;

  await sql`
    insert into notification_channels (org_id, kind, target, enabled) values
    (${org.id}, 'email', 'alerts@sierragrading.example', true),
    (${org.id}, 'sms', '+1 (559) 555-0142', false)`;

  for (let i = 1; i <= 6; i++) {
    const start = monthStart(i);
    const end = monthEnd(i);
    const num = `INV-${start.getUTCFullYear()}${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
    await sql`
      insert into invoices (org_id, number, amount_cents, status, period_start, period_end)
      values (${org.id}, ${num}, 24900, 'paid', ${start}, ${end})`;
  }

  console.log(`Done.\n  Org:      Sierra Grading & Concrete (${org.id})\n  Login:    ${DEMO_OWNER_EMAIL} / ${DEMO_PASSWORD}`);
  await sql.end();
}

main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});

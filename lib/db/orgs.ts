import { sql } from "../db";
import { iso, isoOrNull } from "./map";
import type { InvoiceRow, NotificationChannelRow, OrganizationRow, OrgPlan } from "./types";

type RawOrg = {
  id: string;
  name: string;
  plan: OrgPlan;
  plan_seats: number;
  plan_renews_at: unknown;
  logo_url: string | null;
  created_at: unknown;
};

function mapOrg(row: RawOrg): OrganizationRow {
  return {
    id: row.id,
    name: row.name,
    plan: row.plan,
    planSeats: row.plan_seats,
    planRenewsAt: isoOrNull(row.plan_renews_at),
    logoUrl: row.logo_url,
    createdAt: iso(row.created_at),
  };
}

export async function getOrg(orgId: string): Promise<OrganizationRow | null> {
  const rows = await sql<RawOrg[]>`select * from organizations where id = ${orgId}`;
  return rows[0] ? mapOrg(rows[0]) : null;
}

export async function createOrg(input: {
  name: string;
  plan?: OrgPlan;
  planSeats?: number;
  planRenewsAt?: string | null;
}): Promise<OrganizationRow> {
  const rows = await sql<RawOrg[]>`
    insert into organizations (name, plan, plan_seats, plan_renews_at)
    values (
      ${input.name},
      ${input.plan ?? "trial"},
      ${input.planSeats ?? 3},
      ${input.planRenewsAt ?? null}
    )
    returning *`;
  return mapOrg(rows[0]);
}

export async function updateOrg(
  orgId: string,
  patch: Partial<{ name: string; logoUrl: string | null; plan: OrgPlan }>,
): Promise<OrganizationRow | null> {
  const rows = await sql<RawOrg[]>`
    update organizations set
      name = ${patch.name ?? sql`name`},
      logo_url = ${patch.logoUrl === undefined ? sql`logo_url` : patch.logoUrl},
      plan = ${patch.plan ?? sql`plan`}
    where id = ${orgId}
    returning *`;
  return rows[0] ? mapOrg(rows[0]) : null;
}

type RawInvoice = {
  id: string;
  org_id: string;
  number: string;
  amount_cents: number;
  status: InvoiceRow["status"];
  period_start: unknown;
  period_end: unknown;
  created_at: unknown;
};

export async function listInvoices(orgId: string): Promise<InvoiceRow[]> {
  const rows = await sql<RawInvoice[]>`
    select * from invoices where org_id = ${orgId} order by period_start desc`;
  return rows.map((r) => ({
    id: r.id,
    orgId: r.org_id,
    number: r.number,
    amountCents: r.amount_cents,
    status: r.status,
    periodStart: iso(r.period_start).slice(0, 10),
    periodEnd: iso(r.period_end).slice(0, 10),
    createdAt: iso(r.created_at),
  }));
}

type RawChannel = {
  id: string;
  org_id: string;
  kind: NotificationChannelRow["kind"];
  target: string;
  enabled: boolean;
  created_at: unknown;
};

export async function listNotificationChannels(orgId: string): Promise<NotificationChannelRow[]> {
  const rows = await sql<RawChannel[]>`
    select * from notification_channels where org_id = ${orgId} order by created_at asc`;
  return rows.map((r) => ({
    id: r.id,
    orgId: r.org_id,
    kind: r.kind,
    target: r.target,
    enabled: r.enabled,
    createdAt: iso(r.created_at),
  }));
}

export async function setNotificationChannelEnabled(
  orgId: string,
  channelId: string,
  enabled: boolean,
): Promise<void> {
  await sql`
    update notification_channels set enabled = ${enabled}
    where id = ${channelId} and org_id = ${orgId}`;
}

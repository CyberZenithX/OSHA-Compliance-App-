import { sql } from "../db";
import { iso, numOrNull } from "./map";
import type { ComplianceEventRow } from "./types";
import type { ComplianceEvent } from "../types";

type RawEvent = {
  id: string;
  worksite_id: string;
  type: string;
  title: string;
  details: string;
  temperature_f: number | null;
  humidity: number | null;
  regulation: string | null;
  created_at: unknown;
};

function mapEvent(row: RawEvent): ComplianceEventRow {
  return {
    id: row.id,
    worksiteId: row.worksite_id,
    type: row.type,
    title: row.title,
    details: row.details,
    temperatureF: numOrNull(row.temperature_f),
    humidity: numOrNull(row.humidity),
    regulation: row.regulation,
    createdAt: iso(row.created_at),
  };
}

/** The app-facing ComplianceEvent shape (used by ActivityTimeline, CSV export). */
export function toComplianceEvent(row: ComplianceEventRow & { worksiteName?: string }): ComplianceEvent {
  return {
    id: row.id,
    timestamp: row.createdAt,
    type: row.type as ComplianceEvent["type"],
    title: row.title,
    details: row.details,
    temperatureF: row.temperatureF,
    humidity: row.humidity,
    regulation: row.regulation ?? undefined,
  };
}

export type EventInput = {
  type: string;
  title: string;
  details?: string;
  temperatureF?: number | null;
  humidity?: number | null;
  regulation?: string | null;
};

export async function insertEvent(worksiteId: string, input: EventInput): Promise<ComplianceEventRow> {
  const rows = await sql<RawEvent[]>`
    insert into compliance_events (worksite_id, type, title, details, temperature_f, humidity, regulation)
    values (${worksiteId}, ${input.type}, ${input.title}, ${input.details ?? ""},
            ${input.temperatureF ?? null}, ${input.humidity ?? null}, ${input.regulation ?? null})
    returning *`;
  return mapEvent(rows[0]);
}

export async function listEventsForWorksite(worksiteId: string, limit = 200): Promise<ComplianceEventRow[]> {
  const rows = await sql<RawEvent[]>`
    select * from compliance_events where worksite_id = ${worksiteId}
    order by created_at desc limit ${limit}`;
  return rows.map(mapEvent);
}

export type OrgEventRow = ComplianceEventRow & { worksiteName: string };

export async function listEventsForOrg(orgId: string, limit = 200): Promise<OrgEventRow[]> {
  const rows = await sql<(RawEvent & { worksite_name: string })[]>`
    select e.*, w.name as worksite_name
    from compliance_events e
    join worksites w on w.id = e.worksite_id
    where w.org_id = ${orgId}
    order by e.created_at desc
    limit ${limit}`;
  return rows.map((r) => ({ ...mapEvent(r), worksiteName: r.worksite_name }));
}

export async function getMostRecentEventSignature(worksiteId: string): Promise<string | null> {
  const rows = await sql<{ type: string; regulation: string | null }[]>`
    select type, regulation from compliance_events
    where worksite_id = ${worksiteId} and type in ('ALERT_TRIGGERED','STATUS_CLEARED')
    order by created_at desc limit 1`;
  if (!rows[0]) return null;
  return `${rows[0].type}|${rows[0].regulation ?? ""}`;
}

export async function countEventsForOrgSince(orgId: string, sinceDays: number): Promise<number> {
  const rows = await sql<{ count: string }[]>`
    select count(*)::text as count
    from compliance_events e join worksites w on w.id = e.worksite_id
    where w.org_id = ${orgId}
      and e.created_at >= now() - (${sinceDays} || ' days')::interval`;
  return Number(rows[0]?.count ?? 0);
}

import { sql } from "../db";
import { iso, numOrNull } from "./map";
import type { ReadingRow } from "./types";
import type { EnvironmentalConditions } from "../types";

type RawReading = {
  id: string;
  worksite_id: string;
  temperature_f: number | null;
  relative_humidity: number | null;
  heat_index_f: number | null;
  wet_bulb_f: number | null;
  apparent_temperature_f: number | null;
  source: "fortyguard" | "demo";
  observed_at: unknown;
  fetched_at: unknown;
};

function mapReading(row: RawReading): ReadingRow {
  return {
    id: row.id,
    worksiteId: row.worksite_id,
    temperatureF: numOrNull(row.temperature_f),
    relativeHumidity: numOrNull(row.relative_humidity),
    heatIndexF: numOrNull(row.heat_index_f),
    wetBulbF: numOrNull(row.wet_bulb_f),
    apparentTemperatureF: numOrNull(row.apparent_temperature_f),
    source: row.source,
    observedAt: iso(row.observed_at),
    fetchedAt: iso(row.fetched_at),
  };
}

/** Maps a stored reading back to the app's normalized EnvironmentalConditions shape. */
export function readingToConditions(row: ReadingRow): EnvironmentalConditions {
  return {
    temperatureF: row.temperatureF,
    relativeHumidity: row.relativeHumidity,
    heatIndexF: row.heatIndexF,
    apparentTemperatureF: row.apparentTemperatureF,
    wetBulbTemperatureF: row.wetBulbF,
    observedAt: row.observedAt,
    source: row.source,
  };
}

export async function getLatestReading(worksiteId: string): Promise<ReadingRow | null> {
  const rows = await sql<RawReading[]>`
    select * from readings where worksite_id = ${worksiteId}
    order by observed_at desc limit 1`;
  return rows[0] ? mapReading(rows[0]) : null;
}

export async function listReadings(worksiteId: string, sinceDays: number): Promise<ReadingRow[]> {
  const rows = await sql<RawReading[]>`
    select * from readings
    where worksite_id = ${worksiteId}
      and observed_at >= now() - (${sinceDays} || ' days')::interval
    order by observed_at asc`;
  return rows.map(mapReading);
}

export async function countReadingsForOrgSince(orgId: string, sinceDays: number): Promise<number> {
  const rows = await sql<{ count: string }[]>`
    select count(*)::text as count
    from readings r join worksites w on w.id = r.worksite_id
    where w.org_id = ${orgId}
      and r.fetched_at >= now() - (${sinceDays} || ' days')::interval`;
  return Number(rows[0]?.count ?? 0);
}

/** Latest reading per worksite for the org, keyed by worksite id. */
export async function latestReadingByWorksite(orgId: string): Promise<Record<string, ReadingRow>> {
  const rows = await sql<RawReading[]>`
    select distinct on (r.worksite_id) r.*
    from readings r
    join worksites w on w.id = r.worksite_id
    where w.org_id = ${orgId}
    order by r.worksite_id, r.observed_at desc`;
  const out: Record<string, ReadingRow> = {};
  for (const row of rows) out[row.worksite_id] = mapReading(row);
  return out;
}

export async function insertReading(
  worksiteId: string,
  conditions: EnvironmentalConditions,
): Promise<ReadingRow> {
  const rows = await sql<RawReading[]>`
    insert into readings
      (worksite_id, temperature_f, relative_humidity, heat_index_f, wet_bulb_f, apparent_temperature_f, source, observed_at)
    values
      (${worksiteId}, ${conditions.temperatureF}, ${conditions.relativeHumidity}, ${conditions.heatIndexF},
       ${conditions.wetBulbTemperatureF ?? null}, ${conditions.apparentTemperatureF ?? null},
       ${conditions.source}, ${conditions.observedAt})
    returning *`;
  return mapReading(rows[0]);
}

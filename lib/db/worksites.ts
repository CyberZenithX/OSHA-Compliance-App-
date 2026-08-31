import { sql } from "../db";
import { boolOrNull, iso } from "./map";
import type { WorksiteRow } from "./types";
import type { Industry, Workplace } from "../types";

type RawWorksite = {
  id: string;
  org_id: string;
  name: string;
  latitude: number;
  longitude: number;
  workplace: Workplace;
  industry: Industry;
  heat_restrictive_clothing: boolean | null;
  high_radiant_heat_area: boolean | null;
  created_at: unknown;
};

function mapWorksite(row: RawWorksite): WorksiteRow {
  return {
    id: row.id,
    orgId: row.org_id,
    name: row.name,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    workplace: row.workplace,
    industry: row.industry,
    heatRestrictiveClothing: boolOrNull(row.heat_restrictive_clothing),
    highRadiantHeatArea: boolOrNull(row.high_radiant_heat_area),
    createdAt: iso(row.created_at),
  };
}

export async function listWorksites(orgId: string): Promise<WorksiteRow[]> {
  const rows = await sql<RawWorksite[]>`
    select * from worksites where org_id = ${orgId} order by created_at asc`;
  return rows.map(mapWorksite);
}

export async function getWorksite(orgId: string, id: string): Promise<WorksiteRow | null> {
  const rows = await sql<RawWorksite[]>`
    select * from worksites where id = ${id} and org_id = ${orgId}`;
  return rows[0] ? mapWorksite(rows[0]) : null;
}

export type WorksiteInput = {
  name: string;
  latitude: number;
  longitude: number;
  workplace: Workplace;
  industry: Industry;
  heatRestrictiveClothing: boolean | null;
  highRadiantHeatArea: boolean | null;
};

export async function createWorksite(orgId: string, input: WorksiteInput): Promise<WorksiteRow> {
  const rows = await sql<RawWorksite[]>`
    insert into worksites
      (org_id, name, latitude, longitude, workplace, industry, heat_restrictive_clothing, high_radiant_heat_area)
    values
      (${orgId}, ${input.name}, ${input.latitude}, ${input.longitude}, ${input.workplace}, ${input.industry},
       ${input.heatRestrictiveClothing}, ${input.highRadiantHeatArea})
    returning *`;
  return mapWorksite(rows[0]);
}

export async function updateWorksite(
  orgId: string,
  id: string,
  input: Partial<WorksiteInput>,
): Promise<WorksiteRow | null> {
  const rows = await sql<RawWorksite[]>`
    update worksites set
      name = ${input.name ?? sql`name`},
      latitude = ${input.latitude ?? sql`latitude`},
      longitude = ${input.longitude ?? sql`longitude`},
      workplace = ${input.workplace ?? sql`workplace`},
      industry = ${input.industry ?? sql`industry`},
      heat_restrictive_clothing = ${
        input.heatRestrictiveClothing === undefined ? sql`heat_restrictive_clothing` : input.heatRestrictiveClothing
      },
      high_radiant_heat_area = ${
        input.highRadiantHeatArea === undefined ? sql`high_radiant_heat_area` : input.highRadiantHeatArea
      }
    where id = ${id} and org_id = ${orgId}
    returning *`;
  return rows[0] ? mapWorksite(rows[0]) : null;
}

export async function deleteWorksite(orgId: string, id: string): Promise<boolean> {
  const rows = await sql`delete from worksites where id = ${id} and org_id = ${orgId} returning id`;
  return rows.length > 0;
}

export async function countWorksites(orgId: string): Promise<number> {
  const rows = await sql<{ count: string }[]>`
    select count(*)::text as count from worksites where org_id = ${orgId}`;
  return Number(rows[0]?.count ?? 0);
}

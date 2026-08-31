import { NextResponse } from "next/server";
import { requireSession, badRequest } from "@/lib/api-auth";
import { createWorksite, listWorksites } from "@/lib/db/worksites";
import { isWithinServiceArea } from "@/lib/service-area";
import type { Industry, Workplace } from "@/lib/types";

export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const worksites = await listWorksites(auth.orgId);
  return NextResponse.json({ worksites });
}

export async function POST(req: Request) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid request body.");
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const latitude = Number(b.latitude);
  const longitude = Number(b.longitude);
  const workplace = b.workplace === "indoor" ? "indoor" : "outdoor";
  const industry = b.industry === "agriculture" ? "agriculture" : "construction";

  if (!name) return badRequest("Worksite name is required.");
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return badRequest("A valid location is required.");
  if (!isWithinServiceArea(latitude, longitude)) {
    return badRequest("Location is outside the California service area.");
  }

  const worksite = await createWorksite(auth.orgId, {
    name,
    latitude,
    longitude,
    workplace: workplace as Workplace,
    industry: industry as Industry,
    heatRestrictiveClothing: typeof b.heatRestrictiveClothing === "boolean" ? b.heatRestrictiveClothing : null,
    highRadiantHeatArea: typeof b.highRadiantHeatArea === "boolean" ? b.highRadiantHeatArea : null,
  });

  return NextResponse.json({ worksite }, { status: 201 });
}

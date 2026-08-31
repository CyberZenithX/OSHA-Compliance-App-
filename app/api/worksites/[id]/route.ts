import { NextResponse } from "next/server";
import { requireSession, badRequest, notFound } from "@/lib/api-auth";
import { deleteWorksite, getWorksite, updateWorksite } from "@/lib/db/worksites";
import { isWithinServiceArea } from "@/lib/service-area";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  const worksite = await getWorksite(auth.orgId, id);
  if (!worksite) return notFound("Worksite not found.");
  return NextResponse.json({ worksite });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid request body.");
  }
  const b = (body ?? {}) as Record<string, unknown>;

  const patch: Parameters<typeof updateWorksite>[2] = {};
  if (typeof b.name === "string") patch.name = b.name.trim();
  if (b.latitude !== undefined) patch.latitude = Number(b.latitude);
  if (b.longitude !== undefined) patch.longitude = Number(b.longitude);
  if (b.workplace === "indoor" || b.workplace === "outdoor") patch.workplace = b.workplace;
  if (b.industry === "construction" || b.industry === "agriculture") patch.industry = b.industry;
  if ("heatRestrictiveClothing" in b)
    patch.heatRestrictiveClothing = typeof b.heatRestrictiveClothing === "boolean" ? b.heatRestrictiveClothing : null;
  if ("highRadiantHeatArea" in b)
    patch.highRadiantHeatArea = typeof b.highRadiantHeatArea === "boolean" ? b.highRadiantHeatArea : null;

  if (
    patch.latitude !== undefined &&
    patch.longitude !== undefined &&
    !isWithinServiceArea(patch.latitude, patch.longitude)
  ) {
    return badRequest("Location is outside the California service area.");
  }

  const worksite = await updateWorksite(auth.orgId, id, patch);
  if (!worksite) return notFound("Worksite not found.");
  return NextResponse.json({ worksite });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  const ok = await deleteWorksite(auth.orgId, id);
  if (!ok) return notFound("Worksite not found.");
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { requireSession, notFound } from "@/lib/api-auth";
import { getWorksite } from "@/lib/db/worksites";
import { listReadings } from "@/lib/db/readings";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;

  const worksite = await getWorksite(auth.orgId, id);
  if (!worksite) return notFound("Worksite not found.");

  const daysParam = Number(new URL(req.url).searchParams.get("days"));
  const days = Number.isFinite(daysParam) && daysParam > 0 ? Math.min(daysParam, 90) : 7;

  const readings = await listReadings(id, days);
  return NextResponse.json({ readings });
}

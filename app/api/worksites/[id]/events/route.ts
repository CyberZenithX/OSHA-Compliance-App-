import { NextResponse } from "next/server";
import { requireSession, badRequest, notFound } from "@/lib/api-auth";
import { getWorksite } from "@/lib/db/worksites";
import { insertEvent, listEventsForWorksite, toComplianceEvent } from "@/lib/db/events";

const ALLOWED_TYPES = new Set([
  "ACTION_ACKNOWLEDGED",
  "ACTION_COMPLETED",
  "ALERT_TRIGGERED",
  "CONDITION_CHECK",
  "STATUS_CLEARED",
]);

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;

  const worksite = await getWorksite(auth.orgId, id);
  if (!worksite) return notFound("Worksite not found.");

  const rows = await listEventsForWorksite(id);
  return NextResponse.json({ events: rows.map(toComplianceEvent) });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;

  const worksite = await getWorksite(auth.orgId, id);
  if (!worksite) return notFound("Worksite not found.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid request body.");
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const type = typeof b.type === "string" ? b.type : "";
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!ALLOWED_TYPES.has(type) || !title) return badRequest("A valid event type and title are required.");

  const row = await insertEvent(id, {
    type,
    title,
    details: typeof b.details === "string" ? b.details : "",
    temperatureF: typeof b.temperatureF === "number" ? b.temperatureF : null,
    humidity: typeof b.humidity === "number" ? b.humidity : null,
    regulation: typeof b.regulation === "string" ? b.regulation : null,
  });

  return NextResponse.json({ event: toComplianceEvent(row) }, { status: 201 });
}

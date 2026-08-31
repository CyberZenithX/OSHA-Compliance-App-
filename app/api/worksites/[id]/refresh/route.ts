import { NextResponse } from "next/server";
import { requireSession, notFound } from "@/lib/api-auth";
import { getWorksite } from "@/lib/db/worksites";
import { getLatestReading, insertReading, readingToConditions } from "@/lib/db/readings";
import { recordReadingEvents } from "@/lib/compliance-service";
import { fetchCurrentConditions } from "@/lib/fortyguard";
import type { EnvironmentalResult } from "@/lib/types";

// FortyGuard's submit-then-poll runs two tasks (heatmap + env_params), each
// polled up to FORTYGUARD_POLL_TIMEOUT_MS (90s default). Give the route room
// for both. Requires a hosting plan that allows this (Vercel Pro/Fluid = 300s;
// Hobby caps at 60s — lower FORTYGUARD_POLL_TIMEOUT_MS there).
export const maxDuration = 300;

// Serve a stored reading rather than re-hitting FortyGuard when it is younger
// than this. FortyGuard data is hourly, so a few-minutes-stale reading is
// equivalent — and this makes many tabs / worksites cheap to poll.
const READING_CACHE_MS = Number(process.env.READING_CACHE_MS) || 15 * 60 * 1000;

type RefreshBody = EnvironmentalResult & { cached: boolean };

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;

  const worksite = await getWorksite(auth.orgId, id);
  if (!worksite) return notFound("Worksite not found.");

  const latest = await getLatestReading(id);
  if (latest && Date.now() - new Date(latest.fetchedAt).getTime() < READING_CACHE_MS) {
    return NextResponse.json<RefreshBody>({ ok: true, data: readingToConditions(latest), cached: true });
  }

  const result = await fetchCurrentConditions(worksite.latitude, worksite.longitude);
  if (!result.ok) {
    // Do not store a failure; the client keeps showing the last good reading.
    return NextResponse.json<RefreshBody>({ ok: false, error: result.error, cached: false }, { status: 200 });
  }

  const reading = await insertReading(id, result.data);
  await recordReadingEvents(worksite, readingToConditions(reading));

  return NextResponse.json<RefreshBody>({ ok: true, data: readingToConditions(reading), cached: false });
}

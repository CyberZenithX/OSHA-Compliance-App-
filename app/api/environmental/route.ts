import { NextRequest, NextResponse } from "next/server";
import { fetchCurrentConditions } from "@/lib/fortyguard";
import type { EnvironmentalResult } from "@/lib/types";

// FortyGuard's submit-then-poll pattern can take a while; give the route
// room beyond the platform default. On plans that cap function duration
// below this, lower POLL_MAX_ATTEMPTS in lib/fortyguard.ts to match.
export const maxDuration = 60;

export async function POST(req: NextRequest): Promise<NextResponse<EnvironmentalResult>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "MALFORMED_RESPONSE", message: "Invalid request body." } },
      { status: 400 },
    );
  }

  const { latitude, longitude } = (body ?? {}) as { latitude?: unknown; longitude?: unknown };

  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_LOCATION", message: "latitude and longitude must be numbers." } },
      { status: 400 },
    );
  }

  const result = await fetchCurrentConditions(latitude, longitude);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

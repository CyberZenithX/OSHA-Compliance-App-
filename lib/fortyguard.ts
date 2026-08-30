/**
 * FortyGuard Temperature API service.
 *
 * All FortyGuard-specific request/response shapes live in this file only —
 * components and API routes only ever see `EnvironmentalResult`.
 *
 * FortyGuard's async pattern (per FortyGuard Enterprise API docs):
 *   1. POST an analysis endpoint -> { data: { activity_id } }
 *   2. GET /v1/status/{activity_id} repeatedly until status is
 *      "Completed" (parse data.result) or "Failed" (stop, no credits charged).
 *   3. A 404 immediately after submission is expected ("temporarily
 *      unavailable post-submission") and should be retried, not treated
 *      as a hard failure.
 *
 * Two endpoints are combined to build one EnvironmentalConditions reading,
 * because FortyGuard splits "raw temperature" from "derived comfort
 * indices" across them:
 *
 *   - POST /v1/heatmap    -> tile-level air/dry-bulb temperature (°C) for a
 *                            small polygon around the worksite pin. This is
 *                            the ONLY value used for the Cal/OSHA outdoor
 *                            legal threshold (never heat index).
 *   - POST /v1/env_params -> takes that temperature as a required reference
 *                            input and returns humidity / heat index /
 *                            apparent temperature. These are supplemental
 *                            for outdoor display and are the metric used by
 *                            the indoor §3396 rule where applicable.
 *
 * Input date_time is sent in UTC. FortyGuard's docs specify output
 * timezone metadata but do not state the expected input timezone; UTC is
 * used as the documented, unambiguous choice. If FortyGuard expects local
 * time at the coordinate instead, adjust `currentHourUTC()` below — this is
 * the only place that decision is made.
 */

import type { EnvironmentalConditions, EnvironmentalError, EnvironmentalResult } from "./types";

const BASE_URL = process.env.FORTYGUARD_BASE_URL?.replace(/\/+$/, "") || "https://api.fortyguard.com/v1";
const HTTP_TIMEOUT_MS = 15_000;
const POLL_INTERVAL_MS = 2_000;
const POLL_MAX_ATTEMPTS = 12; // ~24s budget per task, ~48s worst case for both tasks

// Rough California bounding box. FortyGuard only serves US locations; this
// also matches the product's CA-only scope and avoids spending API credits
// on out-of-range pins.
const CA_BOUNDS = { minLat: 32.0, maxLat: 42.5, minLon: -125.0, maxLon: -113.8 };

class FortyGuardError extends Error {
  code: EnvironmentalError["code"];
  constructor(code: EnvironmentalError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

type FGEnvelope<T> = {
  error: boolean;
  status_code: number;
  message: string;
  data: T;
};

type FGSubmitData = { activity_id: string };

type FGStatusData = {
  activity_id: string;
  status: string;
  result?: unknown;
};

type HeatmapResult = {
  map_data?: {
    features?: unknown[];
  };
  stats_data?: {
    Temperature_stats?: {
      Minimum?: number;
      Maximum?: number;
      Mean?: number;
      Standard_deviation?: number;
    };
    temperature_mean?: number;
    mean?: number;
    Temperature?: number;
  };
};

type EnvParamsLocation = {
  lat: number;
  lon: number;
  temperature?: number;
  parameters?: Record<string, Array<number | null>>;
};

type EnvParamsResult = {
  locations?: EnvParamsLocation[];
};

export function isWithinServiceArea(lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  return (
    lat >= CA_BOUNDS.minLat &&
    lat <= CA_BOUNDS.maxLat &&
    lon >= CA_BOUNDS.minLon &&
    lon <= CA_BOUNDS.maxLon
  );
}

function currentHourUTC(): { date: string; time: string } {
  const now = new Date();
  const iso = now.toISOString(); // e.g. 2026-08-30T14:37:00.000Z
  const date = iso.slice(0, 10);
  const hour = iso.slice(11, 13);
  return { date, time: `${hour}:00` };
}

/** Small closed polygon (~130m box) around a point, for a "current temperature at this pin" heatmap request. */
function pointPolygon(lat: number, lon: number) {
  const d = 0.0006;
  const ring = [
    [lon - d, lat - d],
    [lon + d, lat - d],
    [lon + d, lat + d],
    [lon - d, lat + d],
    [lon - d, lat - d],
  ];
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {},
        geometry: { type: "Polygon" as const, coordinates: [ring] },
      },
    ],
  };
}

function celsiusToFahrenheit(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}

function apiKey(): string {
  const key = process.env.FORTYGUARD_API_KEY;
  if (!key) throw new FortyGuardError("MISSING_API_KEY", "FORTYGUARD_API_KEY is not configured.");
  return key;
}

async function fgFetch(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
  try {
    return await fetch(`${BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { ...init.headers, "api-key": apiKey() },
    });
  } catch (err) {
    if (err instanceof FortyGuardError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new FortyGuardError("UPSTREAM_TIMEOUT", `Request to ${path} timed out.`);
    }
    throw new FortyGuardError("UPSTREAM_ERROR", `Network error calling ${path}.`);
  } finally {
    clearTimeout(timer);
  }
}

async function submitTask(path: string, body: unknown): Promise<string> {
  const res = await fgFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.status === 401 || res.status === 403) {
    throw new FortyGuardError("MISSING_API_KEY", `FortyGuard rejected the API key (${res.status}).`);
  }
  if (res.status === 429) {
    throw new FortyGuardError("RATE_LIMITED", "FortyGuard rate limit exceeded.");
  }
  if (res.status === 400 || res.status === 422) {
    throw new FortyGuardError("MALFORMED_RESPONSE", `FortyGuard rejected the request payload (${res.status}).`);
  }
  if (!res.ok) {
    throw new FortyGuardError("UPSTREAM_ERROR", `FortyGuard submit failed with status ${res.status}.`);
  }

  let json: FGEnvelope<FGSubmitData>;
  try {
    json = await res.json();
  } catch {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard submit response was not valid JSON.");
  }

  const activityId = json?.data?.activity_id;
  if (!activityId) {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard submit response missing activity_id.");
  }
  return activityId;
}

async function pollTask(activityId: string): Promise<unknown> {
  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    const res = await fgFetch(`/status/${activityId}`, { method: "GET" });

    if (res.status === 404) {
      // Expected immediately after submission per FortyGuard docs; keep polling.
      await sleep(POLL_INTERVAL_MS);
      continue;
    }
    if (res.status === 429) {
      await sleep(POLL_INTERVAL_MS * (attempt + 1)); // backoff
      continue;
    }
    if (res.status === 500) {
      throw new FortyGuardError("UPSTREAM_ERROR", "FortyGuard reported a server-side processing error.");
    }
    if (!res.ok) {
      throw new FortyGuardError("UPSTREAM_ERROR", `FortyGuard status check failed with status ${res.status}.`);
    }

    let json: FGEnvelope<FGStatusData>;
    try {
      json = await res.json();
    } catch {
      throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard status response was not valid JSON.");
    }

    const status = (json?.data?.status || "").toLowerCase();
    if (status === "completed" || status === "succeeded") {
      return json.data.result;
    }
    if (status === "failed" || status === "error") {
      throw new FortyGuardError("UPSTREAM_FAILED_TASK", `FortyGuard task ${activityId} failed.`);
    }
    // "processing" (or anything else in-flight) — keep polling.
    await sleep(POLL_INTERVAL_MS);
  }
  throw new FortyGuardError("UPSTREAM_TIMEOUT", `FortyGuard task ${activityId} did not complete in time.`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractHeatmapMeanTemperature(result: HeatmapResult | undefined): number | null {
  const stats = result?.stats_data;
  const candidates = [
    stats?.Temperature_stats?.Mean,
    stats?.temperature_mean,
    stats?.mean,
    stats?.Temperature,
    stats?.Temperature_stats?.Maximum,
  ];

  const value = candidates.find((candidate) => typeof candidate === "number" && Number.isFinite(candidate));
  return typeof value === "number" ? value : null;
}

async function getAirTemperatureC(lat: number, lon: number): Promise<number> {
  const { date, time } = currentHourUTC();
  const activityId = await submitTask("/heatmap", {
    polygon_aoi: pointPolygon(lat, lon),
    date_time: { start_date: date, start_time: time, filter_type: 1 },
    granularity: 60,
    analytic_type: "tcm",
  });
  const result = (await pollTask(activityId)) as HeatmapResult;

  if ((result?.map_data?.features?.length ?? 0) === 0) {
    throw new FortyGuardError(
      "MALFORMED_RESPONSE",
      "FortyGuard returned no temperature data for this location. Try a different point or wait for the service to return a valid reading.",
    );
  }

  const mean = extractHeatmapMeanTemperature(result);
  if (mean === null) {
    throw new FortyGuardError(
      "MALFORMED_RESPONSE",
      "FortyGuard heatmap response is missing a valid temperature mean.",
    );
  }
  return mean;
}

async function getEnvParams(
  lat: number,
  lon: number,
  temperatureC: number,
): Promise<{ humidity: number | null; heatIndexC: number | null; apparentC: number | null }> {
  const { date, time } = currentHourUTC();
  const activityId = await submitTask("/env_params", {
    latitude: lat,
    longitude: lon,
    temperature: temperatureC,
    date_time: { start_date: date, start_time: time, filter_type: 1 },
    analysis: ["heat_index_celsius", "apparent_temperature_celsius", "relative_humidity_percent"],
  });
  const result = (await pollTask(activityId)) as EnvParamsResult;
  const loc = result?.locations?.[0];
  const params = loc?.parameters || {};

  const first = (key: string): number | null => {
    const arr = params[key];
    const v = Array.isArray(arr) ? arr[0] : undefined;
    return typeof v === "number" ? v : null;
  };

  return {
    humidity: first("relative_humidity_percent"),
    heatIndexC: first("heat_index_celsius"),
    apparentC: first("apparent_temperature_celsius"),
  };
}

/**
 * Fetches and normalizes current conditions for a worksite location.
 * Never throws — failures come back as `{ ok: false, error }` so callers
 * can render a DATA_UNAVAILABLE state instead of crashing.
 */
export async function fetchCurrentConditions(lat: number, lon: number): Promise<EnvironmentalResult> {
  if (!isWithinServiceArea(lat, lon)) {
    return {
      ok: false,
      error: { code: "INVALID_LOCATION", message: "Location is outside FortyGuard's supported California service area." },
    };
  }

  try {
    const tempC = await getAirTemperatureC(lat, lon);
    const { humidity, heatIndexC, apparentC } = await getEnvParams(lat, lon, tempC);

    const conditions: EnvironmentalConditions = {
      temperatureF: celsiusToFahrenheit(tempC),
      relativeHumidity: humidity !== null ? Math.round(humidity) : null,
      heatIndexF: heatIndexC !== null ? celsiusToFahrenheit(heatIndexC) : null,
      apparentTemperatureF: apparentC !== null ? celsiusToFahrenheit(apparentC) : null,
      wetBulbTemperatureF: null,
      observedAt: new Date().toISOString(),
      source: "fortyguard",
    };
    return { ok: true, data: conditions };
  } catch (err) {
    if (err instanceof FortyGuardError) {
      return { ok: false, error: { code: err.code, message: err.message } };
    }
    return { ok: false, error: { code: "UNKNOWN", message: "Unexpected error fetching conditions." } };
  }
}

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
 *                            wet-bulb temperature. These are supplemental
 *                            for outdoor display and are the metric used by
 *                            the indoor §3396 rule where applicable.
 *
 * FortyGuard interprets date_time as local time at the queried AOI, confirmed
 * via support 2026-08-31; do not convert to UTC. The current service area is
 * California, so local hours use the America/Los_Angeles IANA timezone — and
 * that's a fact rather than an approximation, because isWithinServiceArea()
 * admits only real California territory (see lib/california-boundary.ts).
 * Every part of California observes Pacific time with no internal split, so
 * once the admitted set is exactly California, the hardcoded zone is correct
 * by construction; it does not need to vary per AOI.
 */

import type { EnvironmentalConditions, EnvironmentalError, EnvironmentalResult } from "./types";
// @ts-expect-error Node's built-in type-stripping test runner requires the explicit .ts extension.
import { CALIFORNIA_RINGS } from "./california-boundary.ts";

const BASE_URL = process.env.FORTYGUARD_BASE_URL?.replace(/\/+$/, "") || "https://api.fortyguard.com/v1";
const HTTP_TIMEOUT_MS = 15_000;
const POLL_INTERVAL_MS = 2_000;
const POLL_TIMEOUT_MS = 40_000;
const HEATMAP_AOI_SIDE_METERS = 1_000;
const METERS_PER_DEGREE_LATITUDE = 111_320;
const MIN_PLAUSIBLE_CELSIUS = -100;
const MAX_PLAUSIBLE_CELSIUS = 100;
const VALUE_CONSISTENCY_TOLERANCE_C = 0.05;
const LOCATION_TOLERANCE_DEGREES = 0.000_01;
export const ENVIRONMENTAL_ANALYSES = [
  "heat_index_celsius",
  "relative_humidity_percent",
  "wet_bulb_temperature_celsius",
] as const;

// Cheap pre-check, evaluated before the ring test below. Values are the exact
// min/max lat/lon spanned by CALIFORNIA_RINGS (lib/california-boundary.ts) —
// not hand-typed, so it can never be looser than the polygon it guards. Its
// only job is to reject obviously-distant coordinates without walking all
// ~600 ring vertices.
const CA_BBOX = { minLat: 32.534156, maxLat: 42.009518, minLon: -124.409591, maxLon: -114.134427 };
const AOI_TIME_ZONE = "America/Los_Angeles";

export class FortyGuardError extends Error {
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

export type FGDateTime = Readonly<{
  start_date: string;
  start_time: string;
  filter_type: 1;
}>;

type HeatmapTemperatureStats = {
  Minimum?: unknown;
  Maximum?: unknown;
  Mean?: unknown;
  Standard_deviation?: unknown;
  minimum?: unknown;
  maximum?: unknown;
  mean?: unknown;
  standard_deviation?: unknown;
};

type HeatmapFeature = {
  properties?: {
    average_temperature?: unknown;
    min_temperature?: unknown;
    max_temperature?: unknown;
  };
};

type HeatmapResult = {
  map_data?: {
    type?: unknown;
    features?: unknown;
  };
  stats_data?: {
    n_cells?: unknown;
    Temperature_stats?: HeatmapTemperatureStats;
    temperature_stats?: HeatmapTemperatureStats;
  };
};

type EnvParamsLocation = {
  lat: number;
  lon: number;
  temperature?: number;
  parameters?: Record<string, Array<number | null>>;
};

type EnvParamsResult = {
  metadata?: {
    timezone?: unknown;
    timezone_offset_hours?: unknown;
    time_range?: { count?: unknown };
    timestamps?: unknown;
  };
  locations?: EnvParamsLocation[];
};

export type HeatmapTemperature = {
  temperatureC: number;
  source: "documented-stats" | "map-data";
  cellCount: number;
  minimumC: number | null;
  maximumC: number | null;
};

/**
 * Even-odd ray casting against one closed ring. `ring` points are `[lon, lat]`
 * (GeoJSON order, matching CALIFORNIA_RINGS); `lon`/`lat` args are plain
 * numbers in that same order, which is the reverse of this function's own
 * (lat, lon) caller-facing convention below — do not swap accidentally.
 *
 * A point that lands exactly on a boundary edge may resolve either way; that
 * ambiguity is accepted here because this is a service-area gate, not a
 * survey boundary. No border tolerance/buffer is applied — containment is
 * exact. A buffer's only legitimate purpose would be absorbing coastal GPS
 * drift, and a uniform buffer would also re-admit a strip of Arizona across
 * the Colorado River, undoing the reason this polygon replaced CA_BOUNDS.
 */
function pointInRing(lon: number, lat: number, ring: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crossesLatitude = yi > lat !== yj > lat;
    if (crossesLatitude && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function isWithinServiceArea(lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  if (lat < CA_BBOX.minLat || lat > CA_BBOX.maxLat || lon < CA_BBOX.minLon || lon > CA_BBOX.maxLon) {
    return false;
  }
  // Twelve rings (mainland + eleven offshore islands, Channel Islands
  // included), none with interior holes — any containing ring is sufficient.
  return CALIFORNIA_RINGS.some((ring) => pointInRing(lon, lat, ring));
}

let aoiHourFormatter: Intl.DateTimeFormat | null = null;

/**
 * Builds (once) the AOI-local formatter, refusing to run on a runtime that
 * cannot honour the IANA zone. A build without full ICU timezone data either
 * throws on construction or silently resolves the zone to UTC; the silent case
 * would put a seven-hour error into a compliance determination with no visible
 * symptom, so it is checked explicitly rather than trusted.
 */
function getAoiHourFormatter(): Intl.DateTimeFormat {
  if (aoiHourFormatter) return aoiHourFormatter;

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: AOI_TIME_ZONE,
      calendar: "iso8601",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    throw new FortyGuardError(
      "UNKNOWN",
      `This runtime rejected the ${AOI_TIME_ZONE} timezone; it needs a Node build with full ICU timezone data.`,
    );
  }

  const resolved = formatter.resolvedOptions().timeZone;
  if (resolved !== AOI_TIME_ZONE) {
    throw new FortyGuardError(
      "UNKNOWN",
      `This runtime silently resolved ${AOI_TIME_ZONE} to ${resolved}; it needs a Node build with full ICU timezone data.`,
    );
  }

  aoiHourFormatter = formatter;
  return formatter;
}

// FortyGuard interprets date_time as local time at the queried AOI, confirmed via support 2026-08-31 — do not convert to UTC.
export function currentHourAtAoi(now = new Date()): FGDateTime {
  const parts = getAoiHourFormatter().formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string => {
    const value = parts.find((item) => item.type === type)?.value;
    if (!value) {
      throw new FortyGuardError("UNKNOWN", `Unable to format FortyGuard AOI-local ${type}.`);
    }
    return value;
  };

  return Object.freeze({
    start_date: `${part("year")}-${part("month")}-${part("day")}`,
    start_time: `${part("hour")}:00`,
    filter_type: 1,
  });
}

/** Closed, metre-derived square that reliably contains multiple 100m heatmap cells. */
export function pointPolygon(lat: number, lon: number, sideMeters = HEATMAP_AOI_SIDE_METERS) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(sideMeters) || sideMeters <= 0) {
    throw new FortyGuardError("INVALID_LOCATION", "Heatmap AOI requires finite coordinates and a positive side length.");
  }
  const halfSideMeters = sideMeters / 2;
  const latitudeDelta = halfSideMeters / METERS_PER_DEGREE_LATITUDE;
  const longitudeScale = METERS_PER_DEGREE_LATITUDE * Math.cos((lat * Math.PI) / 180);
  if (!Number.isFinite(longitudeScale) || longitudeScale <= 0) {
    throw new FortyGuardError("INVALID_LOCATION", "Heatmap AOI longitude scale is invalid.");
  }
  const longitudeDelta = halfSideMeters / longitudeScale;
  const ring = [
    [lon - longitudeDelta, lat - latitudeDelta],
    [lon + longitudeDelta, lat - latitudeDelta],
    [lon + longitudeDelta, lat + latitudeDelta],
    [lon - longitudeDelta, lat + latitudeDelta],
    [lon - longitudeDelta, lat - latitudeDelta],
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
  return (c * 9) / 5 + 32;
}

function requireCelsius(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value === -999 ||
    value < MIN_PLAUSIBLE_CELSIUS ||
    value > MAX_PLAUSIBLE_CELSIUS
  ) {
    throw new FortyGuardError("MALFORMED_RESPONSE", `FortyGuard returned an invalid Celsius value at ${path}.`);
  }
  return value;
}

function hasOwn(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

export function buildHeatmapRequest(lat: number, lon: number, dateTime: FGDateTime) {
  return {
    polygon_aoi: pointPolygon(lat, lon),
    date_time: dateTime,
    granularity: 100,
    analytic_type: "tcm" as const,
  };
}

export function buildEnvironmentalRequest(
  lat: number,
  lon: number,
  temperatureC: number,
  dateTime: FGDateTime,
) {
  requireCelsius(temperatureC, "environmental request temperature");
  return {
    latitude: lat,
    longitude: lon,
    temperature: temperatureC,
    date_time: dateTime,
    analysis: [...ENVIRONMENTAL_ANALYSES],
  };
}

export function extractHeatmapTemperature(result: unknown, analyticType: "tcm" = "tcm"): HeatmapTemperature {
  const heatmap = result as HeatmapResult;
  const mapData = heatmap?.map_data;
  const statsData = heatmap?.stats_data;

  if (mapData?.type !== "FeatureCollection" || !Array.isArray(mapData.features) || !statsData || typeof statsData !== "object") {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard heatmap result is not a valid FeatureCollection with stats_data.");
  }

  const features = mapData.features as HeatmapFeature[];
  if (statsData.n_cells !== undefined) {
    if (!Number.isInteger(statsData.n_cells) || (statsData.n_cells as number) < 0) {
      throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard heatmap n_cells is invalid.");
    }
    if (statsData.n_cells !== features.length) {
      throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard heatmap n_cells does not match its feature count.");
    }
  }
  if (features.length === 0) {
    throw new FortyGuardError("UPSTREAM_NO_DATA", "FortyGuard heatmap completed without any temperature cells.");
  }

  const allFeaturesHaveAverage = features.every(
    (feature) => feature?.properties && hasOwn(feature.properties, "average_temperature"),
  );
  const mapTemperatures = allFeaturesHaveAverage
    ? features.map((feature, index) => {
        const properties = feature.properties!;
        const average = requireCelsius(
          properties.average_temperature,
          `map_data.features[${index}].properties.average_temperature`,
        );
        if (properties.min_temperature !== undefined) {
          const minimum = requireCelsius(
            properties.min_temperature,
            `map_data.features[${index}].properties.min_temperature`,
          );
          if (average < minimum - VALUE_CONSISTENCY_TOLERANCE_C) {
            throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard heatmap cell average is below its minimum.");
          }
        }
        if (properties.max_temperature !== undefined) {
          const maximum = requireCelsius(
            properties.max_temperature,
            `map_data.features[${index}].properties.max_temperature`,
          );
          if (average > maximum + VALUE_CONSISTENCY_TOLERANCE_C) {
            throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard heatmap cell average is above its maximum.");
          }
        }
        return average;
      })
    : null;

  const documentedStats = statsData.Temperature_stats;
  if (documentedStats && hasOwn(documentedStats, "Mean")) {
    const temperatureC = requireCelsius(documentedStats.Mean, "stats_data.Temperature_stats.Mean");
    if (mapTemperatures) {
      const localMean = mapTemperatures.reduce((sum, value) => sum + value, 0) / mapTemperatures.length;
      if (Math.abs(localMean - temperatureC) > VALUE_CONSISTENCY_TOLERANCE_C) {
        throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard documented mean is inconsistent with its map cells.");
      }
    }
    return {
      temperatureC,
      source: "documented-stats",
      cellCount: features.length,
      minimumC: mapTemperatures ? Math.min(...mapTemperatures) : null,
      maximumC: mapTemperatures ? Math.max(...mapTemperatures) : null,
    };
  }

  if (analyticType !== "tcm" || !mapTemperatures) {
    throw new FortyGuardError(
      "MALFORMED_RESPONSE",
      "FortyGuard heatmap did not provide the documented mean or complete tcm average_temperature cells.",
    );
  }

  const minimumC = Math.min(...mapTemperatures);
  const maximumC = Math.max(...mapTemperatures);
  const temperatureC = mapTemperatures.reduce((sum, value) => sum + value, 0) / mapTemperatures.length;
  const liveStats = statsData.temperature_stats;
  if (liveStats && hasOwn(liveStats, "mean")) {
    const liveMean = requireCelsius(liveStats.mean, "stats_data.temperature_stats.mean");
    if (Math.abs(liveMean - temperatureC) > VALUE_CONSISTENCY_TOLERANCE_C) {
      throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard live mean is inconsistent with its map cells.");
    }
  }

  return { temperatureC, source: "map-data", cellCount: features.length, minimumC, maximumC };
}

export function parseEnvironmentalResult(
  result: unknown,
  expected: { lat: number; lon: number; temperatureC: number; dateTime: FGDateTime },
): { humidity: number; heatIndexC: number; wetBulbC: number; observedAt: string } {
  const environmental = result as EnvParamsResult;
  const metadata = environmental?.metadata;
  const locations = environmental?.locations;
  if (!metadata || !Array.isArray(locations) || locations.length === 0) {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental result is missing metadata or locations.");
  }

  if (typeof metadata.timezone !== "string" || typeof metadata.timezone_offset_hours !== "number") {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental timezone metadata is invalid.");
  }
  if (!Array.isArray(metadata.timestamps) || metadata.timestamps.length !== 1 || typeof metadata.timestamps[0] !== "string") {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental timestamps do not match a single-hour request.");
  }
  const expectedTimestampPrefix = `${expected.dateTime.start_date}T${expected.dateTime.start_time}:00`;
  if (!metadata.timestamps[0].startsWith(expectedTimestampPrefix) || metadata.time_range?.count !== 1) {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental time metadata does not match the request.");
  }

  const location = locations[0];
  if (
    typeof location?.lat !== "number" ||
    typeof location?.lon !== "number" ||
    Math.abs(location.lat - expected.lat) > LOCATION_TOLERANCE_DEGREES ||
    Math.abs(location.lon - expected.lon) > LOCATION_TOLERANCE_DEGREES
  ) {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental result coordinates do not match the worksite.");
  }
  const returnedTemperature = requireCelsius(location.temperature, "locations[0].temperature");
  if (Math.abs(returnedTemperature - expected.temperatureC) > VALUE_CONSISTENCY_TOLERANCE_C) {
    throw new FortyGuardError("MALFORMED_RESPONSE", "FortyGuard environmental reference temperature does not match the request.");
  }

  const parameters = location.parameters;
  const requiredParameter = (name: (typeof ENVIRONMENTAL_ANALYSES)[number], minimum: number, maximum: number): number => {
    const values = parameters?.[name];
    const value = Array.isArray(values) ? values[0] : undefined;
    if (typeof value !== "number" || !Number.isFinite(value) || value === -999 || value < minimum || value > maximum) {
      throw new FortyGuardError("UPSTREAM_NO_DATA", `FortyGuard environmental parameter ${name} is unavailable or invalid.`);
    }
    return value;
  };

  return {
    heatIndexC: requiredParameter("heat_index_celsius", MIN_PLAUSIBLE_CELSIUS, MAX_PLAUSIBLE_CELSIUS),
    humidity: requiredParameter("relative_humidity_percent", 0, 100),
    wetBulbC: requiredParameter("wet_bulb_temperature_celsius", MIN_PLAUSIBLE_CELSIUS, MAX_PLAUSIBLE_CELSIUS),
    observedAt: metadata.timestamps[0],
  };
}

function apiKey(): string {
  const key = process.env.FORTYGUARD_API_KEY?.trim();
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
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let attempt = 0;
  while (Date.now() < deadline) {
    attempt += 1;
    const res = await fgFetch(`/status/${activityId}`, { method: "GET" });

    if (res.status === 404) {
      // Expected immediately after submission per FortyGuard docs; keep polling.
      await sleepWithinDeadline(POLL_INTERVAL_MS, deadline);
      continue;
    }
    if (res.status === 429) {
      await sleepWithinDeadline(Math.min(POLL_INTERVAL_MS * attempt, 10_000), deadline);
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
      throw new FortyGuardError("UPSTREAM_FAILED_TASK", "FortyGuard task failed during processing.");
    }
    // "processing" (or anything else in-flight) — keep polling.
    await sleepWithinDeadline(POLL_INTERVAL_MS, deadline);
  }
  throw new FortyGuardError("UPSTREAM_TIMEOUT", "FortyGuard task did not complete in time.");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sleepWithinDeadline(ms: number, deadline: number): Promise<void> {
  const remaining = deadline - Date.now();
  if (remaining > 0) await sleep(Math.min(ms, remaining));
}

async function getAirTemperatureC(lat: number, lon: number, dateTime: FGDateTime): Promise<number> {
  const activityId = await submitTask("/heatmap", buildHeatmapRequest(lat, lon, dateTime));
  const result = await pollTask(activityId);
  return extractHeatmapTemperature(result, "tcm").temperatureC;
}

async function getEnvParams(
  lat: number,
  lon: number,
  temperatureC: number,
  dateTime: FGDateTime,
): Promise<{ humidity: number; heatIndexC: number; wetBulbC: number; observedAt: string }> {
  const activityId = await submitTask("/env_params", buildEnvironmentalRequest(lat, lon, temperatureC, dateTime));
  const result = await pollTask(activityId);
  return parseEnvironmentalResult(result, { lat, lon, temperatureC, dateTime });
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
    const dateTime = currentHourAtAoi();
    const tempC = await getAirTemperatureC(lat, lon, dateTime);
    const { humidity, heatIndexC, wetBulbC, observedAt } = await getEnvParams(lat, lon, tempC, dateTime);

    const conditions: EnvironmentalConditions = {
      temperatureF: celsiusToFahrenheit(tempC),
      relativeHumidity: humidity,
      heatIndexF: celsiusToFahrenheit(heatIndexC),
      apparentTemperatureF: null,
      wetBulbTemperatureF: celsiusToFahrenheit(wetBulbC),
      observedAt,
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

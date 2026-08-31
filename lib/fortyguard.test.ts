import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Node's built-in type-stripping test runner requires the explicit .ts extension.
import { buildEnvironmentalRequest, buildHeatmapRequest, currentHourAtAoi, extractHeatmapTemperature, FortyGuardError, isWithinServiceArea, parseEnvironmentalResult } from "./fortyguard.ts";

const riverside = { lat: 33.9806, lon: -117.3755 };
const dateTime = currentHourAtAoi(new Date("2026-08-31T03:34:00.000Z"));

function mapFeature(averageTemperature: unknown, minimum = averageTemperature, maximum = averageTemperature) {
  return {
    id: "cell",
    type: "Feature",
    properties: {
      tile_id: 1,
      average_temperature: averageTemperature,
      min_temperature: minimum,
      max_temperature: maximum,
    },
    geometry: {
      type: "Polygon",
      coordinates: [[
        [-117.38, 33.97],
        [-117.37, 33.97],
        [-117.37, 33.98],
        [-117.38, 33.98],
        [-117.38, 33.97],
      ]],
    },
  };
}

function heatmapResult(features: ReturnType<typeof mapFeature>[], statsData: Record<string, unknown>) {
  return {
    map_data: { type: "FeatureCollection", features },
    stats_data: statsData,
  };
}

function isFortyGuardError(error: unknown, code: FortyGuardError["code"]): boolean {
  return error instanceof FortyGuardError && error.code === code;
}

test("currentHourAtAoi formats DST-aware California wall time", () => {
  // Mid-summer: PDT is UTC-7.
  assert.deepEqual(currentHourAtAoi(new Date("2026-08-31T12:34:00.000Z")), {
    start_date: "2026-08-31",
    start_time: "05:00",
    filter_type: 1,
  });
  // Mid-winter: PST is UTC-8. A hardcoded offset would get one of these wrong.
  assert.deepEqual(currentHourAtAoi(new Date("2026-01-15T12:34:00.000Z")), {
    start_date: "2026-01-15",
    start_time: "04:00",
    filter_type: 1,
  });
});

test("currentHourAtAoi follows the spring-forward transition", () => {
  // 2026-03-08: California skips 02:00 local, jumping 01:59 PST to 03:00 PDT.
  // The hour must change by two across a one-minute step in real time.
  assert.deepEqual(currentHourAtAoi(new Date("2026-03-08T09:59:00.000Z")), {
    start_date: "2026-03-08",
    start_time: "01:00",
    filter_type: 1,
  });
  assert.deepEqual(currentHourAtAoi(new Date("2026-03-08T10:00:00.000Z")), {
    start_date: "2026-03-08",
    start_time: "03:00",
    filter_type: 1,
  });
});

test("currentHourAtAoi follows the fall-back transition", () => {
  // 2026-11-01: 01:00 local occurs twice, once on PDT and again on PST. Both
  // instants are a legitimate 01:00 wall clock, which is what FortyGuard wants.
  assert.deepEqual(currentHourAtAoi(new Date("2026-11-01T08:30:00.000Z")), {
    start_date: "2026-11-01",
    start_time: "01:00",
    filter_type: 1,
  });
  assert.deepEqual(currentHourAtAoi(new Date("2026-11-01T09:30:00.000Z")), {
    start_date: "2026-11-01",
    start_time: "01:00",
    filter_type: 1,
  });
  // The hour after the repeat resumes on PST (UTC-8).
  assert.deepEqual(currentHourAtAoi(new Date("2026-11-01T10:30:00.000Z")), {
    start_date: "2026-11-01",
    start_time: "02:00",
    filter_type: 1,
  });
});

test("currentHourAtAoi takes start_date from the AOI, never from UTC", () => {
  // Late evening in California is already the next day in UTC. Reading the
  // date off the UTC timestamp would send tomorrow's date with tonight's hour.
  assert.deepEqual(currentHourAtAoi(new Date("2026-08-31T06:30:00.000Z")), {
    start_date: "2026-08-30",
    start_time: "23:00",
    filter_type: 1,
  });
  // The same rollover across a year boundary.
  assert.deepEqual(currentHourAtAoi(new Date("2026-01-01T07:30:00.000Z")), {
    start_date: "2025-12-31",
    start_time: "23:00",
    filter_type: 1,
  });
});

test("isWithinServiceArea gates every request before an AOI-local hour is built", () => {
  assert.equal(isWithinServiceArea(riverside.lat, riverside.lon), true);
  assert.equal(isWithinServiceArea(40.7128, -74.006), false); // New York
  assert.equal(isWithinServiceArea(Number.NaN, riverside.lon), false);
  // Known gap: a rectangle cannot trace the Colorado River, so this admits a
  // strip of western Arizona, which is America/Phoenix and skips DST. From
  // November to March the AOI-local hour is one behind there. See CA_BOUNDS.
  assert.equal(isWithinServiceArea(34.4839, -114.3225), true); // Lake Havasu City, AZ
});

test("buildHeatmapRequest creates a closed, metre-derived AOI safely below the plan limit", () => {
  const request = buildHeatmapRequest(riverside.lat, riverside.lon, dateTime);
  const ring = request.polygon_aoi.features[0].geometry.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  assert.equal(ring.length, 5);
  assert.equal(request.granularity, 100);
  assert.equal(request.analytic_type, "tcm");

  const northSouthMeters = (ring[2][1] - ring[1][1]) * 111_320;
  const eastWestMeters =
    (ring[1][0] - ring[0][0]) * 111_320 * Math.cos((riverside.lat * Math.PI) / 180);
  assert.ok(Math.abs(northSouthMeters - 1_000) < 1);
  assert.ok(Math.abs(eastWestMeters - 1_000) < 1);
  assert.ok((northSouthMeters * eastWestMeters) / 2_589_988 < 10);
});

test("extractHeatmapTemperature treats a zero-cell completion as explicit no-data", () => {
  assert.throws(
    () => extractHeatmapTemperature(heatmapResult([], { activity_id: "redacted", n_cells: 0 })),
    (error) => isFortyGuardError(error, "UPSTREAM_NO_DATA"),
  );
});

test("extractHeatmapTemperature prefers the documented statistics path", () => {
  const result = extractHeatmapTemperature(
    heatmapResult([mapFeature(27.25)], {
      n_cells: 1,
      Temperature_stats: { Minimum: 27.25, Maximum: 27.25, Mean: 27.25, Standard_deviation: 0 },
    }),
  );
  assert.equal(result.source, "documented-stats");
  assert.equal(result.temperatureC, 27.25);
});

test("extractHeatmapTemperature calculates the live map-data fallback without rounding", () => {
  const result = extractHeatmapTemperature(
    heatmapResult([mapFeature(27.1551), mapFeature(27.2071)], {
      temperature_stats: { minimum: 27.1551, maximum: 27.2071, mean: 27.1811, standard_deviation: 0.026 },
    }),
  );
  assert.equal(result.source, "map-data");
  assert.equal(result.minimumC, 27.1551);
  assert.equal(result.maximumC, 27.2071);
  assert.equal(result.temperatureC, (27.1551 + 27.2071) / 2);
});

test("extractHeatmapTemperature rejects invalid and legacy sentinel cell values", () => {
  for (const invalid of [null, Number.POSITIVE_INFINITY, -999, 101]) {
    assert.throws(
      () => extractHeatmapTemperature(heatmapResult([mapFeature(invalid)], {})),
      (error) => isFortyGuardError(error, "MALFORMED_RESPONSE"),
    );
  }
  assert.throws(
    () => extractHeatmapTemperature(
      heatmapResult([mapFeature(27)], { n_cells: 1, Temperature_stats: { Mean: -999 } }),
    ),
    (error) => isFortyGuardError(error, "MALFORMED_RESPONSE"),
  );
});

test("heatmap and environmental requests reuse the identical datetime object", () => {
  const heatmap = buildHeatmapRequest(riverside.lat, riverside.lon, dateTime);
  const environmental = buildEnvironmentalRequest(riverside.lat, riverside.lon, 27.16967777777778, dateTime);
  assert.ok(Object.isFrozen(dateTime));
  assert.strictEqual(heatmap.date_time, dateTime);
  assert.strictEqual(environmental.date_time, dateTime);
  assert.deepEqual(environmental.analysis, [
    "heat_index_celsius",
    "relative_humidity_percent",
    "wet_bulb_temperature_celsius",
  ]);
});

test("parseEnvironmentalResult reads and validates the three live response paths", () => {
  const parsed = parseEnvironmentalResult(
    {
      metadata: {
        timezone: "GMT-8",
        timezone_offset_hours: -8,
        time_range: { start: "2026-08-30T20:00:00-08:00", end: "2026-08-30T20:00:00-08:00", interval: "1h", count: 1 },
        timestamps: ["2026-08-30T20:00:00-08:00"],
      },
      locations: [{
        lat: riverside.lat,
        lon: riverside.lon,
        temperature: 27.16967777777778,
        parameters: {
          heat_index_celsius: [27.4],
          relative_humidity_percent: [48.4],
          wet_bulb_temperature_celsius: [20],
        },
      }],
    },
    { ...riverside, temperatureC: 27.16967777777778, dateTime },
  );

  assert.deepEqual(parsed, {
    heatIndexC: 27.4,
    humidity: 48.4,
    wetBulbC: 20,
    observedAt: "2026-08-30T20:00:00-08:00",
  });
});

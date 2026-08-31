import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

// @ts-expect-error Node's type-stripping runner requires the explicit .ts extension.
const { buildEnvironmentalRequest, currentHourAtAoi } = await import("../lib/fortyguard.ts");

const baseUrl = process.env.FORTYGUARD_BASE_URL?.replace(/\/+$/, "") || "https://api.fortyguard.com/v1";
const configuredApiKey = process.env.FORTYGUARD_API_KEY?.trim();
if (!configuredApiKey) throw new Error("FORTYGUARD_API_KEY is not configured.");
const apiKey: string = configuredApiKey;

const noonReading = {
  locationTemperatureC: 27.16805874999999,
  heatIndexC: 26.4,
  apparentTemperatureC: 34.2,
  relativeHumidityPercent: 28.8,
  wetBulbTemperatureC: 20.2,
};

// California is unequivocally on PDT (UTC-7) on this date, and 12:00 UTC is
// well away from either UTC or local midnight. The noon reading above was
// recorded by the preceding diagnostic run, so this execution creates only
// the new 05:00 Environmental Parameters task.
const fixedUtcInstant = new Date("2026-08-31T12:00:00.000Z");
const dateTime = currentHourAtAoi(fixedUtcInstant);
const request = buildEnvironmentalRequest(33.9806, -117.3755, 27.16805874999999, dateTime);

console.log("date_time sent:", JSON.stringify(request.date_time));

async function fortyFetch(path: string, init: RequestInit): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { ...init.headers, "api-key": apiKey },
  });
}

const submit = await fortyFetch("/env_params", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(request),
});
if (!submit.ok) throw new Error(`Environmental submission failed with HTTP ${submit.status}.`);

const submitData = (await submit.json()) as { data?: { activity_id?: string } };
const activityId = submitData.data?.activity_id;
if (!activityId) throw new Error("Environmental submission response did not contain an activity ID.");

for (let attempt = 1; attempt <= 35; attempt += 1) {
  const statusResponse = await fortyFetch(`/status/${activityId}`, { method: "GET" });
  const rawResponse = await statusResponse.text();
  if (!statusResponse.ok) throw new Error(`Environmental status check failed with HTTP ${statusResponse.status}.`);

  const statusPayload = JSON.parse(rawResponse) as {
    data?: {
      status?: string;
      result?: {
        metadata?: { timezone?: unknown; timezone_offset_hours?: unknown };
        locations?: Array<{ temperature?: unknown; parameters?: Record<string, unknown> }>;
      };
    };
  };
  const state = statusPayload.data?.status?.toLowerCase();
  if (state === "completed" || state === "succeeded") {
    console.log("raw completed response:");
    console.log(rawResponse);
    console.log("metadata.timezone:", statusPayload.data?.result?.metadata?.timezone);
    console.log("metadata.timezone_offset_hours:", statusPayload.data?.result?.metadata?.timezone_offset_hours);

    const location = statusPayload.data?.result?.locations?.[0];
    const first = (name: string): unknown => {
      const value = location?.parameters?.[name];
      return Array.isArray(value) ? value[0] : undefined;
    };
    const earlyMorningReading = {
      locationTemperatureC: location?.temperature,
      heatIndexC: first("heat_index_celsius"),
      apparentTemperatureC: first("apparent_temperature_celsius"),
      relativeHumidityPercent: first("relative_humidity_percent"),
      wetBulbTemperatureC: first("wet_bulb_temperature_celsius"),
    };
    console.log("returned 05:00 reading:", JSON.stringify(earlyMorningReading));
    console.log("noon reading:", JSON.stringify(noonReading));
    console.log(
      "05:00-minus-noon gaps:",
      JSON.stringify({
        locationTemperatureC: Number(earlyMorningReading.locationTemperatureC) - noonReading.locationTemperatureC,
        heatIndexC: Number(earlyMorningReading.heatIndexC) - noonReading.heatIndexC,
        apparentTemperatureC: Number(earlyMorningReading.apparentTemperatureC) - noonReading.apparentTemperatureC,
        relativeHumidityPercent: Number(earlyMorningReading.relativeHumidityPercent) - noonReading.relativeHumidityPercent,
        wetBulbTemperatureC: Number(earlyMorningReading.wetBulbTemperatureC) - noonReading.wetBulbTemperatureC,
      }),
    );
    break;
  }
  if (state === "failed" || state === "error") throw new Error(`Environmental task ended with state ${state}.`);
  if (attempt === 35) throw new Error("Environmental task did not complete in 70 seconds.");
  await new Promise((resolve) => setTimeout(resolve, 2_000));
}

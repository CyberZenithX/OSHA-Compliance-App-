import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

// @ts-expect-error Node's type-stripping runner requires the explicit .ts extension.
const { buildEnvironmentalRequest, currentHourAtAoi } = await import("../lib/fortyguard.ts");

const configuredApiKey = process.env.FORTYGUARD_API_KEY?.trim();
if (!configuredApiKey) throw new Error("FORTYGUARD_API_KEY is not configured.");
const baseUrl = process.env.FORTYGUARD_BASE_URL?.replace(/\/+$/, "") || "https://api.fortyguard.com/v1";

// This instant is exactly 05:00 PDT (America/Los_Angeles) on 2026-08-31.
const dateTime = currentHourAtAoi(new Date("2026-08-31T12:00:00.000Z"));
if (dateTime.start_date !== "2026-08-31" || dateTime.start_time !== "05:00") {
  throw new Error("The fixed validation instant did not format as the expected local wall-clock hour.");
}

const request = buildEnvironmentalRequest(33.9806, -117.3755, 27.16805874999999, dateTime);
const response = await fetch(`${baseUrl}/env_params`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "api-key": configuredApiKey },
  body: JSON.stringify(request),
});
if (!response.ok) throw new Error(`FortyGuard submission failed with HTTP ${response.status}.`);

const submission = (await response.json()) as { data?: { activity_id?: string } };
const activityId = submission.data?.activity_id;
if (!activityId) throw new Error("FortyGuard submission did not return an activity ID.");

for (let attempt = 1; attempt <= 35; attempt += 1) {
  const statusResponse = await fetch(`${baseUrl}/status/${activityId}`, {
    headers: { "api-key": configuredApiKey },
  });
  if (!statusResponse.ok) throw new Error(`FortyGuard status check failed with HTTP ${statusResponse.status}.`);
  const payload = (await statusResponse.json()) as {
    data?: {
      status?: string;
      result?: {
        locations?: Array<{ temperature?: number; parameters?: Record<string, number[]> }>;
      };
    };
  };
  const state = payload.data?.status?.toLowerCase();
  if (state === "completed" || state === "succeeded") {
    const location = payload.data?.result?.locations?.[0];
    const first = (name: string): number | null => {
      const values = location?.parameters?.[name];
      return Array.isArray(values) && typeof values[0] === "number" ? values[0] : null;
    };
    console.log(JSON.stringify({
      sentLocalWallClock: dateTime,
      expectedTypicalPattern: "Pre-dawn local hour: cooler apparent conditions and higher humidity than midday.",
      returnedTemperatureC: location?.temperature ?? null,
      returnedHeatIndexC: first("heat_index_celsius"),
    }));
    break;
  }
  if (state === "failed" || state === "error") throw new Error(`FortyGuard task ended with state ${state}.`);
  if (attempt === 35) throw new Error("FortyGuard task did not complete in 70 seconds.");
  await new Promise((resolve) => setTimeout(resolve, 2_000));
}

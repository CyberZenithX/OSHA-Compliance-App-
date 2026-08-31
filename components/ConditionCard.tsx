"use client";

import RefreshButton from "./RefreshButton";
import type { EnvironmentalConditions, EnvironmentalError, Worksite } from "@/lib/types";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

function staticMapUrl(lat: number, lon: number): string | null {
  if (!MAPBOX_TOKEN) return null;
  return `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-s+0f2a4a(${lon},${lat})/${lon},${lat},13,0/320x120@2x?access_token=${MAPBOX_TOKEN}`;
}

function minutesAgo(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
}

function displayNumber(value: number | null): string {
  return value === null ? "—" : String(Math.round(value));
}

type ConditionCardProps = {
  worksite: Worksite;
  conditions: EnvironmentalConditions | null;
  error: EnvironmentalError | null;
  loading: boolean;
  lastUpdated: Date | null;
  nextRefreshAt: Date | null;
  onRefresh: () => void;
  onRetry: () => void;
};

export default function ConditionCard({
  worksite,
  conditions,
  error,
  loading,
  lastUpdated,
  nextRefreshAt,
  onRefresh,
  onRetry,
}: ConditionCardProps) {
  const mapUrl = staticMapUrl(worksite.latitude, worksite.longitude);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">{worksite.name}</h1>
          <p className="text-sm text-muted">
            California · {worksite.workplace === "outdoor" ? "Outdoor" : "Indoor"} ·{" "}
            {worksite.industry === "construction" ? "Construction" : "Agriculture"}
          </p>
        </div>
        {mapUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mapUrl} alt="Worksite location preview" className="h-20 w-52 rounded-md border border-border object-cover" />
        )}
      </div>

      <div className="p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Current Conditions</h2>

        {conditions ? (
          <div className="mt-2 flex items-end gap-6">
            <div>
              <span className="text-5xl font-bold tabular-nums text-foreground">{displayNumber(conditions.temperatureF)}°F</span>
              {conditions.source === "demo" && (
                <span className="ml-2 rounded bg-status-warning px-1.5 py-0.5 align-middle text-xs font-bold text-white">
                  DEMO DATA
                </span>
              )}
            </div>
            <div className="flex flex-col gap-0.5 pb-1 text-sm text-muted">
              {conditions.relativeHumidity !== null && <span>{displayNumber(conditions.relativeHumidity)}% humidity</span>}
              {conditions.heatIndexF !== null && <span>Heat Index: {displayNumber(conditions.heatIndexF)}°F</span>}
            </div>
          </div>
        ) : loading ? (
          // A fetch is in flight and no reading exists yet (first load, or every
          // attempt so far has failed) — this is a wait, not an unavailability.
          <p className="mt-2 text-2xl font-semibold text-muted">Fetching temperature…</p>
        ) : (
          <p className="mt-2 text-2xl font-semibold text-status-unavailable">No current reading</p>
        )}

        {error && conditions && (
          <p className="mt-2 text-sm text-status-warning">
            Live refresh failed — showing last known reading, {lastUpdated ? minutesAgo(lastUpdated.toISOString()) : "?"}{" "}
            minutes ago.
          </p>
        )}

        {error && !conditions && (
          <div className="mt-3 rounded-md border border-status-unavailable-border bg-status-unavailable-bg p-3">
            <p className="text-sm font-semibold text-status-unavailable">DATA UNAVAILABLE</p>
            <p className="mt-1 text-sm text-status-unavailable">
              Current conditions could not be retrieved. No compliance determination has been made.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded-md bg-status-unavailable px-3 py-1.5 text-sm font-medium text-white"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mt-4">
          <RefreshButton onRefresh={onRefresh} loading={loading} lastUpdated={lastUpdated} nextRefreshAt={nextRefreshAt} />
        </div>
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/app/PageHeader";
import EmptyState from "@/components/app/EmptyState";
import TemperatureChart from "@/components/app/TemperatureChart";
import ActivityTimeline from "@/components/ActivityTimeline";
import { useWorksites } from "@/hooks/useWorksites";
import { apiGet } from "@/lib/api-client";
import type { ReadingRow } from "@/lib/db/types";
import type { ComplianceEvent } from "@/lib/types";

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 14, label: "Last 14 days" },
  { days: 30, label: "Last 30 days" },
];

export default function ReportsPage() {
  const { worksites, loading: worksitesLoading } = useWorksites();
  const [worksiteId, setWorksiteId] = useState<string>("");
  const [days, setDays] = useState(7);
  const [readings, setReadings] = useState<ReadingRow[]>([]);
  const [events, setEvents] = useState<ComplianceEvent[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!worksiteId && worksites.length > 0) setWorksiteId(worksites[0].id);
  }, [worksites, worksiteId]);

  const load = useCallback(async () => {
    if (!worksiteId) return;
    setLoading(true);
    try {
      const [r, e] = await Promise.all([
        apiGet<{ readings: ReadingRow[] }>(`/api/worksites/${worksiteId}/readings?days=${days}`),
        apiGet<{ events: ComplianceEvent[] }>(`/api/worksites/${worksiteId}/events`),
      ]);
      setReadings(r.readings);
      const since = Date.now() - days * 86400_000;
      setEvents(e.events.filter((ev) => new Date(ev.timestamp).getTime() >= since));
    } finally {
      setLoading(false);
    }
  }, [worksiteId, days]);

  useEffect(() => {
    load();
  }, [load]);

  const worksite = worksites.find((w) => w.id === worksiteId);

  const summary = useMemo(() => {
    const temps = readings.map((r) => r.temperatureF).filter((t): t is number => t !== null);
    const alerts = events.filter((e) => e.type === "ALERT_TRIGGERED").length;
    const completed = events.filter((e) => e.type === "ACTION_COMPLETED").length;
    return {
      count: readings.length,
      min: temps.length ? Math.min(...temps) : null,
      max: temps.length ? Math.max(...temps) : null,
      avg: temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null,
      alerts,
      completed,
    };
  }, [readings, events]);

  if (worksitesLoading) {
    return (
      <>
        <PageHeader title="Reports" />
        <p className="text-sm text-muted">Loading…</p>
      </>
    );
  }

  if (worksites.length === 0) {
    return (
      <>
        <PageHeader title="Reports" description="Printable compliance summaries per worksite." />
        <EmptyState
          title="No worksites to report on"
          body="Add a worksite and let it collect a few readings — a report becomes available as soon as there's data."
          cta={{ href: "/app/worksites/new", label: "Add worksite" }}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="A printable compliance summary for one worksite over a date range."
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background print:hidden"
          >
            Print / Save PDF
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2 print:hidden">
        <select
          value={worksiteId}
          onChange={(e) => setWorksiteId(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
        >
          {worksites.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
        >
          {RANGES.map((r) => (
            <option key={r.days} value={r.days}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <article className="rounded-xl border border-border bg-surface p-6 print:border-none print:p-0">
        <header className="border-b border-border pb-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Mercury — OSHA Heat Compliance report
          </p>
          <h2 className="mt-1 text-xl font-bold text-foreground">{worksite?.name}</h2>
          <p className="text-sm text-muted">
            {worksite?.workplace === "outdoor" ? "Outdoor" : "Indoor"} ·{" "}
            {worksite?.industry === "construction" ? "Construction" : "Agriculture"} · Last {days} days · Generated{" "}
            {new Date().toLocaleString()}
          </p>
        </header>

        {loading ? (
          <p className="mt-4 text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: "Readings", value: String(summary.count) },
                { label: "Avg temp", value: summary.avg === null ? "—" : `${Math.round(summary.avg)}°F` },
                {
                  label: "Range",
                  value:
                    summary.min === null ? "—" : `${Math.round(summary.min)}–${Math.round(summary.max as number)}°F`,
                },
                { label: "Alerts triggered", value: String(summary.alerts) },
                { label: "Actions completed", value: String(summary.completed) },
                { label: "Events logged", value: String(events.length) },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{s.label}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-foreground">{s.value}</p>
                </div>
              ))}
            </div>

            <h3 className="mb-2 mt-6 text-sm font-semibold text-foreground">Temperature trend</h3>
            <TemperatureChart readings={readings} />

            <h3 className="mb-2 mt-6 text-sm font-semibold text-foreground">Event log</h3>
            {events.length === 0 ? (
              <p className="text-sm text-muted">No events in this period.</p>
            ) : (
              <ActivityTimeline events={events} />
            )}

            <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-muted">
              Compliance guidance is based on the currently effective 8 CCR §§3395 and 3396. Temperature readings are
              model-based estimates from FortyGuard. This report is not a substitute for the employer&apos;s Heat Illness
              Prevention Plan.
            </p>
          </>
        )}
      </article>
    </>
  );
}

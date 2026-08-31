"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/app/PageHeader";
import StatCard from "@/components/app/StatCard";
import StatusBadge from "@/components/app/StatusBadge";
import EmptyState from "@/components/app/EmptyState";
import ActivityTimeline from "@/components/ActivityTimeline";
import { apiGet } from "@/lib/api-client";
import type { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await apiGet<DashboardData>("/api/dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [load]);

  const refreshAll = useCallback(async () => {
    if (!data) return;
    setRefreshing(true);
    await Promise.all(
      data.worksites.map((w) => fetch(`/api/worksites/${w.id}/refresh`, { method: "POST" }).catch(() => null)),
    );
    await load();
    setRefreshing(false);
  }, [data, load]);

  if (loading) {
    return (
      <>
        <PageHeader title="Dashboard" description="Live compliance status across your worksites." />
        <p className="text-sm text-muted">Loading…</p>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <p className="text-sm text-status-critical">Could not load the dashboard.</p>
      </>
    );
  }

  const hasWorksites = data.worksites.length > 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Live compliance status across your worksites."
        actions={
          hasWorksites ? (
            <>
              <button
                type="button"
                onClick={refreshAll}
                disabled={refreshing}
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background disabled:opacity-50"
              >
                {refreshing ? "Refreshing…" : "Refresh all"}
              </button>
              <Link
                href="/app/worksites/new"
                className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground"
              >
                Add worksite
              </Link>
            </>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Worksites" value={data.stats.worksiteCount} />
        <StatCard label="Monitored now" value={data.stats.monitored} hint="with a live reading" />
        <StatCard
          label="Active alerts"
          value={data.stats.activeAlerts}
          tone={data.stats.activeAlerts > 0 ? "critical" : "normal"}
        />
        <StatCard label="Events this week" value={data.stats.eventsThisWeek} />
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Worksites</h2>
        {hasWorksites ? (
          <ul className="flex flex-col gap-2">
            {data.worksites.map((w) => (
              <li key={w.id}>
                <Link
                  href={`/app/worksites/${w.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 hover:bg-background"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{w.name}</p>
                    <p className="text-xs text-muted">
                      {w.workplace === "outdoor" ? "Outdoor" : "Indoor"} ·{" "}
                      {w.industry === "construction" ? "Construction" : "Agriculture"}
                      {w.observedAt ? ` · updated ${new Date(w.observedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-lg font-bold tabular-nums text-foreground">
                      {w.temperatureF === null ? "—" : `${Math.round(w.temperatureF)}°F`}
                    </span>
                    <StatusBadge status={w.status} severity={w.severity} label={w.title} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No worksites yet"
            body="Add your first California worksite to start pulling live conditions and running the Cal/OSHA rules engine."
            cta={{ href: "/app/worksites/new", label: "Add worksite" }}
          />
        )}
      </section>

      <section className="mt-8 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Recent activity</h2>
          <Link href="/app/activity" className="text-sm font-medium text-brand underline">
            View all
          </Link>
        </div>
        <div className="mt-3">
          <ActivityTimeline events={data.recentEvents} />
        </div>
      </section>
    </>
  );
}

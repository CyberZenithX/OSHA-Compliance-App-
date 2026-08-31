"use client";

import { useMemo, useState } from "react";
import PageHeader from "@/components/app/PageHeader";
import ActivityTimeline from "@/components/ActivityTimeline";
import EmptyState from "@/components/app/EmptyState";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";
import { useWorksites } from "@/hooks/useWorksites";
import { downloadEventsCsv } from "@/lib/export-events";

const TYPE_LABELS: Record<string, string> = {
  ALL: "All event types",
  ALERT_TRIGGERED: "Alerts triggered",
  STATUS_CLEARED: "Returned to normal",
  ACTION_ACKNOWLEDGED: "Acknowledgements",
  ACTION_COMPLETED: "Actions completed",
  CONDITION_CHECK: "Condition checks",
};

export default function ActivityPage() {
  const { events, loading } = useComplianceEvents();
  const { worksites } = useWorksites();
  const [worksiteFilter, setWorksiteFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const filtered = useMemo(
    () =>
      events.filter((e) => {
        if (typeFilter !== "ALL" && e.type !== typeFilter) return false;
        if (worksiteFilter !== "ALL" && e.worksiteName !== worksiteFilter) return false;
        return true;
      }),
    [events, typeFilter, worksiteFilter],
  );

  return (
    <>
      <PageHeader
        title="Activity"
        description="Every timestamped compliance event across your worksites, newest first."
        actions={
          filtered.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => downloadEventsCsv(filtered, "all-worksites")}
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background print:hidden"
              >
                Print
              </button>
            </>
          ) : null
        }
      />

      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <select
          value={worksiteFilter}
          onChange={(e) => setWorksiteFilter(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
        >
          <option value="ALL">All worksites</option>
          {worksites.map((w) => (
            <option key={w.id} value={w.name}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5 print:border-none print:p-0">
        {loading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : events.length === 0 ? (
          <EmptyState
            title="No activity yet"
            body="Compliance events appear here as conditions are checked and supervisors log actions."
          />
        ) : (
          <ActivityTimeline events={filtered} />
        )}
      </div>
    </>
  );
}

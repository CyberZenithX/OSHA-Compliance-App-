"use client";

import { useEffect, useState } from "react";

type RefreshButtonProps = {
  onRefresh: () => void;
  loading: boolean;
  lastUpdated: Date | null;
  nextRefreshAt: Date | null;
};

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function RefreshButton({ onRefresh, loading, lastUpdated, nextRefreshAt }: RefreshButtonProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="text-sm text-muted">
        {lastUpdated ? (
          <>
            <div>Last updated: {formatClock(lastUpdated)}</div>
            {nextRefreshAt && !loading && <div>Next update in {formatCountdown(nextRefreshAt.getTime() - now)}</div>}
          </>
        ) : (
          "Not yet checked"
        )}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="min-h-11 shrink-0 rounded-md border border-border bg-surface px-4 py-1.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Refreshing…" : "Refresh now"}
      </button>
    </div>
  );
}

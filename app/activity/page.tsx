"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import ActivityTimeline from "@/components/ActivityTimeline";
import Disclaimer from "@/components/Disclaimer";
import { useWorksite } from "@/hooks/useWorksite";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";
import { downloadEventsCsv } from "@/lib/export-events";

export default function ActivityPage() {
  const router = useRouter();
  const { worksite, hydrated } = useWorksite();
  const { events } = useComplianceEvents();

  useEffect(() => {
    if (hydrated && !worksite) router.replace("/worksite");
  }, [hydrated, worksite, router]);

  if (!hydrated || !worksite) return null;

  return (
    <div className="flex flex-1 flex-col pb-16 sm:pb-0">
      <Nav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Activity</h1>
            <p className="mt-1 text-sm text-muted">Timestamped compliance events for {worksite.name}.</p>
          </div>
          {events.length > 0 && (
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => downloadEventsCsv(events, worksite.name)}
                className="min-h-11 rounded-md border border-border bg-surface px-4 py-1.5 text-sm font-medium text-foreground hover:bg-background"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-11 rounded-md border border-border bg-surface px-4 py-1.5 text-sm font-medium text-foreground hover:bg-background"
              >
                Print
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 rounded-xl border border-border bg-surface p-5 print:border-none print:p-0">
          <ActivityTimeline events={events} />
        </div>
      </main>
      <Disclaimer />
    </div>
  );
}

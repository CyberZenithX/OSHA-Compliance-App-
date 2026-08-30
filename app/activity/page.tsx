"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import ActivityTimeline from "@/components/ActivityTimeline";
import Disclaimer from "@/components/Disclaimer";
import { useWorksite } from "@/hooks/useWorksite";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";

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
        <h1 className="text-2xl font-bold text-foreground">Activity</h1>
        <p className="mt-1 text-sm text-muted">Timestamped compliance events for {worksite.name}.</p>

        <div className="mt-6 rounded-xl border border-border bg-surface p-5">
          <ActivityTimeline events={events} />
        </div>
      </main>
      <Disclaimer />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiSend } from "@/lib/api-client";
import type { ComplianceEvent, ComplianceEventType } from "@/lib/types";

export type TimelineEvent = ComplianceEvent & { worksiteName?: string };

type LogInput = {
  type: ComplianceEventType;
  title: string;
  details?: string;
  regulation?: string;
  temperatureF?: number | null;
  humidity?: number | null;
};

/**
 * Pass a worksiteId for that site's log (and to enable logEvent); omit it for
 * the org-wide feed used by the dashboard and Activity page.
 */
export function useComplianceEvents(worksiteId?: string) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const url = worksiteId ? `/api/worksites/${worksiteId}/events` : "/api/events";

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { events } = await apiGet<{ events: TimelineEvent[] }>(url);
      setEvents(events);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    reload();
    // Light polling so server-written events (CONDITION_CHECK, ALERT_TRIGGERED
    // from a reading) show up without a manual refresh.
    const interval = setInterval(reload, 60_000);
    return () => clearInterval(interval);
  }, [reload]);

  const logEvent = useCallback(
    async (input: LogInput) => {
      if (!worksiteId) return;
      try {
        const { event } = await apiSend<{ event: TimelineEvent }>(
          `/api/worksites/${worksiteId}/events`,
          "POST",
          input,
        );
        setEvents((prev) => [event, ...prev]);
      } catch {
        // best-effort; the reading-driven events still land server-side
      }
    },
    [worksiteId],
  );

  return { events, loading, reload, logEvent };
}

export type { ComplianceEventType };

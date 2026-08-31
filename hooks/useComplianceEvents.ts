"use client";

import { useCallback, useEffect, useState } from "react";
import { loadEvents, newId, saveEvents } from "@/lib/storage";
import type { ComplianceEvent, ComplianceEventType } from "@/lib/types";

const MAX_EVENTS = 200;

export function useComplianceEvents() {
  const [events, setEvents] = useState<ComplianceEvent[]>([]);

  useEffect(() => {
    setEvents(loadEvents());
  }, []);

  const logEvent = useCallback(
    (event: Omit<ComplianceEvent, "id" | "timestamp"> & { timestamp?: string }) => {
      setEvents((prev) => {
        const next: ComplianceEvent[] = [
          { ...event, id: newId(), timestamp: event.timestamp ?? new Date().toISOString() },
          ...prev,
        ].slice(0, MAX_EVENTS);
        saveEvents(next);
        return next;
      });
    },
    [],
  );

  return { events, logEvent };
}

export type { ComplianceEventType };

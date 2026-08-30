"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDemoScenario } from "@/lib/demo-scenarios";
import type { DemoScenarioId, EnvironmentalConditions, EnvironmentalError, Worksite } from "@/lib/types";

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export function useConditions(worksite: Worksite | null, demoScenarioId: DemoScenarioId | null) {
  const [conditions, setConditions] = useState<EnvironmentalConditions | null>(null);
  const [error, setError] = useState<EnvironmentalError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextRefreshAt, setNextRefreshAt] = useState<Date | null>(null);
  const fetchingRef = useRef(false);

  const refresh = useCallback(async () => {
    if (fetchingRef.current || !worksite) return;
    fetchingRef.current = true;
    setLoading(true);

    try {
      if (demoScenarioId) {
        const scenario = getDemoScenario(demoScenarioId);
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (scenario.conditions) {
          setConditions(scenario.conditions);
          setError(null);
        } else {
          setError({ code: "UPSTREAM_ERROR", message: "Demo scenario: data unavailable." });
        }
      } else {
        const res = await fetch("/api/environmental", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: worksite.latitude, longitude: worksite.longitude }),
        });
        const json = await res.json();
        if (json.ok) {
          setConditions(json.data as EnvironmentalConditions);
          setError(null);
        } else {
          // Keep the previous successful reading around (rendered as a
          // clearly labeled "last known reading") rather than clearing it.
          setError(json.error as EnvironmentalError);
        }
      }
    } catch {
      setError({ code: "UNKNOWN", message: "Could not reach the server." });
    } finally {
      setLastUpdated(new Date());
      setNextRefreshAt(new Date(Date.now() + REFRESH_INTERVAL_MS));
      setLoading(false);
      fetchingRef.current = false;
    }
  }, [worksite, demoScenarioId]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { conditions, error, lastUpdated, loading, refresh, nextRefreshAt };
}

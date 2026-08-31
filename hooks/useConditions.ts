"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDemoScenario } from "@/lib/demo-scenarios";
import type { DemoScenarioId, EnvironmentalConditions, EnvironmentalError } from "@/lib/types";

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const STALE_AFTER_MS = 4 * 60 * 1000; // refetch on focus if the reading is older than this
const DEMO_FETCH_DELAY_MS = 300;

type RefreshResponse =
  | { ok: true; data: EnvironmentalConditions; cached: boolean }
  | { ok: false; error: EnvironmentalError; cached: boolean };

export function useConditions(worksiteId: string | null, demoScenarioId: DemoScenarioId | null) {
  const [conditions, setConditions] = useState<EnvironmentalConditions | null>(null);
  const [error, setError] = useState<EnvironmentalError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextRefreshAt, setNextRefreshAt] = useState<Date | null>(null);

  const requestIdRef = useRef(0);
  const lastFetchAtRef = useRef(0);
  const inFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!worksiteId) return;
    // One request at a time. Guards against React StrictMode double-invokes,
    // fast-refresh remounts, and the interval firing on top of a slow poll.
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoading(true);

    try {
      if (demoScenarioId) {
        const scenario = getDemoScenario(demoScenarioId);
        await new Promise((r) => setTimeout(r, DEMO_FETCH_DELAY_MS));
        if (requestIdRef.current !== requestId) return;
        if (scenario.conditions) {
          setConditions(scenario.conditions);
          setError(null);
        } else {
          setConditions(null);
          setError({ code: "UPSTREAM_ERROR", message: "Demo scenario: data unavailable." });
        }
      } else {
        const res = await fetch(`/api/worksites/${worksiteId}/refresh`, { method: "POST" });
        const json = (await res.json()) as RefreshResponse;
        if (requestIdRef.current !== requestId) return;
        if (json.ok) {
          setConditions(json.data);
          setError(null);
        } else {
          setError(json.error);
        }
      }
    } catch {
      if (requestIdRef.current !== requestId) return;
      setError({ code: "UNKNOWN", message: "Could not reach the server." });
    } finally {
      inFlightRef.current = false;
      if (requestIdRef.current === requestId) {
        lastFetchAtRef.current = Date.now();
        setLastUpdated(new Date());
        setNextRefreshAt(new Date(Date.now() + REFRESH_INTERVAL_MS));
        setLoading(false);
      }
    }
  }, [worksiteId, demoScenarioId]);

  // Drop stale data the instant the target changes.
  useEffect(() => {
    setConditions(null);
    setError(null);
  }, [worksiteId, demoScenarioId]);

  // Initial fetch + steady interval.
  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  // Background tabs throttle timers; catch up when the tab is looked at again.
  useEffect(() => {
    function maybeRefresh() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFetchAtRef.current >= STALE_AFTER_MS) refresh();
    }
    document.addEventListener("visibilitychange", maybeRefresh);
    window.addEventListener("focus", maybeRefresh);
    return () => {
      document.removeEventListener("visibilitychange", maybeRefresh);
      window.removeEventListener("focus", maybeRefresh);
    };
  }, [refresh]);

  return { conditions, error, lastUpdated, loading, refresh, nextRefreshAt };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getDemoScenario } from "@/lib/demo-scenarios";
import type { DemoScenarioId, EnvironmentalConditions, EnvironmentalError, Worksite } from "@/lib/types";

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const DEMO_FETCH_DELAY_MS = 350;

export function useConditions(worksite: Worksite | null, demoScenarioId: DemoScenarioId | null) {
  const [conditions, setConditions] = useState<EnvironmentalConditions | null>(null);
  const [error, setError] = useState<EnvironmentalError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextRefreshAt, setNextRefreshAt] = useState<Date | null>(null);

  // Identifies which target (this worksite, live vs. a specific demo
  // scenario) a fetch was started for. Bumped every time refresh() runs. A
  // completed fetch only commits its result if it's still the most recent
  // one in flight — without this, an in-flight live fetch that resolves
  // after the user has already switched to demo mode (or a different demo
  // scenario, or back to live) would overwrite the screen with a stale
  // answer to a question nobody's asking anymore. That race is what made
  // demo mode look like it "wasn't changing" or "wouldn't exit": the
  // previous single-flight boolean guard below also silently dropped the
  // new request instead of superseding the old one, so sometimes neither
  // fetch ever ran to completion for what was currently selected:
  //   const [fetchingRef] ... if (fetchingRef.current || !worksite) return;
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    if (!worksite) return;
    const requestId = ++requestIdRef.current;
    setLoading(true);

    try {
      if (demoScenarioId) {
        const scenario = getDemoScenario(demoScenarioId);
        await new Promise((resolve) => setTimeout(resolve, DEMO_FETCH_DELAY_MS));
        if (requestIdRef.current !== requestId) return; // superseded — discard
        if (scenario.conditions) {
          setConditions(scenario.conditions);
          setError(null);
        } else {
          setConditions(null);
          setError({ code: "UPSTREAM_ERROR", message: "Demo scenario: data unavailable." });
        }
      } else {
        const res = await fetch("/api/environmental", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ latitude: worksite.latitude, longitude: worksite.longitude }),
        });
        const json = await res.json();
        if (requestIdRef.current !== requestId) return; // superseded — discard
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
      if (requestIdRef.current !== requestId) return;
      setError({ code: "UNKNOWN", message: "Could not reach the server." });
    } finally {
      if (requestIdRef.current === requestId) {
        setLastUpdated(new Date());
        setNextRefreshAt(new Date(Date.now() + REFRESH_INTERVAL_MS));
        setLoading(false);
      }
    }
  }, [worksite, demoScenarioId]);

  // The moment the target itself changes — a different worksite, entering or
  // leaving demo mode, or switching between demo scenarios — drop whatever
  // was on screen instead of leaving the previous target's reading (and its
  // DEMO DATA badge) up until the new fetch resolves. That stale hold-over is
  // what reads as demo mode "not exiting" or "not changing": the temperature
  // was correct, just answering the wrong question. This does not fire on a
  // same-target retry (interval tick or manual Refresh), so a transient live
  // error still preserves the last known good reading as intended above.
  useEffect(() => {
    setConditions(null);
    setError(null);
  }, [worksite?.latitude, worksite?.longitude, demoScenarioId]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { conditions, error, lastUpdated, loading, refresh, nextRefreshAt };
}

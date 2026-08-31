"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import ConditionCard from "@/components/ConditionCard";
import ComplianceAlert from "@/components/ComplianceAlert";
import ActionChecklist from "@/components/ActionChecklist";
import ActivityTimeline from "@/components/ActivityTimeline";
import RuleExplanationPanel from "@/components/RuleExplanationPanel";
import DemoModeSelector from "@/components/DemoModeSelector";
import { useWorksite } from "@/hooks/useWorksite";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";
import { useConditions } from "@/hooks/useConditions";
import { evaluateCompliance } from "@/lib/cal-osha-rules";
import { buildFallbackAlert } from "@/lib/fallback-alerts";
import { getDemoScenario } from "@/lib/demo-scenarios";
import type { AlertGenerationInput, AlertMessage, DemoScenarioId } from "@/lib/types";
import Link from "next/link";

export default function MonitorPage() {
  const router = useRouter();
  const { worksite, hydrated } = useWorksite();
  const { events, logEvent } = useComplianceEvents();

  const [demoScenarioId, setDemoScenarioId] = useState<DemoScenarioId | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [alert, setAlert] = useState<AlertMessage | null>(null);
  const [alertLoading, setAlertLoading] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [waterConfirmed, setWaterConfirmed] = useState(false);
  const [shadeConfirmed, setShadeConfirmed] = useState(false);

  const alertSignatureRef = useRef<string | null>(null);
  const loggedSignatureRef = useRef<string | null>(null);

  const { conditions, error, lastUpdated, loading, refresh, nextRefreshAt } = useConditions(worksite, demoScenarioId);

  useEffect(() => {
    if (hydrated && !worksite) router.replace("/worksite");
  }, [hydrated, worksite, router]);

  const demoScenario = demoScenarioId ? getDemoScenario(demoScenarioId) : null;
  const effectiveWorkplace = demoScenario ? demoScenario.workplace : worksite?.workplace ?? "outdoor";
  const effectiveIndustry = demoScenario ? demoScenario.industry : worksite?.industry ?? "construction";

  const result = useMemo(
    () =>
      evaluateCompliance({
        workplace: effectiveWorkplace,
        industry: effectiveIndustry,
        conditions,
        indoorInputs: worksite
          ? { heatRestrictiveClothing: worksite.heatRestrictiveClothing, highRadiantHeatArea: worksite.highRadiantHeatArea }
          : undefined,
      }),
    [effectiveWorkplace, effectiveIndustry, conditions, worksite],
  );

  const signature = `${result.status}|${result.regulation}|${result.severity}|${result.missingInputs?.join(",") ?? ""}`;

  // Log a CONDITION_CHECK event whenever a fresh reading comes in.
  useEffect(() => {
    if (!conditions || !lastUpdated || error) return;
    logEvent({
      type: "CONDITION_CHECK",
      title: "Conditions checked",
      details: `${conditions.temperatureF}°F, ${conditions.relativeHumidity ?? "—"}% humidity${
        conditions.source === "demo" ? " (demo data)" : ""
      }`,
      temperatureF: conditions.temperatureF,
      humidity: conditions.relativeHumidity,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastUpdated]);

  // Reset per-alert-cycle acknowledgements and log the transition once.
  useEffect(() => {
    if (result.status === "DATA_UNAVAILABLE") return;

    setAcknowledged(false);
    setWaterConfirmed(false);
    setShadeConfirmed(false);

    if (loggedSignatureRef.current !== signature && result.status !== "NORMAL") {
      logEvent({
        type: "ALERT_TRIGGERED",
        title: `${result.title} triggered`,
        details: `${result.primaryValueF}°F — ${result.ruleTriggered}`,
        temperatureF: result.primaryValueF,
        regulation: result.regulation,
      });
    }
    loggedSignatureRef.current = signature;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Fetch a Gemini alert only when the compliance state materially changes.
  useEffect(() => {
    if (result.status === "DATA_UNAVAILABLE") {
      setAlert({ text: buildFallbackAlert(result), source: "fallback" });
      alertSignatureRef.current = signature;
      return;
    }
    if (alertSignatureRef.current === signature) return;

    alertSignatureRef.current = signature;
    setAlertLoading(true);

    const input: AlertGenerationInput = {
      workplace: effectiveWorkplace,
      industry: effectiveIndustry,
      temperatureF: conditions?.temperatureF ?? null,
      humidity: conditions?.relativeHumidity ?? null,
      heatIndexF: conditions?.heatIndexF ?? null,
      status: result.status,
      actions: result.actions,
      regulation: result.regulation,
    };

    fetch("/api/alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input, result }),
    })
      .then((res) => res.json())
      .then((json: AlertMessage) => setAlert(json))
      .catch(() => setAlert({ text: buildFallbackAlert(result), source: "fallback" }))
      .finally(() => setAlertLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  if (!hydrated || !worksite) return null;

  function handleAcknowledge() {
    setAcknowledged(true);
    logEvent({ type: "ACTION_ACKNOWLEDGED", title: "Supervisor acknowledged alert", details: result.title });
  }

  function handleConfirmWater() {
    setWaterConfirmed(true);
    logEvent({
      type: "WATER_CONFIRMED",
      title: "Water availability confirmed",
      details: "Supervisor confirmed sufficient drinking water is available.",
      regulation: "8 CCR §3395(c)",
    });
  }

  function handleConfirmShade() {
    setShadeConfirmed(true);
    const isIndoor = effectiveWorkplace === "indoor";
    logEvent({
      type: "SHADE_CONFIRMED",
      title: isIndoor ? "Cool-down area confirmed" : "Shade availability confirmed",
      details: isIndoor ? "Supervisor confirmed a cool-down area is available." : "Supervisor confirmed shade is available.",
      regulation: result.regulation,
    });
  }

  function handleLogCooldown() {
    logEvent({
      type: "COOLDOWN_LOGGED",
      title: "10-minute cool-down rest logged",
      details: "Preventative cool-down rest completed for agricultural high-heat conditions.",
      regulation: "8 CCR §3395(e)(6)",
    });
  }

  return (
    <div className="flex flex-1 flex-col pb-16 sm:pb-0">
      <Nav />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        <DemoModeSelector activeScenarioId={demoScenarioId} onSelect={setDemoScenarioId} />

        <ConditionCard
          worksite={worksite}
          conditions={conditions}
          error={error}
          loading={loading}
          lastUpdated={lastUpdated}
          nextRefreshAt={nextRefreshAt}
          onRefresh={refresh}
          onRetry={refresh}
        />

        <ComplianceAlert
          result={result}
          alert={alert}
          alertLoading={alertLoading}
          conditionsLoading={loading}
          workplace={effectiveWorkplace}
          acknowledged={acknowledged}
          onAcknowledge={handleAcknowledge}
          waterConfirmed={waterConfirmed}
          onConfirmWater={handleConfirmWater}
          shadeConfirmed={shadeConfirmed}
          onConfirmShade={handleConfirmShade}
          onLogCooldown={result.status === "AGRICULTURE_HIGH_HEAT" ? handleLogCooldown : undefined}
          onShowWhy={() => setShowWhy(true)}
        />

        <ActionChecklist result={result} />

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Recent Activity</h2>
            <Link href="/activity" className="text-sm font-medium text-brand underline">
              View all
            </Link>
          </div>
          <div className="mt-3">
            <ActivityTimeline events={events} limit={5} />
          </div>
        </section>
      </main>

      {showWhy && <RuleExplanationPanel result={result} onClose={() => setShowWhy(false)} />}
    </div>
  );
}

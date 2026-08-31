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
import AcclimatizationToggle from "@/components/AcclimatizationToggle";
import { useWorksite } from "@/hooks/useWorksite";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";
import { useConditions } from "@/hooks/useConditions";
import { useAlertNotifications } from "@/hooks/useAlertNotifications";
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
  const [confirmedActions, setConfirmedActions] = useState<string[]>([]);
  const [acclimatizationWatch, setAcclimatizationWatch] = useState(false);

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
        acclimatizationWatch,
      }),
    [effectiveWorkplace, effectiveIndustry, conditions, worksite, acclimatizationWatch],
  );

  const signature = `${result.status}|${result.regulation}|${result.severity}|${result.missingInputs?.join(",") ?? ""}`;

  useAlertNotifications(result, signature, worksite?.name ?? "");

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
    setConfirmedActions([]);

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

  function logActionCompleted(action: string) {
    logEvent({
      type: "ACTION_COMPLETED",
      title: "Required action confirmed",
      details: action,
      regulation: result.regulation || undefined,
      temperatureF: result.primaryValueF,
    });
  }

  function handleConfirmAction(action: string) {
    if (confirmedActions.includes(action)) return;
    setConfirmedActions((prev) => [...prev, action]);
    logActionCompleted(action);
  }

  function handleConfirmAllActions() {
    const remaining = result.actions.filter((action) => !confirmedActions.includes(action));
    if (remaining.length === 0) return;
    setConfirmedActions((prev) => [...prev, ...remaining]);
    remaining.forEach(logActionCompleted);
  }

  function handleAcclimatizationChange(checked: boolean) {
    setAcclimatizationWatch(checked);
    if (checked) {
      logEvent({
        type: "ACTION_ACKNOWLEDGED",
        title: "Acclimatization watch enabled",
        details: "Supervisor indicated new or returning employees are on-site; close observation is required.",
        regulation: effectiveWorkplace === "indoor" ? "8 CCR §3396(h)" : "8 CCR §3395(h)",
      });
    }
  }

  return (
    <div className="flex flex-1 flex-col pb-16 sm:pb-0">
      <Nav />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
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
          acknowledged={acknowledged}
          onAcknowledge={handleAcknowledge}
          onShowWhy={() => setShowWhy(true)}
        />

        <ActionChecklist
          result={result}
          confirmedActions={confirmedActions}
          onConfirmAction={handleConfirmAction}
          onConfirmAll={handleConfirmAllActions}
        />

        <AcclimatizationToggle checked={acclimatizationWatch} onChange={handleAcclimatizationChange} />

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recent activity</h2>
            <Link href="/activity" className="text-sm font-medium text-brand underline">
              View all
            </Link>
          </div>
          <div className="mt-3">
            <ActivityTimeline events={events} limit={5} />
          </div>
        </section>

        <DemoModeSelector activeScenarioId={demoScenarioId} onSelect={setDemoScenarioId} />
      </main>

      {showWhy && <RuleExplanationPanel result={result} onClose={() => setShowWhy(false)} />}
    </div>
  );
}

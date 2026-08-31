"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ConditionCard from "@/components/ConditionCard";
import ComplianceAlert from "@/components/ComplianceAlert";
import ActionChecklist from "@/components/ActionChecklist";
import ActivityTimeline from "@/components/ActivityTimeline";
import RuleExplanationPanel from "@/components/RuleExplanationPanel";
import DemoModeSelector from "@/components/DemoModeSelector";
import AcclimatizationToggle from "@/components/AcclimatizationToggle";
import PageHeader from "@/components/app/PageHeader";
import { useWorksite } from "@/hooks/useWorksite";
import { useComplianceEvents } from "@/hooks/useComplianceEvents";
import { useConditions } from "@/hooks/useConditions";
import { useAlertNotifications } from "@/hooks/useAlertNotifications";
import { evaluateCompliance } from "@/lib/cal-osha-rules";
import { buildFallbackAlert } from "@/lib/fallback-alerts";
import { getDemoScenario } from "@/lib/demo-scenarios";
import type { AlertGenerationInput, AlertMessage, DemoScenarioId, Worksite } from "@/lib/types";
import type { WorksiteRow } from "@/lib/db/types";

function toWorksite(row: WorksiteRow): Worksite {
  return {
    id: row.id,
    name: row.name,
    latitude: row.latitude,
    longitude: row.longitude,
    workplace: row.workplace,
    industry: row.industry,
    heatRestrictiveClothing: row.heatRestrictiveClothing,
    highRadiantHeatArea: row.highRadiantHeatArea,
    createdAt: row.createdAt,
  };
}

export default function WorksiteMonitorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { worksite: row, loading: worksiteLoading, error: worksiteError } = useWorksite(id);
  const { events, logEvent } = useComplianceEvents(id);

  const [demoScenarioId, setDemoScenarioId] = useState<DemoScenarioId | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [alert, setAlert] = useState<AlertMessage | null>(null);
  const [alertLoading, setAlertLoading] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmedActions, setConfirmedActions] = useState<string[]>([]);
  const [acclimatizationWatch, setAcclimatizationWatch] = useState(false);

  const alertSignatureRef = useRef<string | null>(null);

  const { conditions, error, lastUpdated, loading, refresh, nextRefreshAt } = useConditions(id, demoScenarioId);

  const worksite = useMemo(() => (row ? toWorksite(row) : null), [row]);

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
          ? {
              heatRestrictiveClothing: worksite.heatRestrictiveClothing,
              highRadiantHeatArea: worksite.highRadiantHeatArea,
            }
          : undefined,
        acclimatizationWatch,
      }),
    [effectiveWorkplace, effectiveIndustry, conditions, worksite, acclimatizationWatch],
  );

  const signature = `${result.status}|${result.regulation}|${result.severity}|${result.missingInputs?.join(",") ?? ""}`;

  useAlertNotifications(result, signature, worksite?.name ?? "");

  // Reset per-alert-cycle acknowledgements on a material state change.
  useEffect(() => {
    if (result.status === "DATA_UNAVAILABLE") return;
    setAcknowledged(false);
    setConfirmedActions([]);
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

  if (worksiteLoading) return <p className="text-sm text-muted">Loading…</p>;
  if (worksiteError || !worksite) {
    return (
      <>
        <PageHeader title="Worksite" />
        <p className="text-sm text-status-critical">{worksiteError ?? "Worksite not found."}</p>
        <Link href="/app/worksites" className="mt-3 inline-block text-sm text-brand underline">
          Back to worksites
        </Link>
      </>
    );
  }

  function handleAcknowledge() {
    setAcknowledged(true);
    logEvent({ type: "ACTION_ACKNOWLEDGED", title: "Supervisor acknowledged alert", details: result.title });
  }

  function confirmAction(action: string) {
    if (confirmedActions.includes(action)) return;
    setConfirmedActions((prev) => [...prev, action]);
    logEvent({
      type: "ACTION_COMPLETED",
      title: "Required action confirmed",
      details: action,
      regulation: result.regulation || undefined,
      temperatureF: result.primaryValueF,
    });
  }

  function confirmAll() {
    const remaining = result.actions.filter((a) => !confirmedActions.includes(a));
    if (remaining.length === 0) return;
    setConfirmedActions((prev) => [...prev, ...remaining]);
    remaining.forEach((action) =>
      logEvent({
        type: "ACTION_COMPLETED",
        title: "Required action confirmed",
        details: action,
        regulation: result.regulation || undefined,
        temperatureF: result.primaryValueF,
      }),
    );
  }

  function onAcclimatizationChange(checked: boolean) {
    setAcclimatizationWatch(checked);
    if (checked) {
      logEvent({
        type: "ACTION_ACKNOWLEDGED",
        title: "Acclimatization watch enabled",
        details: "New or returning employees on-site; close observation required.",
        regulation: effectiveWorkplace === "indoor" ? "8 CCR §3396(h)" : "8 CCR §3395(h)",
      });
    }
  }

  return (
    <>
      <PageHeader
        title={worksite.name}
        description={`California · ${worksite.workplace === "outdoor" ? "Outdoor" : "Indoor"} · ${
          worksite.industry === "construction" ? "Construction" : "Agriculture"
        }`}
        actions={
          <Link
            href={`/app/worksites/${id}/settings`}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
          >
            Settings
          </Link>
        }
      />

      <div className="flex flex-col gap-5">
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
          onConfirmAction={confirmAction}
          onConfirmAll={confirmAll}
        />

        <AcclimatizationToggle checked={acclimatizationWatch} onChange={onAcclimatizationChange} />

        <section className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recent activity</h2>
            <Link href="/app/activity" className="text-sm font-medium text-brand underline">
              View all
            </Link>
          </div>
          <div className="mt-3">
            <ActivityTimeline events={events} limit={5} />
          </div>
        </section>

        <DemoModeSelector activeScenarioId={demoScenarioId} onSelect={setDemoScenarioId} />
      </div>

      {showWhy && <RuleExplanationPanel result={result} onClose={() => setShowWhy(false)} />}
    </>
  );
}

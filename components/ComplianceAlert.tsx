"use client";

import { getStatusStyle } from "@/lib/status-style";
import type { AlertMessage, ComplianceResult } from "@/lib/types";

type ComplianceAlertProps = {
  result: ComplianceResult;
  alert: AlertMessage | null;
  alertLoading: boolean;
  conditionsLoading: boolean;
  acknowledged: boolean;
  onAcknowledge: () => void;
  onShowWhy: () => void;
};

const ICONS: Record<string, string> = {
  check: "✓",
  warning: "⚠",
  alert: "⚠",
  unavailable: "●",
};

export default function ComplianceAlert({
  result,
  alert,
  alertLoading,
  conditionsLoading,
  acknowledged,
  onAcknowledge,
  onShowWhy,
}: ComplianceAlertProps) {
  const style = getStatusStyle(result);

  // DATA_UNAVAILABLE covers two different situations: a fetch is still in
  // flight (waiting on FortyGuard to reply) or every attempt has genuinely
  // failed. evaluateCompliance can't see loading state and shouldn't have to
  // — that distinction is presentation-only, so it's made here.
  const isWaitingForFirstReading = result.status === "DATA_UNAVAILABLE" && conditionsLoading;
  const title = isWaitingForFirstReading ? "WAITING FOR DATA" : result.title;
  const icon = isWaitingForFirstReading ? "⋯" : ICONS[style.icon];

  return (
    <section className={`rounded-xl border p-5 ${style.bg} ${style.border}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">Current status</p>
        <button
          type="button"
          onClick={onShowWhy}
          className={`shrink-0 py-1 text-sm font-medium underline ${style.text}`}
        >
          Why am I seeing this?
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${style.badge}`}
        >
          {icon}
        </span>
        <h2 className={`text-2xl font-bold ${style.text}`}>{title}</h2>
      </div>

      {result.status !== "DATA_UNAVAILABLE" && (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-3xl font-bold tabular-nums text-foreground">
            {result.primaryValueF === null ? "—" : Math.round(result.primaryValueF)}°F
          </span>
          {result.thresholdF !== undefined && (
            <span className="text-sm text-muted">
              {result.thresholdF}°F {result.status === "NORMAL" ? "shade threshold" : "threshold"}
            </span>
          )}
        </div>
      )}

      <div className="mt-3 rounded-lg bg-surface p-4">
        <p className="text-sm font-semibold text-muted">Recommended action</p>
        <p className="mt-1 text-base text-foreground">
          {isWaitingForFirstReading
            ? "Waiting for FortyGuard to return current temperature. No compliance determination can be made until it replies."
            : alertLoading
              ? "Generating alert…"
              : alert?.text}
        </p>
        {alert?.source === "fallback" && !alertLoading && !isWaitingForFirstReading && (
          <p className="mt-1 text-xs text-muted">Standard compliance message (AI summary unavailable).</p>
        )}
      </div>

      {result.missingInputs && (
        <p className="mt-3 text-sm text-status-warning">
          Answer the indoor work-area questions on the Worksite page to fully determine required controls.
        </p>
      )}

      {result.status !== "DATA_UNAVAILABLE" && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            onClick={onAcknowledge}
            disabled={acknowledged}
            className="min-h-11 rounded-md bg-brand px-4 py-1.5 text-sm font-medium text-brand-foreground disabled:opacity-50"
          >
            {acknowledged ? "Alert acknowledged ✓" : "Acknowledge alert"}
          </button>
          {!acknowledged && (
            <span className="text-sm text-muted">
              Confirms you&apos;ve seen this. Log the individual steps in the checklist below.
            </span>
          )}
        </div>
      )}
    </section>
  );
}

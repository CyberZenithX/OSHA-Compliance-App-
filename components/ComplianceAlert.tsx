"use client";

import { getStatusStyle } from "@/lib/status-style";
import type { AlertMessage, ComplianceResult, Workplace } from "@/lib/types";

type ComplianceAlertProps = {
  result: ComplianceResult;
  alert: AlertMessage | null;
  alertLoading: boolean;
  conditionsLoading: boolean;
  workplace: Workplace;
  acknowledged: boolean;
  onAcknowledge: () => void;
  waterConfirmed: boolean;
  onConfirmWater: () => void;
  shadeConfirmed: boolean;
  onConfirmShade: () => void;
  onLogCooldown?: () => void;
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
  workplace,
  acknowledged,
  onAcknowledge,
  waterConfirmed,
  onConfirmWater,
  shadeConfirmed,
  onConfirmShade,
  onLogCooldown,
  onShowWhy,
}: ComplianceAlertProps) {
  const style = getStatusStyle(result);
  const showShadeAction = result.status !== "DATA_UNAVAILABLE" && result.status !== "NORMAL";
  const shadeLabel = workplace === "indoor" ? "Cool-down area confirmed" : "Shade confirmed";

  // DATA_UNAVAILABLE covers two different situations: a fetch is still in
  // flight (waiting on FortyGuard to reply) or every attempt has genuinely
  // failed. evaluateCompliance can't see loading state and shouldn't have to
  // — that distinction is presentation-only, so it's made here.
  const isWaitingForFirstReading = result.status === "DATA_UNAVAILABLE" && conditionsLoading;
  const title = isWaitingForFirstReading ? "WAITING FOR DATA" : result.title;
  const icon = isWaitingForFirstReading ? "⋯" : ICONS[style.icon];

  return (
    <section className={`rounded-xl border p-5 ${style.bg} ${style.border}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Current Status</h2>
        <button type="button" onClick={onShowWhy} className={`text-sm font-medium underline ${style.text}`}>
          Why am I seeing this?
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${style.badge}`}>
          {icon}
        </span>
        <h3 className={`text-2xl font-bold ${style.text}`}>{title}</h3>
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
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Recommended action</p>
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
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAcknowledge}
            disabled={acknowledged}
            className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-brand-foreground disabled:opacity-50"
          >
            {acknowledged ? "Acknowledged" : "Acknowledge"}
          </button>
          <button
            type="button"
            onClick={onConfirmWater}
            disabled={waterConfirmed}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground disabled:opacity-50"
          >
            {waterConfirmed ? "Water confirmed ✓" : "Water confirmed"}
          </button>
          {showShadeAction && (
            <button
              type="button"
              onClick={onConfirmShade}
              disabled={shadeConfirmed}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground disabled:opacity-50"
            >
              {shadeConfirmed ? `${shadeLabel} ✓` : shadeLabel}
            </button>
          )}
          {onLogCooldown && (
            <button
              type="button"
              onClick={onLogCooldown}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground"
            >
              Log 10-min cooldown
            </button>
          )}
        </div>
      )}
    </section>
  );
}

"use client";

import { regulationUrl } from "@/lib/status-style";
import type { ComplianceResult } from "@/lib/types";

type RuleExplanationPanelProps = {
  result: ComplianceResult;
  onClose: () => void;
};

export default function RuleExplanationPanel({ result, onClose }: RuleExplanationPanelProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-xl border border-border bg-surface p-5 shadow-lg sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <h3 className="text-base font-semibold text-foreground">Why am I seeing this?</h3>
          <button type="button" onClick={onClose} className="text-muted hover:text-foreground" aria-label="Close">
            ✕
          </button>
        </div>

        <dl className="mt-4 flex flex-col gap-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Rule triggered</dt>
            <dd className="mt-1 text-sm text-foreground">{result.ruleTriggered}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Required response</dt>
            <dd className="mt-1 text-sm text-foreground">{result.requiredResponse}</dd>
          </div>
          {result.regulation && (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Regulation</dt>
              <dd className="mt-1 text-sm text-foreground">
                California Code of Regulations, Title 8, {result.regulation.replace("8 CCR ", "")}
                {" — "}
                <a
                  href={regulationUrl(result.regulation)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand underline"
                >
                  View official text
                </a>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

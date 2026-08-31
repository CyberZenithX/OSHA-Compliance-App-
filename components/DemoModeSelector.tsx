"use client";

import { DEMO_SCENARIOS } from "@/lib/demo-scenarios";
import type { DemoScenarioId } from "@/lib/types";

type DemoModeSelectorProps = {
  activeScenarioId: DemoScenarioId | null;
  onSelect: (id: DemoScenarioId | null) => void;
};

export default function DemoModeSelector({ activeScenarioId, onSelect }: DemoModeSelectorProps) {
  return (
    <details className="rounded-xl border border-status-warning-border bg-status-warning-bg p-4">
      <summary className="cursor-pointer text-sm font-semibold text-status-warning">
        Demo Mode {activeScenarioId && "— ACTIVE"}
      </summary>
      <p className="mt-2 text-sm text-status-warning">
        For presentation reliability only. Selecting a scenario replaces live conditions with fixed demo data — always
        labeled DEMO DATA, never shown as live.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_SCENARIOS.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            onClick={() => onSelect(scenario.id)}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
              activeScenarioId === scenario.id
                ? "border-status-warning bg-status-warning text-white"
                : "border-border bg-surface text-foreground hover:bg-background"
            }`}
          >
            {scenario.label}
          </button>
        ))}
        {activeScenarioId && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
          >
            Exit demo mode
          </button>
        )}
      </div>
    </details>
  );
}

"use client";

import { DEMO_SCENARIOS } from "@/lib/demo-scenarios";
import type { DemoScenarioId } from "@/lib/types";

type DemoModeSelectorProps = {
  activeScenarioId: DemoScenarioId | null;
  onSelect: (id: DemoScenarioId | null) => void;
};

export default function DemoModeSelector({ activeScenarioId, onSelect }: DemoModeSelectorProps) {
  return (
    <details
      className={`rounded-xl border p-4 ${
        activeScenarioId ? "border-status-warning-border bg-status-warning-bg" : "border-border bg-surface"
      }`}
      open={activeScenarioId !== null}
    >
      <summary
        className={`cursor-pointer text-sm font-semibold ${
          activeScenarioId ? "text-status-warning" : "text-muted"
        }`}
      >
        Demo mode {activeScenarioId ? "— active (showing fixed demo data)" : "(presentation only)"}
      </summary>
      <p className={`mt-2 text-sm ${activeScenarioId ? "text-status-warning" : "text-muted"}`}>
        For presentation reliability only. Selecting a scenario replaces live conditions with fixed demo data — always
        labeled DEMO DATA, never shown as live.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_SCENARIOS.map((scenario) => (
          <button
            key={scenario.id}
            type="button"
            aria-pressed={activeScenarioId === scenario.id}
            onClick={() => onSelect(scenario.id)}
            className={`min-h-11 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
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
            className="min-h-11 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
          >
            Exit demo mode
          </button>
        )}
      </div>
    </details>
  );
}

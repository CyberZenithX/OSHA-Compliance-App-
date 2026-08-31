import type { ComplianceResult } from "@/lib/types";

type ActionChecklistProps = {
  result: ComplianceResult;
  /** Action strings the supervisor has confirmed for the current alert cycle. */
  confirmedActions: string[];
  /** Confirm one action — logs a timestamped ACTION_COMPLETED event. One-way. */
  onConfirmAction: (action: string) => void;
  /** Confirm every action not yet confirmed, in one step. */
  onConfirmAll: () => void;
};

export default function ActionChecklist({ result, confirmedActions, onConfirmAction, onConfirmAll }: ActionChecklistProps) {
  if (result.status === "DATA_UNAVAILABLE" || result.actions.length === 0) return null;

  const total = result.actions.length;
  const done = result.actions.filter((action) => confirmedActions.includes(action)).length;
  const remaining = total - done;
  const allDone = remaining === 0;
  const pct = Math.round((done / total) * 100);

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-semibold text-foreground">What you need to do</h2>
        <span className={`text-sm font-medium tabular-nums ${allDone ? "text-status-normal" : "text-muted"}`}>
          {allDone ? `All ${total} confirmed ✓` : `${done} of ${total} confirmed`}
        </span>
      </div>

      <div className="mt-2 h-1 overflow-hidden rounded-full bg-border" role="presentation">
        <div
          className="h-full rounded-full bg-status-normal transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>

      <p className="mt-3 text-sm text-muted">
        Check off each item as it&apos;s handled on-site. Every confirmation is timestamped in the activity record.
      </p>

      <ul className="mt-2 flex flex-col">
        {result.actions.map((action) => {
          const confirmed = confirmedActions.includes(action);
          return (
            <li key={action}>
              <label
                className={`flex items-start gap-3 rounded-md py-2.5 text-sm ${
                  confirmed ? "cursor-default" : "cursor-pointer"
                }`}
              >
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={confirmed}
                  onChange={() => onConfirmAction(action)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-status-normal"
                />
                <span className={confirmed ? "text-muted" : "text-foreground"}>{action}</span>
              </label>
            </li>
          );
        })}
      </ul>

      {!allDone && (
        <button
          type="button"
          onClick={onConfirmAll}
          className="mt-2 min-h-11 rounded-md border border-border bg-surface px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-background"
        >
          Confirm all remaining ({remaining})
        </button>
      )}

      {result.regulation && <p className="mt-4 text-sm font-medium text-muted">{result.regulation}</p>}
    </section>
  );
}

import type { ComplianceResult } from "@/lib/types";

type ActionChecklistProps = {
  result: ComplianceResult;
};

export default function ActionChecklist({ result }: ActionChecklistProps) {
  if (result.status === "DATA_UNAVAILABLE" || result.actions.length === 0) return null;

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">What You Need To Do</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {result.actions.map((action) => (
          <li key={action} className="flex items-start gap-2 text-sm text-foreground">
            <span className="mt-0.5 text-status-normal">✓</span>
            <span>{action}</span>
          </li>
        ))}
      </ul>
      {result.regulation && <p className="mt-4 text-sm font-medium text-muted">{result.regulation}</p>}
    </section>
  );
}

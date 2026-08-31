export default function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "critical" | "warning" | "normal";
}) {
  const valueColor =
    tone === "critical"
      ? "text-status-critical"
      : tone === "warning"
        ? "text-status-warning"
        : tone === "normal"
          ? "text-status-normal"
          : "text-foreground";

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1.5 text-2xl font-bold tabular-nums ${valueColor}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

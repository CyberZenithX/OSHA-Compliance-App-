import type { ComplianceSeverity, ComplianceStatus } from "@/lib/types";

const MAP: Record<
  ComplianceSeverity | "unavailable",
  { bg: string; text: string; border: string }
> = {
  normal: { bg: "bg-status-normal-bg", text: "text-status-normal", border: "border-status-normal-border" },
  warning: { bg: "bg-status-warning-bg", text: "text-status-warning", border: "border-status-warning-border" },
  critical: { bg: "bg-status-critical-bg", text: "text-status-critical", border: "border-status-critical-border" },
  unavailable: {
    bg: "bg-status-unavailable-bg",
    text: "text-status-unavailable",
    border: "border-status-unavailable-border",
  },
};

export default function StatusBadge({
  status,
  severity,
  label,
}: {
  status: ComplianceStatus;
  severity: ComplianceSeverity;
  label: string;
}) {
  const tone = status === "DATA_UNAVAILABLE" ? MAP.unavailable : MAP[severity];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone.bg} ${tone.text} ${tone.border}`}
    >
      {label}
    </span>
  );
}

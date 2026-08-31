import type { ComplianceResult } from "./types";

export type StatusStyle = {
  bg: string;
  border: string;
  text: string;
  badge: string;
  icon: "check" | "warning" | "alert" | "unavailable";
};

export function getStatusStyle(result: ComplianceResult): StatusStyle {
  if (result.status === "DATA_UNAVAILABLE") {
    return {
      bg: "bg-status-unavailable-bg",
      border: "border-status-unavailable-border",
      text: "text-status-unavailable",
      badge: "bg-status-unavailable text-white",
      icon: "unavailable",
    };
  }
  if (result.severity === "critical") {
    return {
      bg: "bg-status-critical-bg",
      border: "border-status-critical-border",
      text: "text-status-critical",
      badge: "bg-status-critical text-white",
      icon: "alert",
    };
  }
  if (result.severity === "warning") {
    return {
      bg: "bg-status-warning-bg",
      border: "border-status-warning-border",
      text: "text-status-warning",
      badge: "bg-status-warning text-white",
      icon: "warning",
    };
  }
  return {
    bg: "bg-status-normal-bg",
    border: "border-status-normal-border",
    text: "text-status-normal",
    badge: "bg-status-normal text-white",
    icon: "check",
  };
}

export function regulationUrl(regulation: string): string {
  if (regulation.includes("3396")) return "https://www.dir.ca.gov/title8/3396.html";
  return "https://www.dir.ca.gov/title8/3395.html";
}

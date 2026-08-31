/**
 * Turns the in-app compliance event log into a record a supervisor can
 * actually keep or hand to an inspector — the timeline UI alone disappears
 * the moment localStorage is cleared. CSV export needs no backend and no new
 * dependency; it's just a formatted Blob download.
 */

import type { ComplianceEvent } from "./types";

const CSV_COLUMNS = ["Timestamp", "Type", "Title", "Details", "Temperature (F)", "Humidity (%)", "Regulation"] as const;

function csvEscape(value: string): string {
  // Quote whenever the field could otherwise be misread: a comma, an
  // embedded quote (doubled per RFC 4180), or a newline from free-text details.
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function eventsToCsv(events: ComplianceEvent[], worksiteName: string): string {
  const header = `Worksite: ${csvEscape(worksiteName)} — exported ${new Date().toISOString()}`;
  const columns = CSV_COLUMNS.join(",");
  const rows = events.map((event) =>
    [
      event.timestamp,
      event.type,
      event.title,
      event.details,
      event.temperatureF ?? "",
      event.humidity ?? "",
      event.regulation ?? "",
    ]
      .map((field) => csvEscape(String(field)))
      .join(","),
  );
  return [header, columns, ...rows].join("\r\n");
}

/** Browser-only: builds the CSV and triggers a save-as download. */
export function downloadEventsCsv(events: ComplianceEvent[], worksiteName: string): void {
  if (typeof window === "undefined") return;
  const csv = eventsToCsv(events, worksiteName);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = worksiteName.trim().replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "worksite";
  const a = document.createElement("a");
  a.href = url;
  a.download = `heat-compliance-${safeName}-${dateStamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

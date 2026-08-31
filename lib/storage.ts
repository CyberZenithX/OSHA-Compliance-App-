/**
 * Local/session persistence for the MVP. No backend database — a single
 * supervisor's worksite and compliance event log live in localStorage so
 * a page refresh keeps the monitoring session intact.
 */

import type { ComplianceEvent, Worksite } from "./types";

const WORKSITE_KEY = "heat-compliance:worksite";
const EVENTS_KEY = "heat-compliance:events";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function loadWorksite(): Worksite | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(WORKSITE_KEY);
    return raw ? (JSON.parse(raw) as Worksite) : null;
  } catch {
    return null;
  }
}

export function saveWorksite(worksite: Worksite): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(WORKSITE_KEY, JSON.stringify(worksite));
}

export function clearWorksite(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(WORKSITE_KEY);
}

export function loadEvents(): ComplianceEvent[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(EVENTS_KEY);
    return raw ? (JSON.parse(raw) as ComplianceEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveEvents(events: ComplianceEvent[]): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

export function newId(): string {
  if (isBrowser() && "randomUUID" in window.crypto) {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Small browser-only helpers. Worksite and compliance state now live in the
 * database (see lib/db/*), not localStorage — the only thing kept here is the
 * "last viewed worksite" convenience so the dashboard can jump you back.
 */

const LAST_WORKSITE_KEY = "mercury:last-worksite";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function newId(): string {
  if (isBrowser() && "randomUUID" in window.crypto) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function getLastWorksiteId(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(LAST_WORKSITE_KEY);
  } catch {
    return null;
  }
}

export function setLastWorksiteId(id: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(LAST_WORKSITE_KEY, id);
  } catch {
    // ignore
  }
}

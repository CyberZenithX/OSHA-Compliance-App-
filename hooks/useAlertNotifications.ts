"use client";

import { useEffect, useRef } from "react";
import type { ComplianceResult } from "@/lib/types";

const FLASH_INTERVAL_MS = 1200;

/**
 * The rest of this app is entirely passive: nothing happens unless a
 * supervisor has the tab open and is looking at it. That's a real gap for a
 * tool whose whole point is live tracking — a threshold can cross while the
 * tab is backgrounded or the phone is in a pocket. This closes the gap as
 * far as is possible without a service worker (see AGENTS.md/roadmap notes
 * for the tab-closed push-notification version, deferred post-MVP):
 *
 *   - Flashes the document title while status is `critical`, so a
 *     backgrounded tab is visible from the tab strip / taskbar.
 *   - Fires a browser Notification once per NEW critical status (not on
 *     every poll of the same status), requesting permission at the moment
 *     it's actually needed rather than nagging on page load.
 *
 * Only fires on `severity === "critical"` — NORMAL/SHADE_REQUIRED (warning)
 * states are intentionally left quiet so this doesn't become noise the
 * supervisor learns to ignore.
 */
export function useAlertNotifications(result: ComplianceResult, signature: string, worksiteName: string) {
  const originalTitleRef = useRef<string | null>(null);
  const lastNotifiedSignatureRef = useRef<string | null>(null);

  // Title flash while critical.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (originalTitleRef.current === null) originalTitleRef.current = document.title;
    const baseTitle = originalTitleRef.current;

    if (result.severity !== "critical") {
      document.title = baseTitle;
      return;
    }

    let showingAlert = false;
    document.title = `⚠ ${result.title}`;
    const interval = setInterval(() => {
      showingAlert = !showingAlert;
      document.title = showingAlert ? `⚠ ${result.title}` : baseTitle;
    }, FLASH_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      document.title = baseTitle;
    };
  }, [result.severity, result.title]);

  // Notification once per new critical signature.
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (result.severity !== "critical") return;
    if (lastNotifiedSignatureRef.current === signature) return;
    lastNotifiedSignatureRef.current = signature;

    async function notify() {
      let permission = Notification.permission;
      if (permission === "default") {
        try {
          permission = await Notification.requestPermission();
        } catch {
          return;
        }
      }
      if (permission !== "granted") return;
      try {
        new Notification(result.title, {
          body: `${worksiteName}: ${result.requiredResponse}`,
          tag: "heat-compliance-alert",
        });
      } catch {
        // Notification construction can throw in some contexts (e.g. no
        // service worker on some mobile browsers) — a missed notification
        // isn't worth crashing the page over.
      }
    }

    notify();
  }, [result.severity, result.title, result.requiredResponse, signature, worksiteName]);
}

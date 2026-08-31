"use client";

import { useEffect, useRef } from "react";
import { regulationUrl } from "@/lib/status-style";
import type { ComplianceResult } from "@/lib/types";

type RuleExplanationPanelProps = {
  result: ComplianceResult;
  onClose: () => void;
};

export default function RuleExplanationPanel({ result, onClose }: RuleExplanationPanelProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Move focus into the dialog on open, restore it to whatever opened the
  // dialog on close, close on Escape, and keep Tab within the panel.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rule-explanation-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-t-xl border border-border bg-surface p-5 shadow-lg outline-none sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <h2 id="rule-explanation-title" className="text-base font-semibold text-foreground">
            Why am I seeing this?
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-m-2 flex h-11 w-11 items-center justify-center text-muted hover:text-foreground"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <dl className="mt-4 flex flex-col gap-4">
          <div>
            <dt className="text-sm font-semibold text-foreground">Rule triggered</dt>
            <dd className="mt-1 text-sm text-muted">{result.ruleTriggered}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-foreground">Required response</dt>
            <dd className="mt-1 text-sm text-muted">{result.requiredResponse}</dd>
          </div>
          {result.regulation && (
            <div>
              <dt className="text-sm font-semibold text-foreground">Regulation</dt>
              <dd className="mt-1 text-sm text-muted">
                California Code of Regulations, Title 8, {result.regulation.replace("8 CCR ", "")}
                {" — "}
                <a
                  href={regulationUrl(result.regulation)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand underline"
                >
                  View official text
                </a>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

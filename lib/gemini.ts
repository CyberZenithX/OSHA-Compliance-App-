/**
 * Gemini is used ONLY to turn an already-determined compliance action into
 * a concise human-readable alert. It receives structured facts from
 * lib/cal-osha-rules.ts and never decides whether a threshold was crossed.
 *
 * If Gemini is unavailable, misconfigured, times out, rate-limited, or
 * returns output that fails validation (wrong length, dropped citation,
 * invented a requirement), this falls back to the deterministic template
 * in lib/fallback-alerts.ts. The app must work fully without Gemini.
 */

import type { AlertGenerationInput, AlertMessage, ComplianceResult } from "./types";
import { buildFallbackAlert } from "./fallback-alerts";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const TIMEOUT_MS = 8_000;
const MAX_WORDS = 40; // ~30 words target, small buffer before rejecting

function buildPrompt(input: AlertGenerationInput): string {
  const facts = {
    workplace: input.workplace,
    industry: input.industry,
    temperatureF: input.temperatureF,
    humidity: input.humidity,
    heatIndexF: input.heatIndexF ?? null,
    status: input.status,
    actions: input.actions,
    regulation: input.regulation,
  };

  return `You are writing a one-line alert for a construction/agriculture site supervisor about California heat illness prevention compliance.

Rules you MUST follow:
- Use ONLY the facts in the JSON below. Never invent requirements, breaks, or numbers not present in "actions".
- Never state or imply a different legal threshold than what is given.
- Always include the regulation citation exactly as given: "${input.regulation}".
- Maximum 30 words. One sentence or two short clauses.
- Direct, plain language. No legal disclaimers. No emojis.
- Do not add a scheduled break requirement unless it already appears in "actions".

Facts (JSON):
${JSON.stringify(facts, null, 2)}

Write only the alert text, nothing else.`;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function regulationDigits(regulation: string): string | null {
  const match = regulation.match(/\d{4}/);
  return match ? match[0] : null;
}

function looksValid(text: string, input: AlertGenerationInput): boolean {
  if (!text || text.length < 5) return false;
  if (wordCount(text) > MAX_WORDS) return false;

  const digits = regulationDigits(input.regulation);
  if (digits && !text.includes(digits)) return false;

  // Construction (non-agriculture) high heat must never pick up the
  // agriculture-only scheduled cool-down language.
  const mentionsScheduledBreak = /\b10[-\s]?minute\b|every\s*2\s*hours?/i.test(text);
  const actionsGrantScheduledBreak = input.actions.some((a) => /10[-\s]?minute|every\s*2\s*hours?/i.test(a));
  if (mentionsScheduledBreak && !actionsGrantScheduledBreak) return false;

  return true;
}

export async function generateAlert(input: AlertGenerationInput, result: ComplianceResult): Promise<AlertMessage> {
  const fallbackText = buildFallbackAlert(result);

  if (result.status === "DATA_UNAVAILABLE") {
    return { text: fallbackText, source: "fallback" };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { text: fallbackText, source: "fallback" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: buildPrompt(input) }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 120 },
        }),
      },
    );

    if (!res.ok) {
      return { text: fallbackText, source: "fallback" };
    }

    const json = await res.json();
    const text: string | undefined = json?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      return { text: fallbackText, source: "fallback" };
    }

    const cleaned = text.trim().replace(/^["']|["']$/g, "");
    if (!looksValid(cleaned, input)) {
      return { text: fallbackText, source: "fallback" };
    }

    return { text: cleaned, source: "gemini" };
  } catch {
    return { text: fallbackText, source: "fallback" };
  } finally {
    clearTimeout(timer);
  }
}

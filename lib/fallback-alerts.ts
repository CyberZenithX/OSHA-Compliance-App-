/**
 * Deterministic alert templates. Used when Gemini is unavailable, disabled,
 * times out, or returns malformed output — the app must remain fully
 * functional without Gemini.
 */

import type { ComplianceResult } from "./types";

export function buildFallbackAlert(result: ComplianceResult): string {
  const temp = result.primaryValueF !== null ? `${result.primaryValueF}°F` : "unknown";

  switch (result.status) {
    case "DATA_UNAVAILABLE":
      return "Weather data unavailable. No compliance determination can be made until current conditions are retrieved.";

    case "NORMAL":
      return `Normal conditions: ${temp}. Continue standard heat-prevention procedures. Water and appropriate shade access remain required.`;

    case "SHADE_REQUIRED":
      return `Heat: ${temp}. Maintain shade while employees are present and allow preventative cool-down rest when needed. ${result.regulation}.`;

    case "HIGH_HEAT":
      return `High heat: ${temp}. Activate high-heat procedures: monitor workers, maintain communication, hold the pre-shift meeting and reinforce hydration/cooldown rights. ${result.regulation}.`;

    case "AGRICULTURE_HIGH_HEAT":
      return `High heat: ${temp}. Activate high-heat procedures and provide a minimum 10-minute net cooldown rest every 2 hours. ${result.regulation}.`;

    case "INDOOR_HEAT":
      return result.severity === "critical"
        ? `Indoor heat: ${temp}. Implement engineering and administrative high-heat controls in addition to water, cool-down areas, and monitoring. ${result.regulation}.`
        : `Indoor heat: ${temp}. Provide water, a cool-down area, and monitor employees for heat illness. ${result.regulation}.`;

    default:
      return "Continue standard heat-illness prevention procedures.";
  }
}

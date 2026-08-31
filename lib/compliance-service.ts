/**
 * Server-side glue between a stored reading and the compliance record.
 *
 * The deterministic decision still lives in lib/cal-osha-rules.ts. This module
 * runs it against a worksite + conditions and writes threshold-transition
 * events (ALERT_TRIGGERED / STATUS_CLEARED) to the DB, so the activity log and
 * dashboard reflect what happened even when no browser tab was open.
 */

import { evaluateCompliance } from "./cal-osha-rules";
import { getMostRecentEventSignature, insertEvent } from "./db/events";
import type { WorksiteRow } from "./db/types";
import type { ComplianceResult, EnvironmentalConditions } from "./types";

function signature(result: ComplianceResult): string {
  const kind = result.status === "NORMAL" ? "STATUS_CLEARED" : "ALERT_TRIGGERED";
  return `${kind}|${result.regulation ?? ""}`;
}

export function evaluateForWorksite(
  worksite: WorksiteRow,
  conditions: EnvironmentalConditions | null,
): ComplianceResult {
  return evaluateCompliance({
    workplace: worksite.workplace,
    industry: worksite.industry,
    conditions,
    indoorInputs: {
      heatRestrictiveClothing: worksite.heatRestrictiveClothing,
      highRadiantHeatArea: worksite.highRadiantHeatArea,
    },
  });
}

/**
 * Records a CONDITION_CHECK plus, when the compliance state has changed since
 * the last transition event, an ALERT_TRIGGERED or STATUS_CLEARED row.
 * Call this only when a genuinely new reading was stored.
 */
export async function recordReadingEvents(
  worksite: WorksiteRow,
  conditions: EnvironmentalConditions,
): Promise<ComplianceResult> {
  const result = evaluateForWorksite(worksite, conditions);

  await insertEvent(worksite.id, {
    type: "CONDITION_CHECK",
    title: "Conditions checked",
    details: `${conditions.temperatureF === null ? "—" : Math.round(conditions.temperatureF)}°F, ${
      conditions.relativeHumidity === null ? "—" : Math.round(conditions.relativeHumidity)
    }% humidity${conditions.source === "demo" ? " (demo data)" : ""}`,
    temperatureF: conditions.temperatureF,
    humidity: conditions.relativeHumidity,
  });

  if (result.status === "DATA_UNAVAILABLE") return result;

  const previous = await getMostRecentEventSignature(worksite.id);
  const current = signature(result);

  if (previous !== current) {
    if (result.status === "NORMAL") {
      // Only log a clear if there was a prior alert to clear.
      if (previous && previous.startsWith("ALERT_TRIGGERED")) {
        await insertEvent(worksite.id, {
          type: "STATUS_CLEARED",
          title: "Returned to normal",
          details: `${Math.round(result.primaryValueF ?? 0)}°F — below the ${result.thresholdF ?? 80}°F threshold.`,
          temperatureF: result.primaryValueF,
          regulation: result.regulation || null,
        });
      }
    } else {
      await insertEvent(worksite.id, {
        type: "ALERT_TRIGGERED",
        title: `${result.title} triggered`,
        details: `${Math.round(result.primaryValueF ?? 0)}°F — ${result.ruleTriggered}`,
        temperatureF: result.primaryValueF,
        regulation: result.regulation || null,
      });
    }
  }

  return result;
}

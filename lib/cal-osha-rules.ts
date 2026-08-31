/**
 * Deterministic California Title 8 heat illness prevention rules engine.
 *
 * This is the ONLY place that decides whether a legal threshold has been
 * crossed. Gemini (lib/gemini.ts) never sees raw conditions and never makes
 * this decision — it only rephrases the `ComplianceResult` this module
 * produces.
 *
 * Primary sources (not third-party summaries):
 *   - 8 CCR §3395 — Outdoor Heat Illness Prevention — https://www.dir.ca.gov/title8/3395.html
 *   - 8 CCR §3396 — Indoor Heat Illness Prevention  — https://www.dir.ca.gov/title8/3396.html
 *
 * Cal/OSHA is currently in an AB 2243 rulemaking process, so every numeric
 * threshold and citation lives in the THRESHOLDS / REGULATION constants
 * below — update rulemaking outcomes here, not in components.
 */

import type {
  ComplianceResult,
  EnvironmentalConditions,
  Industry,
  Workplace,
} from "./types";

export const THRESHOLDS = {
  outdoorShadeF: 80,
  outdoorHighHeatF: 95,
  indoorLowF: 82,
  indoorHighF: 87,
  /** Special-environment indoor tier collapses to the low threshold instead of 87°F. */
  indoorHighSpecialF: 82,
} as const;

export const REGULATION = {
  outdoorWater: "8 CCR §3395(c)",
  outdoorShade: "8 CCR §3395(d)",
  outdoorShadeAvailability: "8 CCR §3395(d)(2)",
  outdoorCooldown: "8 CCR §3395(d)(3)",
  outdoorHighHeat: "8 CCR §3395(e)",
  agricultureCooldownSchedule: "8 CCR §3395(e)(6)",
  indoor: "8 CCR §3396",
} as const;

export type IndoorSupervisorInputs = {
  heatRestrictiveClothing: boolean | null;
  highRadiantHeatArea: boolean | null;
};

export type ComplianceInput = {
  workplace: Workplace;
  industry: Industry;
  conditions: EnvironmentalConditions | null;
  indoorInputs?: IndoorSupervisorInputs;
  /**
   * True when new or returning (e.g. back from a 4+ day absence) employees
   * are on-site. §3395(h)/§3396(h) require closer supervision/observation
   * during their acclimatization period, independent of which temperature
   * tier is active — so this appends a standing action rather than changing
   * status or severity.
   */
  acclimatizationWatch?: boolean;
};

const WATER_ACTION = "Confirm sufficient drinking water is available (at least one quart/employee/hour standard).";

function dataUnavailable(): ComplianceResult {
  const now = new Date().toISOString();
  return {
    status: "DATA_UNAVAILABLE",
    title: "DATA UNAVAILABLE",
    severity: "critical",
    actions: [],
    regulation: "",
    metricUsed: "",
    triggeredAt: now,
    ruleTriggered: "Current conditions could not be retrieved from FortyGuard.",
    requiredResponse: "No compliance determination can be made until current conditions are retrieved.",
    primaryValueF: null,
  };
}

function evaluateOutdoor(conditions: EnvironmentalConditions, industry: Industry): ComplianceResult {
  const now = new Date().toISOString();
  const temp = conditions.temperatureF as number;

  if (temp >= THRESHOLDS.outdoorHighHeatF) {
    const isAgriculture = industry === "agriculture";
    const actions = [
      WATER_ACTION,
      "Maintain accessible shade for employees on recovery or rest periods.",
      "Maintain effective communication with employees (e.g., radio, phone, sight).",
      "Observe employees for signs and symptoms of heat illness.",
      "Confirm emergency-response procedures are ready.",
      "Hold a pre-shift high-heat meeting reviewing procedures and worker rights.",
      "Remind employees to drink water frequently.",
      "Remind employees of their right to take a preventative cool-down rest when needed.",
    ];
    if (isAgriculture) {
      actions.push("Provide a minimum 10-minute net preventative cool-down rest every 2 hours.");
    }
    return {
      status: isAgriculture ? "AGRICULTURE_HIGH_HEAT" : "HIGH_HEAT",
      title: isAgriculture ? "HIGH HEAT — AGRICULTURE" : "HIGH HEAT",
      severity: "critical",
      actions,
      regulation: isAgriculture ? REGULATION.agricultureCooldownSchedule : REGULATION.outdoorHighHeat,
      metricUsed: "Outdoor air temperature",
      triggeredAt: now,
      ruleTriggered: `Outdoor temperature reached ${temp}°F, at or above the ${THRESHOLDS.outdoorHighHeatF}°F high-heat threshold.`,
      requiredResponse: isAgriculture
        ? "High-heat procedures must be implemented, including a minimum 10-minute net cool-down rest every 2 hours."
        : "High-heat procedures must be implemented.",
      primaryValueF: temp,
      thresholdF: THRESHOLDS.outdoorHighHeatF,
    };
  }

  if (temp > THRESHOLDS.outdoorShadeF) {
    return {
      status: "SHADE_REQUIRED",
      title: "SHADE REQUIRED",
      severity: "warning",
      actions: [
        "Maintain accessible shade while employees are present.",
        WATER_ACTION,
        "Allow and encourage preventative cool-down rest whenever an employee feels the need.",
      ],
      regulation: REGULATION.outdoorShade,
      metricUsed: "Outdoor air temperature",
      triggeredAt: now,
      ruleTriggered: `Outdoor temperature reached ${temp}°F, above the ${THRESHOLDS.outdoorShadeF}°F shade threshold.`,
      requiredResponse: "Maintain accessible shade while employees are present.",
      primaryValueF: temp,
      thresholdF: THRESHOLDS.outdoorShadeF,
    };
  }

  return {
    status: "NORMAL",
    title: "NORMAL",
    severity: "normal",
    actions: [
      WATER_ACTION,
      "Ensure timely access to shade upon request, or shade meeting applicable requirements.",
      "Continue to allow preventative cool-down rest whenever an employee feels the need.",
    ],
    regulation: REGULATION.outdoorShadeAvailability,
    metricUsed: "Outdoor air temperature",
    triggeredAt: now,
    ruleTriggered: `Outdoor temperature is ${temp}°F, at or below the ${THRESHOLDS.outdoorShadeF}°F shade threshold.`,
    requiredResponse: "Continue normal heat-illness prevention procedures. Water and shade access remain required.",
    primaryValueF: temp,
    thresholdF: THRESHOLDS.outdoorShadeF,
  };
}

function evaluateIndoor(
  conditions: EnvironmentalConditions,
  indoorInputs?: IndoorSupervisorInputs,
): ComplianceResult {
  const now = new Date().toISOString();
  const temp = conditions.temperatureF as number;
  const heatIndex = conditions.heatIndexF ?? null;
  const clothing = indoorInputs?.heatRestrictiveClothing ?? null;
  const radiant = indoorInputs?.highRadiantHeatArea ?? null;
  const specialUnknown = clothing === null || radiant === null;
  const specialConditions = clothing === true || radiant === true;

  const metricUsed = heatIndex !== null ? `Indoor temperature (Heat Index: ${heatIndex}°F)` : "Indoor temperature";

  if (temp < THRESHOLDS.indoorLowF) {
    return {
      status: "NORMAL",
      title: "NORMAL",
      severity: "normal",
      actions: [WATER_ACTION, "Continue standard heat-illness prevention procedures."],
      regulation: REGULATION.indoor,
      metricUsed,
      triggeredAt: now,
      ruleTriggered: `Indoor temperature is ${temp}°F, below the ${THRESHOLDS.indoorLowF}°F §3396 trigger.`,
      requiredResponse: "Continue normal indoor heat-illness prevention procedures.",
      primaryValueF: temp,
      thresholdF: THRESHOLDS.indoorLowF,
    };
  }

  // Determine whether the higher-tier engineering/administrative control
  // requirement applies. It applies at 87°F (temp or heat index) always, or
  // at 82°F when the work area involves heat-restrictive clothing or high
  // radiant heat. If the supervisor hasn't answered those questions AND the
  // reading falls in the ambiguous 82-86°F band, we cannot determine the
  // tier — say so instead of guessing.
  const meetsHighByTemp = temp >= THRESHOLDS.indoorHighF || (heatIndex !== null && heatIndex >= THRESHOLDS.indoorHighF);
  const meetsHighBySpecial = specialConditions && temp >= THRESHOLDS.indoorHighSpecialF;
  const ambiguous = !meetsHighByTemp && specialUnknown && temp >= THRESHOLDS.indoorHighSpecialF;

  const baseActions = [
    WATER_ACTION,
    "Provide access to a cool-down area (shade, air conditioning, or other cooling).",
    "Allow and encourage preventative cool-down rest whenever an employee feels the need.",
    "Observe employees for signs and symptoms of heat illness.",
  ];

  if (meetsHighByTemp || meetsHighBySpecial) {
    return {
      status: "INDOOR_HEAT",
      title: "INDOOR HEAT — HIGH-HEAT CONTROLS",
      severity: "critical",
      actions: [
        ...baseActions,
        "Implement feasible engineering controls (e.g., air conditioning, increased airflow, isolating heat sources).",
        "Implement administrative controls (e.g., work/rest schedules, acclimatization, closer monitoring).",
        "Provide effective heat-illness prevention training specific to indoor high-heat conditions.",
      ],
      regulation: REGULATION.indoor,
      metricUsed,
      triggeredAt: now,
      ruleTriggered: meetsHighByTemp
        ? `Indoor temperature or heat index reached ${THRESHOLDS.indoorHighF}°F.`
        : `Indoor temperature reached ${THRESHOLDS.indoorHighSpecialF}°F in a work area with heat-restrictive clothing or high radiant heat.`,
      requiredResponse: "Engineering and administrative high-heat controls are required in addition to water, cool-down areas, and monitoring.",
      primaryValueF: temp,
      thresholdF: meetsHighByTemp ? THRESHOLDS.indoorHighF : THRESHOLDS.indoorHighSpecialF,
    };
  }

  const result: ComplianceResult = {
    status: "INDOOR_HEAT",
    title: "INDOOR HEAT",
    severity: "warning",
    actions: baseActions,
    regulation: REGULATION.indoor,
    metricUsed,
    triggeredAt: now,
    ruleTriggered: `Indoor temperature reached ${temp}°F, at or above the ${THRESHOLDS.indoorLowF}°F §3396 trigger.`,
    requiredResponse: "Provide water, a cool-down area, and monitor employees for heat illness.",
    primaryValueF: temp,
    thresholdF: THRESHOLDS.indoorLowF,
  };

  if (ambiguous) {
    result.missingInputs = ["heatRestrictiveClothing", "highRadiantHeatArea"];
    result.requiredResponse +=
      " Whether additional engineering/administrative controls are required cannot be determined until the indoor work-area questions are answered.";
  }

  return result;
}

export function evaluateCompliance(input: ComplianceInput): ComplianceResult {
  const { workplace, industry, conditions, indoorInputs, acclimatizationWatch } = input;

  if (!conditions || conditions.temperatureF === null) {
    return dataUnavailable();
  }

  const result = workplace === "outdoor" ? evaluateOutdoor(conditions, industry) : evaluateIndoor(conditions, indoorInputs);

  if (acclimatizationWatch) {
    result.actions = [
      ...result.actions,
      "New or returning employees on-site: provide close observation during their acclimatization period (first 14 days of heat exposure).",
    ];
  }

  return result;
}

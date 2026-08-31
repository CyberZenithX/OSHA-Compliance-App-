// Shared domain types for Mercury — the OSHA Heat Compliance App.

export type Workplace = "outdoor" | "indoor";
export type Industry = "construction" | "agriculture";

export type Worksite = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  workplace: Workplace;
  industry: Industry;
  /** Indoor-only supervisor inputs required by 8 CCR §3396 controls. Null until answered. */
  heatRestrictiveClothing: boolean | null;
  highRadiantHeatArea: boolean | null;
  createdAt: string;
};

/**
 * Normalized environmental snapshot, regardless of which FortyGuard
 * endpoints were used to assemble it.
 */
export type EnvironmentalConditions = {
  temperatureF: number | null;
  relativeHumidity: number | null;
  heatIndexF: number | null;
  apparentTemperatureF?: number | null;
  wetBulbTemperatureF?: number | null;
  observedAt: string;
  source: "fortyguard" | "demo";
};

export type EnvironmentalError = {
  code:
    | "MISSING_API_KEY"
    | "INVALID_LOCATION"
    | "UPSTREAM_TIMEOUT"
    | "UPSTREAM_ERROR"
    | "UPSTREAM_FAILED_TASK"
    | "UPSTREAM_NO_DATA"
    | "MALFORMED_RESPONSE"
    | "RATE_LIMITED"
    | "UNKNOWN";
  message: string;
};

export type EnvironmentalResult =
  | { ok: true; data: EnvironmentalConditions }
  | { ok: false; error: EnvironmentalError };

export type ComplianceStatus =
  | "NORMAL"
  | "SHADE_REQUIRED"
  | "HIGH_HEAT"
  | "AGRICULTURE_HIGH_HEAT"
  | "INDOOR_HEAT"
  | "DATA_UNAVAILABLE";

export type ComplianceSeverity = "normal" | "warning" | "critical";

export type ComplianceResult = {
  status: ComplianceStatus;
  title: string;
  severity: ComplianceSeverity;
  actions: string[];
  regulation: string;
  metricUsed: string;
  triggeredAt: string;
  /** Human explanation of the rule that fired, for the "Why am I seeing this?" panel. */
  ruleTriggered: string;
  requiredResponse: string;
  /** Numeric context for the UI (threshold cards, "2°F remaining", etc.) */
  primaryValueF: number | null;
  thresholdF?: number;
  /** Set when the indoor rule could not be fully evaluated because a supervisor input is missing. */
  missingInputs?: string[];
};

export type ComplianceEventType =
  | "CONDITION_CHECK"
  | "ALERT_TRIGGERED"
  | "STATUS_CLEARED"
  | "ACTION_ACKNOWLEDGED"
  /** A single required action from the checklist, confirmed as done by the supervisor. */
  | "ACTION_COMPLETED"
  // Retained so records logged by earlier versions still load and export cleanly.
  | "WATER_CONFIRMED"
  | "SHADE_CONFIRMED"
  | "COOLDOWN_LOGGED";

export type ComplianceEvent = {
  id: string;
  timestamp: string;
  type: ComplianceEventType;
  title: string;
  details: string;
  temperatureF?: number | null;
  humidity?: number | null;
  regulation?: string;
};

export type AlertMessage = {
  text: string;
  source: "gemini" | "fallback";
};

/** Structured facts handed to Gemini — never the other way around. */
export type AlertGenerationInput = {
  workplace: Workplace;
  industry: Industry;
  temperatureF: number | null;
  humidity: number | null;
  heatIndexF?: number | null;
  status: ComplianceStatus;
  actions: string[];
  regulation: string;
};

export type DashboardWorksite = {
  id: string;
  name: string;
  workplace: Workplace;
  industry: Industry;
  latitude: number;
  longitude: number;
  temperatureF: number | null;
  observedAt: string | null;
  status: ComplianceStatus;
  severity: ComplianceSeverity;
  title: string;
};

export type DashboardData = {
  worksites: DashboardWorksite[];
  recentEvents: (ComplianceEvent & { worksiteName?: string })[];
  stats: { worksiteCount: number; monitored: number; activeAlerts: number; eventsThisWeek: number };
};

export const DEMO_SCENARIO_IDS = [
  "normal-74",
  "shade-84",
  "construction-high-heat-96",
  "agriculture-high-heat-96",
  "indoor-83",
  "indoor-88",
  "data-unavailable",
] as const;

export type DemoScenarioId = (typeof DEMO_SCENARIO_IDS)[number];

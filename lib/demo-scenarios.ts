/**
 * Fixed demo scenarios for a reliable hackathon presentation if FortyGuard
 * is temporarily unavailable. These NEVER silently replace live data —
 * the UI must show a "DEMO DATA" label whenever one is active, and demo
 * mode overrides the worksite's workplace/industry only for the duration
 * it is active (clearly surfaced, never persisted as the real worksite
 * config).
 */

import type { DemoScenarioId, EnvironmentalConditions, Industry, Workplace } from "./types";

export type DemoScenario = {
  id: DemoScenarioId;
  label: string;
  workplace: Workplace;
  industry: Industry;
  conditions: EnvironmentalConditions | null;
};

function outdoor(temperatureF: number, relativeHumidity: number): EnvironmentalConditions {
  return {
    temperatureF,
    relativeHumidity,
    heatIndexF: temperatureF + Math.round(relativeHumidity / 20),
    apparentTemperatureF: null,
    wetBulbTemperatureF: null,
    observedAt: new Date().toISOString(),
    source: "demo",
  };
}

function indoor(temperatureF: number, relativeHumidity: number, heatIndexF: number): EnvironmentalConditions {
  return {
    temperatureF,
    relativeHumidity,
    heatIndexF,
    apparentTemperatureF: null,
    wetBulbTemperatureF: null,
    observedAt: new Date().toISOString(),
    source: "demo",
  };
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  { id: "normal-74", label: "74°F — Normal", workplace: "outdoor", industry: "construction", conditions: outdoor(74, 45) },
  { id: "shade-84", label: "84°F — Shade Required", workplace: "outdoor", industry: "construction", conditions: outdoor(84, 40) },
  {
    id: "construction-high-heat-96",
    label: "96°F — Construction High Heat",
    workplace: "outdoor",
    industry: "construction",
    conditions: outdoor(96, 35),
  },
  {
    id: "agriculture-high-heat-96",
    label: "96°F — Agriculture High Heat",
    workplace: "outdoor",
    industry: "agriculture",
    conditions: outdoor(96, 32),
  },
  { id: "indoor-83", label: "Indoor 83°F", workplace: "indoor", industry: "construction", conditions: indoor(83, 55, 84) },
  { id: "indoor-88", label: "Indoor 88°F", workplace: "indoor", industry: "construction", conditions: indoor(88, 50, 91) },
  { id: "data-unavailable", label: "Data Unavailable", workplace: "outdoor", industry: "construction", conditions: null },
];

export function getDemoScenario(id: DemoScenarioId): DemoScenario {
  const scenario = DEMO_SCENARIOS.find((s) => s.id === id);
  if (!scenario) throw new Error(`Unknown demo scenario: ${id}`);
  return scenario;
}

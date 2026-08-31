"use client";

import { useState } from "react";
import MapPicker from "@/components/MapPicker";
import { isWithinServiceArea } from "@/lib/service-area";
import type { Industry, Workplace } from "@/lib/types";

export type WorksiteFormValues = {
  name: string;
  latitude: number | null;
  longitude: number | null;
  workplace: Workplace;
  industry: Industry;
  heatRestrictiveClothing: boolean | null;
  highRadiantHeatArea: boolean | null;
};

const EMPTY: WorksiteFormValues = {
  name: "",
  latitude: null,
  longitude: null,
  workplace: "outdoor",
  industry: "construction",
  heatRestrictiveClothing: null,
  highRadiantHeatArea: null,
};

function Choice({
  label,
  description,
  selected,
  onClick,
}: {
  label: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex-1 rounded-lg border-2 p-4 text-left transition-colors ${
        selected ? "border-brand bg-brand/5" : "border-border bg-surface hover:bg-background"
      }`}
    >
      <span className="flex items-center gap-1.5 text-base font-semibold text-foreground">
        <span aria-hidden className={`text-sm text-brand ${selected ? "visible" : "invisible"}`}>
          ✓
        </span>
        {label}
      </span>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </button>
  );
}

function YesNo({
  question,
  value,
  onChange,
}: {
  question: string;
  value: boolean | null;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-foreground">{question}</span>
      <div className="flex gap-1">
        {[
          { label: "Yes", v: true },
          { label: "No", v: false },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            aria-pressed={value === opt.v}
            onClick={() => onChange(opt.v)}
            className={`min-h-11 rounded-md border px-4 py-1 text-sm font-medium ${
              value === opt.v
                ? "border-brand bg-brand text-brand-foreground"
                : "border-border bg-background text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function WorksiteForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<WorksiteFormValues>;
  submitLabel: string;
  onSubmit: (values: WorksiteFormValues) => Promise<string | null>;
}) {
  const [values, setValues] = useState<WorksiteFormValues>({ ...EMPTY, ...initial });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof WorksiteFormValues>(key: K, v: WorksiteFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  const hasLocation = values.latitude !== null && values.longitude !== null;
  const outside = hasLocation && !isWithinServiceArea(values.latitude!, values.longitude!);
  const valid = values.name.trim().length > 0 && hasLocation && !outside;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    const err = await onSubmit(values);
    if (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div>
        <label className="block text-sm font-semibold text-foreground" htmlFor="worksite-name">
          Worksite name
        </label>
        <input
          id="worksite-name"
          type="text"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="Riverside Grading — Phase 2"
          className="mt-2 w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground shadow-sm"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-foreground">Location</label>
        <div className="mt-2">
          <MapPicker
            latitude={values.latitude}
            longitude={values.longitude}
            onChange={(lat, lon) => {
              set("latitude", lat);
              set("longitude", lon);
            }}
          />
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-foreground">Workplace</legend>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Choice
            label="Outdoor"
            description="Construction sites, farms, outdoor labor."
            selected={values.workplace === "outdoor"}
            onClick={() => set("workplace", "outdoor")}
          />
          <Choice
            label="Indoor"
            description="Warehouses, indoor facilities."
            selected={values.workplace === "indoor"}
            onClick={() => set("workplace", "indoor")}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-foreground">Industry</legend>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Choice
            label="Construction"
            description="8 CCR §3395 high-heat procedures apply at ≥95°F."
            selected={values.industry === "construction"}
            onClick={() => set("industry", "construction")}
          />
          <Choice
            label="Agriculture"
            description="Adds the scheduled 10-min cool-down rest at ≥95°F."
            selected={values.industry === "agriculture"}
            onClick={() => set("industry", "agriculture")}
          />
        </div>
      </fieldset>

      {values.workplace === "indoor" && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-sm font-semibold text-foreground">Indoor work-area conditions (8 CCR §3396)</p>
          <p className="mt-1 text-sm text-muted">
            These determine whether the lower 82°F high-heat-control threshold applies instead of 87°F.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <YesNo
              question="Does this work area involve heat-restrictive clothing?"
              value={values.heatRestrictiveClothing}
              onChange={(v) => set("heatRestrictiveClothing", v)}
            />
            <YesNo
              question="Is this a high-radiant-heat work area?"
              value={values.highRadiantHeatArea}
              onChange={(v) => set("highRadiantHeatArea", v)}
            />
          </div>
        </div>
      )}

      <div>
        <button
          type="submit"
          disabled={!valid || busy}
          className="min-h-11 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : submitLabel}
        </button>
        {error && <p className="mt-2 text-sm text-status-critical">{error}</p>}
        {outside && !error && (
          <p className="mt-2 text-sm text-status-critical">Pick a location inside California to continue.</p>
        )}
      </div>
    </form>
  );
}

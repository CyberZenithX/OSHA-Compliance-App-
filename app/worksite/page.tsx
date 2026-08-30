"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MapPicker from "@/components/MapPicker";
import Nav from "@/components/Nav";
import Disclaimer from "@/components/Disclaimer";
import { useWorksite } from "@/hooks/useWorksite";
import { newId } from "@/lib/storage";
import type { Industry, Workplace } from "@/lib/types";

function Card({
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
      className={`flex-1 rounded-lg border-2 p-4 text-left transition-colors ${
        selected ? "border-brand bg-brand/5" : "border-border bg-surface hover:bg-background"
      }`}
    >
      <span className="text-base font-semibold text-foreground">{label}</span>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </button>
  );
}

export default function WorksitePage() {
  const router = useRouter();
  const { worksite, hydrated, setWorksite } = useWorksite();

  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [workplace, setWorkplace] = useState<Workplace>("outdoor");
  const [industry, setIndustry] = useState<Industry>("construction");
  const [heatRestrictiveClothing, setHeatRestrictiveClothing] = useState<boolean | null>(null);
  const [highRadiantHeatArea, setHighRadiantHeatArea] = useState<boolean | null>(null);

  useEffect(() => {
    if (!worksite) return;
    setName(worksite.name);
    setLatitude(worksite.latitude);
    setLongitude(worksite.longitude);
    setWorkplace(worksite.workplace);
    setIndustry(worksite.industry);
    setHeatRestrictiveClothing(worksite.heatRestrictiveClothing);
    setHighRadiantHeatArea(worksite.highRadiantHeatArea);
  }, [worksite]);

  if (!hydrated) return null;

  const isValid = name.trim().length > 0 && latitude !== null && longitude !== null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || latitude === null || longitude === null) return;

    setWorksite({
      id: worksite?.id ?? newId(),
      name: name.trim(),
      latitude,
      longitude,
      workplace,
      industry,
      heatRestrictiveClothing,
      highRadiantHeatArea,
      createdAt: worksite?.createdAt ?? new Date().toISOString(),
    });
    router.push("/monitor");
  }

  return (
    <div className="flex flex-1 flex-col pb-16 sm:pb-0">
      {worksite && <Nav />}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-foreground">{worksite ? "Worksite Settings" : "Create a Worksite"}</h1>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-8">
          <div>
            <label className="block text-sm font-semibold text-foreground" htmlFor="worksite-name">
              Worksite name
            </label>
            <input
              id="worksite-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Riverside Construction Site"
              className="mt-2 w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground shadow-sm"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground">Location</label>
            <div className="mt-2">
              <MapPicker
                latitude={latitude}
                longitude={longitude}
                onChange={(lat, lon) => {
                  setLatitude(lat);
                  setLongitude(lon);
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground">Workplace</label>
            <div className="mt-2 flex gap-3">
              <Card
                label="Outdoor"
                description="Construction sites, farms, outdoor labor."
                selected={workplace === "outdoor"}
                onClick={() => setWorkplace("outdoor")}
              />
              <Card
                label="Indoor"
                description="Warehouses, indoor facilities."
                selected={workplace === "indoor"}
                onClick={() => setWorkplace("indoor")}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-foreground">Industry</label>
            <div className="mt-2 flex gap-3">
              <Card
                label="Construction"
                description="8 CCR §3395 high-heat procedures apply at ≥95°F."
                selected={industry === "construction"}
                onClick={() => setIndustry("construction")}
              />
              <Card
                label="Agriculture"
                description="Adds scheduled 10-min cool-down rest at ≥95°F."
                selected={industry === "agriculture"}
                onClick={() => setIndustry("agriculture")}
              />
            </div>
          </div>

          {workplace === "indoor" && (
            <div className="rounded-lg border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">Indoor work-area conditions (8 CCR §3396)</p>
              <p className="mt-1 text-sm text-muted">
                These determine whether the lower 82°F high-heat-control threshold applies instead of 87°F.
              </p>

              <div className="mt-3 flex flex-col gap-3">
                <YesNoQuestion
                  question="Does this work area involve heat-restrictive clothing?"
                  value={heatRestrictiveClothing}
                  onChange={setHeatRestrictiveClothing}
                />
                <YesNoQuestion
                  question="Is this a high-radiant-heat work area?"
                  value={highRadiantHeatArea}
                  onChange={setHighRadiantHeatArea}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!isValid}
            className="rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {worksite ? "Save Changes" : "Start Monitoring"}
          </button>
        </form>
      </main>
      <Disclaimer />
    </div>
  );
}

function YesNoQuestion({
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
            onClick={() => onChange(opt.v)}
            className={`rounded-md border px-3 py-1 text-sm font-medium ${
              value === opt.v ? "border-brand bg-brand text-brand-foreground" : "border-border bg-background text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

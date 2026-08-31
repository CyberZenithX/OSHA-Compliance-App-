"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PageHeader from "@/components/app/PageHeader";
import WorksiteForm, { type WorksiteFormValues } from "@/components/app/WorksiteForm";
import { useWorksite } from "@/hooks/useWorksite";
import { apiSend } from "@/lib/api-client";
import type { WorksiteRow } from "@/lib/db/types";

export default function WorksiteSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { worksite, loading, error } = useWorksite(id);

  async function save(values: WorksiteFormValues): Promise<string | null> {
    try {
      await apiSend<{ worksite: WorksiteRow }>(`/api/worksites/${id}`, "PATCH", {
        name: values.name.trim(),
        latitude: values.latitude,
        longitude: values.longitude,
        workplace: values.workplace,
        industry: values.industry,
        heatRestrictiveClothing: values.heatRestrictiveClothing,
        highRadiantHeatArea: values.highRadiantHeatArea,
      });
      router.push(`/app/worksites/${id}`);
      router.refresh();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Could not save changes.";
    }
  }

  return (
    <>
      <PageHeader
        title="Worksite settings"
        actions={
          <Link
            href={`/app/worksites/${id}`}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-background"
          >
            Back to monitor
          </Link>
        }
      />
      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : error || !worksite ? (
        <p className="text-sm text-status-critical">{error ?? "Worksite not found."}</p>
      ) : (
        <WorksiteForm
          key={worksite.id}
          initial={{
            name: worksite.name,
            latitude: worksite.latitude,
            longitude: worksite.longitude,
            workplace: worksite.workplace,
            industry: worksite.industry,
            heatRestrictiveClothing: worksite.heatRestrictiveClothing,
            highRadiantHeatArea: worksite.highRadiantHeatArea,
          }}
          submitLabel="Save changes"
          onSubmit={save}
        />
      )}
    </>
  );
}

"use client";

import { useRouter } from "next/navigation";
import PageHeader from "@/components/app/PageHeader";
import WorksiteForm, { type WorksiteFormValues } from "@/components/app/WorksiteForm";
import { apiSend } from "@/lib/api-client";
import type { WorksiteRow } from "@/lib/db/types";

export default function NewWorksitePage() {
  const router = useRouter();

  async function create(values: WorksiteFormValues): Promise<string | null> {
    try {
      const { worksite } = await apiSend<{ worksite: WorksiteRow }>("/api/worksites", "POST", {
        name: values.name.trim(),
        latitude: values.latitude,
        longitude: values.longitude,
        workplace: values.workplace,
        industry: values.industry,
        heatRestrictiveClothing: values.heatRestrictiveClothing,
        highRadiantHeatArea: values.highRadiantHeatArea,
      });
      router.push(`/app/worksites/${worksite.id}`);
      router.refresh();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Could not create the worksite.";
    }
  }

  return (
    <>
      <PageHeader title="Add a worksite" description="Drop a pin inside California and set the work type." />
      <WorksiteForm submitLabel="Start monitoring" onSubmit={create} />
    </>
  );
}

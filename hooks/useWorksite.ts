"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet } from "@/lib/api-client";
import { setLastWorksiteId } from "@/lib/storage";
import type { WorksiteRow } from "@/lib/db/types";

export function useWorksite(id: string | null) {
  const [worksite, setWorksite] = useState<WorksiteRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { worksite } = await apiGet<{ worksite: WorksiteRow }>(`/api/worksites/${id}`);
      setWorksite(worksite);
      setError(null);
      setLastWorksiteId(worksite.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load worksite.");
      setWorksite(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { worksite, loading, error, reload };
}

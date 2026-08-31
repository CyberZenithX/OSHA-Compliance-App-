"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiSend } from "@/lib/api-client";
import type { WorksiteRow } from "@/lib/db/types";

export function useWorksites() {
  const [worksites, setWorksites] = useState<WorksiteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { worksites } = await apiGet<{ worksites: WorksiteRow[] }>("/api/worksites");
      setWorksites(worksites);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load worksites.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const remove = useCallback(
    async (id: string) => {
      await apiSend(`/api/worksites/${id}`, "DELETE");
      await reload();
    },
    [reload],
  );

  return { worksites, loading, error, reload, remove };
}

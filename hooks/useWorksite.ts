"use client";

import { useCallback, useEffect, useState } from "react";
import { clearWorksite, loadWorksite, saveWorksite } from "@/lib/storage";
import type { Worksite } from "@/lib/types";

export function useWorksite() {
  const [worksite, setWorksiteState] = useState<Worksite | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setWorksiteState(loadWorksite());
    setHydrated(true);
  }, []);

  const setWorksite = useCallback((next: Worksite) => {
    saveWorksite(next);
    setWorksiteState(next);
  }, []);

  const updateWorksite = useCallback((patch: Partial<Worksite>) => {
    setWorksiteState((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveWorksite(next);
      return next;
    });
  }, []);

  const removeWorksite = useCallback(() => {
    clearWorksite();
    setWorksiteState(null);
  }, []);

  return { worksite, hydrated, setWorksite, updateWorksite, removeWorksite };
}

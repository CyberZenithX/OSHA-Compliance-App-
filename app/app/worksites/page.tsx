"use client";

import Link from "next/link";
import { useState } from "react";
import PageHeader from "@/components/app/PageHeader";
import EmptyState from "@/components/app/EmptyState";
import { useWorksites } from "@/hooks/useWorksites";

export default function WorksitesPage() {
  const { worksites, loading, error, remove } = useWorksites();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function onDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"? Its readings and activity log are removed too.`)) return;
    setBusyId(id);
    try {
      await remove(id);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Worksites"
        description="Every site your crews are on. Each has its own live status and configuration."
        actions={
          <Link
            href="/app/worksites/new"
            className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-brand-foreground"
          >
            Add worksite
          </Link>
        }
      />

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : error ? (
        <p className="text-sm text-status-critical">{error}</p>
      ) : worksites.length === 0 ? (
        <EmptyState
          title="No worksites yet"
          body="Add your first California worksite to start monitoring conditions and compliance."
          cta={{ href: "/app/worksites/new", label: "Add worksite" }}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Location</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {worksites.map((w) => (
                <tr key={w.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/app/worksites/${w.id}`} className="font-medium text-brand underline">
                      {w.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {w.workplace === "outdoor" ? "Outdoor" : "Indoor"} ·{" "}
                    {w.industry === "construction" ? "Construction" : "Agriculture"}
                  </td>
                  <td className="hidden px-4 py-3 tabular-nums text-muted sm:table-cell">
                    {w.latitude.toFixed(4)}, {w.longitude.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/app/worksites/${w.id}/settings`}
                      className="mr-3 text-sm text-muted underline hover:text-foreground"
                    >
                      Settings
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(w.id, w.name)}
                      disabled={busyId === w.id}
                      className="text-sm text-status-critical underline disabled:opacity-50"
                    >
                      {busyId === w.id ? "Deleting…" : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { listWorksites } from "@/lib/db/worksites";
import { latestReadingByWorksite, readingToConditions } from "@/lib/db/readings";
import { listEventsForOrg, toComplianceEvent, countEventsForOrgSince } from "@/lib/db/events";
import { evaluateForWorksite } from "@/lib/compliance-service";
import type { DashboardWorksite } from "@/lib/types";

export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  const [worksites, latest, recentRows, eventsWeek] = await Promise.all([
    listWorksites(auth.orgId),
    latestReadingByWorksite(auth.orgId),
    listEventsForOrg(auth.orgId, 8),
    countEventsForOrgSince(auth.orgId, 7),
  ]);

  const cards: DashboardWorksite[] = worksites.map((w) => {
    const reading = latest[w.id] ?? null;
    const conditions = reading ? readingToConditions(reading) : null;
    const result = evaluateForWorksite(w, conditions);
    return {
      id: w.id,
      name: w.name,
      workplace: w.workplace,
      industry: w.industry,
      latitude: w.latitude,
      longitude: w.longitude,
      temperatureF: reading?.temperatureF ?? null,
      observedAt: reading?.observedAt ?? null,
      status: result.status,
      severity: result.severity,
      title: result.title,
    };
  });

  const activeAlerts = cards.filter((c) => c.severity === "critical" || c.severity === "warning").length;
  const monitored = cards.filter((c) => c.temperatureF !== null).length;

  return NextResponse.json({
    worksites: cards,
    recentEvents: recentRows.map((r) => ({ ...toComplianceEvent(r), worksiteName: r.worksiteName })),
    stats: {
      worksiteCount: worksites.length,
      monitored,
      activeAlerts,
      eventsThisWeek: eventsWeek,
    },
  });
}

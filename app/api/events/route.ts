import { NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { listEventsForOrg, toComplianceEvent } from "@/lib/db/events";

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  const limitParam = Number(new URL(req.url).searchParams.get("limit"));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 200;

  const rows = await listEventsForOrg(auth.orgId, limit);
  const events = rows.map((r) => ({ ...toComplianceEvent(r), worksiteName: r.worksiteName }));
  return NextResponse.json({ events });
}

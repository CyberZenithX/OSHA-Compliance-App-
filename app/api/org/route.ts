import { NextResponse } from "next/server";
import { requireSession, badRequest } from "@/lib/api-auth";
import { getOrg, listInvoices, listNotificationChannels, updateOrg } from "@/lib/db/orgs";

export async function GET() {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;
  const [org, invoices, channels] = await Promise.all([
    getOrg(auth.orgId),
    listInvoices(auth.orgId),
    listNotificationChannels(auth.orgId),
  ]);
  return NextResponse.json({ org, invoices, channels });
}

export async function PATCH(req: Request) {
  const auth = await requireSession();
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid request body.");
  }
  const b = (body ?? {}) as Record<string, unknown>;

  const patch: Parameters<typeof updateOrg>[1] = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim();
  if ("logoUrl" in b) patch.logoUrl = typeof b.logoUrl === "string" && b.logoUrl.trim() ? b.logoUrl.trim() : null;

  const org = await updateOrg(auth.orgId, patch);
  return NextResponse.json({ org });
}

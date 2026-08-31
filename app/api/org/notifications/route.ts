import { NextResponse } from "next/server";
import { requireSession, badRequest } from "@/lib/api-auth";
import { listNotificationChannels, setNotificationChannelEnabled } from "@/lib/db/orgs";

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
  if (typeof b.id !== "string" || typeof b.enabled !== "boolean") {
    return badRequest("id and enabled are required.");
  }

  await setNotificationChannelEnabled(auth.orgId, b.id, b.enabled);
  const channels = await listNotificationChannels(auth.orgId);
  return NextResponse.json({ channels });
}

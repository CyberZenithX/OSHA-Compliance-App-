import { NextRequest, NextResponse } from "next/server";
import { generateAlert } from "@/lib/gemini";
import type { AlertGenerationInput, AlertMessage, ComplianceResult } from "@/lib/types";

export async function POST(req: NextRequest): Promise<NextResponse<AlertMessage | { error: string }>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { input, result } = (body ?? {}) as { input?: AlertGenerationInput; result?: ComplianceResult };
  if (!input || !result) {
    return NextResponse.json({ error: "Missing input or result." }, { status: 400 });
  }

  const alert = await generateAlert(input, result);
  return NextResponse.json(alert);
}

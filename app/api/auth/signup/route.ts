import { NextResponse } from "next/server";
import { createOrg } from "@/lib/db/orgs";
import { createUser, emailExists } from "@/lib/db/users";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { name, email, password, orgName } = (body ?? {}) as Record<string, unknown>;

  if (typeof name !== "string" || name.trim().length < 2) {
    return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  }
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (await emailExists(email)) {
    return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
  }

  const renews = new Date();
  renews.setDate(renews.getDate() + 14);

  const org = await createOrg({
    name: typeof orgName === "string" && orgName.trim() ? orgName.trim() : `${name.trim()}'s Organization`,
    plan: "trial",
    planSeats: 3,
    planRenewsAt: renews.toISOString(),
  });

  const user = await createUser({
    orgId: org.id,
    email: email.trim(),
    passwordHash: hashPassword(password),
    name: name.trim(),
    role: "owner",
  });

  await setSessionCookie({ userId: user.id, orgId: org.id });
  return NextResponse.json({ ok: true });
}

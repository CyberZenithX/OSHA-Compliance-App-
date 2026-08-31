import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  // Only bounce to the app when the session is real (user + org still exist).
  if (await getSessionContext()) redirect("/app");
  return <LoginForm />;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import SignupForm from "@/components/auth/SignupForm";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignupPage() {
  if (await getSessionContext()) redirect("/app");
  return <SignupForm />;
}

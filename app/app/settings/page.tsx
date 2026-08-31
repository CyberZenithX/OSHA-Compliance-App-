import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/app/PageHeader";
import OrgSettingsForm from "@/components/app/OrgSettingsForm";
import NotificationSettings from "@/components/app/NotificationSettings";
import { getSessionContext } from "@/lib/auth";
import { listNotificationChannels } from "@/lib/db/orgs";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const channels = await listNotificationChannels(ctx.org.id);

  return (
    <>
      <PageHeader title="Settings" description="Workspace profile, notifications, and your account." />

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Organization</h2>
        <div className="mt-3">
          <OrgSettingsForm initialName={ctx.org.name} initialLogoUrl={ctx.org.logoUrl} />
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Alert routing</h2>
        <p className="mt-1 text-sm text-muted">
          Where critical heat alerts are sent when a threshold is crossed. (Delivery is stubbed in this prototype.)
        </p>
        <div className="mt-3">
          <NotificationSettings initialChannels={channels} />
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Your account</h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Name</dt>
            <dd className="text-foreground">{ctx.user.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="text-foreground">{ctx.user.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Role</dt>
            <dd className="capitalize text-foreground">{ctx.user.role}</dd>
          </div>
          <div>
            <dt className="text-muted">Member since</dt>
            <dd className="text-foreground">
              {new Date(ctx.user.createdAt).toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" })}
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}

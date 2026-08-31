import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/app/PageHeader";
import InviteMemberForm from "@/components/app/InviteMemberForm";
import { getSessionContext } from "@/lib/auth";
import { listOrgMembers } from "@/lib/db/users";

export const metadata: Metadata = { title: "Team" };

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  supervisor: "Supervisor",
  viewer: "Viewer",
};

export default async function TeamPage() {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const members = await listOrgMembers(ctx.org.id);

  return (
    <>
      <PageHeader
        title="Team"
        description={`${members.length} of ${ctx.org.planSeats} seats used on the ${ctx.org.plan} plan.`}
      />

      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3 font-medium text-foreground">
                  {m.name}
                  {m.id === ctx.user.id && <span className="ml-2 text-xs text-muted">(you)</span>}
                </td>
                <td className="px-4 py-3 text-muted">{m.email}</td>
                <td className="px-4 py-3 text-muted">{ROLE_LABEL[m.role] ?? m.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-foreground">Invite a team member</h2>
        <p className="mt-1 text-sm text-muted">They&apos;ll get an email with a link to join {ctx.org.name}.</p>
        <div className="mt-3">
          <InviteMemberForm />
        </div>
      </div>
    </>
  );
}

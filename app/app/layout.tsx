import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import Sidebar from "@/components/app/Sidebar";
import Topbar from "@/components/app/Topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");

  const { user, org } = ctx;

  return (
    <div className="flex min-h-full flex-col bg-background lg:flex-row">
      <Sidebar orgName={org.name} plan={org.plan} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          orgName={org.name}
          user={{ name: user.name, email: user.email, role: user.role }}
        />
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

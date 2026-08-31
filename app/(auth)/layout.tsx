import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-background">
      <header className="px-4 py-5 sm:px-6">
        <Link href="/" className="text-sm font-semibold tracking-wide text-brand">
          MERCURY <span className="font-normal text-muted">· OSHA Heat Compliance</span>
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}

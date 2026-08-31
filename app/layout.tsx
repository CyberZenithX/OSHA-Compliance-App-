import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mercury — OSHA Heat Compliance",
    template: "%s · Mercury",
  },
  description:
    "Mercury is the OSHA heat compliance app for California worksites: live conditions, deterministic Cal/OSHA §3395 / §3396 rules, and a timestamped record of every supervisor action.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}

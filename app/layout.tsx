import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mercury — OSHA Heat Compliance App",
  description: "Live worksite conditions, deterministic Cal/OSHA heat rules, and timestamped supervisor action.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}

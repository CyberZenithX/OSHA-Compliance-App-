import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "California Heat Compliance Monitor",
  description: "Live worksite conditions, deterministic Cal/OSHA heat rules, and timestamped supervisor action.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col font-sans" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

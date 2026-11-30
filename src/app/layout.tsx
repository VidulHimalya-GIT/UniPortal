import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "UniPortal", template: "%s · UniPortal" },
  description: "IIT student intranet: timetables, modules, calendar, notices and documents in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:p-2">
          Skip to content
        </a>
        <Suspense fallback={<div className="h-14 border-b border-slate-200 bg-white" />}>
          <SiteHeader />
        </Suspense>
        <div id="main" className="flex-1">{children}</div>
      </body>
    </html>
  );
}

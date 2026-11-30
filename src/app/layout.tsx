import type { Metadata } from "next";
import { Playfair_Display, Public_Sans } from "next/font/google";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: { default: "UniPortal", template: "%s · UniPortal" },
  description: "IIT student intranet: timetables, modules, calendar, notices and documents in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} ${playfair.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-[var(--shadow-lift)]">
          Skip to content
        </a>
        <Suspense fallback={<div className="h-[4.5rem] border-b border-line bg-surface" />}>
          <SiteHeader />
        </Suspense>
        <div id="main" className="flex flex-1 flex-col pb-16">{children}</div>
      </body>
    </html>
  );
}

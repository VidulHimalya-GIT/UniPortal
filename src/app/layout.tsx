import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "UniPortal", template: "%s · UniPortal" },
  description: "IIT student intranet: timetables, modules, calendar, notices and documents in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow-lg">
          Skip to content
        </a>
        <Suspense fallback={<div className="h-[4.5rem] border-b border-line bg-surface" />}>
          <SiteHeader />
        </Suspense>
        <div id="main" className="flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}

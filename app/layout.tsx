import type { Metadata } from "next";
import { connection } from "next/server";
import { siteMetadata } from "@/lib/site-metadata";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { SiteHeaderFallback } from "@/components/site-header-shell";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

export const metadata: Metadata = siteMetadata;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Every HTML response needs request-time rendering for its fresh CSP nonce.
  await connection();
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <Providers>
          <Suspense fallback={<SiteHeaderFallback />}><SiteHeader /></Suspense>
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}

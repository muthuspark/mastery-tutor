import type { Metadata } from "next";
import { siteMetadata } from "@/lib/site-metadata";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { SiteHeaderFallback } from "@/components/site-header-shell";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

export const metadata: Metadata = siteMetadata;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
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

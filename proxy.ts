import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(32).toString("base64");
  const development = process.env.NODE_ENV === "development";
  const httpsDeployment = !development && process.env.BETTER_AUTH_URL?.startsWith("https://");
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    // KaTeX, Mermaid SVGs, and React components use inline styles.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://upload.wikimedia.org https://commons.wikimedia.org",
    "font-src 'self'",
    `connect-src 'self'${development ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    ...(httpsDeployment ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  // Overwrite client-supplied values. Next reads the request CSP to nonce its scripts.
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  // Nonces belong to one response and must never be reused by a shared cache.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Include page navigations and prefetches; leave API and static asset caching alone.
  matcher: ["/((?!api(?:/|$)|_next/|images/|fonts/|favicon.ico$|icon.svg$|robots.txt$|sitemap.xml$).*)"],
};

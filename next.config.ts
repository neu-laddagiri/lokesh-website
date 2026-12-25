import type { NextConfig } from "next";

/** What every response says about how it may be used. Only this site may frame its pages (it does, for live sites). */
const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "frame-ancestors 'self'; base-uri 'self'",
};

const nextConfig: NextConfig = {
  reactCompiler: true,
  poweredByHeader: false,
  env: {
    // The footer's "Updated": the month this build was made, in Boston.
    SITE_UPDATED: new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", year: "numeric" }),
  },
  async headers() {
    return [{ source: "/:path*", headers: Object.entries(HEADERS).map(([key, value]) => ({ key, value })) }];
  },
  experimental: {
    // React's <ViewTransition> for route changes and shared-element morphs.
    viewTransition: true,
  },
};

export default nextConfig;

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
    return [
      { source: "/:path*", headers: Object.entries(HEADERS).map(([key, value]) => ({ key, value })) },
      // Other sites can't load the photos, pictures and models off this one. Link previews have theirs outside these folders.
      { source: "/:folder(images|v4|v5)/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "same-site" }] },
      // Syllabi and assignments are the instructors': they are here to be read beside a course, not to be found under this name.
      { source: "/documents/:file(.*(?:syllabus|instructions|project-spec|alumni-panel).*)", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  // AGENTS.md is written by hand.
  agentRules: false,
};

export default nextConfig;

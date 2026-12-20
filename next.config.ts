import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // React's <ViewTransition> for route changes and shared-element morphs.
    viewTransition: true,
  },
};

export default nextConfig;

import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Data for the pages, nothing to read.
      disallow: "/api/",
    },
    sitemap: "https://www.lokeshaddagiri.com/sitemap.xml",
  };
}

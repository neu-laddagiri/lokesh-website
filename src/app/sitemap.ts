import type { MetadataRoute } from "next";
import { projects } from "@/lib/projects";
import { CLASS_PROJECTS } from "@/lib/course-projects";
import { courses } from "@/lib/courses";

const BASE_URL = "https://www.lokeshaddagiri.com";

/**
 * Every page, from the lists the pages are built from. Without dates: a release rebuilds all of them, and a sitemap that
 * calls every page new each time teaches search engines to ignore what it says.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "/projects",
    "/greece-2026",
    "/fbc",
    "/coursework",
    ...[...projects, ...CLASS_PROJECTS].map((p) => `/projects/${p.id}`),
    ...Object.keys(courses).map((slug) => `/coursework/${slug}`),
  ].map((path) => ({ url: BASE_URL + path }));
}

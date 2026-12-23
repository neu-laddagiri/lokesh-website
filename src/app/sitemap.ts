import type { MetadataRoute } from "next";
import { projects } from "@/lib/projects";
import { CLASS_PROJECTS } from "@/lib/course-projects";
import { courses } from "@/lib/courses";

const BASE_URL = "https://www.lokeshaddagiri.com";

/** Every course page, from the same list the course pages are built from. */
const courseworkRoutes = Object.keys(courses);

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: BASE_URL,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/projects`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${BASE_URL}/greece-2026`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${BASE_URL}/fbc`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/coursework`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    // Every project page: the projects, and the class projects that have pages of their own.
    ...[...projects.map((p) => p.id), ...CLASS_PROJECTS.map((p) => p.id)].map((id) => ({
      url: `${BASE_URL}/projects/${id}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
    ...courseworkRoutes.map((slug) => ({
      url: `${BASE_URL}/coursework/${slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}

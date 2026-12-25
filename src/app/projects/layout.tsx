import type { Metadata } from "next";

const description =
  "Every project with its numbers and sources: 35,000 bank complaints, Premier League referees, ten funds around a Fed hike, a campus strategy, and two apps.";

export const metadata: Metadata = {
  title: "Projects",
  description,
  alternates: {
    canonical: "/projects",
  },
  // The preview image is opengraph-image.png beside this file.
  openGraph: {
    title: "Projects | Lokesh Addagiri",
    description,
    url: "/projects",
  },
  twitter: {
    card: "summary_large_image",
    title: "Projects | Lokesh Addagiri",
    description,
  },
};

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

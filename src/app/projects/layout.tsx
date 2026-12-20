import type { Metadata } from "next";

const description =
  "Every project by Lokesh Addagiri with its numbers and sources: 35,000 CFPB complaints, a Premier League referee study, the Rifflect campus strategy, Rate Shifts, SEC athletic spending, a 195-working-day rollout plan, and the CardEdge and IG Wrapped apps.";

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

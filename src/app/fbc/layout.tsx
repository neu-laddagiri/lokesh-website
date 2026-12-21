import type { Metadata } from "next";

const description =
  "Lokesh Addagiri's work with Northeastern's Family Business Consulting Club: the Rifflect campus expansion strategy, the club's website, and the Project Manager role for Spring 2027.";

// The preview image is opengraph-image.png beside this file (the funnel at six campuses).
export const metadata: Metadata = {
  title: "Family Business Consulting Club",
  description,
  alternates: {
    canonical: "/fbc",
  },
  openGraph: {
    title: "Family Business Consulting Club | Lokesh Addagiri",
    description,
    url: "/fbc",
  },
  twitter: {
    card: "summary_large_image",
    title: "Family Business Consulting Club | Lokesh Addagiri",
    description,
  },
};

export default function FbcLayout({ children }: { children: React.ReactNode }) {
  return children;
}

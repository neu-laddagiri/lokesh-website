import type { Metadata } from "next";

const description =
  "Five weeks based in Athens on Northeastern’s summer program: three courses, a 4.0, ten flights across six airports, and one detour to Rome.";

export const metadata: Metadata = {
  alternates: { canonical: "/greece-2026" },
  title: "Greece 2026",
  description,
  // The preview image is opengraph-image.png beside this file.
  openGraph: {
    title: "Greece 2026 | Lokesh Addagiri",
    description,
    url: "/greece-2026",
  },
  twitter: {
    card: "summary_large_image",
    title: "Greece 2026 | Lokesh Addagiri",
    description,
  },
};

export default function Greece2026Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

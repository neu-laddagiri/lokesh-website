import type { Metadata } from "next";
import { academicSemesters } from "@/lib/coursework-archive";
import { EDUCATION, coursesCompleted, documentsPublished } from "@/lib/site-facts";

const first = academicSemesters[0].label;
const last = academicSemesters[academicSemesters.length - 1].label;

const description = `${coursesCompleted} courses at ${EDUCATION.school} and the American College of Greece, ${first} through ${last}, with ${documentsPublished} published documents: reports, slides, posters, and a workbook.`;

// The preview image is opengraph-image.png beside this file (the index box); course pages share it.
export const metadata: Metadata = {
  alternates: { canonical: "/coursework" },
  // The root layout's template adds " | Lokesh Addagiri".
  title: "Coursework archive",
  description,
  openGraph: {
    title: "Coursework archive | Lokesh Addagiri",
    description,
    url: "/coursework",
  },
  twitter: {
    card: "summary_large_image",
    title: "Coursework archive | Lokesh Addagiri",
    description,
  },
};

export default function CourseworkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

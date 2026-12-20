import type { Metadata } from "next";
import { academicSemesters } from "@/lib/coursework-archive";
import { EDUCATION, coursesCompleted, documentsPublished } from "@/lib/site-facts";

const first = academicSemesters[0].label;
const last = academicSemesters[academicSemesters.length - 1].label;

export const metadata: Metadata = {
  alternates: { canonical: "/coursework" },
  // The root layout's template adds " | Lokesh Addagiri".
  title: "Coursework archive",
  description: `${coursesCompleted} courses at ${EDUCATION.school} and the American College of Greece, ${first} through ${last}, with ${documentsPublished} published documents: reports, slides, posters, and a workbook.`,
};

export default function CourseworkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

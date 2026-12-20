import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoursePage } from "@/components/course/course-page";
import { courses, type MigratedSlug } from "@/lib/courses";

/**
 * Every course that has moved into src/lib/courses renders through one
 * template. Courses not yet migrated keep their own folder, which wins over
 * this dynamic segment.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(courses).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

function find(slug: string) {
  return slug in courses ? courses[slug as MigratedSlug] : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = find(slug);
  if (!course) return {};
  return {
    title: `${course.code}: ${course.title}`,
    description: course.metaDescription ?? course.summary,
    alternates: { canonical: `/coursework/${course.slug}` },
  };
}

export default async function CourseRoute({ params }: Props) {
  const { slug } = await params;
  const course = find(slug);
  if (!course) notFound();
  return <CoursePage course={course} />;
}

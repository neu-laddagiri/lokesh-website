import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { CoursePage } from "@/components/course/course-page";
import type { CourseData } from "@/lib/course-schema";
import { courses, type MigratedSlug } from "@/lib/courses";
import { metaDescription } from "@/lib/meta-description";

/**
 * Every course renders through one template from its data file in
 * src/lib/courses.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(courses).map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

function find(slug: string): CourseData | null {
  return slug in courses ? courses[slug as MigratedSlug] : null;
}

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params;
  const course = find(slug);
  if (!course) return {};
  const title = `${course.code}: ${course.title}`;
  const description = metaDescription(course.metaDescription ?? course.summary);
  // Setting openGraph here replaces the parent's wholesale, so its preview image (the index box,
  // src/app/coursework/opengraph-image.png) is carried over explicitly.
  const images = (await parent).openGraph?.images ?? [];
  return {
    title,
    description,
    alternates: { canonical: `/coursework/${course.slug}` },
    openGraph: { title: `${title} | Lokesh Addagiri`, description, url: `/coursework/${course.slug}`, images },
    twitter: { card: "summary_large_image", title: `${title} | Lokesh Addagiri`, description },
  };
}

export default async function CourseRoute({ params }: Props) {
  const { slug } = await params;
  const course = find(slug);
  if (!course) notFound();
  return <CoursePage course={course} />;
}

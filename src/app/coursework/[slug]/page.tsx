import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoursePage } from "@/components/course/course-page";
import type { CourseData } from "@/lib/course-schema";
import { courses, type MigratedSlug } from "@/lib/courses";
import { metaDescription } from "@/lib/meta-description";
import { pageTitle } from "@/lib/page-title";
import { pageData } from "@/lib/structured-data";
import { JsonLd } from "@/components/json-ld";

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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = find(slug);
  if (!course) return {};
  const title = `${course.code}: ${course.title}`;
  const description = metaDescription(course.metaDescription ?? course.summary);
  // Its own link picture (tools/v5/og/pages.mjs): the title beside the model the page builds.
  const images = [{ url: `/og/${course.slug}.jpg`, width: 1200, height: 630, alt: `${title}, one of Lokesh Addagiri\u2019s courses.` }];
  return {
    title: pageTitle(title),
    description,
    alternates: { canonical: `/coursework/${course.slug}` },
    openGraph: { title: `${title} | Lokesh Addagiri`, description, url: `/coursework/${course.slug}`, images },
    twitter: { card: "summary_large_image", title: `${title} | Lokesh Addagiri`, description, images },
  };
}

export default async function CourseRoute({ params }: Props) {
  const { slug } = await params;
  const course = find(slug);
  if (!course) notFound();
  return (
    <>
      <CoursePage course={course} />
      <JsonLd
        data={pageData({
          name: `${course.code}: ${course.title}`,
          description: metaDescription(course.metaDescription ?? course.summary),
          path: `/coursework/${course.slug}`,
          section: { name: "Coursework archive", path: "/coursework" },
          image: `/og/${course.slug}.jpg`,
        })}
      />
    </>
  );
}

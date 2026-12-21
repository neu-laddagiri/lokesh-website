import Link from "next/link";
import { greeceAcademicsMeta, greeceCourses } from "@/lib/greece-2026";
import { GreeceSectionHead } from "./section-label";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six"];
const word = (n: number) => WORDS[n] ?? String(n);
const onCampus = greeceCourses.filter((course) => course.mode.startsWith("On campus")).length;
/** "Three courses, two on campus", counted from the course list. */
const TITLE = `${word(greeceCourses.length).replace(/^./, (c) => c.toUpperCase())} courses, ${word(onCampus)} on campus`;

const facts = [
  { label: "Campus", value: greeceAcademicsMeta.campus },
  { label: "Neighborhood", value: greeceAcademicsMeta.neighborhood },
  { label: "Term", value: greeceAcademicsMeta.term },
] as const;

/**
 * The three courses as columns separated by hairlines. Each course color is
 * a rule across the top of its column (a field, never small text).
 */
export function GreeceAcademics() {
  return (
    <section id="academics" className="wrap section-pad scroll-mt-24" aria-labelledby="academics-title">
      <GreeceSectionHead
        id="academics-title"
        title={TITLE}
        intro={<p>{greeceAcademicsMeta.note}</p>}
      />

      <dl className="gr-facts">
        {facts.map((fact) => (
          <div key={fact.label} className="gr-fact">
            <dt className="gr-fact__label">{fact.label}</dt>
            <dd className="gr-fact__value">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <ul className="gr-courses">
        {greeceCourses.map((course) => (
          <li
            key={course.id}
            className="gr-course"
            style={{ "--gr-course": course.accent } as React.CSSProperties}
          >
            <p className="gr-course__codes">
              <span className="gr-course__code">{course.neuCode}</span>
              {course.acgCode ? <span>Taken as {course.acgCode}</span> : null}
            </p>
            <h3 className="gr-course__title">{course.neuTitle}</h3>
            <p className="gr-course__meta">
              {course.institution}
              <br />
              {course.mode}, {course.credits}
            </p>
            <p className="gr-course__summary">{course.summary}</p>
            <p className="gr-course__topics">
              <span className="sr-only">Topics: </span>
              {course.topics.join(", ")}
            </p>
            <Link href={course.href} transitionTypes={["nav-forward"]} className="gr-link">
              Syllabus and graded work<span className="sr-only">, {course.neuCode} {course.neuTitle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

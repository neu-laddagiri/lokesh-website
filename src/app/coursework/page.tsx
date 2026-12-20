import Link from "next/link";
import "./coursework.css";
import { CountUp } from "@/components/motion/count-up";
import { SplitWords } from "@/components/motion/split-words";
import { Transcript } from "@/components/scenes/transcript";
import { COURSES, countWord, groupCount } from "@/components/scenes/transcript-data";
import { courseColors, type CourseSlug } from "@/lib/course-colors";
import { documentsFor } from "@/lib/course-documents";
import { courseLinks } from "@/lib/course-links";
import { academicSemesters, type CourseEntry, type Semester } from "@/lib/coursework-archive";
import { EDUCATION, coursesCompleted, documentsPublished, termsCompleted } from "@/lib/site-facts";

/** "Financial Accounting & Reporting" reads "and" in prose. */
const plain = (text: string) => text.replaceAll(" & ", " and ");

/** Words that keep their capital inside a sentence-case label. */
const PROPER = new Set(["American", "College", "Greece", "Boston", "Honors"]);
const sentenceCase = (label: string) =>
  label
    .split(" ")
    .map((word, i) => (i === 0 || PROPER.has(word) ? word : word.toLowerCase()))
    .join(" ");

/** "a, b, and c" */
function joinList(items: readonly string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const [gpaValue, gpaScale] = EDUCATION.gpa.split(" / ");
const firstTerm = academicSemesters[0].label;
const lastTerm = academicSemesters[academicSemesters.length - 1].label;
const abroad = academicSemesters.flatMap((t) => t.courses).filter((c) => c.institutionBadge);
const abroadSchool = abroad[0]?.institutionBadge;
const withDocuments = COURSES.filter((c) => c.docs.length > 0).length;

export default function CourseworkPage() {
  return (
    <main className="cw">
      <section className="cw-hero wrap" data-section="Coursework" aria-labelledby="cw-title">
        <Link href="/" transitionTypes={["nav-back"]} className="cw-back">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M19 12H5M12 19l-7-7 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to home
        </Link>
        <h1 id="cw-title" className="cw-title">
          {coursesCompleted} courses, {documentsPublished} documents you can read
        </h1>
        <p className="cw-lede">
          Every course I{"\u2019"}ve taken at {EDUCATION.school}, from {firstTerm} through {lastTerm}
          {abroadSchool ? `, including ${countWord(abroad.length)} at the ${abroadSchool} in Athens` : null}. Each
          has its own page, and {withDocuments} of the {coursesCompleted} have documents you can open.
        </p>
        <dl className="cw-stats">
          <div className="cw-stat">
            <dt>Courses completed</dt>
            <dd>
              <CountUp value={coursesCompleted} />
            </dd>
          </div>
          <div className="cw-stat">
            <dt>Terms completed</dt>
            <dd>
              <CountUp value={termsCompleted} />
            </dd>
          </div>
          <div className="cw-stat">
            <dt>Documents published</dt>
            <dd>
              <CountUp value={documentsPublished} />
            </dd>
          </div>
          <div className="cw-stat">
            <dt>Current GPA, out of {gpaScale}</dt>
            <dd>
              <CountUp value={Number(gpaValue)} decimals={2} />
            </dd>
          </div>
        </dl>
      </section>

      <section className="section-pad" data-section="All courses" aria-labelledby="cw-grid-title">
        <div className="wrap">
          <header className="section-head">
            <SplitWords
              as="h2"
              id="cw-grid-title"
              className="section-title"
              text={`${countWord(groupCount("data"), true)} courses in data and CS, ${countWord(groupCount("business"))} in business`}
            />
            <div className="section-intro">
              <p>
                The two halves of the combined major, term by term. Filter by subject, or switch to the table to sort
                by any column. Every course links to its page.
              </p>
            </div>
          </header>
        </div>
        <Transcript variant="full" />
      </section>

      <section className="section-pad wrap" aria-labelledby="cw-terms-title">
        <header className="section-head">
          <SplitWords
            as="h2"
            id="cw-terms-title"
            className="section-title"
            text="Term by term: what each course covered, and who taught it"
          />
          <div className="section-intro">
            <p>Descriptions, skills, instructors, and documents for all {coursesCompleted} courses.</p>
            <nav aria-label="Jump to a term">
              <ul className="cw-jump">
                {academicSemesters.map((term) => (
                  <li key={term.id}>
                    <a href={`#${term.id}`}>{term.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </header>
        {academicSemesters.map((term) => (
          <TermLedger key={term.id} term={term} />
        ))}
      </section>
    </main>
  );
}

function TermLedger({ term }: { term: Semester }) {
  const places = term.location?.split(" \u2022 ") ?? [];
  const tags = term.contextualBadges?.map(sentenceCase) ?? [];
  return (
    <section id={term.id} className="cw-term" data-section={term.label} aria-labelledby={`${term.id}-title`}>
      <div className="cw-term-meta">
        <h3 id={`${term.id}-title`} className="cw-term-title">
          {term.label}
        </h3>
        {term.period ? <p className="cw-term-period">{term.period}</p> : null}
        <p>{term.institution.replace(" + ", " and ")}</p>
        {places.length > 0 ? <p>{joinList(places)}</p> : null}
        {tags.length > 0 ? <p className="cw-term-tags">{tags.join(", ")}</p> : null}
        {term.description ? <p className="cw-term-desc">{term.description}</p> : null}
      </div>
      <ol className="cw-courses">
        {term.courses.map((course) => (
          <CourseEntryRow key={course.code} course={course} />
        ))}
      </ol>
    </section>
  );
}

function CourseEntryRow({ course }: { course: CourseEntry }) {
  const slug = course.href.split("/").pop() as CourseSlug;
  const tint = courseColors[slug];
  const people = courseLinks[slug]?.instructors ?? [];
  const docs = documentsFor(course.code);
  const notes = [
    course.transferNote && course.institutionBadge
      ? `${course.transferNote} at the ${course.institutionBadge}.`
      : course.transferNote
        ? `${course.transferNote}.`
        : null,
    course.institution ? `${course.institution}.` : null,
    course.subtitle ?? null,
  ].filter(Boolean);

  return (
    <li
      className="cw-course"
      style={{ "--c": tint?.accent ?? course.accent, "--c-light": tint?.light ?? course.accent } as React.CSSProperties}
    >
      <h4 className="cw-course-title">
        <Link href={course.href} transitionTypes={["nav-forward"]}>
          <span className="cw-code">{course.code}</span>
          {plain(course.title)}
        </Link>
      </h4>
      {notes.length > 0 ? <p className="cw-note">{notes.join(" ")}</p> : null}
      <p className="cw-desc">{course.description}</p>
      <dl className="cw-facts">
        {course.courseComponents && course.courseComponents.length > 0 ? (
          <div>
            <dt>Components</dt>
            <dd>{course.courseComponents.join(". ")}</dd>
          </div>
        ) : null}
        <div>
          <dt>Skills</dt>
          <dd>{course.skills.join(", ")}</dd>
        </div>
        {people.length > 0 ? (
          <div>
            <dt>Taught by</dt>
            <dd>
              {people.map((person, i) => (
                <span key={person.name}>
                  {i > 0 ? (i === people.length - 1 ? (people.length > 2 ? ", and " : " and ") : ", ") : null}
                  <a href={person.href} target="_blank" rel="noopener noreferrer">
                    {person.name}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  {"note" in person && person.note ? ` (${person.note})` : null}
                </span>
              ))}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>Documents</dt>
          <dd>
            {docs.length === 0 ? (
              <span className="cw-none">None published</span>
            ) : (
              <ul className="cw-docs">
                {docs.map((d) => (
                  <li key={d.href}>
                    {d.format === "xlsx" ? (
                      <a href={d.href} download>
                        {d.label}
                        <span className="sr-only"> (Excel file)</span>
                      </a>
                    ) : (
                      <a href={d.href} target="_blank" rel="noopener noreferrer">
                        {d.label}
                        <span className="sr-only"> (PDF, opens in a new tab)</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </li>
  );
}

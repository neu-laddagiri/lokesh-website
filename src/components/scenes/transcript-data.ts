import { courseColors, type CourseSlug } from "@/lib/course-colors";
import { documentsFor, type CourseDocument } from "@/lib/course-documents";
import { academicSemesters } from "@/lib/coursework-archive";
import { COURSE_ROWS } from "@/lib/lab/course-rows";

/**
 * The transcript's data, built once from the archive. Server-safe (no
 * "use client"), so the /coursework page can read the same counts the
 * client scene shows.
 *
 * Sources: terms, codes, titles, links, and order from coursework-archive.ts;
 * one colour per course from course-colors.ts; "what I made" from COURSE_ROWS;
 * documents from course-documents.ts (never from COURSE_ROWS, which lists one
 * featured file per course).
 */

export type GroupId = "data" | "business" | "math" | "writing" | "other";

export type SubjectGroup = {
  id: GroupId;
  label: string;
  /** Course code prefixes in the group. */
  prefixes: readonly string[];
};

/**
 * Subject groups, decided from the course code prefixes alone. The first two
 * follow the two colleges of the combined major: Khoury (DS, CS) and
 * D'Amore-McKim (ACCT, FINA, INTB, MGMT, MGSC, MKTG). The rest split by
 * subject. A code with a prefix not listed here lands in "Other", which only
 * shows up if something is in it.
 */
const GROUPS: readonly SubjectGroup[] = [
  { id: "data", label: "Data and CS", prefixes: ["DS", "CS"] },
  { id: "business", label: "Business", prefixes: ["ACCT", "FINA", "INTB", "MGMT", "MGSC", "MKTG"] },
  { id: "math", label: "Math and economics", prefixes: ["MATH", "ECON"] },
  { id: "writing", label: "Writing, honors, and global", prefixes: ["ENGW", "HONR", "GBST"] },
];
const OTHER: SubjectGroup = { id: "other", label: "Other", prefixes: [] };

/**
 * Shorter names for the two titles that run to three lines in a chip. The
 * table and the course pages keep the full titles.
 */
const SHORT_TITLES: Record<string, string> = {
  "DS 3000": "Mathematical Foundations of AI",
  "INTB 1203": "International Business",
};

/** "Financial Accounting & Reporting" reads "and" in prose. */
const plain = (text: string) => text.replaceAll(" & ", " and ");

/**
 * Northeastern red is the site's --estimate (globals.css), kept for
 * estimates, intervals, focus, and the one primary action. A course whose
 * colour in course-colors.ts is that same red (MATH 1231) gets a graphite
 * square on the board instead.
 */
const ESTIMATE_RED = "#c8102e";
const NEUTRAL = "var(--graphite)";

export type TranscriptCourse = {
  code: string;
  prefix: string;
  number: number;
  /** Route segment of the course page, for example "ds3000". */
  slug: string;
  href: string;
  title: string;
  shortTitle: string;
  termId: string;
  termLabel: string;
  termIndex: number;
  /** Position in the archive: term order, then the archive's order within a term. */
  order: number;
  made: string;
  docs: readonly CourseDocument[];
  /** The course colour, shown only as a small square before the code. */
  color: string;
  /** The lighter tint of the same hue, for the square on the dark theme. */
  colorLight: string;
  group: GroupId;
};

export type TranscriptTerm = {
  id: string;
  label: string;
  index: number;
  courses: readonly TranscriptCourse[];
  docCount: number;
  /** Running totals through this term, oldest first. */
  cumulativeCourses: number;
  cumulativeDocs: number;
};

function groupFor(prefix: string): GroupId {
  return GROUPS.find((g) => g.prefixes.includes(prefix))?.id ?? "other";
}

function buildTerms(): TranscriptTerm[] {
  let order = 0;
  let runningCourses = 0;
  let runningDocs = 0;
  return academicSemesters.map((semester, index) => {
    const courses = semester.courses.map((course): TranscriptCourse => {
      const [prefix, num] = course.code.split(" ");
      const slug = course.href.split("/").pop() ?? "";
      const tint = courseColors[slug as CourseSlug];
      const accent = tint?.accent ?? course.accent;
      const reserved = accent.toLowerCase() === ESTIMATE_RED;
      const title = plain(course.title);
      return {
        code: course.code,
        prefix,
        number: Number(num),
        slug,
        href: course.href,
        title,
        shortTitle: SHORT_TITLES[course.code] ?? title,
        termId: semester.id,
        termLabel: semester.label,
        termIndex: index,
        order: order++,
        made: COURSE_ROWS[course.code]?.made ?? plain(course.description),
        docs: documentsFor(course.code),
        color: reserved ? NEUTRAL : accent,
        colorLight: reserved ? NEUTRAL : (tint?.light ?? accent),
        group: groupFor(prefix),
      };
    });
    const docCount = courses.reduce((n, c) => n + c.docs.length, 0);
    runningCourses += courses.length;
    runningDocs += docCount;
    return {
      id: semester.id,
      label: semester.label,
      index,
      courses,
      docCount,
      cumulativeCourses: runningCourses,
      cumulativeDocs: runningDocs,
    };
  });
}

export const TERMS: readonly TranscriptTerm[] = buildTerms();
export const COURSES: readonly TranscriptCourse[] = TERMS.flatMap((t) => t.courses);
export const TOTAL_COURSES = COURSES.length;
export const TOTAL_DOCS = COURSES.reduce((n, c) => n + c.docs.length, 0);
/** The most courses in any one term: sets the grid's resting height. */
export const MAX_PER_TERM = Math.max(...TERMS.map((t) => t.courses.length));

export type GroupWithCount = SubjectGroup & { count: number; docs: number };

/** Groups that have at least one course, with their sizes, in display order. */
export const SUBJECT_GROUPS: readonly GroupWithCount[] = [...GROUPS, OTHER]
  .map((g) => {
    const members = COURSES.filter((c) => c.group === g.id);
    return { ...g, count: members.length, docs: members.reduce((n, c) => n + c.docs.length, 0) };
  })
  .filter((g) => g.count > 0);

export function groupCount(id: GroupId): number {
  return SUBJECT_GROUPS.find((g) => g.id === id)?.count ?? 0;
}

/* ------------------------------------------------------------------------ */
/* Sorting for the table view                                               */
/* ------------------------------------------------------------------------ */

export type SortKey = "code" | "title" | "term" | "made" | "docs";
export type SortDir = "asc" | "desc";

const byOrder = (a: TranscriptCourse, b: TranscriptCourse) => a.order - b.order;

const COMPARE: Record<SortKey, (a: TranscriptCourse, b: TranscriptCourse) => number> = {
  code: (a, b) => a.prefix.localeCompare(b.prefix) || a.number - b.number,
  title: (a, b) => a.title.localeCompare(b.title, "en"),
  term: byOrder,
  made: (a, b) => a.made.localeCompare(b.made, "en"),
  docs: (a, b) => a.docs.length - b.docs.length,
};

/** A stable sort: ties keep archive order whichever way the column runs. */
export function sortCourses(
  courses: readonly TranscriptCourse[],
  key: SortKey,
  dir: SortDir,
): TranscriptCourse[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...courses].sort((a, b) => sign * COMPARE[key](a, b) || byOrder(a, b));
}

/* ------------------------------------------------------------------------ */
/* Words                                                                    */
/* ------------------------------------------------------------------------ */

const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];

/** Small counts as words at the start of a sentence, larger ones as digits. */
export function countWord(n: number, capital = false): string {
  const word = WORDS[n] ?? String(n);
  return capital ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

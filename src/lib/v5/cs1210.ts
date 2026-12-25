import { COOP, TIMELINE, longDate } from "@/lib/coop";
import data from "@/lib/coop-data.json";
import { cs1210 } from "@/lib/courses/cs1210";
import { RESUME_PDF } from "@/lib/profile-links";

/**
 * CS 1210, Professional Development for Khoury Co-op (Fall 2026): the facts the v5 card-file story is built from.
 * Values the course page or the co-op data already state are read from them, never retyped; the checks at the bottom
 * fail loudly if the wording a sentence of the story leans on ever changes.
 *
 * Sources:
 * - src/lib/courses/cs1210.ts (the course page): the code and title; "a one-credit course that meets weekly and is
 *   required before a first co-op at Khoury"; "It walks students through the co-op process, resumes, the job search,
 *   networking, interviewing, and workplace conduct"; "I took it in fall 2026 while searching for my first co-op. Each
 *   assignment had a real counterpart: the resume went to employers, and the search it prepared me for ended in an
 *   offer from Verisk's Technology Services Group, a January to June 2027 co-op."; the ten topic names; the work list:
 *   the resume ("a one-page resume to the module spec and a resume checklist, then revised it after a TA review. The
 *   resume on this site is the later version."), the elevator pitch ("A 30 to 60 second recorded pitch, written to be
 *   clear, personal, and short."), the cover letter ("A one-page cover letter for a technology co-op posting. I cut it
 *   from about 480 words to 395 to fit one page."), the data science technical assessment (the platform it ran on is a
 *   company, so the story leaves its name out), and the mock case interview ("A live practice with a student
 *   consultant: a profitability case for a family-owned regional restaurant group, followed by a short behavioral
 *   portion."); the reflection's three lessons; the resume deliverable (RESUME_PDF, one page).
 * - src/lib/coursework-archive.ts: the term id fall-2026 is labelled "Fall 2026".
 * - src/lib/coop-data.json, formatted through src/lib/coop.ts where coop.ts already does it: 132 co-op applications to
 *   80 companies, the first on September 29 and the last on November 2 (2026); 3 in September, 128 in October and 1 in
 *   November; 127 tailored resumes; 53 people met along the way (coop.ts's own label); 11 interview invites; 52 rejected
 *   or withdrawn and 79 still pending when he accepted; 36 days from the first application to accepting; 22 days from
 *   the Verisk application to the offer; the co-op (Verisk, the Technology Services Group Co-op, Boston, January 6 to
 *   June 25, 2027, and its one-line summary) and its five-step timeline, as the site's co-op card showed them (COOP
 *   and TIMELINE).
 * - public/documents/lokesh-addagiri-resume.pdf (pdftotext -layout), for its shape only: one page, the name at the top,
 *   then Education, Skills, Experience and Projects. Its lines are drawn as plain bars, because the resume names other
 *   companies and nothing on the model may.
 *
 * Framing: the course has no class project, so the model is the course and the search it prepared him for, kept as a
 * card file: a card for each application. No application is named, and no company but Verisk appears anywhere, in plain
 * type. Which applications led to the eleven invites is not recorded, so the yellow clips go on only after the month
 * guides have been lifted out, and nothing ties an invite to a month. The cover letter's bars stand for words; which
 * words went is not recorded, so the cuts are runs drawn at random and the copy claims only the counts. The resume's
 * draft and revision look alike on the model: what the TA review changed is not recorded either. Nothing here is a
 * grade, a pay figure or an interviewer's name.
 */

const { search, coop } = data;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** "2026-10" (or "2026-10-11") to its month's index, 0 to 11. */
const monthIndex = (iso: string) => Number(iso.split("-")[1]) - 1;

/** The search month by month, in order: the key, the month's name and its applications. */
const months = Object.entries(search.applicationsByMonth)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, n]) => ({ key, name: MONTHS[monthIndex(key)], short: MONTHS[monthIndex(key)].slice(0, 3), n }));

export const CS1210 = {
  code: cs1210.code,
  title: cs1210.title,
  /** The term's label in coursework-archive.ts. */
  term: "Fall 2026",
  topics: cs1210.topics.map((t) => t.title),
  /** The resume on the site: the later version of the one built in the course. */
  resume: RESUME_PDF,
  /** The cover letter, in words: the draft (about) and what was cut to fit one page. */
  letter: { draft: 480, final: 395 },
  /** The recorded elevator pitch, in seconds. */
  pitch: { from: 30, to: 60 },
  /** The reflection's three lessons from the mock case interview, as the story lists them. */
  lessons: [
    "take 60 to 90 seconds to structure the answer before speaking",
    "lead with the recommendation",
    "practice more repetitions",
  ],
} as const;

export const SEARCH = {
  applications: search.coopApplications,
  companies: search.companies,
  /** "September 29" and "November 2". */
  first: longDate(search.firstApplication),
  last: longDate(search.lastApplication),
  months,
  tailored: search.tailoredResumes,
  people: search.networkingContacts,
  invites: search.interviewInvites,
  closed: search.rejectedOrWithdrawn,
  pending: search.stillPendingWhenAccepted,
  daysToYes: search.daysFromFirstApplicationToAcceptance,
  daysToOffer: search.daysFromVeriskApplicationToOffer,
} as const;

/** The month (index into SEARCH.months) the Verisk application went out in, from the timeline's first step. */
const appliedKey = TIMELINE[0].iso.slice(0, 7);

export const OFFER = {
  company: COOP.company,
  title: COOP.title,
  team: coop.team,
  city: COOP.location.split(",")[0],
  /** "January 6 to June 25, 2027". */
  dates: COOP.dates,
  /** "January to June 2027", as the course page puts it. */
  months: `${MONTHS[monthIndex(coop.start)]} to ${MONTHS[monthIndex(coop.end)]} ${coop.end.slice(0, 4)}`,
  summary: COOP.summary,
  /** Five steps, from the application to the yes: { iso, date: "Oct 11", label }. */
  timeline: TIMELINE,
  /** "November 4". */
  acceptedOn: longDate(TIMELINE[TIMELINE.length - 1].iso),
  appliedMonth: months.findIndex((m) => m.key === appliedKey),
  /** How far into its month the application went out, 0 to 1: where the card sits among that month's. */
  appliedAt: (Number(TIMELINE[0].iso.slice(8, 10)) - 0.5) / 31,
} as const;

/* ---------------------------------------------------------------- checks */

const fail = (what: string) => {
  throw new Error(`CS 1210 story: ${what}`);
};
const work = (id: string) => cs1210.work.find((w) => w.id === id)?.description ?? "";
const about = cs1210.about.paragraphs.join(" ");
const reflection = cs1210.reflection.paragraphs.join(" ");

if (!about.includes("a one-credit course that meets weekly and is required before a first co-op at Khoury")) fail("the About paragraph changed");
if (!about.includes("walks students through the co-op process, resumes, the job search, networking, interviewing, and workplace conduct")) {
  fail("the About paragraph’s list changed");
}
if (!about.includes("Each assignment had a real counterpart: the resume went to employers")) fail("the real-counterpart sentence changed");
if (!work("resume").includes("one-page resume to the module spec and a resume checklist, then revised it after a TA review")) fail("the resume changed");
if (!work("resume").includes("The resume on this site is the later version")) fail("the resume’s later version changed");
if (!work("cover-letter").includes(`from about ${CS1210.letter.draft} words to ${CS1210.letter.final} to fit one page`)) fail("the cover letter changed");
if (!work("cover-letter").includes("technology co-op posting")) fail("the cover letter’s posting changed");
if (!work("elevator-pitch").includes(`${CS1210.pitch.from} to ${CS1210.pitch.to} second`)) fail("the pitch changed");
if (!work("technical-assessment").includes("data science track")) fail("the technical assessment changed");
if (!work("mock-case-interview").includes("a profitability case for a family-owned regional restaurant group, followed by a short behavioral portion")) {
  fail("the mock case interview changed");
}
for (const lesson of ["Take 60 to 90 seconds to structure the answer before speaking", "Lead with the recommendation first", "practice more repetitions"]) {
  if (!reflection.includes(lesson)) fail(`the reflection no longer says "${lesson}"`);
}
if (CS1210.topics.length !== 10) fail("the course page no longer lists ten topics");
if (months.reduce((n, m) => n + m.n, 0) !== SEARCH.applications) fail("the months do not add up to the applications");
if (OFFER.appliedMonth < 0) fail("the Verisk application’s month is not among the search’s months");
if (TIMELINE.length !== 5 || TIMELINE[TIMELINE.length - 1].label !== "Accepted") fail("the timeline changed");
if (SEARCH.invites < 1 || SEARCH.invites > SEARCH.applications) fail("the invite count is out of range");

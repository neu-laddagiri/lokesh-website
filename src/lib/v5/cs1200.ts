import type { WorkItem } from "@/lib/course-schema";
import { cs1200 } from "@/lib/courses/cs1200";
import { PROFILE_LINKS } from "@/lib/profile-links";

/**
 * CS 1200, First Year Seminar (Fall 2025): the facts the v5 course story is built from.
 *
 * Sources:
 * - The course page's data (src/lib/courses/cs1200.ts): the code and title; the seminar "for students entering Khoury
 *   and Northeastern"; "an online, asynchronous first-year seminar"; the "three required campus resource commitments:
 *   a Mentor TA workshop, a one-on-one meeting with the Mentor TA, and the Up2Us Bystander Intervention session";
 *   "There was no final exam."; the droplets ("I completed How to Computer, Internet Basics, Version Control, and two
 *   droplets each from the Level 1 and Level 2 playlists") and the topics listed under them; the GitHub card ("a
 *   public repository named after my username, which GitHub shows as the profile README. In that repository I opened
 *   and merged one pull request, which added a resume file on a separate branch."); the reflection ("my first pull
 *   request on GitHub"; "Most of the course was not code. It was learning what Northeastern and Khoury offer, how my
 *   degree and co-op fit together, and how to register for the next semester."); the about and highlights (NUpath
 *   and the degree audit, the Domains Trial videos, co-op in the first year, Spring 2026 registration).
 * - The term's label: src/lib/coursework-archive.ts ("fall-2025" is "Fall 2025").
 * - The username the repository is named after: src/lib/profile-links.ts (github.com/neu-laddagiri); the gallery's
 *   GitHub screenshot shows the same name over the profile README.
 * - The published syllabus (/documents/cs1200-syllabus.pdf, instructor-authored), for the course's structure only:
 *   "Virtual (Asynchronous)"; the course schedule's 14 weeks and their start dates, from "Week 1: September 3rd
 *   (WED)" to "Week 14: December 1st", and "Due Sunday, December 7th (last day of classes)".
 *
 * Framing: the page has no featured project and no conclusion, and the seminar is not presented as a software
 * project. The model counts what the page and its syllabus list (14 weeks, 3 commitments, 7 droplets, 1 pull
 * request); nothing on it is a grade. Which playlist each topic droplet came from is not given, so the four playlist
 * drops are named by playlist only. The branch's and the file's names are not given, so neither is printed, and no
 * date is put on the pull request.
 */

/** The schedule's 14 weeks and the day each began (week 1 began on a Wednesday). */
const WEEK_STARTS = ["Sep 3", "Sep 8", "Sep 15", "Sep 22", "Sep 29", "Oct 6", "Oct 13", "Oct 20", "Oct 27", "Nov 3", "Nov 10", "Nov 17", "Nov 24", "Dec 1"] as const;

/** The droplets in the order the page lists them; the playlist pairs are known by their playlist only. */
const DROPLETS = [
  "How to Computer",
  "Internet Basics",
  "Version Control",
  "Level 1 playlist",
  "Level 1 playlist",
  "Level 2 playlist",
  "Level 2 playlist",
] as const;

const droplets: WorkItem | undefined = cs1200.work.find((w) => w.id === "khoury-odyssey");

export const CS1200 = {
  code: cs1200.code,
  title: cs1200.title,
  /** The term's label in coursework-archive.ts. */
  term: "Fall 2025",
  weeks: WEEK_STARTS.map((date, i) => ({ n: i + 1, date })),
  firstDay: "September 3",
  lastDay: "December 7",
  /** The last day of classes, short, for the model's words. */
  lastDayShort: "Dec 7",
  commitments: ["Mentor TA workshop", "One-on-one with the Mentor TA", "Up2Us Bystander Intervention"],
  droplets: DROPLETS,
  /** The other topics the droplet card lists (the story names the first three droplets itself). */
  topics: (droplets?.highlights ?? []).filter((h) => !["How to Computer", "Internet Basics", "Version Control"].includes(h)),
  /** The repository is named after this username. */
  username: PROFILE_LINKS.github.replace(/\/+$/, "").split("/").pop() ?? "",
  pullRequests: 1,
} as const;

if (CS1200.weeks.length !== 14) throw new Error("CS 1200: the syllabus schedule has 14 weeks");
if (CS1200.droplets.length !== 7) throw new Error("CS 1200: three named droplets and two from each playlist make seven");
if (!cs1200.topics.some((t) => t.body.includes("three required campus resource commitments"))) {
  throw new Error("CS 1200: the course page no longer lists the three campus resource commitments");
}

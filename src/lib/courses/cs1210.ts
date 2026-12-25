import type { CourseData } from "@/lib/course-schema";
import { RESUME_PDF } from "@/lib/profile-links";
import coopData from "../coop-data.json" with { type: "json" };

/**
 * CS 1210, moved out of src/app/coursework/cs1210/page.tsx. Every sentence
 * below is the page's own; in house style, headings drop their closing periods.
 *
 * The co-op application count is read from coop-data.json, as the old page
 * read it through DOTS in coop.ts. This file cannot import coop.ts: the check
 * script runs on plain Node, which refuses coop.ts's JSON import without an
 * import attribute, so the JSON comes in here with one.
 *
 * The "Course Highlights" section has a paragraph and ten topic names with no
 * description each. The paragraph is the last About paragraph, since the
 * template draws no intro under the topics heading, and the names are
 * `topics` with empty bodies. In the reflection, "home page" was a link to /;
 * the template's paragraphs are plain text, so the words stay and the link
 * does not.
 *
 * The resume is the page's one document. Its byte size is left out on
 * purpose: the file is replaced whenever the resume changes, and a stored size
 * would then fail the check for a reason unrelated to this course.
 */
export const cs1210 = {
  slug: "cs1210",
  code: "CS 1210",
  title: "Professional Development for Khoury Co-op",
  term: "fall-2026",

  metaDescription:
    "Khoury’s co-op preparation course: resume, elevator pitch, cover letter, and a mock case interview, run alongside a search that ended in a Verisk co-op offer.",
  summary:
    "The required co-op preparation course. I used it to build my resume, practice interviewing, and run a real search that ended in a co-op offer from Verisk.",
  tags: ["CS 1210", "Khoury College", "Co-op Prep", "Resume", "Interviewing"],

  about: {
    heading: "The course that gates a first co-op",
    paragraphs: [
      "CS 1210 is a one-credit course that meets weekly and is required before a first co-op at Khoury. It walks students through the co-op process, resumes, the job search, networking, interviewing, and workplace conduct, and clearing it is part of becoming eligible to search.",
      "I took it in fall 2026 while searching for my first co-op. Each assignment had a real counterpart: the resume went to employers, and the search it prepared me for ended in an offer from Verisk’s Technology Services Group, a January to June 2027 co-op.",
      "Beyond the weekly sessions, the course included Talent Connect, alumni and employer panels, student panels, and TA workshops. It also covered personal finance, salary negotiation, and how to report discrimination and harassment at work.",
    ],
  },

  topics: [
    { title: "Co-op policies and procedures", body: "" },
    { title: "Career self-assessment", body: "" },
    { title: "Resume building and ATS rules", body: "" },
    { title: "Job search channels", body: "" },
    { title: "Networking and outreach", body: "" },
    { title: "Elevator pitch and cover letters", body: "" },
    { title: "Behavioral and technical interviews", body: "" },
    { title: "Offers and salary negotiation", body: "" },
    { title: "Workplace challenges and reporting", body: "" },
    { title: "The Khoury Oath", body: "" },
  ],

  skills: [
    "Resume Writing",
    "Interviewing",
    "Networking",
    "Job Search Strategy",
    "Cover Letters",
    "Elevator Pitch",
    "Case Interviews",
    "LinkedIn",
    "Workplace Conduct",
  ],

  work: [
    {
      id: "resume",
      kind: "assignment",
      badge: "Resume",
      title: "Resume draft and revision",
      description:
        "I built a one-page resume to the module spec and a resume checklist, then revised it after a TA review. The resume on this site is the later version.",
      deliverables: ["resume"],
    },
    {
      id: "career-roadmap",
      kind: "assignment",
      badge: "Self-assessment",
      title: "Career roadmap",
      description:
        "A six-part plan covering my motivators, values, and strengths, with a gap analysis against a real job posting.",
    },
    {
      id: "elevator-pitch",
      kind: "assignment",
      badge: "Communication",
      title: "Elevator pitch video",
      description:
        "A 30 to 60 second recorded pitch, written to be clear, personal, and short.",
    },
    {
      id: "cover-letter",
      kind: "assignment",
      badge: "Writing",
      title: "Cover letter",
      description:
        "A one-page cover letter for a technology co-op posting. I cut it from about 480 words to 395 to fit one page.",
    },
    {
      id: "technical-assessment",
      kind: "assignment",
      badge: "Assessment",
      title: "Data science technical assessment",
      description:
        "I took the data science track of the CodeSignal technical interview preparation assessment.",
    },
    {
      id: "mock-case-interview",
      kind: "assignment",
      badge: "Interviewing",
      title: "Mock case interview",
      description:
        "A live practice with a student consultant: a profitability case for a family-owned regional restaurant group, followed by a short behavioral portion.",
    },
  ],

  deliverables: [
    {
      id: "resume",
      title: "Resume",
      description:
        "The one-page resume that grew out of this course’s draft, checklist, and TA review.",
      href: RESUME_PDF,
      kind: "report",
      authorship: "mine",
      pages: 1,
    },
  ],

  refs: { instructors: "cs1210" },

  reflection: {
    heading: "What the mock case interview taught me",
    paragraphs: [
      "Three things came out of the case practice. Take 60 to 90 seconds to structure the answer before speaking. Lead with the recommendation first. And practice more repetitions.",
      `The same search is on the home page: ${coopData.search.coopApplications} co-op applications, ending in the Verisk Technology Services Group co-op.`,
    ],
  },

  headings: {
    skills: { heading: "What I practiced" },
    topics: { label: "Course highlights", heading: "What the course covered" },
    work: { heading: "What I built and did for the course" },
    documents: { heading: "My current resume" },
  },
} satisfies CourseData;

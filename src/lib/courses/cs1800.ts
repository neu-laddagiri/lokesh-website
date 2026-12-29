import type { CourseData } from "@/lib/course-schema";

/**
 * CS 1800, moved out of src/app/coursework/cs1800/page.tsx. Every sentence
 * below is the page's own.
 *
 * The page has no project, no team and no conclusion. v5.23: the three topic cards carry the lists that stood under them
 * a second time, and general sentences are gone.
 *
 * The syllabus has 12 pages (pypdf and PyMuPDF agree), but the check script's
 * page counter reads 8 from its page tree, so `pages` is left out for now.
 */
export const cs1800 = {
  slug: "cs1800",
  code: "CS 1800",
  title: "Discrete Structures",
  term: "fall-2025",

  metaDescription:
    "Discrete structures at Northeastern’s Khoury College: logic, proofs, sets, combinatorics, probability, induction, graph theory, and asymptotic analysis.",
  summary:
    "Logic, sets, counting, probability, proofs and graphs: the math that computer science is built on.",
  tags: ["Khoury College", "Mathematics", "Computer Science", "Proofs", "Graph Theory"],

  about: {
    heading: "The math under the code",
    paragraphs: [
      "In Fall 2025 CS 1800 ran on paper: seven homeworks and four in-lecture quizzes, all handwritten. In order, the topics were formal logic, number bases and circuits, sets, counting, probability, induction, sequences and summations, graph theory, and asymptotic complexity.",
    ],
  },

  topics: [
    {
      title: "Logic and proofs",
      body: "Truth tables, logical equivalence, and predicate logic, then number bases and circuits. I learned to write proofs by contraposition and by induction.",
    },
    {
      title: "Sets, counting, and probability",
      body: "Set operations, permutations and combinations, stars and bars, the pigeonhole principle, conditional probability, Bayes’ rule, and expected value.",
    },
    {
      title: "Graphs and growth",
      body: "Graph algorithms and proofs, sequences and summations, and how running time grows with the size of the input.",
    },
  ],

  skills: [
    "Mathematical Logic",
    "Proof Writing",
    "Predicate Logic",
    "Set Theory",
    "Counting",
    "Combinatorics",
    "Probability",
    "Mathematical Induction",
    "Graph Theory",
    "Sequences & Summations",
    "Big-O Analysis",
    "Problem Solving",
    "Analytical Thinking",
  ],

  deliverables: [
    {
      id: "syllabus",
      title: "CS 1800 syllabus",
      description: "Fall 2025 syllabus for Khoury’s Discrete Structures course.",
      href: "/documents/cs1800-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 12,
      sizeBytes: 491678,
    },
  ],

  refs: { instructors: "cs1800" },

  reflection: {
    heading: "Proofs before code",
    paragraphs: [
      "Before this course I could follow instructions and write code, but I hadn’t learned to ask whether a solution is actually correct. Here every claim needed exact terms and a proof.",
    ],
  },

  headings: {
    topics: { label: "Course topics", heading: "What the course covered" },
    documents: { heading: "Course files" },
  },

} satisfies CourseData;

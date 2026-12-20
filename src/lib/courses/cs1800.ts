import type { CourseData } from "@/lib/course-schema";

/**
 * CS 1800, moved out of src/app/coursework/cs1800/page.tsx. Every sentence
 * below is the page's own.
 *
 * The page has no project, no team and no conclusion. Its three "Course
 * Topics" cards are `topics`. Each card also had a one-word badge (Foundations,
 * Structures, Connections), left out as decoration, and a bullet list that a
 * topic cannot hold, so each list is a `note` extra under its card's title.
 * Two facts live only there: the pigeonhole principle and conditional
 * probability. "Course Structure" has no field either, so its paragraph is a
 * `note` extra too; its nine-step strip repeats the order the About paragraph
 * and that note already give.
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
    "Discrete Structures coursework covering logic, proofs, sets, combinatorics, probability, mathematical induction, graph theory, and asymptotic analysis at Northeastern Khoury College.",
  summary:
    "Building the mathematical foundations behind computer science, algorithms, proofs, graph theory, probability, and logical reasoning.",
  tags: ["Khoury College", "Mathematics", "Computer Science", "Proofs", "Graph Theory"],

  about: {
    heading: "The mathematical backbone of computer science.",
    paragraphs: [
      "CS 1800 introduces the abstract discrete structures that underpin computing. In Fall 2025 it ran as handwritten problem sets and paper quizzes: seven homeworks and four in-lecture quizzes, covering logic, number bases and circuits, sets, counting, probability, induction, sequences and summations, graph theory, and asymptotic complexity.",
      "Topics including logic, predicate logic, sets, proof techniques, induction, counting, probability, graph theory, and asymptotic analysis appear far beyond the classroom. They shape how software engineers reason about correctness, how data scientists model uncertainty, and how algorithms are judged by how they scale. This course established the vocabulary I still use when approaching technical problems.",
    ],
  },

  topics: [
    {
      title: "Logic & Proofs",
      body: "Propositional logic, truth tables, logical equivalence, and predicate logic formed the language of rigorous reasoning. I learned to write proofs by contraposition and by induction, and arguments grounded in formal structure rather than intuition alone.",
    },
    {
      title: "Discrete Mathematics",
      body: "Sets, combinatorics, and probability provided the counting tools. From permutations and combinations to stars and bars, Bayes' rule, and expected value, this block built fluency in quantifying discrete possibilities.",
    },
    {
      title: "Graph Theory & Algorithms",
      body: "Graphs modeled relationships between entities as vertices and edges, studied through graph algorithms and graph proofs. Summations and sequences, then asymptotic time complexity, tied these structures to how algorithms scale as inputs grow.",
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
      title: "CS 1800 Syllabus",
      description: "Fall 2025 syllabus for Khoury's Discrete Structures course.",
      href: "/documents/cs1800-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      sizeBytes: 491678,
    },
  ],

  refs: { instructors: "cs1800" },

  reflection: {
    heading: "Proofs before code.",
    paragraphs: [
      "CS 1800 changed how I approach technical problems. Before this course, I could follow instructions and write code, but I had not yet learned to think rigorously about whether a solution was actually correct. Discrete Structures pushed me to slow down, define terms precisely, and prove claims instead of relying on intuition alone.",
      "That shift matters for everything that comes next: CS 2500, Algorithms, Data Structures, Machine Learning, Software Engineering, and Data Science. Understanding why an algorithm works, not just how to implement it, is the difference between writing code and reasoning like a computer scientist. That foundation started here.",
    ],
  },

  headings: {
    topics: { label: "Course topics", heading: "Three pillars of discrete structures." },
    documents: { heading: "Course files." },
  },

  extras: [
    {
      kind: "note",
      title: "Logic & Proofs",
      body: "Propositional & predicate logic; Logical equivalence; Contrapositive proofs; Mathematical induction; Number bases & circuits.",
    },
    {
      kind: "note",
      title: "Discrete Mathematics",
      body: "Sets & set operations; Permutations & combinations; Pigeonhole principle; Conditional probability & Bayes' rule; Expected value.",
    },
    {
      kind: "note",
      title: "Graph Theory & Algorithms",
      body: "Graph definitions & structure; Graph algorithms & proofs; Sequences & summations; Asymptotic time complexity.",
    },
    {
      kind: "note",
      title: "How the semester progressed.",
      body: "Following the syllabus topic order, CS 1800 moved from formal logic through number bases and circuits, sets, counting, and probability, into induction and summations, and closed with graph theory and asymptotic complexity.",
    },
  ],
} satisfies CourseData;

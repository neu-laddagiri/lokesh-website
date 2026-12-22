import { cs1800 } from "@/lib/courses/cs1800";

/**
 * CS 1800, Discrete Structures (Fall 2025): the facts the v5 pegboard story is built from. Values the course page
 * already states are read from its data, never retyped.
 *
 * Sources:
 * - src/lib/courses/cs1800.ts (the course page): the code and title; the About paragraph's "handwritten problem sets
 *   and paper quizzes: seven homeworks and four in-lecture quizzes" (checked below); the topic order of the "How the
 *   semester progressed" note ("formal logic through number bases and circuits, sets, counting, and probability, into
 *   induction and summations, and closed with graph theory and asymptotic complexity"), whose nine names are the
 *   nine pegs; the three topic cards (truth tables, logical equivalence, proofs by contraposition and by induction;
 *   sets, counting and probability; vertices and edges, graph algorithms, asymptotic time complexity); the skill
 *   "Big-O Analysis"; the reflection's heading "Proofs before code" and its words "slow down, define terms precisely,
 *   and prove claims instead of relying on intuition alone".
 * - src/lib/coursework-archive.ts: the term id fall-2025 is labelled "Fall 2025".
 * - public/documents/cs1800-syllabus.pdf (instructor-authored; pdftotext -layout), course structure only: the
 *   "Discrete Structures Topics" table, nine rows "covered in roughly the following order" (propositional logic and
 *   predicate logic; representation of numbers, gates and circuits; sets; counting, with overcounting and the
 *   pigeonhole principle; probabilities, random variables and expected value; mathematical induction; summations and
 *   sequences; graph theory; asymptotic time complexity), the same order as the course page's note; "Solutions must
 *   be hand-written (not typeset)".
 *
 * Framing: the course has no project, no team and no numbers of its own beyond the homework and quiz counts. Every
 * example worked on the model (the truth table of p → q, two rings of beads, seven dominoes, five growth curves up to
 * n = 10) is a textbook-style illustration of a topic the course lists, never coursework, and nothing here is a grade.
 */
export const CS1800 = {
  code: cs1800.code,
  title: cs1800.title,
  term: "Fall 2025",
  homeworks: 7,
  quizzes: 4,
  syllabus: "/documents/cs1800-syllabus.pdf",
  /**
   * The nine topics in the syllabus's order, named as the course page's note names them. `lines` is how each is
   * etched under its peg.
   */
  topics: [
    { name: "Logic", lines: ["Logic"] },
    { name: "Number bases and circuits", lines: ["Number bases", "and circuits"] },
    { name: "Sets", lines: ["Sets"] },
    { name: "Counting", lines: ["Counting"] },
    { name: "Probability", lines: ["Probability"] },
    { name: "Induction", lines: ["Induction"] },
    { name: "Summations", lines: ["Summations"] },
    { name: "Graph theory", lines: ["Graph theory"] },
    { name: "Asymptotic complexity", lines: ["Asymptotic", "complexity"] },
  ],
  reflection: {
    heading: cs1800.reflection.heading,
  },
} as const;

/** The examples on the model: math, not coursework. Arithmetic lives here so the copy and the model agree. */
export const EXAMPLES = {
  /** Beads in ring A, in ring B, and in both. */
  sets: { a: 5, b: 4, both: 2 },
  dominoes: 7,
  /** The growth curves run from n = 1 to n = 10. */
  nMax: 10,
} as const;

if (!cs1800.about.paragraphs[0].includes("seven homeworks and four in-lecture quizzes")) {
  throw new Error("CS 1800: the course page no longer says seven homeworks and four in-lecture quizzes");
}
const ORDER = cs1800.extras?.find((e) => e.title === "How the semester progressed")?.body ?? "";
for (const t of ["formal logic", "number bases and circuits", "sets", "counting", "probability", "induction", "summations", "graph theory", "asymptotic complexity"]) {
  if (!ORDER.includes(t)) throw new Error(`CS 1800: the topic order no longer names "${t}"`);
}
if (CS1800.reflection.heading !== "Proofs before code") throw new Error("CS 1800: the reflection's heading changed");

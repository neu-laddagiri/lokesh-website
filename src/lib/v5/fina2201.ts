import { fina2201 } from "@/lib/courses/fina2201";

/**
 * FINA 2201, Financial Management (Spring 2026): the facts the v5 calculator story is built from.
 *
 * Sources:
 * - The course page's data (src/lib/courses/fina2201.ts): the code, title and term; the metaDescription's "worked on a
 *   BA II Plus financial calculator" and the skill "BA II Plus Financial Calculator" (the instrument, and the model
 *   name printed on it); the ten concepts of the "Major finance concepts from the semester" note, in its order.
 * - The published syllabus (/documents/fina2201-syllabus.pdf, instructor-authored): "Requires a financial
 *   calculator"; "Financial calculator - BAII+ is recommended ... I will only go over the key sequence for BAII+ in
 *   the lectures"; the learning objective "Calculate the cost of capital using the Capital Asset Pricing Model and
 *   other methodologies".
 *
 * Framing (from the course file and the survey): the page has no project, no team and no numbers. Every figure on
 * the calculator is a textbook-style illustration of a concept the course lists, keyed on the calculator the course
 * names; none is a result from the coursework, and nothing here is a grade.
 *
 * The calculator itself (its keys, labels, display and worksheets) follows the BA II PLUS Guidebook and the current
 * case's product render; it carries no logo and no maker's name, only the model name the data gives.
 */
export const FINA2201 = {
  code: fina2201.code,
  title: fina2201.title,
  /** The term's label in coursework-archive.ts. */
  term: "Spring 2026",
  instrument: "BA II Plus",
  syllabus: "/documents/fina2201-syllabus.pdf",
  /** The ten concepts, in the order the first site had them. */
  concepts: [
    "Time value of money",
    "Discounted cash flow",
    "Bond valuation",
    "Stock valuation",
    "Capital budgeting",
    "CAPM",
    "Cost of capital",
    "Financial markets",
    "Risk & return",
    "Corporate financing",
  ],
  conceptsTitle: "Major finance concepts from the semester",
} as const;

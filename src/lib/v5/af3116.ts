import { af3116 } from "@/lib/courses/af3116";

/**
 * ACCT 2301, Management Accounting, taken as AF 3116 at the American College of Greece (Summer I 2026): the facts the
 * v5 balance story is built from. Values the course page already states are read from its data, never retyped.
 *
 * Sources:
 * - src/lib/courses/af3116.ts (the course page): the code and title; the transfer note "Completed as AF 3116"; the
 *   About paragraph's "how managers use accounting information to make operational and strategic decisions" and
 *   "cost analysis, budgeting, profitability evaluation, and performance measurement"; the topic cards
 *   (cost-volume-profit analysis, break-even analysis, relevant cost decision making, budgetary control "using
 *   budgets and variance analysis"); the stats "6 Syllabus topics" and "2 Exams"; the work item's "Case exercises
 *   required interpreting financial data, performing break-even and contribution margin analysis, evaluating
 *   alternative courses of action"; the reflection's three point titles. All checked below.
 * - src/lib/coursework-archive.ts: the term id summer-i-2026 is labelled "Summer I 2026"; the card's institution
 *   badge is "American College of Greece".
 * - src/lib/greece-2026.ts: the course ran "On campus in Agia Paraskevi" at the "American College of Greece (Deree)".
 * - public/documents/af3116-syllabus.pdf (instructor-authored; PyMuPDF text), structure only: the six bullets of
 *   "INDICATIVE CONTENT", in order (Accounting for manufacturing operations, product and period costs;
 *   cost-volume-profit analysis, cost volume behaviour, break-even analysis; absorption costing versus variable;
 *   incremental analysis, concept of relevant cost; transfer pricing; budgetary planning, budgetary control and
 *   responsibility accounting); the two summative assessments, an in-class written examination of one hour and a
 *   final of two hours. Nothing about grades or weights is used.
 *
 * Framing: the course has no class project, no team and no figures of its own; the three deliverable labels on its
 * page have no files behind them. Every number on the balance (a price of 50, a variable cost of 30, fixed costs of
 * 1,200, a make-or-buy choice, a budget) is a textbook-style example of a topic the course lists, never coursework,
 * and the copy says so. The course page and greece-2026.ts disagree on its credits (3 US credits against 4 semester
 * hours), so no credit figure appears here.
 */
export const AF3116 = {
  code: af3116.code,
  title: af3116.title,
  /** "Completed as AF 3116", as the story says it. */
  takenAs: "AF 3116",
  school: "the American College of Greece",
  campus: "Agia Paraskevi",
  term: "Summer I 2026",
  syllabus: "/documents/af3116-syllabus.pdf",
  topicCount: 6,
  exams: 2,
  /**
   * The syllabus's six topics in its order, shortened for print. `card` is how each is set on the syllabus card on
   * the model; `copy` is how the story's text names it.
   */
  topics: [
    { card: "Manufacturing costs: product and period costs", copy: "product and period costs" },
    { card: "Cost-volume-profit and break-even analysis", copy: "cost-volume-profit and break-even analysis" },
    { card: "Absorption versus variable costing", copy: "absorption versus variable costing" },
    { card: "Incremental analysis and relevant costs", copy: "relevant costs" },
    { card: "Transfer pricing", copy: "transfer pricing" },
    { card: "Budgeting, budgetary control and responsibility accounting", copy: "budgeting and responsibility accounting" },
  ],
  /** The reflection's three point titles, in the page's order. */
  carried: (af3116.reflection?.points ?? []).map((p) => p.title),
} as const;

/** The topic (index into AF3116.topics) each step of the story works through; -1 for none. */
export const TOPIC = { cvp: 1, relevant: 3, budget: 5 } as const;

/**
 * The examples worked on the balance: arithmetic, not coursework. Kept here so the copy, the prints and the model
 * agree. A coin is 10.
 */
export const EX = {
  coin: 10,
  price: 50,
  variable: 30,
  fixed: 1200,
  /** Units sold by the end of the profit step. */
  sold: 80,
  /** Units the rail runs to. */
  maxUnits: 100,
  /** Make or buy: 100 units made at 30, or bought in at 34; 1,000 of fixed overhead is paid either way. */
  make: 3000,
  buy: 3400,
  overhead: 1000,
  /** A budget for 100 units at 30 each, flexed to the 80 made; what was spent. */
  planned: 100,
  budget: 3000,
  slab: 300,
  actual: 2600,
} as const;

export const CM = EX.price - EX.variable;
export const BREAK_EVEN = EX.fixed / CM;
export const PROFIT_AT_SOLD = EX.sold * CM - EX.fixed;
export const FLEXED = (EX.budget / EX.planned) * EX.sold;
/** A number as the copy and the prints write it. */
export const fmt = (n: number) => Math.abs(n).toLocaleString("en-US");

if (BREAK_EVEN !== 60 || PROFIT_AT_SOLD !== 400 || FLEXED !== 2400) throw new Error("AF 3116: the examples' arithmetic changed");
if (EX.price % EX.coin || EX.variable % EX.coin) throw new Error("AF 3116: a price must be whole coins");

/* The course page must still say what the story repeats. */
const about = af3116.about?.paragraphs.join(" ") ?? "";
for (const s of [
  "how managers use accounting information to make operational and strategic decisions",
  "cost analysis, budgeting, profitability evaluation, and performance measurement",
]) {
  if (!about.includes(s)) throw new Error(`AF 3116: the About paragraphs no longer say "${s}"`);
}
if (af3116.transferNote !== "Completed as AF 3116") throw new Error("AF 3116: the transfer note changed");
const stat = (label: string) => af3116.stats?.find((s) => s.label === label)?.value;
if (stat("Syllabus topics") !== String(AF3116.topicCount) || stat("Exams") !== String(AF3116.exams)) {
  throw new Error("AF 3116: the course page's topic or exam count changed");
}
if (!af3116.work?.[0]?.description.includes("performing break-even and contribution margin analysis, evaluating alternative courses of action")) {
  throw new Error("AF 3116: the case exercises no longer name break-even and contribution margin analysis");
}
if (AF3116.carried.join("|") !== "Costing a decision before it is made|Not all costs matter equally|Budgets are management tools") {
  throw new Error("AF 3116: the reflection's points changed");
}

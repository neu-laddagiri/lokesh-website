import { math1231 } from "@/lib/courses/math1231";
import { courseTeams } from "@/lib/teams";

/**
 * MATH 1231's class project, the Northeastern Hockey T-Shirt Sales Campaign: the facts its v5 model and scroll story
 * are built from. Values the site already states are read from its own data, never retyped.
 *
 * Sources:
 * - src/lib/courses/math1231.ts, `featured`: the title and headline; the key numbers (50 poll participants, the
 *   $17.65 revenue-maximizing price, the $20.39 profit-maximizing price, the $20 final recommended price, each n = 50);
 *   the result, quoted word for word. The course code, title and term (summer-full-2025, "Summer 2025").
 * - src/lib/teams.ts, math1231: four teammates, so a five-person team (as course-projects.ts counts it). The site does
 *   not say who did what, so nothing here gives any step to one person.
 * - public/documents/math1231-tshirt-sales-campaign.pdf, the team's deck (23 slides, images only, read as rendered
 *   pages):
 *   slide 15, "Poll Results: 50 participants": the "Demand vs. Price ($)" chart, one point per whole dollar from $0
 *   to $40. Its levels are 950, 893, 855, 703, 437, 228, 95 and 19: 19 shirts per person, stepping down after $0,
 *   $10, $15, $20, $25, $30 and $35. So the 50 answers are 3 at $0, 2 at $10, 8 at $15, 14 at $20, 11 at $25, 7 at
 *   $30, 4 at $35 and 1 at $40 (ANSWERS below). Two checks: their mean is $21.70, slide 16's average; and a
 *   least-squares cubic through the 41 points returns slide 17's D(x) to every printed digit.
 *   slide 16: the question, "What is the maximum price you would pay for one of our T-Shirts?", average $21.7.
 *   slide 17, "Functions": D(x), R(x), C(x) and P(x), the coefficients below.
 *   slide 18, "Maximize Revenue Table": at $17.65, demand 671 shirts, revenue $11,837.70, profit $7,087.42.
 *   slide 19, "Maximize Profit Table": at $20.39, demand 562, revenue $11,462.66, profit $7,430.46; at $20 (the
 *   "Business Results" row), demand 578, revenue $11,560.85, profit $7,423.63.
 *   slide 20, "Final Price: $20".
 *   slide 21: "Projected Profit: $7,423.63" at $20.
 *
 * Framing (math1231.ts header): the prices come from the team's fitted model of a 50-person poll, not from sales.
 * Every demand and dollar figure here is the model's, at a price; none is a sale, and the story never says sold.
 * The deck's unit and fixed costs are left out: its cost function C(x) is what the model uses.
 *
 * No logos: the shirt is plain (the team's printed designs carry a team mark), and names appear in plain type only.
 */

const featured = math1231.featured;

function keyNumber(label: string) {
  const k = featured.keyNumbers.find((n) => n.label === label);
  if (!k) throw new Error(`MATH 1231 key number "${label}" is missing`);
  return k.value;
}

/** "$17.65" to 17.65. */
const dollars = (v: string) => Number(v.replace(/[$,]/g, ""));

export const TSHIRT = {
  code: math1231.code,
  /** The term's label in coursework-archive.ts. */
  term: "Summer 2025",
  title: featured.title,
  /** "Pricing a t-shirt with calculus" */
  headline: featured.headline,
  /** "Recommended a final selling price of $20" */
  actionTitle: featured.actionTitle,
  situation: featured.situation[0],
  result: featured.result,
  team: (courseTeams.math1231?.members.length ?? 0) + 1,
  poll: Number(keyNumber("Poll participants")),
  revenuePrice: dollars(keyNumber("Revenue-maximizing price")),
  profitPrice: dollars(keyNumber("Profit-maximizing price")),
  finalPrice: dollars(keyNumber("Final recommended price")),
  /** Slide 16, word for word. */
  question: "What is the maximum price you would pay for one of our T-Shirts?",
  /** Slide 16's average answer, $21.7. */
  averageAnswer: 21.7,
  deck: "/documents/math1231-tshirt-sales-campaign.pdf",
} as const;

/** The 50 answers, read off slide 15 (see above): the most each person said they would pay, and how many said it. */
export const ANSWERS: readonly { price: number; count: number }[] = [
  { price: 40, count: 1 },
  { price: 35, count: 4 },
  { price: 30, count: 7 },
  { price: 25, count: 11 },
  { price: 20, count: 14 },
  { price: 15, count: 8 },
  { price: 10, count: 2 },
  { price: 0, count: 3 },
];

/** Shirts per answer on slide 15's demand axis (its $0 point: 50 answers, 950 shirts). */
export const SHIRTS_PER_ANSWER = 19;

/** Slide 17's functions of the price x, in dollars: demand in shirts, the rest in dollars. */
export const MODEL = {
  demand: [0.0493, -3.3255, 33.2991, 847.8605],
  revenue: [0.0493, -3.3255, 33.2991, 847.8605, 0],
  cost: [0.3278, -22.0886, 221.8091, 5914.0773],
  profit: [0.0493, -3.6533, 55.3877, 626.0514, -5914.0773],
} as const;

/** A polynomial's value at x, coefficients highest power first. */
export const poly = (c: readonly number[], x: number) => c.reduce((acc, k) => acc * x + k, 0);

export const demandAt = (x: number) => poly(MODEL.demand, x);
export const revenueAt = (x: number) => poly(MODEL.revenue, x);
export const profitAt = (x: number) => poly(MODEL.profit, x);

/** The optimization tables (slides 18 and 19) and the final figures (slide 21), as the deck prints them. */
export const TABLES = {
  revenue: { price: TSHIRT.revenuePrice, demand: 671, revenue: 11837.7, profit: 7087.42 },
  profit: { price: TSHIRT.profitPrice, demand: 562, revenue: 11462.66, profit: 7430.46 },
  final: { price: TSHIRT.finalPrice, demand: 578, revenue: 11560.85, profit: 7423.63 },
} as const;

/** "$11,837.70" */
export const money = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "$17.65", or "$20" for a whole dollar. */
export const price = (v: number) => (Number.isInteger(v) ? `$${v}` : `$${v.toFixed(2)}`);

// The model's own checks: the answers are the poll, and the deck's functions give the deck's tables.
if (ANSWERS.reduce((n, a) => n + a.count, 0) !== TSHIRT.poll) throw new Error("T-shirt: the answers are not the poll");
{
  const mean = ANSWERS.reduce((s, a) => s + a.price * a.count, 0) / TSHIRT.poll;
  if (Math.abs(mean - TSHIRT.averageAnswer) > 0.005) throw new Error("T-shirt: the answers miss slide 16's average");
  for (const row of Object.values(TABLES)) {
    if (Math.abs(revenueAt(row.price) - row.revenue) > 0.6 || Math.abs(profitAt(row.price) - row.profit) > 0.6 || Math.round(demandAt(row.price)) !== row.demand) {
      throw new Error(`T-shirt: slide 17's functions miss the table at ${row.price}`);
    }
  }
}

import { cs3200 } from "@/lib/courses/cs3200";
import { RATE_SHIFTS } from "@/lib/lab/findings";
import { courseTeams } from "@/lib/teams";

/**
 * CS 3200's class project, Rate Shifts: the facts its v5 model and scroll story are built from. Values the site
 * already states are read from its own data, never retyped; the few that live only in its sentences are checked
 * against those sentences when this module loads, so the model can't drift from the course page.
 *
 * Sources:
 * - src/lib/courses/cs3200.ts, `featured` (id rate-shifts): the title, headline, question and action title; the
 *   situation (10 funds, 5 hedge and 5 pension, Q4 2025 to Q3 2026, the Fed's September 16, 2026 rate hike; SEC 13F
 *   filings, OpenFIGI, Yahoo Finance, FRED Treasury yields and Federal Reserve decisions; 11 tables and one stored
 *   function, fund_rate_beta; 40 filings, 99,876 positions; a loader script that validated every CSV; six queries);
 *   the role list; the five findings (the 2-year Treasury yield above the Fed's rate in Q2 2026, about a quarter
 *   before the hike; 3 of 10 cut rate-sensitive weight from December to June, 4 of 10 once price moves were removed;
 *   hedge funds slightly more rate-exposed on average before the hike, pension funds barely moved; around the hike
 *   all 5 pension funds net sellers and the hedge funds split 3:2, 3 moving money in; housing stocks and long-term
 *   bond ETFs the most rate-sensitive holdings, not tech, held by both fund types); the key numbers (3 of 10, 4 of 10,
 *   3:2, 11 tables, 99,876 holdings, 170,876 daily prices); the proportion exhibit's rows (3/10, 4/10, 5/5, 3/5); the
 *   reflection (the December 4 presentations, the opening slide and the data and EER slide). The course code, title
 *   and term (fall-2026, "Fall 2026").
 * - src/lib/lab/findings.ts, RATE_SHIFTS: 10 funds, 3 de-risked, 99,876 holdings, a team of 6.
 * - src/lib/teams.ts, cs3200: five teammates, so a six-person team (as course-projects.ts counts it). The site does not
 *   say who did what beyond Lokesh's own role list, so nothing here gives any step to anyone else.
 * - src/lib/project-cases.ts, rate-shifts: "Only 3 of 10 funds cut rate-sensitive stocks before the 2026 hike".
 *
 * Read from structure, not stated in words: 40 filings over 10 funds and 4 quarters is one 13F filing per fund per
 * quarter (13F reports are quarterly), which is how the model lays them out. Months on the board: the study runs
 * October 1, 2025 to September 30, 2026 (Q4 2025 to Q3 2026); September 16 is half way through September. The hedge
 * funds' 3:2 split "with 3 moving money in", set beside "all 5 pension funds were net sellers", reads as the other 2
 * going the other way, so the model puts those 2 with the net sellers. The site does not print "2 net sellers".
 *
 * Framing (absolute): the funds stay unnamed (lanes and pieces carry no name or number), and nothing claims why a fund
 * did what it did. The site gives counts, never which funds, so the counts are shown as sorted tallies that are not
 * tied to any lane, and no set is implied to contain another (the 3 and the 4 stand on separate strips). The bond
 * market's move is given to the quarter only: no yield or rate values exist on the site, so none are drawn.
 */

const featured = cs3200.featured;

function keyNumber(label: string) {
  const k = featured.keyNumbers.find((n) => n.label === label);
  if (!k) throw new Error(`CS 3200 key number "${label}" is missing`);
  return k.value;
}

/** A row of the course page's proportion exhibit, "How many funds moved, out of how many". */
function exhibitRow(label: string) {
  const row = featured.exhibits[0].rows.find((r) => r.label === label);
  if (!row) throw new Error(`CS 3200 exhibit row "${label}" is missing`);
  return { count: row.count, of: row.of };
}

/** "99,876" to 99876. */
const whole = (v: string) => Number(v.replace(/,/g, ""));

const situation = featured.situation.join(" ");
const findings = featured.findings.map((f) => f.body);

/** Checks a phrase the model depends on is still in the site's own words. */
function stated(text: string, phrase: string) {
  if (!text.includes(phrase)) throw new Error(`Rate Shifts: the course page no longer says "${phrase}"`);
  return phrase;
}

stated(situation, "10 funds, 5 hedge funds and 5 pension funds");
stated(situation, "from Q4 2025 to Q3 2026");
stated(situation, "September 16, 2026 rate hike");
stated(situation, "11 tables and one stored function, fund_rate_beta");
stated(situation, "40 filings and 99,876 positions");
stated(findings[0], "moved above the Fed's rate in Q2 2026, about a quarter before the September 16 hike");
stated(findings[1], "Only 3 of 10 cut rate-sensitive weight from December to June, and 4 of 10 once price moves were removed");
stated(findings[3], "all 5 pension funds were net sellers of rate-sensitive stocks");
stated(findings[3], "The 5 hedge funds split 3:2, with 3 moving money in");

const cut = exhibitRow("Funds that cut rate-sensitive weight, December to June");
const net = exhibitRow("Same, after removing price moves");
const pensionSold = exhibitRow("Pension funds net selling rate-sensitive stocks around the hike");
const hedgeIn = exhibitRow("Hedge funds moving money in around the hike");

export const RATES = {
  code: cs3200.code,
  course: cs3200.title,
  /** The term's label in coursework-archive.ts (fall-2026). */
  term: "Fall 2026",
  title: featured.title,
  badge: featured.badge,
  /** "Did institutional funds see the 2026 Fed hike coming?" */
  headline: featured.headline,
  /** "Did hedge funds and pension funds cut rate-sensitive stocks before the hike?" */
  question: featured.question,
  /** "The bond market anticipated the hike, but institutional stock portfolios mostly didn't." */
  actionTitle: featured.actionTitle,
  team: (courseTeams.cs3200?.members.length ?? 0) + 1,
  funds: RATE_SHIFTS.funds,
  hedge: 5,
  pension: 5,
  quarters: ["Q4 2025", "Q1 2026", "Q2 2026", "Q3 2026"] as const,
  hike: "September 16, 2026",
  hikeShort: "Sep 16, 2026",
  /** The quarter the 2-year Treasury yield moved above the Fed's rate. */
  yieldQuarter: "Q2 2026",
  filings: 40,
  positions: whole(keyNumber("holdings in the database")),
  prices: whole(keyNumber("daily prices in the database")),
  tables: Number(keyNumber("tables, plus one stored function")),
  fn: "fund_rate_beta",
  queries: "six",
  sources: ["SEC 13F filings", "OpenFIGI", "Yahoo Finance", "FRED Treasury yields", "Federal Reserve decisions"] as const,
  /** 3 of 10, December to June. */
  cut,
  /** 4 of 10, once price moves were removed. */
  net,
  /** All 5 pension funds were net sellers around the hike. */
  pensionSold,
  /** 3 of the 5 hedge funds moved money in around the hike (the 3:2 split). */
  hedgeIn,
  split: keyNumber("hedge funds split around the hike"),
  findings,
  role: featured.role,
  presented: "December 4",
} as const;

if (RATES.positions !== RATE_SHIFTS.holdings) throw new Error("Rate Shifts: holdings disagree between cs3200.ts and findings.ts");
if (RATES.cut.count !== RATE_SHIFTS.deRisked || RATES.cut.of !== RATES.funds) throw new Error("Rate Shifts: the 3 of 10 disagrees");
if (RATES.team !== RATE_SHIFTS.team) throw new Error("Rate Shifts: the team size disagrees");
if (RATES.filings !== RATES.funds * RATES.quarters.length) throw new Error("Rate Shifts: 40 filings is no longer 10 funds x 4 quarters");
if (RATES.hedge + RATES.pension !== RATES.funds) throw new Error("Rate Shifts: the fund types do not add up");

/**
 * The CFPB complaints study (DS 2500 capstone, Spring 2026, a four-person team): the facts the v5 archive model and
 * its story are built from. Most come straight from the site's data files, imported here so there is one source:
 *
 * - The question: src/lib/projects.ts ("banking-fraud" premise) and src/lib/courses/ds2500.ts (featured.question).
 * - The title finding: src/lib/project-cases.ts (CASE_ENTRIES, "banking-fraud" title).
 * - 35,000 complaints: src/lib/lab/findings.ts (CFPB.n; the source says "roughly", so the site says "about" when it
 *   leads with the number).
 * - Seven banks, 5,000 each, May 29 to September 4, 2024, TD Bank's $3.09 billion penalty on October 10, 2024:
 *   src/lib/project-figures.ts (CFPB_WINDOW; report p.2, p.6 and deck p.2).
 * - Products and their counts: src/lib/project-figures.ts (CFPB_PRODUCTS; the report's Figure 1).
 * - Checking or savings as a share of each bank's own complaints: src/lib/project-figures.ts (CFPB_CHECKING_SHARE;
 *   the report's Figure 2).
 * - The bank order: the report's data collection section, p.2 to 3 ("Wells Fargo, Bank of America, Chase, Citibank,
 *   Capital One, US Bank, and TD Bank"). It is the order the team listed them in, not a ranking.
 * - TD Bank's own mix (credit reporting 34.0%, credit cards 28.3%, checking accounts 21.2%): the report's Finding 4,
 *   p.6 (public/documents/ds2500-banking-fraud-final-report.pdf).
 * - About 20 fields per complaint, the page-by-page pull, the name mapping, the descriptive limits:
 *   src/lib/project-cases.ts (CASE_DETAILS "banking-fraud" did list) and the report, pp.2 to 4.
 *
 * Framing rules (src/lib/courses/ds2500.ts header and the project survey): the wording about enforcement actions is
 * kept exactly as the site has it; "The window is short, so the report makes no causal claims." Nothing here or in
 * the story may say a complaint proves wrongdoing, that a penalty worked or failed, or rank the banks. Counts are not
 * normalized by bank size, and the pull stopped at 5,000 per bank, so the seven drawers are equal by design.
 *
 * Per-bank counts for products other than checking or savings are not published (TD Bank's mix aside), so the model
 * colours only what the report gives per bank, and shows the eight products for all 35,000 together.
 */

import { CFPB } from "@/lib/lab/findings";
import { CFPB_CHECKING_SHARE, CFPB_PRODUCTS, CFPB_WINDOW } from "@/lib/project-figures";

/** The report's order (p.2 to 3). Display names as the site prints them (CFPB_CHECKING_SHARE). */
const ORDER = ["Wells Fargo", "Bank of America", "Chase", "Citibank", "Capital One", "US Bank", "TD Bank"] as const;
export type BankName = (typeof ORDER)[number];

const share = (bank: BankName) => {
  const row = CFPB_CHECKING_SHARE.find((b) => b.bank === bank);
  if (!row) throw new Error(`banking: no checking share for ${bank}`);
  return row.pct;
};

const product = (label: (typeof CFPB_PRODUCTS)[number]["label"]) => {
  const row = CFPB_PRODUCTS.find((p) => p.label === label);
  if (!row) throw new Error(`banking: no product ${label}`);
  return row;
};

export const BANKING = {
  report: CFPB.report,
  slides: CFPB.slides,
  question: "When regulators hit banks with huge penalties, do the same problems keep coming back?",
  title: "Over 82% of 35,000 bank complaints fell in just three products",
  total: CFPB.n,
  banks: CFPB_WINDOW.banks,
  perBank: CFPB_WINDOW.perBank,
  from: CFPB_WINDOW.from,
  to: CFPB_WINDOW.to,
  fields: 20,
  /** Each bank, in the report's order, with its checking or savings share (percent of its own complaints). */
  bankList: ORDER.map((name) => ({ name, checking: share(name) })),
  products: {
    checking: product("Checking or savings account"),
    card: product("Credit card"),
    reports: product("Credit reporting or other personal consumer reports"),
    /** The other five of the eight largest, in the report's order. */
    rest: CFPB_PRODUCTS.filter((p) => !p.top),
  },
  td: {
    penalty: CFPB_WINDOW.tdPenalty,
    date: CFPB_WINDOW.tdPenaltyDate,
    /** Report p.6, Finding 4: percent of TD Bank's own complaints. */
    reports: 34.0,
    card: 28.3,
    checking: share("TD Bank"),
  },
} as const;

/**
 * The model's unit: one slip stands for five complaints, so a bank's 5,000 fill a drawer of 1,000 slips, and every
 * share the report gives (one decimal place of 5,000) is a whole number of slips.
 */
export const PER_SLIP = 5;
export const SLIPS_PER_DRAWER = BANKING.perBank / PER_SLIP;

/** Slips for a percent of one bank's complaints (45.5% of 5,000 = 2,275 complaints = 455 slips). */
export const slipsFor = (pct: number) => Math.round((pct / 100) * SLIPS_PER_DRAWER);

/** Slips for a count of complaints (9,940 = 1,988 slips). */
export const slipsOf = (count: number) => Math.round(count / PER_SLIP);

export const fmt = (n: number) => n.toLocaleString("en-US");

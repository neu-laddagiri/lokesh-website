/**
 * The numbers behind the project exhibits, each with its source. Nothing here
 * is new analysis: every value is printed in a published report, a labeled
 * chart image on the site, or an existing data file. Arithmetic done for a
 * figure (a sum, an axis position) is done in the component, never stored as
 * a fact.
 */

/* ---------- DS 2500: CFPB complaints ---------- */

/**
 * The eight largest complaint products in the 35,000 records (7 banks, capped
 * at 5,000 each). Source: the labeled bars of Figure 1 in
 * public/documents/ds2500-banking-fraud-final-report.pdf, also on the course
 * page as public/images/coursework/ds2500/ds2500-top-complaints.png.
 * The report's own summary: the top three "account for over 82%".
 */
export const CFPB_PRODUCTS = [
  { label: "Checking or savings account", short: "Checking, savings", count: 9940, pct: 28.4, top: true },
  { label: "Credit card", short: "Credit card", count: 9570, pct: 27.3, top: true },
  { label: "Credit reporting or other personal consumer reports", short: "Credit reports", count: 9440, pct: 27.0, top: true },
  { label: "Debt collection", short: "Debt collection", count: 1765, pct: 5.0, top: false },
  { label: "Money transfer, virtual currency, or money service", short: "Money transfer", count: 1490, pct: 4.3, top: false },
  { label: "Mortgage", short: "Mortgage", count: 1310, pct: 3.7, top: false },
  { label: "Vehicle loan or lease", short: "Vehicle loan", count: 650, pct: 1.9, top: false },
  { label: "Prepaid card", short: "Prepaid card", count: 580, pct: 1.7, top: false },
] as const;

/**
 * Checking or savings complaints as a share of each bank's own complaints, in
 * percent. Source: the left panel of Figure 2 in the DS 2500 final report
 * (all seven bars labeled), on the course page as
 * public/images/coursework/ds2500/ds2500-wells-fargo-analysis.png. The report
 * text states four of them (Wells Fargo, Chase, Bank of America, Capital One)
 * and TD Bank's 21.2 in its own mix.
 */
export const CFPB_CHECKING_SHARE = [
  { bank: "Wells Fargo", pct: 45.5 },
  { bank: "Chase", pct: 36.0 },
  { bank: "Bank of America", pct: 33.9 },
  { bank: "US Bank", pct: 29.9 },
  { bank: "Citibank", pct: 21.5 },
  { bank: "TD Bank", pct: 21.2 },
  { bank: "Capital One", pct: 10.8 },
] as const;

/** Report p.2: the collection window and the per-bank cap. */
export const CFPB_WINDOW = {
  from: "May 29, 2024",
  to: "September 4, 2024",
  banks: 7,
  perBank: 5000,
  /** TD Bank's penalty, after the window (report p.6, deck p.2). */
  tdPenalty: "$3.09 billion",
  tdPenaltyDate: "October 10, 2024",
} as const;

/* ---------- MGSC 2301: SEC spending regression ---------- */

/**
 * Simple linear regression of final SEC standing (1 to 14, 1 is best) on total
 * athletic department spending in millions of dollars (EADA data), 14
 * programs over five seasons. Source: the team report,
 * public/documents/mgsc2301-sec-regression-project.pdf (executive summary,
 * pp. 4-10, Tables 1-3).
 */
export const SEC_FIT = {
  n: 70,
  programs: 14,
  seasons: 5,
  intercept: 12.1647,
  slope: -0.028938,
  t: -2.5517,
  p: 0.013,
  f: 6.5112,
  r2: 0.0874,
  r: -0.296,
  /** Standard error of the estimate, in ranking positions. */
  se: 3.9072,
  ssr: 99.4015,
  sse: 1038.0985,
  sst: 1137.5,
  /** Spending, $ millions. */
  spendMin: 82.76,
  spendMax: 285.36,
  spendMean: 161.2,
  /** "To improve its predicted standing by one position ... $34.6 million." */
  perPlace: 34.6,
  rankBest: 1,
  rankWorst: 14,
} as const;

/* ---------- MG 4057: SHMS rollout plan (a course case, fictional hospital) ---------- */

export type ShmsTask = {
  id: number;
  name: string;
  /** Working days. */
  days: number;
  /** ISO dates, inclusive. */
  start: string;
  end: string;
  critical: boolean;
};

export type ShmsPhase = {
  name: string;
  days: number;
  start: string;
  end: string;
  milestone: string;
  tasks: readonly ShmsTask[];
};

/**
 * The Microsoft Project schedule: 195 working days, June 1, 2026 to
 * February 28, 2027, five phases, 43 work tasks (the other 12 of its 55 rows
 * are milestones, phase summaries, the project summary, and a blank row).
 * Source: public/images/coursework/mg4057/mg4057-gantt.png (the report's
 * Appendix B, shown on the course page). Critical = drawn red in that chart.
 */
export const SHMS_PHASES: readonly ShmsPhase[] = [
  {
    name: "Initiation",
    days: 8,
    start: "2026-06-01",
    end: "2026-06-10",
    milestone: "2026-06-10",
    tasks: [
      { id: 4, name: "Conduct needs assessment", days: 2, start: "2026-06-01", end: "2026-06-02", critical: true },
      { id: 5, name: "Interview department heads", days: 1, start: "2026-06-03", end: "2026-06-03", critical: true },
      { id: 6, name: "Analyze current monitoring process", days: 2, start: "2026-06-04", end: "2026-06-05", critical: true },
      { id: 7, name: "Identify stakeholders", days: 2, start: "2026-06-03", end: "2026-06-04", critical: false },
      { id: 8, name: "Define project scope", days: 1, start: "2026-06-08", end: "2026-06-08", critical: true },
      { id: 9, name: "Develop project charter", days: 1, start: "2026-06-09", end: "2026-06-09", critical: true },
      { id: 10, name: "Obtain charter approval", days: 1, start: "2026-06-10", end: "2026-06-10", critical: true },
    ],
  },
  {
    name: "Planning",
    days: 43,
    start: "2026-06-11",
    end: "2026-08-10",
    milestone: "2026-08-10",
    tasks: [
      { id: 13, name: "Gather clinical requirements", days: 4, start: "2026-06-11", end: "2026-06-16", critical: true },
      { id: 14, name: "Gather technical requirements", days: 4, start: "2026-06-17", end: "2026-06-22", critical: true },
      { id: 15, name: "Technical infrastructure assessment", days: 4, start: "2026-06-23", end: "2026-06-26", critical: true },
      { id: 16, name: "Prepare vendor RFQ", days: 3, start: "2026-06-29", end: "2026-07-01", critical: true },
      { id: 17, name: "Evaluate vendor proposals", days: 8, start: "2026-07-02", end: "2026-07-13", critical: true },
      { id: 18, name: "Select vendor", days: 2, start: "2026-07-14", end: "2026-07-15", critical: true },
      { id: 19, name: "Integration planning", days: 6, start: "2026-07-16", end: "2026-07-23", critical: true },
      { id: 20, name: "Regulatory compliance planning", days: 4, start: "2026-07-24", end: "2026-07-29", critical: true },
      { id: 21, name: "Risk management planning", days: 3, start: "2026-07-30", end: "2026-08-03", critical: true },
      { id: 22, name: "Develop project management plan", days: 5, start: "2026-08-04", end: "2026-08-10", critical: true },
    ],
  },
  {
    name: "Execution",
    days: 114,
    start: "2026-08-11",
    end: "2027-01-15",
    milestone: "2027-01-15",
    tasks: [
      { id: 25, name: "Order SHMS devices", days: 5, start: "2026-08-11", end: "2026-08-17", critical: false },
      { id: 26, name: "Receive equipment", days: 20, start: "2026-08-18", end: "2026-09-14", critical: false },
      { id: 27, name: "Prepare network infrastructure", days: 20, start: "2026-08-11", end: "2026-09-07", critical: true },
      { id: 28, name: "Install devices, wards 1 and 2", days: 10, start: "2026-09-15", end: "2026-09-28", critical: false },
      { id: 29, name: "Install devices, wards 3 and 4", days: 10, start: "2026-09-29", end: "2026-10-12", critical: false },
      { id: 30, name: "Install devices, wards 5 and 6", days: 10, start: "2026-10-13", end: "2026-10-26", critical: false },
      { id: 31, name: "Install devices, wards 7 and 8", days: 10, start: "2026-10-27", end: "2026-11-09", critical: false },
      { id: 32, name: "Install devices, wards 9 and 10", days: 10, start: "2026-11-10", end: "2026-11-23", critical: false },
      { id: 33, name: "Configure SHMS software", days: 20, start: "2026-09-08", end: "2026-10-05", critical: true },
      { id: 34, name: "Configure monitoring dashboards", days: 10, start: "2026-10-06", end: "2026-10-19", critical: false },
      { id: 35, name: "Develop EHR interface", days: 20, start: "2026-10-06", end: "2026-11-02", critical: true },
      { id: 36, name: "Perform EHR integration testing", days: 15, start: "2026-11-03", end: "2026-11-23", critical: true },
      { id: 37, name: "Perform system testing", days: 15, start: "2026-11-24", end: "2026-12-14", critical: true },
      { id: 38, name: "User acceptance testing", days: 24, start: "2026-12-15", end: "2027-01-15", critical: true },
    ],
  },
  {
    name: "Training and go-live",
    days: 21,
    start: "2027-01-18",
    end: "2027-02-15",
    milestone: "2027-02-15",
    tasks: [
      { id: 41, name: "Develop training materials", days: 5, start: "2027-01-18", end: "2027-01-22", critical: true },
      { id: 42, name: "Prepare user documentation", days: 5, start: "2027-01-25", end: "2027-01-29", critical: true },
      { id: 43, name: "Train medical staff", days: 5, start: "2027-01-25", end: "2027-01-29", critical: true },
      { id: 44, name: "Train nursing staff", days: 5, start: "2027-01-25", end: "2027-01-29", critical: true },
      { id: 45, name: "Conduct pilot testing", days: 5, start: "2027-02-01", end: "2027-02-05", critical: true },
      { id: 46, name: "Evaluate pilot results", days: 2, start: "2027-02-08", end: "2027-02-09", critical: true },
      { id: 47, name: "Resolve pilot issues", days: 2, start: "2027-02-10", end: "2027-02-11", critical: true },
      { id: 48, name: "Obtain go-live approval", days: 2, start: "2027-02-12", end: "2027-02-15", critical: true },
    ],
  },
  {
    name: "Post-go-live support",
    days: 9,
    start: "2027-02-16",
    end: "2027-02-28",
    milestone: "2027-02-28",
    tasks: [
      { id: 51, name: "Monitor system performance", days: 3, start: "2027-02-16", end: "2027-02-18", critical: true },
      { id: 52, name: "Resolve operational issues", days: 3, start: "2027-02-19", end: "2027-02-23", critical: true },
      { id: 53, name: "Conduct final acceptance review", days: 2, start: "2027-02-24", end: "2027-02-25", critical: true },
      { id: 54, name: "Prepare project closure report", days: 1, start: "2027-02-26", end: "2027-02-26", critical: true },
    ],
  },
];

export const SHMS_TOTAL = {
  workingDays: 195,
  start: "2026-06-01",
  end: "2027-02-28",
  workTasks: 43,
  phases: 5,
  risks: 10,
} as const;

export type RiskLevel = "Low" | "Medium" | "High";

/**
 * The risk register, report section 5.4 (Table 2). Probability and impact are
 * categories, not scores.
 */
export const SHMS_RISKS: readonly {
  id: string;
  name: string;
  probability: RiskLevel;
  impact: RiskLevel;
  level: RiskLevel;
}[] = [
  { id: "R1", name: "EHR integration failure", probability: "High", impact: "High", level: "High" },
  { id: "R2", name: "GDPR non-compliance", probability: "High", impact: "High", level: "High" },
  { id: "R3", name: "Cybersecurity breach", probability: "High", impact: "High", level: "High" },
  { id: "R4", name: "User resistance", probability: "High", impact: "Medium", level: "Medium" },
  { id: "R5", name: "Vendor delivery delay", probability: "Medium", impact: "High", level: "Medium" },
  { id: "R6", name: "Staff training delays", probability: "High", impact: "Medium", level: "Medium" },
  { id: "R7", name: "Budget overrun", probability: "Medium", impact: "High", level: "Medium" },
  { id: "R8", name: "Device malfunction", probability: "Medium", impact: "Medium", level: "Medium" },
  { id: "R9", name: "Inaccurate monitoring data", probability: "Medium", impact: "Medium", level: "Medium" },
  { id: "R10", name: "System outage during deployment", probability: "Low", impact: "High", level: "Medium" },
];

/* ---------- Rifflect: the public counts only ---------- */

/**
 * Source: src/lib/projects.ts ("rifflect") and src/app/fbc/page.tsx. The same
 * six schools came out on top in six of the nine sensitivity tests, and five
 * of them held in all nine. Schools are never named.
 */
export const RIFFLECT_TESTS = {
  tests: 9,
  sameSixWon: 6,
  heldInAll: 5,
} as const;

/* ---------- CardEdge: the Monte Carlo demo's textbook spot ---------- */

/**
 * Not CardEdge data. A demo of the method on a fixed spot: a flush draw on the
 * flop has 9 outs among 47 unseen cards with two cards to come. Calling $10
 * to win $30 breaks even at 10 / (10 + 30) = 25%. The exact chance of making
 * the flush by the river is 1 - (38/47)(37/46), about 35.0%.
 */
export const MC_SPOT = {
  outs: 9,
  unseen: 47,
  call: 10,
  win: 30,
  deals: 2000,
} as const;

export const MC_BREAK_EVEN = MC_SPOT.call / (MC_SPOT.call + MC_SPOT.win);

export const MC_EXACT =
  1 -
  ((MC_SPOT.unseen - MC_SPOT.outs) / MC_SPOT.unseen) *
    ((MC_SPOT.unseen - MC_SPOT.outs - 1) / (MC_SPOT.unseen - 1));

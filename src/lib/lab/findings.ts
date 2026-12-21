/**
 * The numbers behind the lab home page (Direction A), kept in one typed place.
 *
 * Prototype note: the site-wide counts (courses, documents, GPA, availability)
 * come from site-facts.ts and the archive. The figures below are the
 * per-project results that live only in prose elsewhere in the repo, copied
 * once here so the page, the chart, and the aria text cannot disagree.
 */

/**
 * DS 3000 referee study, Model 1 (linear regression coded by hand).
 * Source: src/app/coursework/ds3000/page.tsx, `results[0]` and `projectStats`
 * ("At equal fouls, possession, and halftime score, home teams got about 0.14
 * fewer yellow cards per match. The 95% interval runs from -0.30 to +0.04").
 * The Poisson model (Model 2) agrees: rate ratio 0.935, interval 0.863 to 1.019.
 */
export const REFEREE = {
  /** Point estimate, home minus away, yellow cards per match. */
  estimate: -0.14,
  /** 95% interval. */
  lo: -0.3,
  hi: 0.04,
  level: 95,
  /** Matches in the 2024-25 Premier League season. */
  n: 380,
  unit: "matches",
  season: "2024-25 Premier League",
  heldConstant: "fouls, possession, and halftime score",
  method: "Linear regression coded by hand",
  report: "/documents/ds3000-referee-final-report.pdf",
  course: "/coursework/ds3000",
} as const;

/**
 * Axis for every referee chart. Honest and linear: it runs from -0.40 to +0.20
 * so zero sits where it really falls, and the interval is not cropped.
 */
export const REFEREE_AXIS = { min: -0.4, max: 0.2 } as const;

/**
 * SEC football spending against conference standings.
 * Source: src/lib/projects.ts, project "sec-football" (MGSC 2301).
 */
export const SEC = {
  n: 70,
  unit: "program-seasons",
  p: 0.013,
  /** Share of the variance in standings that spending explains. */
  r2: 0.087,
  report: "/documents/mgsc2301-sec-regression-project.pdf",
  course: "/coursework/mgsc2301",
} as const;

/** Source: src/lib/projects.ts, project "banking-fraud" ("roughly 35,000"). */
export const CFPB = {
  n: 35000,
  /** The source says "roughly", so the page says "about". */
  approximate: true,
  unit: "complaints",
  report: "/documents/ds2500-banking-fraud-final-report.pdf",
  slides: "/documents/ds2500-banking-fraud-presentation.pdf",
  course: "/coursework/ds2500",
} as const;

/** Source: src/lib/projects.ts, project "rifflect". School names stay with the client. */
export const RIFFLECT = {
  schools: 195,
  shortlist: 11,
  launch: 6,
  tests: 9,
  unit: "schools",
  caseStudy: "/fbc",
} as const;

/** Source: the CS 3200 course page (Rate Shifts, a six-person study of ten funds). */
export const RATE_SHIFTS = {
  holdings: 99876,
  funds: 10,
  deRisked: 3,
  team: 6,
  unit: "holdings",
  course: "/coursework/cs3200",
} as const;

export type FindingLink = { label: string; href: string };

export type Finding = {
  id: string;
  title: string;
  summary: string;
  /** "n = 380", split so the number can be set in tabular figures. */
  n: { prefix: string; value: string; unit: string };
  /** True when the result is null or weak, and the page says so. */
  weak?: boolean;
  /** A tiny figure under the n: the interval, or the share explained. */
  mini?: "interval" | "share";
  miniCaption?: string;
  links: readonly FindingLink[];
};

const num = (value: number) => value.toLocaleString("en-US");
const NBSP = "\u00A0";
const MINUS = "\u2212";

/** "-0.30" prints as "−0.30" (a true minus sign), "+0.04" keeps its plus. */
export function signed(value: number, digits = 2): string {
  if (value === 0) return "0";
  const text = Math.abs(value).toFixed(digits);
  return value < 0 ? `${MINUS}${text}` : `+${text}`;
}

const crossesZero = REFEREE.lo < 0 && REFEREE.hi > 0;

export const FINDINGS: readonly Finding[] = [
  {
    id: "cfpb",
    title: "Banking fraud and corporate misconduct",
    summary:
      "Complaints at seven banks, read against their enforcement histories: Wells Fargo eight years after its 2016 scandal, TD Bank before its 2024 penalty. My first complete data pipeline, pulled through the CFPB API.",
    n: {
      prefix: `n${NBSP}${CFPB.approximate ? "\u2248" : "="}${NBSP}`,
      value: num(CFPB.n),
      unit: CFPB.unit,
    },
    links: [
      { label: "Report", href: CFPB.report },
      { label: "Slides", href: CFPB.slides },
      { label: "Course page", href: CFPB.course },
    ],
  },
  {
    id: "referee",
    title: "Do Premier League referees favor the home team?",
    summary: `Home teams got about ${Math.abs(REFEREE.estimate).toFixed(2)} fewer yellow cards per match, with an interval from ${signed(REFEREE.lo)} to ${signed(REFEREE.hi)}. ${
      crossesZero ? "It crosses zero, so one season can\u2019t show bias." : ""
    }`,
    n: {
      prefix: `n${NBSP}=${NBSP}`,
      value: num(REFEREE.n),
      unit: REFEREE.unit,
    },
    weak: crossesZero,
    mini: "interval",
    miniCaption: crossesZero ? "Interval crosses zero" : "Interval excludes zero",
    links: [
      { label: "Report", href: REFEREE.report },
      { label: "Course page", href: REFEREE.course },
    ],
  },
  {
    id: "rifflect",
    title: "Rifflect: where to launch next",
    summary: `I led the expansion strategy for a college startup. ${RIFFLECT.schools} New England schools became ${RIFFLECT.shortlist}, then ${RIFFLECT.launch}, scored out of 100 and tested nine ways.`,
    n: {
      prefix: `n${NBSP}=${NBSP}`,
      value: num(RIFFLECT.schools),
      unit: RIFFLECT.unit,
    },
    links: [{ label: "Case study", href: RIFFLECT.caseStudy }],
  },
  {
    id: "rate-shifts",
    title: "Rate Shifts: did funds see the 2026 hike coming?",
    summary: `A six-person study of ten funds around the September 2026 Fed hike. Only ${RATE_SHIFTS.deRisked} of ${RATE_SHIFTS.funds} cut their rate-sensitive weight beforehand.`,
    n: {
      prefix: `n${NBSP}=${NBSP}`,
      value: num(RATE_SHIFTS.holdings),
      unit: RATE_SHIFTS.unit,
    },
    links: [{ label: "Course page", href: RATE_SHIFTS.course }],
  },
  {
    id: "sec",
    title: "SEC football spending and standings",
    summary: `Spending was statistically significant (p = ${SEC.p}) but explained only ${(SEC.r2 * 100).toFixed(1)}% of the variance in standings, so I call the evidence weak.`,
    n: {
      prefix: `n${NBSP}=${NBSP}`,
      value: num(SEC.n),
      unit: SEC.unit,
    },
    weak: true,
    mini: "share",
    miniCaption: `${(SEC.r2 * 100).toFixed(1)}% of variance explained, scale 0 to 100%`,
    links: [
      { label: "Report", href: SEC.report },
      { label: "Course page", href: SEC.course },
    ],
  },
];

/**
 * "The call": facts, copy, and dimensions for the DS 3000 referee chapter.
 *
 * Every number is read from the site's own data, never retyped, except the
 * two values that only the published report states (93% and 2,000), which
 * cite their pages. Nothing here imports three.js, so the eager page bundle
 * can use it.
 *
 * Sources (status per the data inventory, section 2):
 * - src/lib/lab/findings.ts: REFEREE (estimate, interval, n, season) and
 *   REFEREE_AXIS. LIVE.
 * - src/lib/courses/ds3000.ts: the raw 2.23 vs 1.97, the Poisson rate ratio,
 *   1,649 card events, the permutation test. LIVE.
 * - public/documents/ds3000-referee-final-report.pdf, p.3 and p.5: 2,000
 *   bootstrap resamples, 93% of estimates below zero. DOC.
 */
import { REFEREE, REFEREE_AXIS, signed } from "@/lib/lab/findings";
import { ds3000 } from "@/lib/courses/ds3000";

const featured = ds3000.featured;

function barValue(exhibitId: string, label: string) {
  const ex = featured.exhibits.find((e) => e.id === exhibitId);
  if (!ex || ex.kind !== "bar") throw new Error(`DS 3000 bar exhibit "${exhibitId}" is missing`);
  const row = ex.series.find((s) => s.label === label);
  if (!row) throw new Error(`DS 3000 exhibit "${exhibitId}" has no "${label}"`);
  return row.value;
}

function intervalRow(exhibitId: string) {
  const ex = featured.exhibits.find((e) => e.id === exhibitId);
  if (!ex || ex.kind !== "interval") throw new Error(`DS 3000 interval exhibit "${exhibitId}" is missing`);
  return ex.rows[0];
}

function keyNumber(label: string) {
  const k = featured.keyNumbers.find((n) => n.label === label);
  if (!k) throw new Error(`DS 3000 key number "${label}" is missing`);
  return k.value;
}

const awayPerMatch = barValue("raw-gap", "Away teams");
const homePerMatch = barValue("raw-gap", "Home teams");
const poisson = intervalRow("model-2-interval");

export const FACTS = {
  /** 380 matches (findings.ts REFEREE.n; ds3000.ts keyNumbers). */
  matches: REFEREE.n,
  /** "2024-25 Premier League". */
  season: REFEREE.season,
  /** "1,649", every card shown, yellow and red (ds3000.ts keyNumbers). */
  cardEvents: keyNumber("card events"),
  /** Raw yellow cards per match (ds3000.ts exhibit "raw-gap"). */
  awayPerMatch,
  homePerMatch,
  /** The same rates per 100 matches: one physical card is one yellow card. */
  awayPer100: Math.round(awayPerMatch * 100),
  homePer100: Math.round(homePerMatch * 100),
  /** Model 1, home minus away, yellow cards per match, and its 95% interval. */
  estimate: REFEREE.estimate,
  lo: REFEREE.lo,
  hi: REFEREE.hi,
  level: REFEREE.level,
  heldConstant: REFEREE.heldConstant,
  /** Model 2, Poisson rate ratio and interval (ds3000.ts exhibit "model-2-interval"). */
  rateRatio: poisson.estimate,
  rateLo: poisson.low,
  rateHi: poisson.high,
  /** Permutation test across 19 referee groups (ds3000.ts findings, "Does the gap depend on the referee?"). */
  permutationP: "0.35",
  /** Report p.3 (cluster bootstrap, 2,000 match resamples) and p.5 (93% below zero). DOC. */
  resamples: 2000,
  belowZeroPct: 93,
  report: REFEREE.report,
  course: REFEREE.course,
} as const;

export const AXIS = REFEREE_AXIS;

const fmt = (n: number) => n.toLocaleString("en-US");
const ABOUT = Math.abs(FACTS.estimate).toFixed(2);

export type StepCopy = {
  id: "count" | "equal" | "verdict";
  /** Short label for the step buttons. */
  label: string;
  headline: string;
  caption: string;
  /** Mono source line under the caption, set in capitals here so a p-value can stay lower case. */
  source: string;
  /** How to read the objects, when they encode a number. */
  key?: string;
};

const NBSP = "\u00A0";

export const STEPS: readonly StepCopy[] = [
  {
    id: "count",
    label: "The raw count",
    headline: "Away teams got more yellow cards",
    caption: `All ${FACTS.matches} matches of the ${FACTS.season}. Per 100 matches, away teams got ${FACTS.awayPer100} yellow cards and home teams ${FACTS.homePer100}. That is the raw count, before anything is held equal.`,
    source: `${FACTS.awayPerMatch.toFixed(2)} VS ${FACTS.homePerMatch.toFixed(2)} PER MATCH / ${FACTS.cardEvents} CARD EVENTS`,
    key: "One card on the desk is one yellow card per 100 matches",
  },
  {
    id: "equal",
    label: "Held equal",
    headline: `Held equal, home teams got ${ABOUT} fewer cards a match`,
    caption: `At equal ${FACTS.heldConstant}, home teams got about ${ABOUT} fewer yellow cards per match. The ${FACTS.level}% interval runs from ${signed(FACTS.lo)} to ${signed(FACTS.hi)}, so it reaches past zero.`,
    source: `MODEL 1 / ${REFEREE.method.toUpperCase()}`,
  },
  {
    id: "verdict",
    label: "The verdict",
    headline: "One season can\u2019t show Premier League referees favor the home team",
    caption: `${FACTS.belowZeroPct}% of ${fmt(FACTS.resamples)} bootstrap estimates fell below zero, but the interval still includes it. A Poisson model agrees: rate ratio ${FACTS.rateRatio}, interval ${FACTS.rateLo} to ${FACTS.rateHi}.`,
    source: `DIFFERENCES BETWEEN REFEREES: PERMUTATION TEST, p${NBSP}=${NBSP}${FACTS.permutationP}`,
  },
];

/** Full result for screen readers, always present. */
export const SUMMARY = `Across all ${FACTS.matches} matches of the ${FACTS.season}, away teams got ${FACTS.awayPerMatch.toFixed(2)} yellow cards per match and home teams ${FACTS.homePerMatch.toFixed(2)}. At equal ${FACTS.heldConstant}, home teams got about ${ABOUT} fewer yellow cards per match, with a ${FACTS.level}% interval from ${signed(FACTS.lo)} to ${signed(FACTS.hi)}, which includes zero. ${FACTS.belowZeroPct}% of ${fmt(FACTS.resamples)} bootstrap estimates fell below zero, so one season can\u2019t show that referees favor the home team.`;

/* ---------- dimensions (cm), shared by the painters, objects, and scene ---------- */

/** A referee card at real size: 8 x 11 cm, 0.7 mm thick. */
export const CARD = { w: 8, d: 11, t: 0.07, r: 0.5, bevel: 0.02 } as const;

/** Piles: away on the left, home on the right, centres this far from the middle. */
export const PILE_GAP = 6.6;
export const PILES = [
  { id: "away", label: "Away", count: FACTS.awayPer100 },
  { id: "home", label: "Home", count: FACTS.homePer100 },
] as const;

/**
 * The steel gauge. The axis prints from AXIS.min to AXIS.max over
 * `axisLength`, centred on the beam. A model swapped in later must keep
 * these sizes so the HTML labels still land on the scale.
 */
export const GAUGE = {
  length: 30,
  width: 3.2,
  height: 0.6,
  axisLength: 27,
  /** The yellow cursor that marks the estimate. */
  marker: { w: 1.2, d: 2.5, t: 0.32 },
  /** The clamp that spans the interval: jaw thickness along the axis, rail width, heights. */
  clamp: { jaw: 0.8, rail: 0.5, jawH: 1.2, railH: 0.8 },
} as const;

/** Position along the beam (cm from its centre) of a value on the axis. */
export function axisX(v: number) {
  return -GAUGE.axisLength / 2 + ((v - AXIS.min) / (AXIS.max - AXIS.min)) * GAUGE.axisLength;
}

/** Step targets as a share of the pinned scroll, and the thresholds between steps. */
export const STEP_EDGES = [0.34, 0.68] as const;
export const STEP_TARGETS = [0.04, 0.5, 0.86] as const;

export function stepFor(p: number): 0 | 1 | 2 {
  return p < STEP_EDGES[0] ? 0 : p < STEP_EDGES[1] ? 1 : 2;
}

export { signed };

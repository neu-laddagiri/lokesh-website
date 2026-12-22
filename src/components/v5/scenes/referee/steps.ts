import { BUNDLES, COLUMN, GAP_COUNTS } from "./layout";

/** The referee story's steps, by index: the scene schedules its motion against these. */
export const STEP = {
  question: 0,
  season: 1,
  raw: 2,
  held: 3,
  interval: 4,
  answer: 5,
} as const;

export const STEP_COUNT = 6;

/*
 * Story-time windows. The camera arrives in a step's first fifth; its copy sits mid-screen at about 0.55; so each
 * step's motion runs from about 0.15 and is done by 0.7. Reduced motion shows every step at 0.999.
 */
export const W = {
  /** One card lands in each half: the bottom card of each column. */
  firstCards: { from: STEP.question + 0.16, to: STEP.question + 0.44 },
  /** The fixture list, then the bundles of 20 match sheets, one per request. */
  leaf: { from: STEP.season + 0.14, to: STEP.season + 0.22 },
  bundles: { from: STEP.season + 0.22, to: STEP.season + 0.66 },
  /** The columns: one card every 1/223 of the window in both halves, so home stops first. */
  columns: { from: STEP.raw + 0.16, to: STEP.raw + 0.66 },
  /** The gap: dealt, then fouls held equal, then possession and the halftime score. */
  gapDeal: { from: STEP.held + 0.14, to: STEP.held + 0.3 },
  gapFouls: { from: STEP.held + 0.38, to: STEP.held + 0.5 },
  gapRest: { from: STEP.held + 0.56, to: STEP.held + 0.68 },
  /** The pin at the estimate, then the bracket drops on and opens to the interval. */
  pin: { from: STEP.interval + 0.2, to: STEP.interval + 0.32 },
  jawsDown: { from: STEP.interval + 0.32, to: STEP.interval + 0.4 },
  jawsOpen: { from: STEP.interval + 0.42, to: STEP.interval + 0.68 },
} as const;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const along = (w: { from: number; to: number }, t: number) => clamp01((t - w.from) / (w.to - w.from));

/*
 * When each piece lands (or leaves). The counters on the model count exactly these, so a label never disagrees with
 * the cards under it.
 */

/** Column card k lands at this story time: card 0 in the question step, then one card every 1/(223 - 1) of the window. */
export function columnLand(k: number) {
  if (k === 0) return W.firstCards.to;
  return W.columns.from + (k / (COLUMN.away.count - 1)) * (W.columns.to - W.columns.from);
}

/** Cards landed in a column at story time t. */
export function columnCount(which: keyof typeof COLUMN, t: number) {
  if (t < W.firstCards.to) return 0;
  const p = along(W.columns, t);
  return Math.min(COLUMN[which].count, 1 + Math.floor(p * (COLUMN.away.count - 1) + 1e-6));
}

/** Gap card j (0 at the bottom) lands at this time. */
export function gapLand(j: number) {
  return W.gapDeal.from + ((j + 1) / GAP_COUNTS[0]) * (W.gapDeal.to - W.gapDeal.from);
}

/** Gap card j leaves at this time (the top cards go first), or never. */
export function gapLeave(j: number) {
  const [raw, fouls, all] = GAP_COUNTS;
  if (j >= fouls) return W.gapFouls.from + ((raw - j) / (raw - fouls)) * (W.gapFouls.to - W.gapFouls.from);
  if (j >= all) return W.gapRest.from + ((fouls - j) / (fouls - all)) * (W.gapRest.to - W.gapRest.from);
  return Infinity;
}

/** Cards on the gap's stack at story time t. */
export function gapCount(t: number) {
  const [raw, fouls, all] = GAP_COUNTS;
  if (t < W.gapFouls.from) return Math.floor(along(W.gapDeal, t) * raw + 1e-6);
  if (t < W.gapRest.from) return raw - Math.floor(along(W.gapFouls, t) * (raw - fouls) + 1e-6);
  return fouls - Math.floor(along(W.gapRest, t) * (fouls - all) + 1e-6);
}

/** Bundle b lands at this time. */
export function bundleLand(b: number) {
  return W.bundles.from + ((b + 1) / BUNDLES) * (W.bundles.to - W.bundles.from);
}

/** Bundles of match sheets on the ledger at story time t (the fixture list was request 1). */
export function bundleCount(t: number) {
  return Math.min(BUNDLES, Math.floor(along(W.bundles, t) * BUNDLES + 1e-6));
}

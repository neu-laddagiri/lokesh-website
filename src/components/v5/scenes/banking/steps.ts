/** The banking story's steps, by index: the scene schedules its motion against these. */
export const STEP = {
  question: 0,
  pull: 1,
  checking: 2,
  wells: 3,
  td: 4,
  products: 5,
} as const;

export const STEP_COUNT = 6;

/** A window of story time [from, to]. */
export type Win = readonly [number, number];

/*
 * The pull: one bank at a time (the report: "collected one bank at a time using API pagination"). Each drawer slides
 * out, then its 1,000 slips arrive in 40 pages of 25, each page dropping in behind the last.
 */
const P = STEP.pull;
export const OPEN = (bank: number): Win => [P + 0.05 + bank * 0.11, P + 0.12 + bank * 0.11];
export const FILL = (bank: number): Win => [P + 0.09 + bank * 0.11, P + 0.19 + bank * 0.11];
export const PAGES = 40;
/** How long one page takes to fall in, as a share of the drawer's fill window. */
export const DROP = 0.22;

/** Checking or savings slips, sorted to the front of every drawer. */
export const SORT: Win = [STEP.checking + 0.08, STEP.checking + 0.7];

/*
 * Each step's own motion finishes inside the step and anything it undoes plays at the start of the next one, so a
 * step's finished state (what reduced motion shows, at index + 0.999) still shows its point.
 */

/** Wells Fargo's drawer comes out further and its checking or savings slips rise; they settle back as TD begins. */
export const WF_OUT: Win = [STEP.wells + 0.03, STEP.wells + 0.2];
export const WF_LIFT: Win = [STEP.wells + 0.16, STEP.wells + 0.42];
export const WF_DOWN: Win = [STEP.td + 0.0, STEP.td + 0.12];
export const WF_IN: Win = [STEP.td + 0.02, STEP.td + 0.16];

/** TD Bank's drawer comes out; its credit card and credit reporting slips sort out; the penalty card goes in. */
export const TD_OUT: Win = [STEP.td + 0.1, STEP.td + 0.26];
export const TD_SORT: Win = [STEP.td + 0.24, STEP.td + 0.6];
export const TAB_IN: Win = [STEP.td + 0.58, STEP.td + 0.74];
export const TD_IN: Win = [STEP.products + 0.0, STEP.products + 0.14];

/** The products: the labels come off, the seven drawers become one file sorted by product, the guide cards go in. */
const F = STEP.products;
export const TAB_OUT: Win = [F + 0.0, F + 0.14];
export const LABELS_OFF: Win = [F + 0.08, F + 0.34];
export const SWEEP: Win = [F + 0.3, F + 0.8];
export const GUIDES: Win = [F + 0.62, F + 0.86];

/** A staggered piece of a window: item at `order` (0 to 1) plays its own `spread` of the window's progress. */
export function stagger(p: number, order: number, spread: number) {
  if (spread >= 1) return p;
  return Math.min(1, Math.max(0, (p - order * (1 - spread)) / spread));
}

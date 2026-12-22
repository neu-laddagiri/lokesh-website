/** The CS 1200 story's steps, by index: the scene schedules every move against these. */
export const STEP = { seminar: 0, campus: 1, droplets: 2, branch: 3, merge: 4, count: 5 } as const;
export const STEP_COUNT = 6;

/** A run of moves, one after another (each `each` long), spread across [from, to]. */
type Run = { from: number; to: number; each: number };
const startOf = (r: Run, i: number, n: number) => r.from + ((r.to - r.from - r.each) * i) / Math.max(1, n - 1);

/** The week beads: one a week, flicked from the left pile to the right. */
export const WEEKS: Run = { from: STEP.seminar + 0.16, to: STEP.seminar + 0.9, each: 0.06 };
export const weekStart = (k: number) => startOf(WEEKS, k, 14);

/** The slips land on the cork, each pinned as it settles. */
export const SLIPS = { first: STEP.campus + 0.24, gap: 0.17, fall: 0.1, pin: 0.025, push: 0.07 } as const;
export const slipLand = (i: number) => SLIPS.first + SLIPS.gap * i;
export const pinLand = (i: number) => slipLand(i) + SLIPS.pin + SLIPS.push;

/** The drops slide along their rod one at a time, at their own pace, and swing as they stop. */
export const DROPS: Run = { from: STEP.droplets + 0.14, to: STEP.droplets + 0.86, each: 0.09 };
export const dropStart = (j: number) => startOf(DROPS, j, 7);

/** The yellow bead and the branch. */
export const BRANCH = {
  /** The bead goes from the rod's left end up onto the branch, and rests there. */
  onto: { from: STEP.branch + 0.2, to: STEP.branch + 0.74 },
  /** The branch comes down into its joint (with a small knock), and the bead rides on through it. */
  close: { from: STEP.merge + 0.1, to: STEP.merge + 0.3 },
  knock: 0.06,
  through: { from: STEP.merge + 0.42, to: STEP.merge + 0.86 },
} as const;

/** How many of n runs have finished by story time t. */
export function done(t: number, start: (i: number) => number, each: number, n: number) {
  let k = 0;
  while (k < n && start(k) + each <= t) k++;
  return k;
}

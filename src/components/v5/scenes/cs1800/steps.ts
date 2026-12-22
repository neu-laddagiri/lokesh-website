/** The CS 1800 story's steps, by index: every part of the board schedules its motion against these. */
export const STEP = {
  course: 0,
  logic: 1,
  sets: 2,
  induction: 3,
  graph: 4,
  growth: 5,
  board: 6,
} as const;

export const STEP_COUNT = 7;

/** The course: band k (0 to 7) stretches from peg k to peg k + 1 across [bandAt(k), bandAt(k) + BANDS.each]. */
export const BANDS = { from: STEP.course + 0.14, gap: 0.075, each: 0.06 } as const;
export const bandAt = (k: number) => BANDS.from + k * BANDS.gap;

/** Logic: a column of four tiles flips at a time, then the two matching columns light. */
export const TRUTH = { cols: [0.14, 0.28, 0.44, 0.6] as const, row: 0.025, flip: 0.07, lit: 0.8 } as const;

/** Sets: ring A's beads hop as they are counted, then ring B's (the shared two hop again), then the total. */
export const COUNT = { a: 0.2, b: 0.48, each: 0.05, hop: 0.05, total: 0.78 } as const;

/** Induction: the first domino tips at `push`; each later one when the one before it touches it. */
export const FALL = { at: STEP.induction + 0.36, fall: 0.13 } as const;

/** Graphs: the band from 5 to 6 comes off 6 and goes onto 2, then back; the reader's turn after `open`. */
export const MOVES = { off: [0.3, 0.42] as const, back: [0.6, 0.72] as const, open: 0.74 } as const;

/** Growth: n runs from 1 to 10 across this stretch of the step. */
export const SWEEP = { from: STEP.growth + 0.12, to: STEP.growth + 0.8 } as const;

/*
 * The Parthenon story's steps and when things happen inside them, in story time (step index plus progress through it).
 */

export const STEP = {
  plan: 0,
  build: 1,
  blast: 2,
  repair: 3,
  night: 4,
  evening: 5,
} as const;

export const STEP_COUNT = 6;

type W = readonly [number, number];

export const WHEN = {
  /** The plan is drawn on the board. */
  draw: [0.06, 0.62] as W,
  /** 447 to 438 BC: the stones go up. */
  build: [1.02, 1.86] as W,
  /** Two thousand years: the marble turns to honey. */
  age: [1.97, 2.22] as W,
  /** 26 September 1687: from the flash to the last stone landing. */
  blast: [2.3, 2.86] as W,
  /** The stones go back. */
  repair: [3.14, 3.86] as W,
  /** The lights come on, and go off again. */
  dusk: [3.98, 4.3] as W,
  dawn: [5.0, 5.3] as W,
} as const;

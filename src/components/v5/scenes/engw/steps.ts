import { ease } from "@/components/v5/story/clock";

/** The ENGW 1111 StoryMap story's steps, by index: the scene schedules its motion against these. */
export const STEP = { project: 0, course: 1, first: 2, gardens: 3, last: 4, learned: 5 } as const;
export const STEP_COUNT = 6;

/*
 * Story-time windows. The camera reaches a step's shot by about 0.3 into the step, so each step's motion starts near
 * there and is done by about 0.8. Reduced motion shows every step at 0.999.
 */

/** The city rises across the first step, each building in its own slice of this window (its place in the build). */
export const RISE = { from: STEP.project + 0.06, to: STEP.project + 0.8 } as const;

/** When flag k (slide k + 1) is pushed in: one after another, in the StoryMap's order. */
export const FLAG_AT: readonly number[] = [0.26, 0.33, 0.4, 0.47, 0.54, 0.61].map((v) => STEP.course + v);

/** A flag falls this long, then goes in. */
export const FLAG_FALL = 0.1;

/**
 * When each leg of the thread runs out, flag k + 1 to flag k + 2: the first in the first tour step, the long leg
 * across the city and the short one between the Gardens in the second, the last two in the third.
 */
export const LEG_AT: readonly (readonly [number, number])[] = [
  [STEP.first + 0.34, STEP.first + 0.74],
  [STEP.gardens + 0.2, STEP.gardens + 0.62],
  [STEP.gardens + 0.66, STEP.gardens + 0.76],
  [STEP.last + 0.2, STEP.last + 0.5],
  [STEP.last + 0.56, STEP.last + 0.78],
];

/** How much thread has run out by story time t (cm from flag 1), given where each leg starts (`legs`, from layout). */
export function drawnRun(t: number, legs: readonly number[]) {
  let run = 0;
  for (let k = 0; k < LEG_AT.length; k++) {
    const [a, b] = LEG_AT[k];
    if (t <= a) break;
    run = legs[k] + (legs[k + 1] - legs[k]) * ease(t, a, b);
    if (t < b) break;
  }
  return run;
}

/** The Honors StoryMap story's steps, by index: the scene schedules its motion against these. */
export const STEP = { project: 0, me: 1, issue: 2, orgs: 3, beyond: 4, next: 5 } as const;
export const STEP_COUNT = 6;

/*
 * Story-time windows. The camera reaches a step's shot by about 0.3 into the step, so each step's motion starts after
 * that and is done by about 0.75. Reduced motion shows every step at 0.999.
 */

/** Contour card k (0 is the coast) is laid on the stack in the first step. */
export const settleWindow = (k: number) => ({ from: STEP.project + 0.06 + k * 0.075, to: STEP.project + 0.22 + k * 0.075 });

/** When each pin is pushed in. */
export const PIN_AT: Readonly<Record<string, number>> = {
  weymouth: STEP.me + 0.3,
  milford: STEP.me + 0.38,
  northeastern: STEP.me + 0.46,
  bch: STEP.issue + 0.24,
  dwl: STEP.orgs + 0.3,
  mym: STEP.orgs + 0.4,
  home: STEP.orgs + 0.5,
  jed: STEP.beyond + 0.3,
  ctl: STEP.beyond + 0.4,
};

/** A pin falls this long, then settles. */
export const PIN_FALL = 0.12;

/** The strings run out from the hometowns at one speed (cm of map per unit of story time), so the longer trip takes longer. */
export const STRING_FROM = STEP.issue + 0.38;
export const STRING_SPEED = 85;

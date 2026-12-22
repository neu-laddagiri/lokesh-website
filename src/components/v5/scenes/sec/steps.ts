/** The SEC story's steps, by index: the scene schedules its moves against these. */
export const STEP = {
  question: 0,
  places: 1,
  spending: 2,
  flat: 3,
  fit: 4,
  miss: 5,
  share: 6,
  verdict: 7,
} as const;

export const STEP_COUNT = 8;

/** Table 3's rows and the step that lights each one. */
export const TABLE_STEP = {
  slope: STEP.fit,
  intercept: STEP.fit,
  t: STEP.fit,
  p: STEP.fit,
  f: STEP.fit,
  se: STEP.miss,
  r2: STEP.share,
} as const;

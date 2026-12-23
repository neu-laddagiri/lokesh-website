/** The Seoul and New York story's steps, by index. */
export const STEP = { question: 0, roots: 1, norms: 2, seoul: 3, nyc: 4, voice: 5, responses: 6 } as const;
export const STEP_COUNT = 7;

/**
 * When things happen, in story time. Every motion in a step finishes before 0.97 of it, so the step's last frame (what
 * reduced motion shows) is its finished state.
 */
export const W = {
  /** The hanoks are set down front to back, then the hotel; the brownstones rise; the tower last. */
  hanoks: [STEP.question + 0.05, STEP.question + 0.62],
  inn: [STEP.question + 0.6, STEP.question + 0.72],
  rows: [STEP.question + 0.12, STEP.question + 0.66],
  tower: [STEP.question + 0.6, STEP.question + 0.84],
  /** Each cursor runs its timeline, 1915 to 2030: Seoul's, then New York's (the camera follows). */
  cursorSeoul: [STEP.roots + 0.08, STEP.roots + 0.48],
  cursorNyc: [STEP.roots + 0.52, STEP.roots + 0.92],
  /** The norms' tiles turn face up a row at a time, back to front: Seoul's, then New York's. */
  norms: [
    [STEP.norms + 0.08, STEP.norms + 0.3],
    [STEP.norms + 0.32, STEP.norms + 0.54],
    [STEP.norms + 0.56, STEP.norms + 0.78],
  ],
  /** Visitors walk up the lane (their start times spread over this window). */
  visitorsIn: [STEP.seoul + 0.04, STEP.seoul + 0.48],
  /** Twenty-eight families leave, one after another. */
  familiesOut: [STEP.seoul + 0.26, STEP.seoul + 0.6],
  /** Brooklyn: the key rack stands up, its tags go on; the guests walk to the listed homes. */
  rack: [STEP.nyc + 0.04, STEP.nyc + 0.14],
  tags: [STEP.nyc + 0.16, STEP.nyc + 0.62],
  guestsIn: [STEP.nyc + 0.08, STEP.nyc + 0.4],
  /** The protests gather: New York's two groups, then Bukchon's residents (the camera goes from one to the other). */
  protestNyc: [STEP.voice + 0.08, STEP.voice + 0.36],
  protestSeoul: [STEP.voice + 0.46, STEP.voice + 0.72],
  /** And disperse as the responses begin. */
  protestOff: [STEP.responses + 0.01, STEP.responses + 0.08],
  /** The curfew: the dial stands up; its hand turns from 2 p.m. through the night to noon. */
  dial: [STEP.responses + 0.03, STEP.responses + 0.12],
  clock: [STEP.responses + 0.12, STEP.responses + 0.58],
  /** Local Law 18: the tags come off; the guests leave the homes for the hotel. */
  tagsOff: [STEP.responses + 0.6, STEP.responses + 0.8],
  guestsOut: [STEP.responses + 0.62, STEP.responses + 0.7],
} as const;

/** The dial's hand: 14:00 at the clock window's start, noon the next day at its end (22 hours). */
export const HOURS = { from: 14, span: 22 } as const;
/** Story time at which the hand shows hour h (14 to 36, where 24 + h is the next day). */
export const atHour = (h: number) => W.clock[0] + ((h - HOURS.from) / HOURS.span) * (W.clock[1] - W.clock[0]);
/** The hour the hand shows at story time t (14 to 36). */
export const hourAt = (t: number) => HOURS.from + Math.min(1, Math.max(0, (t - W.clock[0]) / (W.clock[1] - W.clock[0]))) * HOURS.span;

/** The curfew in story time: from 5 p.m. to 10 a.m. the next day. */
export const CURFEW = { from: atHour(17), to: atHour(24 + 10) } as const;

/** Walking speeds, centimetres of model per unit of story time. */
export const SPEED = { stroll: 110, hurry: 230, guest: 150 } as const;

import { INSTALL_SPANS, PHASES, TOTAL_DAYS } from "./layout";

/** The SHMS story's steps, by index: the scene schedules its builds and the playhead against these. */
export const STEP = {
  brief: 0,
  schedule: 1,
  critical: 2,
  risks: 3,
  planning: 4,
  wards: 5,
  golive: 6,
  close: 7,
} as const;

export const STEP_COUNT = 8;

/** Builds, as [start, end] in story time. */
export const BUILD = {
  walls: [0.02, 0.4],
  ticks: [STEP.schedule + 0.1, STEP.schedule + 0.42],
  phases: [STEP.schedule + 0.38, STEP.schedule + 0.62],
  blocks: [STEP.schedule + 0.55, STEP.schedule + 0.86],
  milestones: [STEP.schedule + 0.7, STEP.schedule + 0.9],
  string: [STEP.critical + 0.12, STEP.critical + 0.78],
  risks: [STEP.risks + 0.14, STEP.risks + 0.8],
} as const;

/**
 * Where the playhead runs, in working days, as the reader scrolls: through initiation and planning, through the
 * device installs, through testing, training and go-live approval, then the closing support. Between runs it waits.
 */
const lastInstall = INSTALL_SPANS[INSTALL_SPANS.length - 1];
export const RUNS = [
  { step: STEP.planning, from: 0, to: PHASES[1].e, a: 0.12, b: 0.86 },
  { step: STEP.wards, from: PHASES[1].e, to: lastInstall.e, a: 0.1, b: 0.86 },
  { step: STEP.golive, from: lastInstall.e, to: PHASES[3].e, a: 0.1, b: 0.7 },
  { step: STEP.close, from: PHASES[3].e, to: TOTAL_DAYS, a: 0.1, b: 0.62 },
] as const;

const smooth = (x: number) => x * x * (3 - 2 * x);

/** The playhead's position (working days, 0 to 195) at story time t. */
export function playhead(t: number) {
  let day = 0;
  for (const r of RUNS) {
    const a = r.step + r.a;
    const b = r.step + r.b;
    if (t <= a) return day;
    if (t < b) return r.from + (r.to - r.from) * smooth((t - a) / (b - a));
    day = r.to;
  }
  return day;
}

/** The story time at which the playhead reaches working day `day` (for scheduling things it passes). */
export function whenDay(day: number) {
  for (const r of RUNS) {
    if (day > r.to) continue;
    const x = Math.min(1, Math.max(0, (day - r.from) / Math.max(1e-6, r.to - r.from)));
    // Invert the smoothstep by bisection: it is monotone on [0, 1].
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      if (smooth(m) < x) lo = m;
      else hi = m;
    }
    return r.step + r.a + (r.b - r.a) * lo;
  }
  return STEP_COUNT;
}

/** Whether the playhead is out on the board (from the planning step on). */
export const playheadOn = (t: number) => t >= STEP.planning + 0.02;

/** When the wards go live: the playhead reaching the end of training and go-live (the go-live approval). */
export const GO_LIVE_DAY = PHASES[3].e;

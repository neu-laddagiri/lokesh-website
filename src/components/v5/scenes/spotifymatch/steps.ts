import { ease, settle, span } from "@/components/v5/story/clock";
import { ARM_LENGTH, ELIGIBLE, MATCHED, RECORD, yawFor } from "./layout";

/** The Spotify Match story's steps, by index: the scene schedules its motion against these. */
export const STEP = { pitch: 0, match: 1, song: 2, money: 3, toggle: 4 } as const;
export const STEP_COUNT = 5;

/*
 * Story-time windows. The camera arrives in a step's first third and the copy sits mid-screen at about 0.55, so each
 * step's motion runs from about 0.05 and is done by 0.85. Reduced motion shows every step at 0.999.
 */
export const W = {
  /** The talk drops onto the spindle; the platter comes up to speed; the arm swings in and lowers. */
  press: { from: STEP.pitch + 0.08, to: STEP.pitch + 0.24 },
  spin: { from: STEP.pitch + 0.22, to: STEP.pitch + 0.5 },
  armIn: { from: STEP.pitch + 0.34, to: STEP.pitch + 0.54 },
  armDown: { from: STEP.pitch + 0.54, to: STEP.pitch + 0.62 },
  /** Two listeners' records slide in from either side; B comes to rest over A; the overlap is cut in yellow. */
  slideA: { from: STEP.match + 0.06, to: STEP.match + 0.4 },
  slideB: { from: STEP.match + 0.12, to: STEP.match + 0.46 },
  lens: { from: STEP.match + 0.5, to: STEP.match + 0.7 },
  /** A single drops onto A, then flies over to B and lands on it. */
  singleDrop: { from: STEP.song + 0.04, to: STEP.song + 0.14 },
  singleFly: { from: STEP.song + 0.18, to: STEP.song + 0.4 },
  /** The arm lifts and goes home; the Blend rises out of the overlap, flies to the platter and drops on. */
  armUp: { from: STEP.song + 0.42, to: STEP.song + 0.48 },
  armOut: { from: STEP.song + 0.48, to: STEP.song + 0.58 },
  blendRise: { from: STEP.song + 0.48, to: STEP.song + 0.62 },
  blendFly: { from: STEP.song + 0.62, to: STEP.song + 0.74 },
  blendDrop: { from: STEP.song + 0.74, to: STEP.song + 0.8 },
  armBack: { from: STEP.song + 0.82, to: STEP.song + 0.92 },
  armDown2: { from: STEP.song + 0.92, to: STEP.song + 0.97 },
  /** The Blend's grooves are cut from the rim inward for the rest of the story: it keeps growing. */
  grooves: { from: STEP.song + 0.8, to: STEP.toggle + 0.92 },
  /** The crates are pushed in behind the player; 40 Premium sleeves stand up; 2 records come out; 1 Free sleeve moves up. */
  crates: { from: STEP.money + 0.04, to: STEP.money + 0.24 },
  rise: { from: STEP.money + 0.28, to: STEP.money + 0.5 },
  matchOut: { from: STEP.money + 0.54, to: STEP.money + 0.68 },
  upgrade: { from: STEP.money + 0.7, to: STEP.money + 0.84 },
  /** The toggle flips on, once the camera has come in close to it (it arrives at 0.25 into the step). */
  flip: { from: STEP.toggle + 0.3, to: STEP.toggle + 0.42 },
} as const;

type Win = { from: number; to: number };
export const along = (w: Win, t: number) => span(t, w.from, w.to);

/* ---------------------------------------------------------------- the platter */

/** Platter speed in radians per unit of story time once up to speed; records turn clockwise seen from above. */
const SPIN = Math.PI * 2 * 1.1;

/** How far the platter has turned by story time t: a linear spin-up, then constant. */
export function platterAngle(t: number) {
  const { from: a, to: b } = W.spin;
  if (t <= a) return 0;
  const ramp = b - a;
  const turned = t < b ? ((t - a) * (t - a)) / (2 * ramp) : ramp / 2 + (t - b);
  return -SPIN * turned;
}

/* ---------------------------------------------------------------- the tonearm */

/** Where the stylus starts on a side, and how fast it moves in (cm per unit of story time). */
const LEAD_IN = 14.4;
const CREEP = 0.5;
const YAW_IN = yawFor(LEAD_IN);
/** How high the cue lifts the stylus, cm. */
const LIFT = 1.2;

/** The arm's yaw (about its pillar) and pitch (negative lifts the stylus) at story time t. */
export function armPose(t: number) {
  let yaw = 0;
  let lift = 1;
  if (t < W.armIn.from) {
    yaw = 0;
  } else if (t < W.armDown.from) {
    yaw = YAW_IN * ease(t, W.armIn.from, W.armIn.to);
  } else if (t < W.armUp.from) {
    yaw = yawFor(LEAD_IN - CREEP * Math.max(0, t - W.armDown.to));
    lift = 1 - ease(t, W.armDown.from, W.armDown.to);
  } else if (t < W.armOut.from) {
    yaw = yawFor(LEAD_IN - CREEP * (W.armUp.from - W.armDown.to));
    lift = ease(t, W.armUp.from, W.armUp.to);
  } else if (t < W.armBack.from) {
    const at = yawFor(LEAD_IN - CREEP * (W.armUp.from - W.armDown.to));
    yaw = at * (1 - ease(t, W.armOut.from, W.armOut.to));
  } else if (t < W.armDown2.from) {
    yaw = YAW_IN * ease(t, W.armBack.from, W.armBack.to);
  } else {
    yaw = yawFor(LEAD_IN - CREEP * Math.max(0, t - W.armDown2.to));
    lift = 1 - ease(t, W.armDown2.from, W.armDown2.to);
  }
  // Once the Blend lies on top of the talk, the stylus rides a record's thickness higher.
  const stack = t >= W.blendDrop.to ? RECORD.t : 0;
  return { yaw, pitch: -Math.asin((lift * LIFT + stack) / ARM_LENGTH) };
}

/* ---------------------------------------------------------------- the crates */

/** How far the crates have been pushed in (0 behind, 1 in place). */
export const cratesIn = (t: number) => settle(t, W.crates.from, W.crates.to);

const RISE_EACH = 0.07;
const ORDER = new Map(ELIGIBLE.map((k, j) => [k, j] as const));

/** How far Premium sleeve k stands up (0 to 1): the 40 counted ones rise one after another. */
export function sleeveRise(k: number, t: number) {
  const j = ORDER.get(k);
  if (j === undefined) return 0;
  const at = W.rise.from + ((W.rise.to - W.rise.from - RISE_EACH) * j) / (ELIGIBLE.length - 1);
  return settle(t, at, at + RISE_EACH);
}

/** How many of the 40 have risen by t, for the running count. */
export function risen(t: number) {
  let n = 0;
  for (const k of ELIGIBLE) if (sleeveRise(k, t) > 0.5) n++;
  return n;
}

/** How far Match record i (0 or 1) has come out of its sleeve. */
export function recordOut(i: number, t: number) {
  const d = (W.matchOut.to - W.matchOut.from) * 0.3;
  return settle(t, W.matchOut.from + i * d, W.matchOut.to - (1 - i) * d);
}

export const MATCH_SLEEVES = MATCHED;

/** The Free sleeve that moves up: how far it has risen, and how far its card has turned Premium white. */
export const upgradeRise = (t: number) => settle(t, W.upgrade.from, W.upgrade.to - 0.03);
export const upgradeTint = (t: number) => ease(t, W.upgrade.from + 0.03, W.upgrade.to);

/* ---------------------------------------------------------------- the toggle */

/** The toggle lever's lean: back (off) until it flips, then forward (on) with a small overshoot. */
export function togglePitch(t: number, off: number, on: number) {
  const k = span(t, W.flip.from, W.flip.to);
  if (k <= 0) return off;
  if (k >= 1) return on;
  const s = ease(k, 0, 0.7);
  const over = Math.sin(span(k, 0.55, 1) * Math.PI) * 0.12;
  return off + (on - off) * s + over;
}

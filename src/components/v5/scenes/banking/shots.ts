import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import { STEP } from "./steps";

/*
 * Camera keys, in desk centimetres. The cabinet's front is at z = 6 and its drawers come out to z = 36 (42 for a
 * close look); the row runs along x from Wells Fargo (-48.6) to TD Bank (48.6).
 *
 * Wide stages look from the front; the comparison steps look square on, so no drawer's run is foreshortened more
 * than another's. Tall stages (phones, tablets upright) look along the row from its right end, so the seven drawers
 * stack down the screen and their runs read left to right, like the report's bar chart; a long lens there keeps the
 * far drawers nearly as large as the near ones.
 *
 * Each step holds its shot to its very end and the camera moves on in the first fifth of the next step, so a step's
 * finished state (what reduced motion shows) is framed as its own shot.
 */

type V3 = readonly [number, number, number];

/** A camera position at `dist` from `look`, turned `yaw` degrees (positive: to the right) and raised `el` degrees. */
export function orbitPos(look: V3, yaw: number, el: number, dist: number): V3 {
  const y = (yaw * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return [look[0] + dist * Math.sin(y) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(y) * Math.cos(e)];
}

const at = (look: V3, yaw: number, el: number, dist: number, fit?: number, fov?: number): Pose => ({
  pos: orbitPos(look, yaw, el, dist),
  look,
  fit,
  fov,
});
const keep = (step: number, a: Pose, b: Pose) => hold(step, a, b, step === 0 ? 0 : 0.2, 0.99);

const ROW: V3 = [0, 12, 16];
const WF_RUN: V3 = [-46, 9, 26];
const TD_RUN: V3 = [46, 9, 26];

export const SHOTS_WIDE: readonly Shot[] = [
  ...keep(STEP.question, at([-30, 6, 0], -50, 15, 152, 1), at([2, 6, -2], -34, 19, 200, 1)),
  ...keep(STEP.pull, at(ROW, -22, 38, 238, 1), at(ROW, -6, 37, 238, 1)),
  ...keep(STEP.checking, at(ROW, 0, 37, 236, 1), at(ROW, 0, 39, 236, 1)),
  ...keep(STEP.wells, at(WF_RUN, -36, 40, 118), at(WF_RUN, -30, 38, 122)),
  ...keep(STEP.td, at(TD_RUN, 36, 40, 118), at(TD_RUN, 30, 38, 122)),
  ...keep(STEP.products, at(ROW, 6, 39, 238, 1), at(ROW, -4, 40, 238, 1)),
];

/* Tall: the look sits toward the drawers' fronts (screen left) and the row's near end (screen bottom), so the runs
   fill the stage above the key and the bank names have room on the left. */
const ROW_T: V3 = [12, 4, 30];
const LONG = 18;
export const SHOTS_TALL: readonly Shot[] = [
  ...keep(STEP.question, at([10, 6, 14], 64, 30, 420, 0.65, LONG), at([10, 6, 16], 76, 38, 430, 0.65, LONG)),
  ...keep(STEP.pull, at(ROW_T, 86, 50, 430, 0.65, LONG), at(ROW_T, 90, 52, 430, 0.65, LONG)),
  ...keep(STEP.checking, at(ROW_T, 90, 52, 430, 0.65, LONG), at(ROW_T, 90, 53, 430, 0.65, LONG)),
  ...keep(STEP.wells, at([-46, 8, 32], 90, 50, 200, 0.65, LONG), at([-46, 8, 32], 87, 52, 200, 0.65, LONG)),
  ...keep(STEP.td, at([50, 8, 34], 90, 50, 200, 0.65, LONG), at([50, 8, 34], 93, 52, 200, 0.65, LONG)),
  ...keep(STEP.products, at(ROW_T, 90, 52, 430, 0.65, LONG), at(ROW_T, 89, 53, 430, 0.65, LONG)),
];

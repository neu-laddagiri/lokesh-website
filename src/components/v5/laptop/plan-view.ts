import { LAPTOP_X, OPENING, PHONE_OPENING } from "./home-plan";
import { hasRoom, makeRoom, pts } from "./keep-clear";

/*
 * The plan drawing under the home laptop (laptop-plan.tsx) lies on the desk as the scene's camera sees it. It is an
 * ordinary element, turned into place by a matrix, so it is there before the scene is: until then the opening shot is
 * worked out here, the same way the scene does it. Once the scene draws, it lays the plan each frame (layPlan).
 */

/** The drawing's sheet: its size and near left corner on the desk in cm, and the px of the element to a cm. */
export const SHEET = { w: 37, d: 28, left: -18.5, back: -13.5, px: 24 } as const;

/** The laptop's outline on the desk at the start (its top case, upside down), in cm. */
const BOX = { x: 15.55, y: 1.71, z0: -10.99, z1: 11.02 } as const;

type V3 = readonly [number, number, number];
/** A camera by its axes (right, up, back) and its place, as in the columns of its world matrix. */
export type Eye = { right: V3; up: V3; back: V3; at: V3 };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A camera that far from what it looks at (in lengths of pos - look). */
function eyeFrom(pos: V3, look: V3, far: number): Eye {
  const away = sub(pos, look);
  const back = unit(away);
  const right = unit(cross([0, 1, 0], back));
  return { right, up: cross(back, right), back, at: [look[0] + away[0] * far, look[1] + away[1] * far, look[2] + away[2] * far] };
}

/** Px on the stage to a cm, one cm away from the camera. */
const focal = (h: number, fov: number) => h / 2 / Math.tan((fov * Math.PI) / 360);

/** The matrix that lays the sheet on the desk as `eye` sees it on a w x h stage, the picture shifted by (sx, sy). */
function matrixOf(eye: Eye, f: number, w: number, h: number, sx: number, sy: number) {
  const cx = w / 2 + sx;
  const cy = h / 2 + sy;
  const from: V3 = [LAPTOP_X + SHEET.left - eye.at[0], -eye.at[1], SHEET.back - eye.at[2]];
  const depth = -dot(eye.back, from);
  const column = (v: V3) => {
    const d = -dot(eye.back, v) / depth;
    return [cx * d + (f * dot(eye.right, v)) / depth, cy * d - (f * dot(eye.up, v)) / depth, 0, d];
  };
  const step = 1 / SHEET.px;
  const m = [...column([step, 0, 0]), ...column([0, 0, step]), 0, 0, 1, 0, ...column(from)];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join()})`;
}

/** Lays the plan for a camera. */
export function layPlan(el: HTMLElement, eye: Eye, fov: number, w: number, h: number, sx: number, sy: number) {
  el.style.transform = matrixOf(eye, focal(h, fov), w, h, sx, sy);
}

/** Lays the plan where the opening shot has the laptop, clear of the words (their box on the stage, as the scene takes it). */
export function layOpening(el: HTMLElement, w: number, h: number, words: readonly number[]) {
  const o = w / h < 0.9 ? PHONE_OPENING : OPENING;
  // Narrower stages stand further back (placeCamera in story/camera.ts).
  const far = Math.max(1, o.fit / Math.max(0.3, w / h));
  const f = focal(h, o.fov);
  let eye = eyeFrom(o.pos, o.look, far);
  let sx = 0;
  let sy = 0;
  if (hasRoom(w, h, words)) {
    for (let i = 0; i < 8; i++) {
      const v = sub([LAPTOP_X + (i & 1 ? BOX.x : -BOX.x), i & 2 ? BOX.y : 0, i & 4 ? BOX.z1 : BOX.z0], eye.at);
      const d = -dot(eye.back, v);
      pts[2 * i] = w / 2 + (f * dot(eye.right, v)) / d;
      pts[2 * i + 1] = h / 2 - (f * dot(eye.up, v)) / d;
    }
    const by = makeRoom(8, w, h, words);
    eye = eyeFrom(o.pos, o.look, far / by.s);
    sx = by.x;
    sy = by.y;
  }
  layPlan(el, eye, o.fov, w, h, sx, sy);
}

/** How much of the plan shows at a point of the page's scroll: all of it until the first part has landed on it. */
export const planShows = (p: number) => 1 - Math.min(1, Math.max(0, (p - 0.035) / 0.03));

import { DOMINO, dominoX } from "./layout";
import { FALL } from "./steps";

/*
 * Seven dominoes falling in a chain, as plain geometry: domino i turns about its front bottom edge (toward +x) by
 * angle a_i. It falls freely once pushed, but never through the domino ahead: its angle is capped at the most it can
 * lean on that domino's current pose. The first is pushed at FALL.at; each later one starts when the one behind it
 * first touches it.
 */

type Pt = readonly [number, number];

/** Domino i's outline in the x-y plane (y up) at angle a: the four corners of its side view. */
function corners(i: number, a: number): Pt[] {
  const ex = dominoX(i) + DOMINO.t / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  // Relative to the pivot: the front bottom (0, 0), back bottom (-t, 0), back top (-t, h), front top (0, h).
  const local: Pt[] = [
    [0, 0],
    [-DOMINO.t, 0],
    [-DOMINO.t, DOMINO.h],
    [0, DOMINO.h],
  ];
  // Clockwise by a (the top goes toward +x).
  return local.map(([x, y]) => [ex + x * c + y * s, -x * s + y * c] as const);
}

function project(pts: readonly Pt[], ax: number, ay: number) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, y] of pts) {
    const v = x * ax + y * ay;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi] as const;
}

/** Two convex quads overlap (by more than a hair): separating axis test on both outlines' edge normals. */
function overlap(p: readonly Pt[], q: readonly Pt[]) {
  for (const poly of [p, q]) {
    for (let k = 0; k < 4; k++) {
      const [x0, y0] = poly[k];
      const [x1, y1] = poly[(k + 1) % 4];
      const ax = -(y1 - y0);
      const ay = x1 - x0;
      const len = Math.hypot(ax, ay);
      const [a0, a1] = project(p, ax / len, ay / len);
      const [b0, b1] = project(q, ax / len, ay / len);
      if (a1 <= b0 + 1e-4 || b1 <= a0 + 1e-4) return false;
    }
  }
  return true;
}

/** The furthest domino i can lean while domino i + 1 stands at angle next. */
function leanOn(i: number, next: number) {
  const other = corners(i + 1, next);
  let lo = 0;
  let hi = Math.PI / 2;
  if (!overlap(corners(i, hi), other)) return hi;
  for (let k = 0; k < 22; k++) {
    const mid = (lo + hi) / 2;
    if (overlap(corners(i, mid), other)) hi = mid;
    else lo = mid;
  }
  return lo;
}

/** How long a free fall takes to reach angle a (it accelerates: a grows with the square of time). */
const timeTo = (a: number) => FALL.fall * Math.sqrt(a / (Math.PI / 2));

/** When each domino starts to fall: the first at FALL.at, each later one when the one behind it reaches it. */
const START: readonly number[] = (() => {
  const touch = leanOn(0, 0);
  return Array.from({ length: DOMINO.n }, (_, i) => FALL.at + i * timeTo(touch));
})();

/** When the last domino lies flat. */
export const FALL_END = START[DOMINO.n - 1] + FALL.fall;

/** Each domino's angle at story time t (0 standing, pi/2 flat), into out. */
export function dominoAngles(t: number, out: number[]) {
  for (let i = DOMINO.n - 1; i >= 0; i--) {
    const k = Math.min(1, Math.max(0, (t - START[i]) / FALL.fall));
    const free = (Math.PI / 2) * k * k;
    out[i] = i === DOMINO.n - 1 || free === 0 ? free : Math.min(free, leanOn(i, out[i + 1]));
  }
  return out;
}

/** The top front corner of domino i at angle a, for the words pinned to it. */
export function dominoTop(i: number, a: number) {
  return corners(i, a)[3];
}

/*
 * Keeps the laptop off the section's words. Its outline is projected into `pts`; makeRoom works out how far the picture
 * has to move, and how much smaller it has to be, to clear them. No three here: the page uses it too, to lay the plan
 * drawing where the laptop will stand before the scene has loaded (plan-view.ts).
 */

/** The outline's corners (x, y pairs in stage px), and its convex hull. */
export const pts = new Float64Array(32);
const hull = new Float64Array(68);
let hullN = 0;

/** The convex hull of the first n points of pts, counter-clockwise, into hull (monotone chain). */
function convexHull(n: number) {
  const idx = Array.from({ length: n }, (_, i) => i).sort((p, q) => pts[2 * p] - pts[2 * q] || pts[2 * p + 1] - pts[2 * q + 1]);
  const cross = (o: number, a: number, b: number) =>
    (hull[2 * a] - hull[2 * o]) * (pts[2 * b + 1] - hull[2 * o + 1]) - (hull[2 * a + 1] - hull[2 * o + 1]) * (pts[2 * b] - hull[2 * o]);
  let k = 0;
  const push = (i: number) => {
    hull[2 * k] = pts[2 * i];
    hull[2 * k + 1] = pts[2 * i + 1];
    k++;
  };
  for (const i of idx) {
    while (k >= 2 && cross(k - 2, k - 1, i) <= 0) k--;
    push(i);
  }
  for (let j = idx.length - 2, t = k + 1; j >= 0; j--) {
    const i = idx[j];
    while (k >= t && cross(k - 2, k - 1, i) <= 0) k--;
    push(i);
  }
  hullN = Math.max(0, k - 1);
}

/** Whether the hull, scaled by s about (cx, cy) and moved by (dx, dy), overlaps the rectangle r (separating axes). */
function hullHits(s: number, cx: number, cy: number, dx: number, dy: number, r: readonly number[]) {
  const X = (i: number) => cx + (hull[2 * i] - cx) * s + dx;
  const Y = (i: number) => cy + (hull[2 * i + 1] - cy) * s + dy;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < hullN; i++) {
    x0 = Math.min(x0, X(i));
    x1 = Math.max(x1, X(i));
    y0 = Math.min(y0, Y(i));
    y1 = Math.max(y1, Y(i));
  }
  if (x1 <= r[0] || x0 >= r[2] || y1 <= r[1] || y0 >= r[3]) return false;
  for (let i = 0; i < hullN; i++) {
    const j = (i + 1) % hullN;
    const nx = Y(i) - Y(j);
    const ny = X(j) - X(i);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < hullN; k++) {
      const d = X(k) * nx + Y(k) * ny;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    // The rectangle's corners on the same axis: its extremes are the corners picked by the axis's signs.
    const rlo = (nx >= 0 ? r[0] : r[2]) * nx + (ny >= 0 ? r[1] : r[3]) * ny;
    const rhi = (nx >= 0 ? r[2] : r[0]) * nx + (ny >= 0 ? r[3] : r[1]) * ny;
    if (hi <= rlo || lo >= rhi) return false;
  }
  return true;
}

/** The smallest move along x (right) or y (down), in px, that takes the hull off r; `max` if none will. */
function leastMove(s: number, cx: number, cy: number, r: readonly number[], alongX: boolean, max: number) {
  const at = (d: number) => hullHits(s, cx, cy, alongX ? d : 0, alongX ? 0 : d, r);
  if (!at(0)) return 0;
  if (at(max)) return max;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid)) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Whether there are words to keep clear of, with room beside or under them for a laptop. */
export function hasRoom(w: number, h: number, words: readonly number[]) {
  if (words[2] <= 0 || words[3] <= 0) return false;
  const shown = Math.min(h, words[4] ?? h);
  const [x0, y0, x1, y1] = roomFor(w, shown, words);
  return x1 - x0 >= w * 0.3 && y1 - y0 >= shown * 0.3;
}

const EDGE = 20;
/** Words in a column on the left (not across the top). */
const isColumn = (w: number, words: readonly number[]) => words[2] < w * 0.55;

/** The room the laptop may use, within what shows of the stage: right of the column, or under the words. */
function roomFor(w: number, shown: number, words: readonly number[]) {
  return isColumn(w, words) ? [words[2] + EDGE, 72, w - EDGE, shown - EDGE] : [EDGE, words[3] + EDGE, w - EDGE, shown - EDGE];
}

const by = { s: 1, x: 0, y: 0 };

/** The move (px) and the scale about the stage's middle that keep the first n points of `pts` off the words. */
export function makeRoom(n: number, w: number, h: number, words: readonly number[]) {
  by.s = 1;
  by.x = by.y = 0;
  const column = isColumn(w, words);
  const room = roomFor(w, Math.min(h, words[4] ?? h), words);
  const r = [words[0] - EDGE, words[1] - EDGE, words[2] + EDGE, words[3] + EDGE];
  convexHull(n);
  if (hullN < 3) return by;
  const cx = w / 2;
  const cy = h / 2;
  let s = 1;
  let d = 0;
  for (let pass = 0; pass < 3; pass++) {
    d = leastMove(s, cx, cy, r, column, column ? w : h);
    if (d === 0) break;
    // Moved clear, does it still fit? If not, back off (smaller about the middle) and look again.
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < hullN; i++) {
      const v = column ? cx + (hull[2 * i] - cx) * s : cy + (hull[2 * i + 1] - cy) * s;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const end = column ? room[2] : room[3];
    if (hi + d <= end + 1) break;
    const long = column ? room[2] - room[0] : room[3] - room[1];
    s *= Math.min(1, long / Math.max(1, hi - lo)) * 0.98;
  }
  by.s = s;
  if (column) by.x = d;
  else by.y = d;
  return by;
}

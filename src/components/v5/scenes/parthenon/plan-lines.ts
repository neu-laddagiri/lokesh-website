import * as THREE from "three";
import { AXES_X, AXES_Z, HALF_L, HALF_W, PORCH_Z } from "./temple";

/*
 * The temple's plan as ink on the board: thin ribbons, in the order a pencil would draw them, so the drawing can be
 * shown as far as it has got (the geometry's draw range). Metres, on the ground.
 */

type P = readonly [x: number, z: number];

/** Where the measuring lines run: in front of the long side, and off the west end. */
export const MEASURE_Z = HALF_W + 6.4;
export const MEASURE_X = -(HALF_L + 6.2);

export function planLines(y: number) {
  const pos: number[] = [];
  const index: number[] = [];

  /** One straight stroke, `w` metres wide. */
  const stroke = (a: P, b: P, w: number) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const h = w / 2;
    // Long strokes go down in pieces, so they are drawn, not switched on.
    const n = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i < n; i++) {
      const s0 = (len * i) / n - (i === 0 ? h : 0);
      const s1 = (len * (i + 1)) / n + (i === n - 1 ? h : 0);
      const v = pos.length / 3;
      for (const [s, o] of [
        [s0, -h],
        [s0, h],
        [s1, h],
        [s1, -h],
      ]) {
        pos.push(a[0] + ux * s - uz * o, y, a[1] + uz * s + ux * o);
      }
      index.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  };
  const path = (pts: readonly P[], w: number, close = false) => {
    for (let i = 0; i + 1 < pts.length; i++) stroke(pts[i], pts[i + 1], w);
    if (close) stroke(pts[pts.length - 1], pts[0], w);
  };
  const box = (x: number, z: number, w: number) =>
    path(
      [
        [-x, z],
        [x, z],
        [x, -z],
        [-x, -z],
      ],
      w,
      true,
    );
  const ring = (x: number, z: number, r: number, w: number) => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      stroke([x + Math.cos(a) * r, z + Math.sin(a) * r], [x + Math.cos(b) * r, z + Math.sin(b) * r], w);
    }
  };

  // The steps, from the outside in.
  box(HALF_L + 1.4, HALF_W + 1.4, 0.12);
  box(HALF_L + 0.7, HALF_W + 0.7, 0.12);
  box(HALF_L, HALF_W, 0.2);
  // The outer columns, all the way round from the north-east corner.
  const round: P[] = [
    ...AXES_X.map((x): P => [x, -14.405]),
    ...[...AXES_Z].reverse().slice(1, -1).map((z): P => [-33.71, z]),
    ...[...AXES_X].reverse().map((x): P => [x, 14.405]),
    ...AXES_Z.slice(1, -1).map((z): P => [33.71, z]),
  ];
  for (const [x, z] of round) ring(x, z, 0.95, 0.2);
  // The measuring lines.
  const tick = 1.1;
  path([[-HALF_L, MEASURE_Z], [HALF_L, MEASURE_Z]], 0.16);
  path([[-HALF_L - tick / 2, MEASURE_Z + tick / 2], [-HALF_L + tick / 2, MEASURE_Z - tick / 2]], 0.24);
  path([[HALF_L - tick / 2, MEASURE_Z + tick / 2], [HALF_L + tick / 2, MEASURE_Z - tick / 2]], 0.24);
  path([[MEASURE_X, -HALF_W], [MEASURE_X, HALF_W]], 0.16);
  path([[MEASURE_X - tick / 2, -HALF_W + tick / 2], [MEASURE_X + tick / 2, -HALF_W - tick / 2]], 0.24);
  path([[MEASURE_X - tick / 2, HALF_W + tick / 2], [MEASURE_X + tick / 2, HALF_W - tick / 2]], 0.24);
  // The hall: thick walls with their doorways, the wall between its rooms, and the porches.
  for (const z of [-10.3, 10.3]) path([[-26, z], [26, z]], 0.9);
  for (const x of [-25.4, 20.6]) {
    path([[x, -9.8], [x, -2.5]], 0.9);
    path([[x, 2.5], [x, 9.8]], 0.9);
  }
  path([[-10.5, -9.8], [-10.5, 9.8]], 0.9);
  for (const s of [1, -1]) for (const z of PORCH_Z) ring(s * 29, z, 0.82, 0.18);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

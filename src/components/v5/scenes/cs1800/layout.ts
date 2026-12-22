/*
 * CS 1800 as a pegboard, in centimetres on the desk (Y up, the front is +Z). A birch-ply board, 72 x 48 cm. In the
 * middle, nine topic pegs in a 3 x 3 grid, banded in the syllabus's order (a snake from the back left); around them
 * a truth-table stand (logic, back left), two rings of beads (sets and counting, front left), seven dominoes
 * (induction, front right) and five growth wires on an n rail (asymptotic complexity, back right). The parts are the
 * Blender kit's (tools/blender/v5/build_cs1800.py); this file places them.
 */

export type XZ = readonly [number, number];
export type V3 = readonly [number, number, number];

export const BOARD = { w: 72, d: 48, t: 1.8 } as const;
/** The board's top: everything stands on it. */
export const TOP = BOARD.t;

export const PEG = { r: 0.25, h: 3.0 } as const;
export const CAP = { r: 0.8, h: 0.6, flat: 0.62 } as const;

/** The nine topic pegs, in the syllabus's order. */
export const PEGS: readonly XZ[] = [
  [-7.5, -9],
  [0, -9],
  [7.5, -9],
  [7.5, -1.5],
  [0, -1.5],
  [-7.5, -1.5],
  [-7.5, 6],
  [0, 6],
  [7.5, 6],
];

/** Rubber bands: the lowest band's centre height, the strip's height and thickness, the radius it wraps a peg at. */
export const BAND = { y: TOP + 1.05, h: 0.15, t: 0.11, wrap: PEG.r + 0.055, finger: 0.3, max: 12 } as const;

/* ---------------------------------------------------------------- logic: the truth-table stand */

/** Mirrors build_cs1800.py RACK: the panel's face rises from its foot (oY up, oZ forward) at alpha. */
export const RACK = {
  x: -25,
  z: -14,
  alpha: (68 * Math.PI) / 180,
  oY: 0.9,
  oZ: 2.2,
  ledge0: 0.9,
  pitch: 3.05,
  tiers: 5,
  col: 2.85,
} as const;
export const TILE = { w: 2.5, h: 2.5, t: 0.5 } as const;

/** A point on the stand, in its own frame: s up the slope from the panel face's foot, d out of the panel. */
export function rackPoint(s: number, d: number): readonly [number, number] {
  const sa = Math.sin(RACK.alpha);
  const ca = Math.cos(RACK.alpha);
  return [RACK.oY + s * sa + d * ca, RACK.oZ - s * ca + d * sa];
}

/** Column headers and the four rows (p, q), top to bottom. Tier 4 (the top) holds the headers. */
export const TRUTH_HEAD = ["p", "q", "p → q", "¬q → ¬p"] as const;
export const TRUTH_ROWS: readonly (readonly boolean[])[] = [
  [true, true],
  [true, false],
  [false, true],
  [false, false],
].map(([p, q]) => [p, q, !p || q, q || !p]);

/* ---------------------------------------------------------------- sets: two rings of beads */

export const HOOP = { R: 6.3, r: 0.16 } as const;
export const HOOPS: readonly XZ[] = [
  [-28.5, 13.5],
  [-20.5, 13.5],
];
export const BEAD = { r: 0.85 } as const;
/** Three beads in A only, two in both, two in B only. */
export const BEADS: readonly { at: XZ; a: boolean; b: boolean }[] = [
  { at: [-31.8, 11.0], a: true, b: false },
  { at: [-32.6, 15.3], a: true, b: false },
  { at: [-28.9, 17.6], a: true, b: false },
  { at: [-24.5, 11.8], a: true, b: true },
  { at: [-24.5, 15.2], a: true, b: true },
  { at: [-17.4, 11.6], a: false, b: true },
  { at: [-19.2, 17.3], a: false, b: true },
];

/* ---------------------------------------------------------------- induction: seven dominoes */

/** Thickness along x (they fall toward +x), width along z, height. */
export const DOMINO = { t: 0.9, w: 3.0, h: 6.0, x0: 12.2, pitch: 2.75, z: 15, n: 7 } as const;
export const dominoX = (i: number) => DOMINO.x0 + i * DOMINO.pitch;

/* ---------------------------------------------------------------- growth: five wires over an n rail */

export const GROWTH = {
  /** x of n = 1, and cm per step of n. */
  x0: 14,
  perN: 2,
  nMax: 10,
  /** Height (cm) per unit of the function, the wires' lift off the board, the most they rise. */
  k: 0.18,
  lift: 0.5,
  cap: 18,
  wire: 0.11,
  rail: { x: 23, z: -5.6, t: 0.18 },
  carriage: 1.1,
  rod: 19.6,
} as const;
export const nX = (n: number) => GROWTH.x0 + (n - 1) * GROWTH.perN;

export type CurveId = "log" | "lin" | "nlogn" | "sq" | "exp";
/** Front to back, slowest growth in front. */
export const CURVES: readonly { id: CurveId; label: string; z: number; f: (n: number) => number }[] = [
  { id: "log", label: "log n", z: -8, f: (n) => Math.log2(n) },
  { id: "lin", label: "n", z: -10.5, f: (n) => n },
  { id: "nlogn", label: "n log n", z: -13, f: (n) => n * Math.log2(n) },
  { id: "sq", label: "n²", z: -15.5, f: (n) => n * n },
  { id: "exp", label: "2ⁿ", z: -18, f: (n) => 2 ** n },
];
/** A curve's height above the desk at n (uncapped). */
export const curveY = (f: (n: number) => number, n: number) => TOP + GROWTH.lift + f(n) * GROWTH.k;

/* ---------------------------------------------------------------- the etched layout */

export const TITLE: XZ = [-1, 15.5];

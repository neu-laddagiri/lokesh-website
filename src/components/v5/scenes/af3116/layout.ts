/*
 * ACCT 2301 as an equal-arm balance, in centimetres on the desk (Y up, the front is +Z). A birch-ply base, 76 x 44 cm;
 * a steel column behind the beam's plane, the beam turning on an axle at its head, a dial above the axle and a pan
 * hanging from each end. Along the front: the tray the variable costs' coins go to (left), the dish a sale's coins
 * land in (middle), the syllabus card (right), and the units rail with its slider. The parts are the Blender kit's
 * (tools/blender/v5/build_af3116.py, whose numbers this file mirrors); this file places them.
 */

export type V3 = readonly [number, number, number];

export const BASE = { w: 76, d: 44, t: 2.4 } as const;
/** The base's top: everything stands on it. */
export const TOP = BASE.t;

/** The beam's plane (z) and the pivot. The column stands `COLUMN.axleZ` behind the plane. */
export const BZ = -8;
export const COLUMN = { axleY: 35.6, axleZ: 1.6 } as const;
export const PIVOT: V3 = [0, TOP + COLUMN.axleY, BZ];

/** From the pivot: the hang points sit `hang` below the beam's line at `arm` either side; the needle's tip at `needle`. */
export const BEAM = { arm: 26, hang: 1.7, needle: 16.4 } as const;
/** The dial's fan, about the pivot: radii and half-angle (degrees). */
export const DIAL = { r0: 8.5, r1: 17.5, half: 17 } as const;
/** The dial's print covers its face's bounding box: x across [-w/2, w/2], y up from y0 to y1 above the pivot. */
export const DIAL_FACE = {
  w: 2 * DIAL.r1 * Math.sin((DIAL.half * Math.PI) / 180),
  y0: DIAL.r0 * Math.cos((DIAL.half * Math.PI) / 180),
  y1: DIAL.r1,
} as const;

/** A pan: its floor (where loads stand) is `floor` below the hang point; the dish's radius. */
export const PAN = { floor: 21.78, r: 10, floorR: 8 } as const;

/**
 * The scale: the beam turns a degree per 100 of difference between the pans (left heavier turns it anticlockwise, as
 * seen from the front), up to the stops at 13 degrees.
 */
export const PER_DEGREE = 100;
export const STOP = 13;
export const tiltOf = (left: number, right: number) => Math.max(-STOP, Math.min(STOP, (left - right) / PER_DEGREE)) * (Math.PI / 180);

/** Where a pan's hang point is (x, y, relative to the pivot) with the beam turned by `a` (radians): side -1 or 1. */
export function hangPoint(side: -1 | 1, a: number): readonly [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [side * BEAM.arm * c + BEAM.hang * s, side * BEAM.arm * s - BEAM.hang * c];
}

/* ---------------------------------------------------------------- coins */

export const COIN = { r: 1.2, t: 0.22 } as const;

/** The variable costs' tray, front left; coins stand in stacks of 20, five across and three deep. */
export const TRAY = { x: -20, z: 8, floor: 0.45, per: 20, cols: 5, rows: 3, pitch: 2.6 } as const;
export function trayStack(s: number): readonly [number, number] {
  const col = s % TRAY.cols;
  const row = Math.floor(s / TRAY.cols);
  // Fill the back row first, so the stacks in front never hide a new one.
  return [TRAY.x + (col - (TRAY.cols - 1) / 2) * TRAY.pitch, TRAY.z + (row - (TRAY.rows - 1) / 2) * TRAY.pitch];
}

/** The sale's dish, front middle. */
export const DISH = { x: 0, z: 8, floor: 0.25 } as const;

/**
 * The right pan's stacks of 10 (a stack is 100): hexagonal rows inside the floor, back rows first and each left to
 * right, so the twelfth stack (1,200, break-even) and the sixteenth (80 units) show from the front. Offsets from the
 * pan's centre; twenty hold the rail's 100 units.
 */
export const PAN_PER = 10;
export const PAN_STACKS: readonly (readonly [number, number])[] = (() => {
  const pitch = 2.5;
  const rowZ = (pitch * Math.sqrt(3)) / 2;
  const rows: readonly (readonly number[])[] = [
    [-2, -1, 0, 1, 2],
    [-1.5, -0.5, 0.5, 1.5],
    [-2, -1, 0, 1, 2],
    [-1.5, -0.5, 0.5, 1.5],
    [-1, 0, 1],
  ];
  return rows.flatMap((xs, r) => xs.map((k) => [k * pitch, (r - 2) * rowZ] as const));
})();

/* ---------------------------------------------------------------- the rail */

export const RAIL = { z: 18.5, x0: -30, perUnit: 0.6, t: 0.25, max: 100 } as const;
export const unitX = (u: number) => RAIL.x0 + u * RAIL.perUnit;
export const xUnits = (x: number) => (x - RAIL.x0) / RAIL.perUnit;
export const CARRIAGE = { y: 1.2 } as const;
export const FLAG = { z: 16.8, h: 7 } as const;

/* ---------------------------------------------------------------- the syllabus card */

/** The holder's foot; the card stands `sink` into its slot and leans back `tilt` degrees. */
export const CARD = { x: 20, z: 8, w: 14, h: 9.6, holderH: 1.2, sink: 0.6, tilt: 16, t: 0.06 } as const;
/** A point on the card's face: `u` across from its centre, `s` up from its foot, `d` out of the face. */
export function cardPoint(u: number, s: number, d = 0): V3 {
  const a = (CARD.tilt * Math.PI) / 180;
  const foot = TOP + CARD.holderH - CARD.sink;
  return [CARD.x + u, foot + s * Math.cos(a) + d * Math.sin(a), CARD.z - s * Math.sin(a) + d * Math.cos(a) + CARD.t / 2];
}
/** The card's rows: where each topic's line sits, as `s` up from the foot (paint.ts draws them here). */
export const CARD_ROWS = { first: 6.15, pitch: 0.72 } as const;
export const cardRowS = (i: number) => CARD_ROWS.first - i * CARD_ROWS.pitch;

/* ---------------------------------------------------------------- lump sums */

/** A lump sum is a block 7 cm square, a centimetre tall per 500. */
export const BLOCK = { w: 7, perCm: 500 } as const;
export const blockH = (value: number) => value / BLOCK.perCm;

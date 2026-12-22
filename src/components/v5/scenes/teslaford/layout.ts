/*
 * Tesla vs Ford as a model, in centimetres on the desk (Y up, the far side is -Z). Behind, Tesla's three statements
 * hang from a wire between two posts; in front of them stands a beam balance, Tesla's pan on the left and Ford's on
 * the right; the two 10-K filings lie at the front, and the report lands between them at the end.
 *
 * The balance's numbers mirror tools/blender/v5/build_teslaford.py (the kit's parts are at true size).
 */

/* ---------------------------------------------------------------- the balance */

/** The plinth's centre on the desk. */
export const BAL = { x: 0, z: 8 } as const;
/** The beam turns about this height (the kit's PIVOT_Z). */
export const PIVOT_Y = 24;
/** Where each pan hangs from the beam, from the pivot (the kit's HOOK): x outward, y down. */
export const HOOK = { x: 20.1, y: -1.45 } as const;
/** The pan's inner floor below its hook (the kit's "PAN seat"). */
export const SEAT = -13.85;
/** The larger figure's weight stands this tall; the other in proportion. The smallest is kept a visible disc. */
export const WEIGHT = { max: 6, min: 0.14 } as const;
/** The beam's turn for a ratio: this much at most, in proportion to (Tesla - Ford) / (Tesla + Ford). */
export const TILT_MAX = 0.2;
/** The index plate's printed face (the kit's UV box), in the balance's frame: x across, y up. */
export const DIAL = { x: 2.5994, y0: 28.3226, y1: 31.6, r0: 4.6, r1: 7.6, deg: 20 } as const;

/** The turn of the beam for a pair of figures: positive lowers the left (Tesla's) end. */
export const tiltFor = (tesla: number, ford: number) => (TILT_MAX * (tesla - ford)) / (tesla + ford);

/** The two weights' heights for a pair of figures: the larger stands WEIGHT.max tall. */
export function heightsFor(tesla: number, ford: number): [number, number] {
  const top = Math.max(tesla, ford);
  return [Math.max(WEIGHT.min, (WEIGHT.max * tesla) / top), Math.max(WEIGHT.min, (WEIGHT.max * ford) / top)];
}

/** Where pan s (-1 Tesla, +1 Ford) hangs when the beam is turned by a (radians), in the balance's frame. */
export function hookAt(s: -1 | 1, a: number): [number, number] {
  const hx = s * HOOK.x;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return [hx * c - HOOK.y * n, PIVOT_Y + hx * n + HOOK.y * c];
}

/* ---------------------------------------------------------------- the line */

export const LINE = { z: -24, postX: 39, wireY: 52.3, eyeX: 0.95, sag: 0.35 } as const;
/** A letter sheet hangs from its clip, its top edge this far below the wire. */
export const SHEET = { w: 21.6, h: 27.9, drop: 3.0 } as const;

/** The three statements, left to right on the line; the income statement hangs in the middle, linked to both. */
export const STATEMENTS = [
  { id: "balance", x: -24.3, flight: 1 },
  { id: "income", x: 0, flight: 0 },
  { id: "cash", x: 24.3, flight: 2 },
] as const;
export type StatementId = (typeof STATEMENTS)[number]["id"];

/** The wire's height at x: a little sag between the posts. */
export function wireY(x: number) {
  const half = LINE.postX - LINE.eyeX;
  const k = Math.min(1, Math.abs(x) / half);
  return LINE.wireY - LINE.sag * (1 - k * k);
}

/**
 * The hanging sheet's bow toward the viewer (+Z) and its top corners' droop, at x across the sheet and `down` cm
 * below its top edge: the kit's sheet_offset, turned into three.js axes.
 */
export function sheetBow(x: number, down: number): { z: number; y: number } {
  const s = down / SHEET.h;
  const u = Math.abs(x) / (SHEET.w / 2);
  const bow = 0.3 * Math.sin(Math.PI * Math.min(1, s * 1.05)) * Math.min(1, s / 0.12);
  const curl = 0.22 * u * u * (1 - s) ** 2;
  const droop = -0.18 * u * u * Math.max(0, 1 - s * 4);
  return { z: bow + curl, y: droop };
}

/** The top centre of statement i's sheet when it hangs. */
export function sheetTop(x: number): [number, number, number] {
  return [x, wireY(x) - SHEET.drop, LINE.z];
}

/* ---------------------------------------------------------------- the prints' rows (cm from a sheet's top-left) */

export const PRINT = {
  margin: 1.6,
  titleY: 3.0,
  subY: 4.1,
  ruleY: 4.75,
  headY: 6.1,
  firstRow: 7.7,
  pitch: 1.4,
} as const;

/** The baseline of row r on a statement. */
export const rowY = (r: number) => PRINT.firstRow + r * PRINT.pitch;

/** Which row each linked figure prints on: the income statement's net income (row 3), the balance sheet's equity
 * (row 8), the cash flow's net income (row 0) and its cash from operations (under a rule, at row 3.35). */
export const ROW = { netIncome: 3, equity: 8, cashNet: 0, cashOps: 3.35 } as const;

/* ---------------------------------------------------------------- the pins and threads */

/** A pin through a sheet at (x across from the sheet's centre, a row's baseline): its head's centre stands 1.15 cm
 * out from the paper, and the thread is tied just behind the head. */
export const PIN = { out: 1.15, tie: 0.62, inset: 1.05, lift: 0.22 } as const;

export function pinPoint(sheetX: number, across: number, row: number, out: number): [number, number, number] {
  const down = rowY(row) - PIN.lift;
  const b = sheetBow(across, down);
  const [, top] = sheetTop(sheetX);
  return [sheetX + across, top - down + b.y, LINE.z + b.z + out];
}

/** The two threads: from the income statement's net income to the balance sheet's equity and to the cash flow's
 * first line. */
export const THREADS = [
  { from: { sheet: 0, across: -(SHEET.w / 2 - PIN.inset), row: ROW.netIncome }, to: { sheet: -24.3, across: SHEET.w / 2 - PIN.inset, row: ROW.equity } },
  { from: { sheet: 0, across: SHEET.w / 2 - PIN.inset, row: ROW.netIncome }, to: { sheet: 24.3, across: -(SHEET.w / 2 - PIN.inset), row: ROW.cashNet } },
] as const;
/* (`sheet` is the sheet's x on the line; `across` is from the sheet's centre.) */

/* ---------------------------------------------------------------- the filings and the report */

/** A 10-K, printed and stacked: letter paper, 1.6 cm of it. */
export const FILING = { w: 21.6, d: 27.9, h: 1.6 } as const;
export const FILINGS = [
  { id: "tesla", x: -27, z: 31, yaw: 0.07 },
  { id: "ford", x: 27, z: 31, yaw: -0.05 },
] as const;

/** The report lands between them. */
export const REPORT = { x: 0, z: 33, yaw: -0.035 } as const;

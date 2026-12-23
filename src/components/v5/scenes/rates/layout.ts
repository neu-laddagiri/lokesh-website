/*
 * Rate Shifts (CS 3200) as a model, in centimetres on the desk (Y up, the board's top at Y = BOARD.t, the far side is
 * -Z). One birch board printed as the study's year, October 2025 to September 2026: ten fund lanes (five hedge funds at
 * the back, five pension funds in front; the funds stay unnamed, as on the site), a 13F filing card in each lane for
 * each quarter (the 40 filings), the rate band with a flag in Q2 2026, a red fin at the September 16, 2026 hike, two
 * tally strips for the counts before the hike, two trays for what the funds did around it, and the database on a
 * spindle: 11 discs (its tables) under a yellow cap (its one stored function). No three.js here.
 *
 * The parts' sizes are mirrored in tools/blender/v5/build_rates.py, which builds them.
 */

/* ---------------------------------------------------------------- time, left to right */

/** October 1, 2025 sits at x = T0; five centimetres a month to September 30, 2026 at x = T0 + 60. */
export const T0 = -30;
export const CM_PER_MONTH = 5;
export const xAt = (monthsFromOct2025: number) => T0 + CM_PER_MONTH * monthsFromOct2025;
export const T1 = xAt(12);

export const QUARTERS = ["Q4 2025", "Q1 2026", "Q2 2026", "Q3 2026"] as const;
export const quarterX = (q: number) => xAt(q * 3 + 1.5);
export const MONTHS = ["O", "N", "D", "J", "F", "M", "A", "M", "J", "J", "A", "S"] as const;

/** September 16, 2026: eleven and a half months on (September 1 plus 15 of its 30 days). */
export const HIKE_X = xAt(11.5);
/** December 1, 2025 to June 30, 2026: the stretch the de-risking count covers. */
export const WINDOW = { x0: xAt(2), x1: xAt(9) } as const;
/** Q2 2026, the quarter the 2-year yield moved above the Fed's rate (the site gives the quarter, not a day). */
export const Q2 = { x0: xAt(6), x1: xAt(9) } as const;

/* ---------------------------------------------------------------- the board, front to back */

/** The birch board: 92 x 50 cm, 1.8 cm thick, centred at (cx, cz). Its top is printed (paint.ts). */
export const BOARD = { x0: -44, x1: 48, z0: -25, z1: 25, t: 1.8 } as const;
export const BOARD_W = BOARD.x1 - BOARD.x0;
export const BOARD_D = BOARD.z1 - BOARD.z0;
export const BOARD_CX = (BOARD.x0 + BOARD.x1) / 2;
export const BOARD_CZ = (BOARD.z0 + BOARD.z1) / 2;
export const TOP = BOARD.t;

/** Rows printed across the board (z of their centre lines). */
export const ROWS = {
  title: -21.2,
  rate: -16.2,
  quarters: -13.5,
  months: -12.35,
  bracket: 14.3,
  source: 23.9,
} as const;

/** Ten lanes, one per fund: lanes 0 to 4 are the hedge funds, 5 to 9 the pension funds, with a gap between. */
export const FUNDS = 10;
export const HEDGE = [0, 1, 2, 3, 4] as const;
export const PENSION = [5, 6, 7, 8, 9] as const;
export const LANE_PITCH = 2.3;
export const GROUP_GAP = 1.3;
export const laneZ = (k: number) => -10.25 + k * LANE_PITCH + (k >= 5 ? GROUP_GAP : 0);
export const LANES = { z0: laneZ(0) - LANE_PITCH / 2, z1: laneZ(FUNDS - 1) + LANE_PITCH / 2 } as const;
export const isHedge = (k: number) => k < 5;

/** A 13F filing card: 9 x 1.75 cm of chipboard, centred in its quarter on its lane. */
export const CARD = { w: 9, d: 1.75, t: 0.12 } as const;

/** A fund's piece: a turned cylinder standing at the head of its lane. */
export const PIECE = { r: 0.9, h: 1.5, x: -36 } as const;

/* ---------------------------------------------------------------- the rate band and the hike */

/** The flag stands in the rate band at the middle of Q2 2026; its pin is 10 cm tall, the pennant points at the hike. */
export const FLAG = { x: (Q2.x0 + Q2.x1) / 2, z: ROWS.rate, h: 10, y0: 6.8, y1: 9.8, len: 4.6, gap: 0.14 } as const;

/** The hike: a red acrylic fin in a steel foot, standing across every lane at September 16. */
export const FIN = { x: HIKE_X, z0: LANES.z0 - 0.8, z1: LANES.z1 + 0.8, h: 5.2, t: 0.35, foot: 0.9 } as const;
export const FIN_CZ = (FIN.z0 + FIN.z1) / 2;
export const FIN_LEN = FIN.z1 - FIN.z0;

/** The window overlay: a sheet of yellow film laid over the lanes from December to June. */
export const FILM = { x0: WINDOW.x0, x1: WINDOW.x1, z0: LANES.z0 - 0.2, z1: LANES.z1 + 0.2, y: TOP + CARD.t + 0.06 } as const;

/* ---------------------------------------------------------------- the counts */

/**
 * Two tally strips under the window: ten holes each, a pin per fund. The site gives how many funds cut, not which,
 * so the pins stand sorted (the yellow ones first) and no strip is tied to a lane.
 */
export const STRIP = { w: 21.4, d: 2.2, h: 0.7, pitch: 2.0, hole: 0.17, cx: 3.6 } as const;
export const STRIPS = [
  { z: 17.1, cut: 3 },
  { z: 20.5, cut: 4 },
] as const;
export const holeX = (i: number) => STRIP.cx + (i - 4.5) * STRIP.pitch;
/** A map pin: its tip at y = 0, a 2.3 cm shaft, a 0.5 cm head; it sinks 0.6 cm into the strip. */
export const PIN = { shaft: 2.3, head: 0.5, sink: 0.6 } as const;

/** Two trays past the fin: two rows of five sockets each (hedge funds behind, pension funds in front). */
export const TRAY = { w: 12.6, d: 5.8, h: 1.1, pitch: 2.3, row: 1.15, floor: 0.2, cx: 40.2 } as const;
export const TRAYS = { sold: { z: -4.9 }, in: { z: 5.7 } } as const;
export const socketX = (i: number) => TRAY.cx + (i - 2) * TRAY.pitch;
export const socketZ = (tray: "sold" | "in", hedge: boolean) => TRAYS[tray].z + (hedge ? -TRAY.row : TRAY.row);

/**
 * Around the hike: all 5 pension funds were net sellers; the hedge funds split 3:2, 3 moving money in. Hedge pieces
 * are alike, so which three go is only the order they are taken in.
 */
export const DESTINATION: readonly { tray: "sold" | "in"; slot: number }[] = [
  { tray: "in", slot: 0 },
  { tray: "in", slot: 1 },
  { tray: "in", slot: 2 },
  { tray: "sold", slot: 0 },
  { tray: "sold", slot: 1 },
  { tray: "sold", slot: 0 },
  { tray: "sold", slot: 1 },
  { tray: "sold", slot: 2 },
  { tray: "sold", slot: 3 },
  { tray: "sold", slot: 4 },
];

/* ---------------------------------------------------------------- the database */

/**
 * The database on a spindle at the board's back-left corner: a birch base, a steel spindle, 11 white discs (one per
 * table) and a yellow knurled cap for the stored function, fund_rate_beta. In the last step the discs spread apart so
 * the eleven can be counted.
 */
export const DB = {
  x: -36.6,
  z: -18.6,
  base: { r: 5.0, h: 0.8 },
  collar: 0.3,
  spindle: { r: 0.3, h: 11.0 },
  disc: { r: 4.4, h: 0.38 },
  cap: { r: 1.5, h: 1.1 },
  pitch: 0.52,
  spread: 0.78,
} as const;
export const TABLES = 11;

import { ANSWERS, SHIRTS_PER_ANSWER, demandAt, profitAt, revenueAt } from "@/lib/v5/tshirt";

/*
 * The T-shirt pricing model, in centimetres on the desk (Y up, the far side is -Z), the v4 desk convention. A price
 * board stands at the back: a birch-ply base, a white foamboard face, a steel price rule along its foot, a gantry bar
 * along its top and a yellow cursor rod that rides between them. Its lower half is demand (the 50 answers stacked as
 * birch strips, one per person, cut to the most each would pay), its upper half is money (revenue and profit wires).
 * The folded shirt lies on the desk in front. tools/blender/v5/build_tshirt.py builds the same parts to these numbers.
 */

/** Price to world x: a dollar a centimetre, $0 at x = -20 and $40 at x = +20. */
export const X0 = -20;
export const PRICE_MAX = 40;
export const px = (p: number) => X0 + p;

/** The birch-ply base. */
export const BASE = { x0: -26, x1: 25.6, z0: -9.5, z1: 2.5, h: 2 } as const;
/** The foamboard face, standing in the base; its front face is at z1. */
export const BOARD = { x0: -25, x1: 24.6, y0: 1.2, y1: 45.5, z0: -8.4, z1: -7.4 } as const;

/** Demand 0: the base's top. One strip per answer, 3.4 mm of birch ply each, 3.2 cm deep. */
export const Y0 = BASE.h;
export const SLAT = { t: 0.34, d: 3.2, z: -5.7, tab: 1 } as const;
/** Centimetres of height per shirt of demand: a strip's thickness is one answer, 19 shirts on the deck's axis. */
export const CM_PER_SHIRT = SLAT.t / SHIRTS_PER_ANSWER;
export const demandY = (shirts: number) => Y0 + shirts * CM_PER_SHIRT;

/** Every curve's wire lies in this plane, 5 mm in front of the strips; the yellow sheet just behind it. */
export const WIRE = { z: -3.6, r: 0.1 } as const;
export const SHEET_Z = -3.85;

/** Money: $0 on the zero bar, 1.7 cm per $1,000. */
export const YM = 22.5;
export const CM_PER_DOLLAR = 1.7 / 1000;
export const moneyY = (dollars: number) => YM + dollars * CM_PER_DOLLAR;

/** The steel price rule on the base, in front of the strips. */
export const RULE = { x0: -21.2, x1: 21.2, z0: -3.7, z1: -0.7, t: 0.12 } as const;
/** The cursor: a yellow rod from its carriage on the rule up to its guide on the gantry bar. */
export const ROD = { z: -3.25, r: 0.12, y0: 3.2, y1: 43.9 } as const;
export const GANTRY = { y: 44.6, z: -3.25, s: 0.8 } as const;

/** The folded shirt on the desk in front of the board, collar toward the board, set down a little turned. */
export const SHIRT = { x: 3, z: 27, yaw: -0.1, w: 28, d: 35 } as const;

/** The strips, bottom to top: the longest answer first, so the stack's outline is the demand curve. */
export const SLATS: readonly { price: number; k: number }[] = (() => {
  const out: { price: number; k: number }[] = [];
  for (const a of ANSWERS) for (let i = 0; i < a.count; i++) out.push({ price: a.price, k: out.length });
  return out;
})();
export const SLAT_COUNT = SLATS.length;
/** The strip lengths the kit has a part for (an answer of $0 is a tab alone). */
export const LENGTHS = [10, 15, 20, 25, 30, 35, 40] as const;

/** Where the profit curve rises through $0 (slide 17's P(x)): the wire starts on the zero bar there. */
export const PROFIT_FROM = (() => {
  let lo = 5;
  let hi = 9;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (profitAt(mid) > 0) hi = mid;
    else lo = mid;
  }
  return hi;
})();

/** A curve as points in the wire plane, from price a to b. */
export function curvePoints(f: (x: number) => number, a: number, b: number, n: number) {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    out.push([px(x), f(x)]);
  }
  return out;
}

export const demandCurve = (x: number) => demandY(demandAt(x));
export const revenueCurve = (x: number) => moneyY(revenueAt(x));
export const profitCurve = (x: number) => moneyY(profitAt(x));

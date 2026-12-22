import { SEC_FIT as F } from "@/lib/project-figures";
import { SEC_BY_PLACE, SEC_OUTLIER, predictedPlace } from "@/lib/v5/sec-board";

/*
 * The pin board, in centimetres on the desk. Three.js is Y-up; the board lies flat with 1st place at the far edge
 * (-Z, the top of the screen) and 14th at the near edge, spending running left to right. No three.js here: the
 * page's labels and the scene both read these numbers.
 */

/** Spending scale: 0.19 cm per $1M, $185M at x = 0, so $70M to $300M spans the chart. */
export const CM_PER_M = 0.19;
const MID_SPEND = 185;
/** One place per 2.1 cm row. */
export const PITCH = 2.1;

export const X = (spend: number) => (spend - MID_SPEND) * CM_PER_M;
export const Z = (place: number) => (place - 7.5) * PITCH;

export const CHART = { x0: X(70), x1: X(300), z0: Z(0.5), z1: Z(14.5) } as const;

/** The board: ply, printed face on top. Margins hold the row names (left), title (top) and spending scale (bottom). */
export const BOARD = (() => {
  const x0 = CHART.x0 - 6.4;
  const x1 = CHART.x1 + 2.2;
  const z0 = CHART.z0 - 5.4;
  const z1 = CHART.z1 + 6.2;
  return { x0, x1, z0, z1, w: x1 - x0, d: z1 - z0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, t: 1.2 } as const;
})();

/** Pins: the drafting pin at 0.8 scale, pushed 0.75 cm into the board. */
export const PIN = { scale: 0.8, insert: 0.75, headR: 0.36 } as const;
export const PIN_TIP_Y = BOARD.t - PIN.insert;
export const PIN_HEAD_Y = PIN_TIP_Y + 2.15 * PIN.scale;

/** The straightedge rides above the pin heads on a brass pivot; the acetate hangs just under it. */
export const RULE = { y: PIN_HEAD_Y + PIN.headR + 0.5, w: 1.3, t: 0.09 } as const;
export const BAND_Y = RULE.y - 0.07;

export type PinSpot = {
  place: number;
  spend: number;
  /** Final spot on the board. */
  x: number;
  z: number;
  /** Where it waits in the gutter before the spending step. */
  gx: number;
  /** Index in its row (0..4) and overall (0..69). */
  k: number;
  i: number;
  outlier: boolean;
  lowest: boolean;
};

/**
 * Every pin's spot. Within a row the place is exact and only x carries data; where two heads would touch, one moves a
 * little up or down inside its row (the offset means nothing).
 */
export const PINS: readonly PinSpot[] = (() => {
  const out: PinSpot[] = [];
  const minSpend = Math.min(...SEC_BY_PLACE.flat());
  let i = 0;
  SEC_BY_PLACE.forEach((row, r) => {
    const place = r + 1;
    const placed: { x: number; dz: number }[] = [];
    row.forEach((spend, k) => {
      const x = X(spend);
      let best = 0;
      let bestClear = -1;
      for (const dz of [0, -0.52, 0.52]) {
        const clear = Math.min(99, ...placed.map((p) => Math.hypot(p.x - x, p.dz - dz)));
        if (clear >= PIN.headR * 2 + 0.06) {
          best = dz;
          bestClear = clear;
          break;
        }
        if (clear > bestClear) {
          best = dz;
          bestClear = clear;
        }
      }
      placed.push({ x, dz: best });
      out.push({
        place,
        spend,
        x,
        z: Z(place) + best,
        gx: CHART.x0 + 0.75 + k * 0.82,
        k,
        i: i++,
        outlier: place === SEC_OUTLIER.place && spend === SEC_OUTLIER.spend,
        lowest: spend === minSpend,
      });
    });
  });
  return out;
})();

/** The fit passes through the averages: ($161.20M, 7.5th). The straightedge pivots there. */
export const PIVOT = { x: X(F.spendMean), z: Z(predictedPlace(F.spendMean)) } as const;

/** The straightedge's angle at the fit (radians about +Y): rising to the right, toward 1st place. */
export const FIT_ANGLE = Math.atan((-F.slope * PITCH) / CM_PER_M);

/** Along the straightedge, from the pivot: the data's range, and the steel a little past it. */
const along = (spend: number) => (X(spend) - PIVOT.x) / Math.cos(FIT_ANGLE);
export const RULE_SPAN = { u0: along(F.spendMin) - 1.4, u1: along(F.spendMax) + 1.4 } as const;

/**
 * The acetate: everything within 3.91 places of the fitted line, over the data's range, trimmed at the chart's top
 * edge. A polygon in board x/z at the fit.
 */
export const BAND: readonly (readonly [number, number])[] = (() => {
  const top = (s: number) => Math.max(Z(0.5), Z(predictedPlace(s) - F.se));
  const bottom = (s: number) => Math.min(Z(14.5), Z(predictedPlace(s) + F.se));
  const pts: [number, number][] = [];
  const s0 = F.spendMin;
  const s1 = F.spendMax;
  // Where the top edge meets the chart's edge (place 0.5), if it does.
  const meet = (F.intercept - (0.5 + F.se)) / -F.slope;
  pts.push([X(s0), bottom(s0)], [X(s1), bottom(s1)], [X(s1), top(s1)]);
  if (meet > s0 && meet < s1) pts.push([X(meet), top(meet)]);
  pts.push([X(s0), top(s0)]);
  return pts;
})();

/** Each pin's thread runs from its head to the line at its own spending: what the fit misses. */
export const missOf = (p: PinSpot) => Z(predictedPlace(p.spend)) - p.z;

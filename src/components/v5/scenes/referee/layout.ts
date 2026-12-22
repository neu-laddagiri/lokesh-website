import { REFEREE_AXIS_RANGE as AXIS, REFEREE_STUDY as R, RAW_GAP, per100 } from "@/lib/v5/referee";

/*
 * Where everything sits on the desk, in centimetres (three.js: Y up, the front toward +Z). The sizes match the
 * Blender kit (tools/blender/v5/build_referee.py): change them together.
 *
 * The felt board is centred on the origin, the ledger of match sheets stands to its left, and the steel rule lies in
 * front of it. The pitch is drawn at 1:250 (105 x 68 m is 42 x 27.2 cm), its length along X.
 */

/** A referee's yellow card: the v4 desk's card (call-data.ts CARD), 0.7 mm thick. */
export const CARD = { w: 8, d: 11, t: 0.07 } as const;

export const BOARD = { w: 48, d: 33.2, t: 1.8 } as const;
export const FELT = { w: 46.8, d: 32, t: 0.12 } as const;
/** The felt's surface: where cards land. */
export const TOP = BOARD.t + FELT.t;

/** 1:250: metres on the pitch to centimetres on the felt. */
export const PITCH_SCALE = 1 / 250;
export const PITCH = { len: 105 * 100 * PITCH_SCALE, wid: 68 * 100 * PITCH_SCALE } as const;

/** The two columns, one in each half, and the gap's stack on the centre spot. */
export const COLUMN = {
  away: { x: -10, z: 0.4, count: per100(R.away) },
  home: { x: 10, z: 0.4, count: per100(R.home) },
} as const;
export const GAP = { x: 0, z: 0.4 } as const;

/** The gap's stack: the raw gap, then fouls held equal, then possession and the halftime score too (per 100 matches). */
export const GAP_COUNTS = [per100(RAW_GAP), per100(R.foulsOnly), per100(R.estimate)] as const;

/** The match sheets: A6, 0.1 mm each, in bundles of 20 (one API request each), on the fixture list. */
export const SHEET = { w: 10.5, d: 14.8, t: 0.01, per: R.perRequest } as const;
export const BUNDLES = Math.round(R.matches / R.perRequest);
export const LEDGER = { x: -33, z: -3 } as const;

/**
 * The steel rule: 34 cm long, 3 cm wide, 1.2 mm thick, from x = -16.2 to +17.8 (its hang hole at the right). Its
 * scale runs from AXIS.min at x = -15 to AXIS.max at x = +15: 50 cm per card per match, linear, nothing cropped.
 */
export const RULE = { x0: -16.2, x1: 17.8, w: 3, t: 0.12, z: 26.5 } as const;
export const SCALE_HALF = 15;

export function axisX(v: number) {
  return -SCALE_HALF + ((v - AXIS.min) / (AXIS.max - AXIS.min)) * 2 * SCALE_HALF;
}

/** The sliding stop: its faces at x = +-JAW.x / 2 are the index; it straddles the rule. */
export const JAW = { x: 0.9, y: 4.4, z: 1.2 } as const;
/** The bar that joins the jaws, behind the rule. */
export const BRIDGE_Z = RULE.z - 1.88;

/** The estimate's pin stands in the mat just in front of the rule, at the estimate. */
export const PIN = { x: axisX(R.estimate), z: RULE.z + RULE.w / 2 + 0.16 } as const;

/** Small, fixed irregularity for stacked things (cards and bundles never stack perfectly). */
export function jitter(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  return { x: next(), z: next(), r: next() };
}

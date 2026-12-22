import * as THREE from "three";
import { MC_SPOT } from "@/lib/v5/cardedge";
import { TEACH } from "./steps";

/*
 * The table's plan, in centimetres on the desk (three.js: Y up, the player at +Z, the dealer at -Z). The model is a
 * poker table topper at true size (tools/blender/v5/build_cardedge.py): felt 70 x 42 with its top at y = 2.5, a 4 cm
 * racetrack 0.35 proud of it, a padded rail out to 88 x 60. Cards are 6.35 x 8.89, chips 3.9 across.
 */

export const DEG = Math.PI / 180;
export const Y = { felt: 2.5, track: 2.85, rule: 2.85 + 0.25 } as const;
export const CARD = { w: 6.35, h: 8.89, t: 0.03 } as const;
export const CHIP = { r: 1.95, h: 0.33 } as const;

/** The board: three flop cards, then the turn and the river spots. */
export const BOARD = { z: -8, x: [-14, -7, 0, 7, 14] } as const;
export const TURN = 3;
export const RIVER = 4;
/** The hand, in front of the player. */
export const HOLE = [
  { x: -2.3, z: 13.4, ry: 0.1 },
  { x: 2.5, z: 13.3, ry: -0.09 },
] as const;
/** Step 2: the 47 unseen cards in a ribbon spread between the board and the hand; outs slide toward the player. */
export const SPREAD = { x0: -16.1, dx: 0.7, z: 2.6, jog: 1.4 } as const;
/** The pot ($30 in six $5 chips) and the call ($10 in two), which waits in front of the player until it is made. */
export const POT = { x: -7.5, z: 3.2 } as const;
export const CALL = { from: { x: 14, z: 19.6 }, at: { x: 10.5, z: 10.8 } } as const;
/** The shoe stands at the dealer's left, its mouth turned toward the board and the player. */
export const SHOE = { x: 26.5, z: -11.5, ry: -55 * DEG } as const;

/** The rule lies along the near racetrack; 0% to 100% runs over 56 cm of it, left to right as the player sees it. */
export const RULE = { z: 23, x0: -28, x1: 28 } as const;
export const ruleX = (p: number) => RULE.x0 + (RULE.x1 - RULE.x0) * p;
/** The marker flags stand in the racetrack between the rule and the felt. */
export const FLAG_Z = RULE.z - 1.75;

/* ---------------------------------------------------------------- the shoe's mouth and its top */

const shoeQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), SHOE.ry);
const shoeAt = (x: number, y: number, z: number) =>
  new THREE.Vector3(x, y, z).applyQuaternion(shoeQ).add(new THREE.Vector3(SHOE.x, Y.felt, SHOE.z));

/** Where a card leaves the shoe (just out of the mouth, on the lip) and where it drops back in (the open top). */
export const MOUTH = shoeAt(0, 0.95, 7.9);
export const SHOE_TOP = shoeAt(0, 7.2, -2.2);
/** A card in the shoe lies across it: its long edge spans the shoe's width. */
export const SHOE_YAW = SHOE.ry + Math.PI / 2;

/* ---------------------------------------------------------------- card poses */

export type CardPose = { x: number; y: number; z: number; yaw: number; flip: number; tilt: number };

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);

/** A card's matrix: turned to `yaw`, rolled over its long axis by `flip` (0 face up, PI face down), pitched by `tilt`. */
export function cardMatrix(c: CardPose, m: THREE.Matrix4) {
  e.set(c.tilt, c.yaw, c.flip, "YXZ");
  return m.compose(p.set(c.x, c.y, c.z), q.setFromEuler(e), one);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const out3 = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/** A card on the felt (y is its centre: half its thickness up, plus `lift` to keep stacked cards apart). */
export const flat = (x: number, z: number, yaw = 0, faceUp = true, lift = 0): CardPose => ({
  x,
  y: Y.felt + CARD.t / 2 + 0.002 + lift,
  z,
  yaw,
  flip: faceUp ? 0 : Math.PI,
  tilt: 0,
});

/** The card coming out of the mouth, face down, lying across the shoe. */
export const inShoe = (): CardPose => ({ x: MOUTH.x, y: MOUTH.y, z: MOUTH.z, yaw: SHOE_YAW, flip: Math.PI, tilt: 0 });

/**
 * A slide from a to b with a low hop (dealt across the felt): position eased out, a lift of `hop` at mid-flight,
 * the yaw turning and the card rolling over between `flipFrom` and the end.
 */
export function slide(a: CardPose, b: CardPose, t: number, hop: number, out: CardPose, flipFrom = 0.35) {
  const k = out3(t);
  out.x = lerp(a.x, b.x, k);
  out.z = lerp(a.z, b.z, k);
  out.y = lerp(a.y, b.y, k) + Math.sin(Math.PI * clamp01(t)) * hop;
  out.yaw = lerp(a.yaw, b.yaw, smooth(t));
  out.flip = lerp(a.flip, b.flip, smooth((t - flipFrom) / (1 - flipFrom)));
  out.tilt = Math.sin(Math.PI * clamp01(t)) * -0.12;
  return out;
}

/** A tossed loop through the air: out of the mouth, over the board face up at its height, and back into the shoe. */
export function loop(u: number, side: number, out: CardPose) {
  const t = clamp01(u);
  const ax = BOARD.x[TURN] - 3 + side * 4;
  const az = BOARD.z + 3 + side * 2;
  const ay = 17 + side * 1.5;
  // A quadratic Bezier from the mouth to the shoe's top, pulled through the apex.
  const cx = 2 * ax - (MOUTH.x + SHOE_TOP.x) / 2;
  const cy = 2 * ay - (MOUTH.y + SHOE_TOP.y) / 2;
  const cz = 2 * az - (MOUTH.z + SHOE_TOP.z) / 2;
  const s = 1 - t;
  out.x = s * s * MOUTH.x + 2 * s * t * cx + t * t * SHOE_TOP.x;
  out.y = s * s * MOUTH.y + 2 * s * t * cy + t * t * SHOE_TOP.y;
  out.z = s * s * MOUTH.z + 2 * s * t * cz + t * t * SHOE_TOP.z;
  // Face up over the board (flip 0 at the apex), face down at both ends; a little spin and pitch on the way.
  out.flip = Math.PI * Math.abs(1 - 2 * t);
  out.yaw = SHOE_YAW - Math.sin(Math.PI * t) * (0.9 + side * 0.25);
  out.tilt = -0.35 * Math.sin(Math.PI * t);
  return out;
}

/* ---------------------------------------------------------------- deals as they play */

/** How long a streamed deal is in the air, in deals: about the same stretch of scroll at every speed. */
export const flightOf = (k: number) => Math.min(400, Math.max(1.2, 0.3 * k));
/** Only every stride-th streamed deal is drawn, so about 9 are in the air at once (it is a fixed choice per deal). */
export const strideOf = (k: number) => Math.max(1, Math.round(flightOf(k) / 9));

/**
 * Whether streamed deal k is drawn: every stride-th deal, and only if its flight lands by `until`, the count where
 * dealing next stops (100, 2,000, or the reader's extra deals). So the table is clear whenever the count rests.
 */
export const drawn = (k: number, until: number) => k > TEACH && k % strideOf(k) === 0 && k - 1 + flightOf(k) <= until;

/**
 * Deal k (from 1) when the running count is D. Teaching deals (k <= TEACH) slide onto the turn and river spots,
 * rest there, and go back into the shoe as the next deal starts. Later deals loop out of the shoe and back in.
 * Writes the two cards' poses and returns whether the deal is in play.
 */
export function dealPose(k: number, D: number, turn: CardPose, river: CardPose): boolean {
  const u = D - (k - 1);
  if (k <= TEACH) {
    if (u <= 0.04 || u > 1.24) return false;
    const spotT = flat(BOARD.x[TURN], BOARD.z, 0, true, 0.004);
    const spotR = flat(BOARD.x[RIVER], BOARD.z, 0, true, 0.004);
    if (u <= 1) {
      // Out: the turn first, then the river; they rest face up on the board until the next deal.
      slide(inShoe(), spotT, (u - 0.04) / 0.28, 1.6, turn);
      slide(inShoe(), spotR, (u - 0.14) / 0.28, 1.6, river);
      if (u < 0.14) Object.assign(river, inShoe());
      return true;
    }
    // Back into the shoe as the next deal starts.
    const back = { ...inShoe(), x: SHOE_TOP.x, y: SHOE_TOP.y, z: SHOE_TOP.z };
    slide(spotT, back, (u - 1) / 0.22, 6, turn, 0);
    slide(spotR, back, (u - 1.02) / 0.22, 6, river, 0);
    return true;
  }
  const w = flightOf(k);
  const v = u / w;
  if (v <= 0 || v >= 1) return false;
  loop(v, -0.5, turn);
  loop(Math.min(1, v * 1.04 + 0.02), 0.5, river);
  return true;
}

/** The last deal that could still be in the air at count D (streamed deals fly for up to 400 deals). */
export const firstInPlay = (D: number) => Math.max(1, Math.floor(D - 400));

/* ---------------------------------------------------------------- the spread's order */

/** The 47 unseen cards in the order they lie in the spread: a fixed shuffle (index into UNSEEN at each slot). */
export const SPREAD_ORDER: readonly number[] = (() => {
  const n = MC_SPOT.unseen;
  const order = Array.from({ length: n }, (_, i) => i);
  let s = 0x2c1b3c6d;
  for (let i = n - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
})();

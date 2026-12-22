import { CM, EX } from "@/lib/v5/af3116";
import { ease, span } from "@/components/v5/story/clock";
import { PAN_PER, PAN_STACKS, TRAY, blockH, tiltOf } from "./layout";
import {
  ACTUAL_IN,
  BUDGET_IN,
  BUDGET_OUT,
  BUY_IN,
  CVP_BACK,
  CVP_OUT,
  FIXED_IN,
  FLEX_OUT,
  MAKE_IN,
  OVER_B_IN,
  OVER_OUT,
  REL_OUT,
  SALES,
} from "./steps";

/*
 * What is on each pan at story time t, and so where the beam points. Lump sums are blocks (a centimetre tall per 500);
 * a sale's contribution is two coins of 10 on the right pan; its variable cost, three coins in the tray.
 */

/** When a block is on its pan: lowered in over [a, b], lifted off over [c, d] (d = Infinity: it stays). */
export type Stint = readonly [number, number, number, number];
export type Block = {
  id: string;
  /** The key of its print in paint.ts PRINTS. */
  print: string;
  value: number;
  dark: boolean;
  side: -1 | 1;
  /** Height of the blocks under it, cm. */
  under: number;
  stints: readonly Stint[];
};

const FOREVER = Number.POSITIVE_INFINITY;
/** The sales come back over CVP_BACK: the fixed costs first, then the right pan's stacks, one after another. */
export const FIXED_BACK = [CVP_BACK[0], CVP_BACK[0] + 0.08] as const;
export const backAt = (stack: number) => CVP_BACK[0] + 0.085 + stack * 0.003;
export const BACK_DROP = 0.035;

const slab = (k: number): Block => ({
  id: `slab${k}`,
  print: "slab",
  value: EX.slab,
  dark: false,
  side: -1,
  under: k * blockH(EX.slab),
  stints: [[BUDGET_IN[0], BUDGET_IN[1], ...(k >= 8 ? FLEX_OUT : BUDGET_OUT)]],
});

export const BLOCKS: readonly Block[] = [
  {
    id: "fixed",
    print: "fixed",
    value: EX.fixed,
    dark: true,
    side: -1,
    under: 0,
    stints: [
      [FIXED_IN[0], FIXED_IN[1], CVP_OUT[0], CVP_OUT[1]],
      [FIXED_BACK[0], FIXED_BACK[1], FOREVER, FOREVER],
    ],
  },
  { id: "make", print: "make", value: EX.make, dark: false, side: -1, under: 0, stints: [[MAKE_IN[0], MAKE_IN[1], ...REL_OUT]] },
  { id: "overA", print: "over", value: EX.overhead, dark: true, side: -1, under: blockH(EX.make), stints: [[MAKE_IN[0], MAKE_IN[1], ...OVER_OUT]] },
  { id: "buy", print: "buy", value: EX.buy, dark: false, side: 1, under: 0, stints: [[BUY_IN[0], BUY_IN[1], ...REL_OUT]] },
  { id: "overB", print: "over", value: EX.overhead, dark: true, side: 1, under: blockH(EX.buy), stints: [[OVER_B_IN[0], OVER_B_IN[1], ...OVER_OUT]] },
  ...Array.from({ length: EX.budget / EX.slab }, (_, k) => slab(k)),
  { id: "actual", print: "actual", value: EX.actual, dark: false, side: 1, under: 0, stints: [[ACTUAL_IN[0], ACTUAL_IN[1], ...BUDGET_OUT]] },
];

/** How high above its resting place a block is at t (0: resting), or null when it is not there. */
export function blockLift(b: Block, t: number): number | null {
  for (const [a, bb, c, d] of b.stints) {
    if (t < a || t >= d) continue;
    if (t < bb) return 20 * (1 - ease(t, a, bb));
    if (t >= c) return 34 * span(t, c, d) ** 2;
    return 0;
  }
  return null;
}

/* ---------------------------------------------------------------- the beam */

type Event = { at: number; tilt: number };

/** Every change of load in the story, with the beam's resting angle after it. */
const EVENTS: readonly Event[] = (() => {
  const changes: { at: number; left: number; right: number }[] = [];
  for (const b of BLOCKS) {
    for (const [, landed, lifted] of b.stints) {
      changes.push({ at: landed, left: b.side < 0 ? b.value : 0, right: b.side > 0 ? b.value : 0 });
      if (Number.isFinite(lifted)) changes.push({ at: lifted, left: b.side < 0 ? -b.value : 0, right: b.side > 0 ? -b.value : 0 });
    }
  }
  SALES.forEach((s) => changes.push({ at: s.done, left: 0, right: CM }));
  changes.push({ at: CVP_OUT[0], left: 0, right: -CM * SALES.length });
  for (let s = 0; s < (SALES.length * 2) / PAN_PER; s++) changes.push({ at: backAt(s) + BACK_DROP, left: 0, right: PAN_PER * EX.coin });
  changes.sort((p, q) => p.at - q.at);
  let left = 0;
  let right = 0;
  return changes.map((c) => {
    left += c.left;
    right += c.right;
    return { at: c.at, tilt: tiltOf(left, right) };
  });
})();

/** The beam's step response: a damped swing that settles in about a seventh of a step. */
function respond(tau: number) {
  if (tau <= 0) return 0;
  if (tau > 0.4) return 1;
  const z = 0.42;
  const w = 52;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(wd * tau) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * tau));
}

/** The beam's angle at story time t (radians; positive turns the left pan down). */
export function beamAt(t: number) {
  let a = 0;
  let prev = 0;
  for (const e of EVENTS) {
    if (e.at > t) break;
    a += (e.tilt - prev) * respond(t - e.at);
    prev = e.tilt;
  }
  return a;
}

/** The beam's resting angle with `units` sold (the reader's slider): fixed costs against their contribution. */
export const restingTilt = (units: number) => tiltOf(EX.fixed, units * CM);

/* ---------------------------------------------------------------- the coins */

/** Where a sale's coin ends up: the k-th yellow coin on the right pan, or the k-th steel coin in the tray. */
export function panCoin(k: number) {
  const s = Math.floor(k / PAN_PER);
  return { stack: s, level: k % PAN_PER, at: PAN_STACKS[Math.min(s, PAN_STACKS.length - 1)] };
}
export function trayCoin(k: number) {
  const s = Math.floor(k / TRAY.per);
  return { stack: s, level: k % TRAY.per };
}

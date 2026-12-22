import { TSHIRT, demandAt } from "@/lib/v5/tshirt";
import { PRICE_MAX, SLAT_COUNT } from "./layout";

/** The T-shirt story's steps, by index: the scene schedules its motion against these. */
export const STEP = { shirt: 0, poll: 1, demand: 2, revenue: 3, profit: 4, price: 5 } as const;
export const STEP_COUNT = 6;

/*
 * Story-time windows. The camera arrives in a step's first third and the copy sits mid-screen at about 0.55, so each
 * step's motion runs from about 0.1 and is done by 0.8. Reduced motion shows every step at 0.999.
 */
export const W = {
  /** The answers land, longest first: the stack builds from the bottom. */
  strips: { from: STEP.poll + 0.12, to: STEP.poll + 0.74 },
  /** The cursor goes to $0, then reads the stack from $0 to $40 while the fitted curve is drawn behind it. */
  demandHome: { from: STEP.demand + 0.06, to: STEP.demand + 0.2 },
  demandSweep: { from: STEP.demand + 0.22, to: STEP.demand + 0.72 },
  /** Back to $0; the revenue sheet sweeps out to $40 while the revenue wire is drawn; then back to its peak. */
  revenueHome: { from: STEP.revenue + 0.04, to: STEP.revenue + 0.16 },
  revenueSweep: { from: STEP.revenue + 0.18, to: STEP.revenue + 0.6 },
  revenuePeak: { from: STEP.revenue + 0.62, to: STEP.revenue + 0.76 },
  revenueCrimp: { from: STEP.revenue + 0.76, to: STEP.revenue + 0.84 },
  /** The cost comes off: a copy of the revenue wire sinks to profit; then the cursor moves to profit's peak. */
  cost: { from: STEP.profit + 0.12, to: STEP.profit + 0.5 },
  profitPeak: { from: STEP.profit + 0.54, to: STEP.profit + 0.66 },
  profitCrimp: { from: STEP.profit + 0.66, to: STEP.profit + 0.74 },
  /** The cursor settles on $20; the sticker lands on the tag. */
  finalMove: { from: STEP.price + 0.08, to: STEP.price + 0.22 },
  sticker: { from: STEP.price + 0.4, to: STEP.price + 0.56 },
} as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const along = (w: { from: number; to: number }, t: number) => clamp01((t - w.from) / (w.to - w.from));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** How long one strip takes to fall (story time). */
export const FALL = 0.07;
/** When strip k (0 = the bottom one) lands. */
export const stripLand = (k: number) => W.strips.from + FALL + ((W.strips.to - W.strips.from - FALL) * k) / (SLAT_COUNT - 1);
/** How many strips have landed by story time t. */
export function landed(t: number) {
  if (t < W.strips.from + FALL) return 0;
  const k = Math.floor(((t - W.strips.from - FALL) * (SLAT_COUNT - 1)) / (W.strips.to - W.strips.from - FALL)) + 1;
  return Math.min(SLAT_COUNT, k);
}

/** Where the cursor stands (dollars) at story time t: parked at $40 until the demand step reads the stack. */
export function cursorPrice(t: number) {
  const { revenuePrice: r, profitPrice: p, finalPrice: f } = TSHIRT;
  if (t < W.demandHome.from) return PRICE_MAX;
  if (t < W.demandSweep.from) return PRICE_MAX * (1 - smooth(along(W.demandHome, t)));
  if (t < W.revenueHome.from) return PRICE_MAX * along(W.demandSweep, t);
  if (t < W.revenueSweep.from) return PRICE_MAX * (1 - smooth(along(W.revenueHome, t)));
  if (t < W.revenuePeak.from) return PRICE_MAX * along(W.revenueSweep, t);
  if (t < W.profitPeak.from) return PRICE_MAX + (r - PRICE_MAX) * smooth(along(W.revenuePeak, t));
  if (t < W.finalMove.from) return r + (p - r) * smooth(along(W.profitPeak, t));
  return p + (f - p) * smooth(along(W.finalMove, t));
}

/** How far along $0 to $40 the demand wire is drawn (0 to 1). */
export const demandDrawn = (t: number) => (t < W.demandSweep.from ? 0 : t >= W.demandSweep.to ? 1 : along(W.demandSweep, t));
/** How far the revenue wire is drawn. */
export const revenueDrawn = (t: number) => (t < W.revenueSweep.from ? 0 : t >= W.revenueSweep.to ? 1 : along(W.revenueSweep, t));
/** The revenue sheet shows from the revenue sweep on. */
export const sheetOn = (t: number) => t >= W.revenueSweep.from;
/** How far the profit wire has sunk from revenue (0) to profit (1). */
export const costTaken = (t: number) => smooth(along(W.cost, t));

/** Answers at or above a whole-dollar price: who would still buy there (slide 15's levels, divided by 19). */
export function stillBuying(price: number, answers: readonly { price: number; count: number }[]) {
  return answers.reduce((n, a) => (a.price >= price ? n + a.count : n), 0);
}

/** The demand curve's value at the cursor, for the sheet's height. */
export const sheetDemand = (t: number) => demandAt(cursorPrice(t));

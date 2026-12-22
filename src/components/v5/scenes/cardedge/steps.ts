import { MC_SPOT } from "@/lib/v5/cardedge";

/** The CardEdge story's steps, by index: the scene schedules everything against these. */
export const STEP = {
  spot: 0,
  outs: 1,
  price: 2,
  exact: 3,
  deal: 4,
  converge: 5,
  call: 6,
} as const;

export const STEP_COUNT = 7;

/** Deals 1 to TEACH are dealt one at a time onto the board; after that they stream out of the shoe and back. */
export const TEACH = 20;
/** Where the first dealing step stops: the interval still straddles break-even here. */
export const FIRST = 100;

/** Story times of the simulation. */
export const DEALS = {
  start: STEP.deal + 0.1,
  teachEnd: STEP.deal + 0.6,
  firstEnd: STEP.deal + 0.88,
  fastStart: STEP.converge + 0.08,
  end: STEP.converge + 0.84,
} as const;

/**
 * Deals dealt by story time t, as a continuous count (deal k is in play while the count runs from k - 1 to k). The
 * first deals come slowly, then faster: 20 one at a time, on to 100, a pause, then on to 2,000, each stretch
 * growing geometrically, so every doubling of the count takes the same stretch of scroll.
 */
export function dealsAt(t: number): number {
  const total = MC_SPOT.deals;
  if (t <= DEALS.start) return 0;
  if (t < DEALS.teachEnd) return TEACH * ((t - DEALS.start) / (DEALS.teachEnd - DEALS.start)) ** 1.3;
  if (t < DEALS.firstEnd) return TEACH * (FIRST / TEACH) ** ((t - DEALS.teachEnd) / (DEALS.firstEnd - DEALS.teachEnd));
  if (t < DEALS.fastStart) return FIRST;
  if (t < DEALS.end) return FIRST * (total / FIRST) ** ((t - DEALS.fastStart) / (DEALS.end - DEALS.fastStart));
  return total;
}

/** Deals that count when the running count is D: a deal counts once both its cards are down (at 0.42 of its turn). */
export const landed = (D: number) => Math.max(0, Math.floor(D + 0.58));

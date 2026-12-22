import { span } from "@/components/v5/story/clock";
import { N } from "./layout";

/** The Malaysia story's steps, by index: the scene schedules its motion against these. */
export const STEP = { saving: 0, investment: 1, gap: 2, gfc: 3, covid: 4, enough: 5 } as const;
export const STEP_COUNT = 6;

type Wave = { from: number; to: number; each: number };

/*
 * Story-time windows. The camera arrives in a step's first fifth and the copy is read about halfway, so each step's
 * motion starts near 0.1 and is done by about 0.75. Reduced motion shows every step at 0.999.
 */
export const W = {
  /** The saving plates rise out of the rail, 2000 first. */
  saving: { from: STEP.saving + 0.08, to: STEP.saving + 0.72, each: 0.16 },
  /** Then the investment plates, in front. */
  investment: { from: STEP.investment + 0.1, to: STEP.investment + 0.7, each: 0.16 },
  /** The yellow sleeves slide down over the saving that investment leaves. */
  gap: { from: STEP.gap + 0.12, to: STEP.gap + 0.72, each: 0.12 },
  /** The tracing-paper bands drop into their slots behind 2009 and 2020. */
  band2009: { from: STEP.gfc + 0.06, to: STEP.gfc + 0.26 },
  band2020: { from: STEP.covid + 0.06, to: STEP.covid + 0.26 },
  /**
   * The plotter draws GDP per capita in three legs (to 2009, to 2021, to 2026) at an even speed; each year's deficit
   * tab drops out of the rail as the pen reaches that year.
   */
  pen: [
    { from: STEP.gfc + 0.2, to: STEP.gfc + 0.72, i0: 0, i1: 9 },
    { from: STEP.covid + 0.2, to: STEP.covid + 0.72, i0: 9, i1: 21 },
    { from: STEP.enough + 0.12, to: STEP.enough + 0.42, i0: 21, i1: N - 1 },
  ],
  tab: 0.07,
} as const;

/** When item i of a wave starts to move. */
export const waveAt = (w: Wave, i: number) => w.from + ((w.to - w.from - w.each) * i) / (N - 1);

/** How far item i of a wave has moved at story time t, 0 to 1 (unshaped). */
export const waveK = (w: Wave, i: number, t: number) => span(t, waveAt(w, i), waveAt(w, i) + w.each);

/** The pen's place at story time t, as a fractional year index (0 is 2000). */
export function penIndex(t: number) {
  for (const leg of W.pen) if (t < leg.to) return leg.i0 + (leg.i1 - leg.i0) * span(t, leg.from, leg.to);
  return N - 1;
}

/** When the pen reaches year index i (the first leg that ends there). */
export function penReaches(i: number) {
  for (const leg of W.pen) if (i <= leg.i1) return leg.from + ((leg.to - leg.from) * (i - leg.i0)) / (leg.i1 - leg.i0);
  return W.pen[W.pen.length - 1].to;
}

/** The first time the plotter moves: before it, no ink is on the tape. */
export const INK_FROM = W.pen[0].from;

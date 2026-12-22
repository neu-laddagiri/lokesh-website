import { MC_BREAK_EVEN, MC_EXACT, pct } from "@/lib/v5/cardedge";
import { DEALS, STEP } from "./steps";

/**
 * Words on the model, as HTML laid over the canvas (crisp at any size, and real text). The scene places each one
 * every frame at its anchor; a label shows while the story is in [from, until), fading in after `from` and out over
 * the 0.16 before `until`, so a label meant to stand at a step's end (reduced motion shows each step at its end)
 * runs to at least 0.16 into the next step. `align` says which way it runs from its anchor; `below` puts it under
 * the anchor instead of over it.
 */
export type ModelLabel = {
  id: string;
  text: string;
  kind: "part" | "count" | "pin" | "mark";
  from: number;
  until: number;
  align?: "start" | "end";
  below?: boolean;
};

export const LABELS: readonly ModelLabel[] = [
  { id: "hand", text: "Your hand", kind: "part", from: 0.34, until: STEP.outs + 0.2, below: true },
  { id: "flop", text: "The flop", kind: "part", from: 0.56, until: STEP.outs + 0.2 },
  { id: "unseen", text: "47 unseen cards", kind: "part", align: "start", below: true, from: STEP.outs + 0.2, until: STEP.outs + 0.56 },
  { id: "outs", text: "9 outs: the unseen hearts", kind: "count", align: "start", below: true, from: STEP.outs + 0.56, until: STEP.price + 0.2 },
  { id: "turn", text: "Turn", kind: "mark", from: STEP.outs + 0.62, until: STEP.price + 0.2 },
  { id: "river", text: "River", kind: "mark", from: STEP.outs + 0.66, until: STEP.price + 0.2 },
  { id: "pot", text: "Pot: $30", kind: "part", from: STEP.price + 0.36, until: STEP.exact + 0.2 },
  { id: "tocall", text: "To call: $10", kind: "part", from: STEP.price + 0.52, until: STEP.exact + 0.2, below: true },
  { id: "breakeven", text: `Break-even ${pct(MC_BREAK_EVEN)}`, kind: "pin", align: "end", from: STEP.price + 0.7, until: STEP.call + 2 },
  // The exact answer: first why (each card misses), then the flag goes in at 35.0%.
  { id: "turnMiss", text: "Turn: 38 of 47 miss", kind: "part", from: STEP.exact + 0.16, until: STEP.exact + 0.56 },
  { id: "riverMiss", text: "River: then 37 of 46 miss", kind: "part", from: STEP.exact + 0.24, until: STEP.exact + 0.56, below: true },
  { id: "exact", text: `Exact ${pct(MC_EXACT)}`, kind: "pin", align: "start", from: STEP.exact + 0.62, until: STEP.call + 2 },
  // Written by the scene: which deal is on the board and whether it made the flush.
  { id: "deal", text: "", kind: "count", from: DEALS.start + 0.03, until: DEALS.teachEnd + 0.05 },
  { id: "interval", text: "95% interval", kind: "part", from: DEALS.start + 0.05, until: STEP.call + 2, below: true },
  { id: "call", text: "Call: $10 in", kind: "count", from: STEP.call + 0.16, until: STEP.call + 2 },
];

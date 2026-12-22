import { REFEREE_STUDY as R, signed } from "@/lib/v5/referee";
import { STEP } from "./steps";

/**
 * Words on the model, as HTML laid over the canvas (crisp at any size, and real text). The scene places each one every
 * frame at its anchor and shows it while the story is in [from, until). A step's words stay until just after the next
 * step begins, so its finished state (what reduced motion shows) carries all of them.
 *
 * A label with a `value` has it rewritten by the scene from the pieces actually on the model. While a stack is still
 * building it counts cards or sheets (always true); a per-match figure shows only once the stack it stands for is
 * complete, so no number in between is ever shown as a result.
 */
export type ModelLabel = {
  id: string;
  text: string;
  value?: string;
  kind: "side" | "count" | "part" | "pin" | "zero";
  /** Above the anchor (default) or below it. */
  place?: "above" | "below";
  from: number;
  until: number;
};

export const LABELS: readonly ModelLabel[] = [
  // The question: one card in each half.
  { id: "away", text: "Away teams", kind: "side", from: STEP.question + 0.36, until: STEP.season + 0.16 },
  { id: "home", text: "Home teams", kind: "side", from: STEP.question + 0.4, until: STEP.season + 0.16 },
  // The season: requests and matches as the sheets land.
  { id: "matches", text: "Matches", value: `0 of ${R.matches}`, kind: "count", from: STEP.season + 0.18, until: STEP.raw + 0.16 },
  { id: "requests", text: "API requests", value: `0 of ${R.requests}`, kind: "part", place: "below", from: STEP.season + 0.16, until: STEP.raw + 0.16 },
  // The raw gap: each column counted from its cards, then its average once complete.
  { id: "awayN", text: "Away teams", value: "0 cards", kind: "count", from: STEP.raw + 0.16, until: STEP.held + 0.32 },
  { id: "homeN", text: "Home teams", value: "0 cards", kind: "count", from: STEP.raw + 0.16, until: STEP.held + 0.32 },
  // Held equal: the gap's stack, and what is held equal.
  { id: "gap", text: "Gap", value: "0 cards", kind: "count", from: STEP.held + 0.16, until: STEP.interval + 0.16 },
  { id: "held", text: "Held equal", value: "nothing", kind: "part", place: "below", from: STEP.held + 0.18, until: STEP.interval + 0.16 },
  // The interval on the rule.
  { id: "zero", text: "0: no difference", kind: "zero", from: STEP.interval + 0.2, until: STEP.answer + 0.16 },
  { id: "est", text: "Estimate", value: signed(R.estimate), kind: "pin", place: "below", from: STEP.interval + 0.3, until: STEP.answer + 0.16 },
  { id: "lo", text: `${R.level}% interval`, value: signed(R.lo), kind: "part", place: "below", from: STEP.interval + 0.62, until: STEP.answer + 0.16 },
  { id: "hi", text: "to", value: signed(R.hi), kind: "part", place: "below", from: STEP.interval + 0.64, until: STEP.answer + 0.16 },
  // The answer, on the wide shot.
  { id: "season", text: "One season", value: `${R.matches} matches`, kind: "part", from: STEP.answer + 0.22, until: STEP.answer + 1.2 },
  { id: "crosses", text: "The interval crosses zero", kind: "zero", from: STEP.answer + 0.26, until: STEP.answer + 1.2 },
];

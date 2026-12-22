import type { ModelLabel } from "@/components/v5/story/model-stage";
import { CURVES } from "./layout";
import { COUNT, MOVES, STEP, STEP_COUNT, SWEEP, TRUTH } from "./steps";

/**
 * Words on the model. A step's words stand to its end (reduced motion shows each step finished) and fade as the
 * camera leaves for the next. The scene writes the running counts and the graph's answer.
 */
export const LABELS: readonly ModelLabel[] = [
  { id: "topics", text: "1 of 9 topics", kind: "count", from: STEP.course + 0.16, until: STEP.logic + 0.25 },
  { id: "same", text: "Same in every row", kind: "pin", from: STEP.logic + TRUTH.lit + 0.02, until: STEP.sets + 0.25 },
  { id: "setA", text: "A: 0", kind: "count", from: STEP.sets + COUNT.a - 0.02, until: STEP.induction + 0.25 },
  { id: "setB", text: "B: 0", kind: "count", from: STEP.sets + COUNT.b - 0.02, until: STEP.induction + 0.25 },
  { id: "both", text: "In both: counted twice", kind: "pin", from: STEP.sets + COUNT.b + 0.2, until: STEP.induction + 0.25 },
  { id: "union", text: "7 in all, not 9", kind: "pin", from: STEP.sets + COUNT.total, until: STEP.induction + 0.25 },
  { id: "base", text: "Base case: 1 falls", kind: "pin", from: STEP.induction + 0.3, until: STEP.graph + 0.25 },
  { id: "inductive", text: "Each one tips the next", kind: "pin", from: STEP.induction + 0.55, until: STEP.graph + 0.25 },
  // The graph's answer, over the pegs: in the graph step, and again on the whole board (not over the growth wires).
  { id: "graph", text: "1 piece, no loop", kind: "count", from: STEP.graph + 0.16, until: STEP.growth + 0.25 },
  { id: "graph2", text: "1 piece, no loop", kind: "count", from: STEP.board + 0.12, until: STEP_COUNT + 2 },
  { id: "n", text: "n = 1", kind: "count", from: SWEEP.from, until: STEP.board + 0.25 },
  ...CURVES.map((c, i): ModelLabel => ({ id: `c-${c.id}`, text: c.label, kind: "part", from: SWEEP.from + 0.06 + i * 0.03, until: STEP.board + 0.25 })),
];

/** When the reader may rewire the bands. */
export const OPEN = STEP.graph + MOVES.open;

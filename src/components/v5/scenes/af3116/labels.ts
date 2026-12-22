import type { ModelLabel } from "@/components/v5/story/model-stage";
import { BREAK_EVEN, EX, fmt } from "@/lib/v5/af3116";
import { CVP_BACK, FIXED_IN, FLAG_UP, OVER_B_IN, OVER_OUT, SALES, STEP, STEP_COUNT, BUDGET_IN, FLEX_OUT, MAKE_IN } from "./steps";

/**
 * Words on the model. A step's words stand to its end (reduced motion shows each step finished) and fade as the
 * camera leaves for the next. The scene writes the running counts and the readings (labelText in the scene).
 */
export const LABELS: readonly ModelLabel[] = [
  { id: "fixed", text: `Fixed costs: ${fmt(EX.fixed)}`, kind: "pin", from: FIXED_IN[1] - 0.02, until: STEP.breakEven + 0.25 },
  { id: "sale", text: `A sale: ${EX.price}`, kind: "part", from: SALES[0].land - 0.02, until: STEP.breakEven + 0.25 },
  { id: "var", text: "Variable costs: 0", kind: "count", from: SALES[0].done - 0.04, until: STEP.relevant + 0.25 },
  { id: "contrib", text: "Contribution: 0", kind: "count", from: SALES[0].done - 0.04, until: STEP.relevant + 0.25 },
  { id: "units", text: "1 unit", kind: "count", from: STEP.breakEven + 0.04, until: STEP.relevant + 0.25 },
  { id: "even", text: `Break-even: ${BREAK_EVEN} units`, kind: "pin", from: FLAG_UP[0], until: STEP.profit + 0.3 },
  { id: "profit", text: "Profit: 400", kind: "pin", from: SALES[SALES.length - 1].done, until: STEP.relevant + 0.25 },
  { id: "make", text: "Make", kind: "part", from: MAKE_IN[1] - 0.02, until: STEP.budget + 0.25 },
  { id: "buy", text: "Buy", kind: "part", from: MAKE_IN[1] - 0.02, until: STEP.budget + 0.25 },
  { id: "rel", text: "", kind: "pin", from: MAKE_IN[1] + 0.04, until: STEP.budget + 0.25 },
  { id: "budget", text: `Budget for ${EX.planned} units`, kind: "part", from: BUDGET_IN[1] - 0.02, until: STEP.carried + 0.25 },
  { id: "actual", text: `Spent on ${EX.sold} units`, kind: "part", from: BUDGET_IN[1] - 0.02, until: STEP.carried + 0.25 },
  { id: "flex", text: "", kind: "pin", from: BUDGET_IN[1] + 0.04, until: STEP.carried + 0.25 },
  { id: "units2", text: `${EX.sold} units`, kind: "count", from: CVP_BACK[1], until: STEP_COUNT + 2 },
  { id: "result", text: "Profit: 400", kind: "pin", from: CVP_BACK[1] + 0.02, until: STEP_COUNT + 2 },
];

/** The relevant-cost reading at t: buying looks cheaper, then making saves 400, then the same without the overhead. */
export function relText(t: number) {
  if (t < OVER_B_IN[1]) return `Buying looks ${fmt(EX.make + EX.overhead - EX.buy)} cheaper`;
  if (t < OVER_OUT[1]) return `Making saves ${fmt(EX.buy - EX.make)}`;
  return `Without the overhead: still ${fmt(EX.buy - EX.make)}`;
}

/** The budget reading at t: under the plan, then over the flexed budget. */
export function flexText(t: number) {
  if (t < FLEX_OUT[1]) return `${fmt(EX.budget - EX.actual)} under the plan`;
  return `${fmt(EX.actual - (EX.budget / EX.planned) * EX.sold)} over: unfavorable`;
}

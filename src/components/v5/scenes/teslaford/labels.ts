import type { ModelLabel } from "@/components/v5/story/model-stage";
import { STEP } from "./steps";

/** Words on the model. The scene writes the ratio's name and the two figures into "ratio", "tesla" and "ford". */
export const LABELS: readonly ModelLabel[] = [
  { id: "tsla10k", text: "Tesla, 10-K", kind: "part", from: STEP.filings + 0.25, until: STEP.statements + 0.3 },
  { id: "f10k", text: "Ford, 10-K", kind: "part", from: STEP.filings + 0.3, until: STEP.statements + 0.3 },
  { id: "income", text: "Income statement", kind: "part", from: STEP.statements + 0.42, until: STEP.linked + 0.3 },
  { id: "balance", text: "Balance sheet", kind: "part", from: STEP.statements + 0.6, until: STEP.linked + 0.3 },
  { id: "cash", text: "Cash flow", kind: "part", from: STEP.statements + 0.76, until: STEP.linked + 0.3 },
  // Each stays whole to the end of its step (the finished state reduced motion shows), then fades as the next begins.
  { id: "ni", text: "Net income, 7,153", kind: "pin", from: STEP.linked + 0.3, until: STEP.profit + 0.32 },
  { id: "eq", text: "Equity, 62,634 to 72,913", kind: "part", from: STEP.linked + 0.45, until: STEP.profit + 0.32 },
  { id: "cfo", text: "Cash from operations, 14,923", kind: "part", from: STEP.linked + 0.55, until: STEP.profit + 0.32 },
  { id: "ratio", text: "Return on equity", kind: "pin", from: STEP.profit + 0.1, until: STEP.report + 0.32 },
  { id: "tesla", text: "Tesla", kind: "count", from: STEP.profit + 0.12, until: STEP.report + 0.32 },
  { id: "ford", text: "Ford", kind: "count", from: STEP.profit + 0.12, until: STEP.report + 0.32 },
  { id: "report", text: "Final report, 11 pages", kind: "part", from: STEP.report + 0.45, until: STEP.report + 1.4 },
];

import { STEP } from "./steps";

/**
 * Words on the board, as HTML laid over the canvas. The scene places each at its anchor every frame; a label shows
 * while the story is in [from, until).
 */
export type BoardLabel = {
  id: string;
  text: string;
  kind: "pin" | "part" | "count";
  from: number;
  until: number;
};

export const LABELS: readonly BoardLabel[] = [
  { id: "lowest", text: "Lowest: $82.76M", kind: "part", from: STEP.spending + 0.6, until: STEP.flat + 0.22 },
  { id: "outlier", text: "Tennessee, 2024: $285.36M, 2nd", kind: "pin", from: STEP.spending + 0.62, until: STEP.fit + 0.22 },
  { id: "bulk", text: "Most spent $120M to $190M", kind: "part", from: STEP.spending + 0.72, until: STEP.flat + 0.22 },
  { id: "mean", text: "The averages: $161.20M, 7.5th", kind: "part", from: STEP.flat + 0.35, until: STEP.fit + 0.5 },
  { id: "perPlace", text: "$34.6M per predicted place", kind: "part", from: STEP.fit + 0.62, until: STEP.miss + 0.22 },
  { id: "band", text: "Give or take 3.91 places", kind: "count", from: STEP.miss + 0.48, until: STEP.share + 0.22 },
];

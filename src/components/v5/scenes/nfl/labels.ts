import type { ModelLabel } from "@/components/v5/story/model-stage";
import { STEP } from "./steps";

export const LABELS: readonly ModelLabel[] = [
  { id: "seasons", text: "2013 to 2022, a binder a season", kind: "part", from: STEP.question + 0.55, until: STEP.merge + 0.3 },
  // The scene writes the running count into this one.
  { id: "games", text: "0 games", kind: "count", from: STEP.merge + 0.12, until: STEP.build + 1.2 },
  { id: "r", text: "About 0.13, at the midway check", kind: "pin", from: STEP.midway + 0.5, until: STEP.build + 1.2 },
];

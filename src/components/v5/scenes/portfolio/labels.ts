import type { ModelLabel } from "@/components/v5/story/model-stage";
import { STEP } from "./steps";

export const LABELS: readonly ModelLabel[] = [
  { id: "link", text: "lokeshaddagiri.com", kind: "count", from: STEP.link + 0.45, until: STEP.documents + 0.35 },
  // The scene writes the running count into this one.
  { id: "count", text: "0 documents", kind: "count", from: STEP.documents + 0.1, until: STEP.source + 0.25 },
  { id: "source", text: "Every count, written once", kind: "pin", from: STEP.source + 0.5, until: STEP.built + 1.2 },
];

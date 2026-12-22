import { STEP } from "./steps";

/** Words on the model, as HTML over the canvas; each shows while the story is in [from, until). */
export type IgwLabel = { id: string; text: string; kind: "part" | "count" | "pin"; from: number; until: number };

export const LABELS: readonly IgwLabel[] = [
  // The scene writes the running count into this one.
  { id: "files", text: "0 files", kind: "count", from: STEP.export + 0.12, until: STEP.box + 0.3 },
  { id: "json", text: "232 JSON files read", kind: "count", from: STEP.read + 0.12, until: STEP.read + 1.2 },
  { id: "stays", text: "Stays here: the ZIP, media and full message history", kind: "pin", from: STEP.stays + 0.2, until: STEP.stays + 1.2 },
  { id: "leaves", text: "Only the parsed analysis", kind: "count", from: STEP.optin + 0.62, until: STEP.optin + 1.2 },
  { id: "blocked", text: "Blocked while you share your screen", kind: "pin", from: STEP.present + 0.45, until: STEP.present + 1.2 },
];

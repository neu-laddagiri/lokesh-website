import type { ModelLabel } from "@/components/v5/story/model-stage";
import { STEP } from "./steps";

/** The words on the model: what each part is called, where it is pinned, and when it shows. */
export const LABELS: readonly ModelLabel[] = [
  { id: "long", text: "17 columns, 69.5 m", kind: "part", from: 0.34, until: STEP.build + 0.2 },
  { id: "wide", text: "8 columns, 30.9 m", kind: "part", from: 0.42, until: STEP.build + 0.2 },
  { id: "hall", text: "Walled hall, two rooms", kind: "part", from: 0.56, until: STEP.build + 0.12 },
  { id: "drum", text: "Columns, stacked in drums", kind: "part", from: STEP.build + 0.3, until: STEP.build + 0.72 },
  { id: "beam", text: "Beams", kind: "part", from: STEP.build + 0.56, until: STEP.build + 0.84 },
  { id: "metope", text: "92 carved panels", kind: "part", from: STEP.build + 0.66, until: STEP.blast + 0.24 },
  { id: "roof", text: "Marble roof tiles", kind: "part", from: STEP.build + 0.82, until: STEP.blast + 0.24 },
  { id: "powder", text: "Gunpowder stored inside", kind: "pin", from: STEP.blast + 0.1, until: STEP.blast + 0.46 },
  { id: "south", text: "Six columns down on the south side", kind: "part", from: STEP.blast + 0.68, until: STEP.repair + 0.32 },
  { id: "north", text: "Eight north columns, back in place", kind: "part", from: STEP.repair + 0.72, until: STEP.night + 0.26 },
  { id: "people", text: "People, to scale", kind: "part", from: STEP.evening + 0.5, until: STEP.evening + 1.6 },
  { id: "new", text: "White: new marble", kind: "part", from: STEP.repair + 0.8, until: STEP.night + 0.26 },
];

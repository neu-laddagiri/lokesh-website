import { STEP } from "./steps";

/**
 * Words on the model, as HTML laid over the canvas (crisp at any size, and real text). The scene places each one
 * every frame at its anchor; a label shows while the story is in [from, until).
 */
export type ModelLabel = {
  id: string;
  text: string;
  kind: "place" | "sea" | "range" | "road" | "pin" | "part" | "count";
  from: number;
  until: number;
};

export const LABELS: readonly ModelLabel[] = [
  { id: "pacific", text: "Pacific Ocean", kind: "sea", from: 0, until: STEP.land },
  { id: "andes", text: "Andes", kind: "range", from: 0, until: STEP.land },
  { id: "santiago", text: "Santiago", kind: "place", from: 0, until: STEP.land },
  { id: "valparaiso", text: "Port of Valparaíso", kind: "place", from: 0, until: STEP.land },
  { id: "ruta68", text: "Ruta 68", kind: "road", from: STEP.where, until: STEP.land },
  { id: "warehouse", text: "Warehouse", kind: "pin", from: STEP.where, until: STEP.land },
  { id: "crossdock", text: "Leased cross-dock", kind: "pin", from: STEP.where, until: STEP.land },
  { id: "lot", text: "6 ha lot", kind: "part", from: STEP.land + 0.3, until: STEP.building + 0.1 },
  { id: "footprint", text: "14,500 m² footprint", kind: "part", from: STEP.land + 0.55, until: STEP.building + 0.3 },
  // Counters: the scene writes the running count into these.
  { id: "stalls", text: "0 of 800 stalls", kind: "count", from: STEP.site + 0.1, until: STEP.site + 1 },
  { id: "staff", text: "0 of about 300 staff", kind: "count", from: STEP.people + 0.05, until: STEP.people + 1 },
  { id: "reserve", text: "Reserve for early losses: $15-20M", kind: "part", from: STEP.reserve + 0.15, until: STEP.scale + 0.1 },
  { id: "risk", text: "Capital at risk: $86.4-107.3M", kind: "part", from: STEP.scale + 0.25, until: STEP.next },
  { id: "cash", text: "FY2026 operating cash flow: $15.8B", kind: "part", from: STEP.scale + 0.35, until: STEP.next },
  { id: "pacific2", text: "Pacific Ocean", kind: "sea", from: STEP.next, until: STEP.next + 1 },
  { id: "region", text: "Valparaíso region", kind: "place", from: STEP.next, until: STEP.next + 1 },
  { id: "greater", text: "Greater Santiago", kind: "place", from: STEP.next, until: STEP.next + 1 },
];

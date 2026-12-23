import type { ModelLabel } from "@/components/v5/story/model-stage";
import { RATES } from "@/lib/v5/rates";
import { STEP, STEP_COUNT } from "./steps";

/**
 * Words on the model. A step's words stand to its end (reduced motion shows each step finished) and fade as the camera
 * leaves for the next; a label only shows while its anchor is in that step's shot, so the hike's label has a window
 * per step that frames the fin. The scene writes the running count of filings.
 */
const END = STEP_COUNT + 1;
const HIKE = `${RATES.hikeShort}: the hike`;

export const LABELS: readonly ModelLabel[] = [
  { id: "funds", text: `${RATES.funds} funds: ${RATES.hedge} hedge, ${RATES.pension} pension`, kind: "part", from: STEP.question + 0.5, until: STEP.data + 0.25 },
  { id: "hike", text: HIKE, kind: "pin", from: STEP.question + 0.72, until: STEP.data + 0.25 },
  { id: "filings", text: "0 filings", kind: "count", from: STEP.data + 0.58, until: STEP.bond + 0.25 },
  { id: "tables", text: `${RATES.tables} tables, one stored function`, kind: "part", from: STEP.data + 0.6, until: STEP.bond + 0.25 },
  { id: "yield", text: `${RATES.yieldQuarter}: 2-year yield above the Fed's rate`, kind: "pin", from: STEP.bond + 0.32, until: STEP.derisk + 0.25 },
  { id: "early", text: "About a quarter before the hike", kind: "part", from: STEP.bond + 0.66, until: STEP.derisk + 0.25 },
  { id: "hike2", text: HIKE, kind: "pin", from: STEP.bond + 0.5, until: STEP.derisk + 0.25 },
  { id: "cut", text: `${RATES.cut.count} of ${RATES.cut.of} cut`, kind: "count", from: STEP.derisk + 0.54, until: STEP.hike + 0.25 },
  { id: "net", text: `${RATES.net.count} of ${RATES.net.of}, price moves removed`, kind: "count", from: STEP.derisk + 0.76, until: STEP.hike + 0.25 },
  { id: "hike3", text: HIKE, kind: "pin", from: STEP.hike + 0.2, until: STEP.part + 0.25 },
  { id: "sold", text: `Net sellers: ${RATES.pension} pension, ${RATES.hedge - RATES.hedgeIn.count} hedge`, kind: "part", from: STEP.hike + 0.76, until: STEP.part + 0.25 },
  { id: "in", text: `Moved money in: ${RATES.hedgeIn.count} hedge`, kind: "part", from: STEP.hike + 0.76, until: STEP.part + 0.25 },
  { id: "cut2", text: `${RATES.cut.count} of ${RATES.cut.of} cut before the hike`, kind: "count", from: STEP.part + 0.3, until: END },
  { id: "hike4", text: HIKE, kind: "pin", from: STEP.part + 0.3, until: END },
  { id: "tables2", text: `${RATES.tables} tables, one stored function`, kind: "part", from: STEP.part + 0.46, until: END },
  { id: "rate", text: "The rate data", kind: "part", from: STEP.part + 0.5, until: END },
];

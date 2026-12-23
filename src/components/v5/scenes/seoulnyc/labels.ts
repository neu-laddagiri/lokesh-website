import type { ModelLabel } from "@/components/v5/story/model-stage";
import { STEP } from "./steps";

/**
 * Words on the model. The scene rewrites the two timeline labels as their cursors pass each event, and the street's
 * label once its families have gone. Each label stays whole to the end of its step (the finished state reduced motion
 * shows); the last three stay on the finished model.
 */
export const LABELS: readonly ModelLabel[] = [
  { id: "seoul", text: "Seoul: a lane in Bukchon", kind: "part", from: STEP.question + 0.3, until: STEP.roots + 0.3 },
  { id: "nyc", text: "New York City: a Brooklyn block", kind: "part", from: STEP.question + 0.45, until: STEP.roots + 0.3 },
  { id: "tlSeoul", text: "Seoul", kind: "count", from: STEP.roots + 0.08, until: STEP.norms + 0.3 },
  { id: "tlNyc", text: "New York City", kind: "count", from: STEP.roots + 0.5, until: STEP.norms + 0.3 },
  { id: "coll", text: "Collectivism", kind: "part", from: STEP.norms + 0.12, until: STEP.seoul + 0.3 },
  { id: "power", text: "Power distance", kind: "part", from: STEP.norms + 0.36, until: STEP.seoul + 0.3 },
  { id: "context", text: "Context", kind: "part", from: STEP.norms + 0.58, until: STEP.seoul + 0.3 },
  { id: "street", text: "One street, 30 homes", kind: "count", from: STEP.seoul + 0.12, until: STEP.nyc + 0.3 },
  { id: "visitors", text: "6.4 million visitors in 2023", kind: "pin", from: STEP.seoul + 0.3, until: STEP.nyc + 0.3 },
  { id: "listings", text: "Short-term listings", kind: "part", from: STEP.nyc + 0.24, until: STEP.voice + 0.3 },
  { id: "guests", text: "Visitors in homes", kind: "pin", from: STEP.nyc + 0.3, until: STEP.voice + 0.3 },
  { id: "protest", text: "Bukchon residents, 2018", kind: "pin", from: STEP.voice + 0.58, until: STEP.responses + 0.25 },
  { id: "tenants", text: "Tenants Not Tourists", kind: "part", from: STEP.voice + 0.16, until: STEP.responses + 0.25 },
  { id: "owners", text: "Homeowners who hosted", kind: "part", from: STEP.voice + 0.26, until: STEP.responses + 0.25 },
  { id: "innGuests", text: "Hanok hotel guests exempt", kind: "part", from: STEP.responses + 0.26, until: STEP.responses + 0.8 },
  { id: "curfew", text: "Seoul: curfew, 5 p.m. to 10 a.m.", kind: "pin", from: STEP.responses + 0.14, until: STEP.responses + 1.4 },
  { id: "ll18", text: "New York: listings down over 90%", kind: "count", from: STEP.responses + 0.68, until: STEP.responses + 1.4 },
  { id: "hotel", text: "Hotels", kind: "part", from: STEP.responses + 0.8, until: STEP.responses + 1.4 },
];

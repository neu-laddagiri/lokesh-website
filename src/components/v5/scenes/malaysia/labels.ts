import type { ModelLabel } from "@/components/v5/story/model-stage";
import { CRISES } from "@/lib/v5/malaysia";
import { STEP } from "./steps";

const [GFC, COVID] = CRISES;

/*
 * Words on the model. Every value is a reading of the poster's charts (src/lib/v5/malaysia.ts), rounded and said with
 * "about"; "around 22 to 24%" and the GDP per capita ends are the poster's own words.
 *
 * A label fades out over the 0.25 before its `until`, so a step's labels run to 0.3 into the next step: fully shown
 * when the step finishes (what reduced motion shows), gone as the camera moves on. The last ones stay to the end.
 */
const NEXT = 0.3;

export const LABELS: readonly ModelLabel[] = [
  { id: "s2000", text: "Saving, about 38% of GDP in 2000", kind: "part", from: STEP.saving + 0.26, until: STEP.investment + NEXT },
  { id: "s2026", text: "About 23% by 2026", kind: "part", from: STEP.saving + 0.7, until: STEP.investment + NEXT },
  { id: "inv", text: "Investment, around 22 to 24%", kind: "part", from: STEP.investment + 0.62, until: STEP.gap + NEXT },
  { id: "peak", text: "Lent abroad in 2008: about 16% of GDP", kind: "count", from: STEP.gap + 0.4, until: STEP.gfc + NEXT },
  { id: "narrow", text: "About 2% by 2026", kind: "count", from: STEP.gap + 0.76, until: STEP.gfc + NEXT },
  { id: "gfc", text: `${GFC.year}: ${GFC.name}`, kind: "pin", from: STEP.gfc + 0.24, until: STEP.enough + 1.4 },
  { id: "i2009", text: "Investment, about 18%", kind: "part", from: STEP.gfc + 0.32, until: STEP.covid + NEXT },
  { id: "d2009", text: "Deficit, about 6% of GDP", kind: "part", from: STEP.gfc + 0.76, until: STEP.covid + NEXT },
  { id: "covid", text: `${COVID.year}: ${COVID.name}`, kind: "pin", from: STEP.covid + 0.24, until: STEP.enough + 1.4 },
  { id: "i2020", text: "Investment, just under 20%", kind: "part", from: STEP.covid + 0.32, until: STEP.enough + NEXT },
  { id: "d2021", text: "Deficit, about 6% in 2021", kind: "part", from: STEP.covid + 0.76, until: STEP.enough + NEXT },
  { id: "g2000", text: "GDP per capita, about $18,000", kind: "part", from: STEP.enough + 0.32, until: STEP.enough + 1.4 },
  { id: "g2026", text: "About $38,000 by 2026", kind: "part", from: STEP.enough + 0.46, until: STEP.enough + 1.4 },
];

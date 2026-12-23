import type { ModelLabel } from "@/components/v5/story/model-stage";
import { SITES } from "@/lib/v5/engw";
import { CENTRE, anchorOf, overFlag } from "./layout";
import { FLAG_AT, LEG_AT, STEP, STEP_COUNT } from "./steps";

type V3 = readonly [number, number, number];

/*
 * Words on the model, in plain type. Each site is named three times: on the overview, as its flag goes in; on the
 * tour, only the two sites the step visits (a close shot leaves the others off the stage); and at the end, all six.
 * Each step's words stay until just after the next step begins, so its finished state (what reduced motion shows)
 * carries them. The last step's stay to the end (the finished model on the course page shows them). engw.css places
 * the two Gardens' words apart: their flags stand 1.6 cm from each other.
 */
const END = STEP_COUNT + 0.5;

/** Where the thread reaches each site, as story time: slide 1 is where it starts. */
const ARRIVE = [LEG_AT[0][0], ...LEG_AT.map(([, b]) => b)];

/** The tour step that visits each site. */
const TOUR_STEP = [STEP.first, STEP.first, STEP.gardens, STEP.gardens, STEP.last, STEP.last];

export const LABELS: readonly ModelLabel[] = [
  { id: "boston", text: "Boston", kind: "part", from: STEP.project + 0.45, until: STEP.course + 0.22 },
  ...SITES.map((s, k): ModelLabel => ({ id: s.id, text: s.label, kind: "pin", from: FLAG_AT[k] + 0.1, until: STEP.first + 0.2 })),
  ...SITES.map(
    (s, k): ModelLabel => ({
      id: `${s.id}-tour`,
      text: s.label,
      kind: "pin",
      from: Math.max(TOUR_STEP[k] + 0.26, ARRIVE[k] - 0.06),
      until: TOUR_STEP[k] + 1.2,
    }),
  ),
  ...SITES.map((s, k): ModelLabel => ({ id: `${s.id}-end`, text: s.label, kind: "pin", from: STEP.learned + 0.3 + k * 0.03, until: END })),
];

/**
 * Where each word stands on the model: over its flag, except on the overviews, where the Huntington Avenue Grounds'
 * flag stands just below Matthews Arena's on the screen: its words hang under its foot instead, and Matthews Arena's
 * sit to the right of its flag (engw.css).
 */
const footOf = (id: string): V3 => {
  const [x, y, z] = anchorOf(id);
  return [x, y + 0.2, z];
};
const UNDER = new Set(["grounds", "grounds-end"]);

export const LABEL_AT: ReadonlyMap<string, V3> = new Map<string, V3>([
  ["boston", [CENTRE[0], CENTRE[1] + 0.6, CENTRE[2]]],
  ...SITES.flatMap((s) =>
    [`${s.id}`, `${s.id}-tour`, `${s.id}-end`].map((id): [string, V3] => [id, UNDER.has(id) ? footOf(s.id) : overFlag(s.id)]),
  ),
]);

import type { ModelLabel } from "@/components/v5/story/model-stage";
import { placeName } from "@/lib/v5/honors";
import { anchorOf, overPin } from "./layout";
import { PIN_AT, STEP, STEP_COUNT } from "./steps";

type V3 = readonly [number, number, number];

/*
 * Words on the model, in plain type. His places wear the yellow of the count labels, like their pins; organizations are
 * ink, like the dark text on a map; places on the land itself are plain. Each step's words stay until just after the
 * next step begins, so its finished state (what reduced motion shows) carries all of them. The last step's stay to the
 * end (the finished model on the course page shows them). honors.css places a few beside or under their pins.
 */
const word = (id: string, kind: ModelLabel["kind"], from: number, until: number, text = placeName(id)): ModelLabel => ({
  id,
  text,
  kind,
  from,
  until,
});

const END = STEP_COUNT + 0.5;

export const LABELS: readonly ModelLabel[] = [
  word("massachusetts", "part", STEP.project + 0.34, STEP.me + 0.18, "Massachusetts"),
  // Who I am.
  word("weymouth", "count", PIN_AT.weymouth + 0.1, STEP.orgs + 0.18),
  word("milford", "count", PIN_AT.milford + 0.1, STEP.orgs + 0.18),
  // Gives way to the hospital's name, a centimetre west, when the strings arrive.
  word("northeastern", "count", PIN_AT.northeastern + 0.1, PIN_AT.bch + 0.12),
  word("boston", "part", PIN_AT.northeastern + 0.16, STEP.issue + 0.3),
  // The issue: the hospital the strings run to.
  word("bch", "pin", PIN_AT.bch + 0.1, STEP.beyond + 0.18),
  // Organizations creating change.
  word("dwl", "pin", PIN_AT.dwl + 0.1, STEP.beyond + 0.18),
  word("mym", "pin", PIN_AT.mym + 0.1, STEP.beyond + 0.18),
  word("home", "pin", PIN_AT.home + 0.1, STEP.beyond + 0.18),
  // And beyond.
  word("jed", "pin", PIN_AT.jed + 0.1, STEP.next + 0.18),
  word("ctl", "pin", PIN_AT.ctl + 0.1, STEP.next + 0.18),
  word("beyond", "part", PIN_AT.jed + 0.04, STEP.next + 0.18, "Beyond Massachusetts"),
  // What's next: where he hopes to contribute, and his hometowns.
  word("weymouth-end", "count", STEP.next + 0.3, END, placeName("weymouth")),
  word("milford-end", "count", STEP.next + 0.32, END, placeName("milford")),
  word("dwl-end", "pin", STEP.next + 0.34, END, placeName("dwl")),
  word("jed-end", "pin", STEP.next + 0.36, END, placeName("jed")),
  word("ctl-end", "pin", STEP.next + 0.38, END, placeName("ctl")),
];

const up = (id: string, lift: number): V3 => {
  const [x, y, z] = anchorOf(id);
  return [x, y + lift, z];
};

/** Where each word stands on the model. */
export const LABEL_AT: ReadonlyMap<string, V3> = new Map<string, V3>([
  ["massachusetts", up("massachusetts", 0.4)],
  ["weymouth", overPin("weymouth")],
  ["milford", overPin("milford")],
  ["northeastern", overPin("northeastern", -0.6)],
  ["boston", up("boston", 0.5)],
  ["bch", overPin("bch")],
  ["dwl", overPin("dwl", -0.6)],
  ["mym", overPin("mym", -0.4)],
  ["home", overPin("home")],
  ["jed", overPin("jed", -0.4)],
  ["ctl", overPin("ctl", -0.4)],
  ["beyond", (() => {
    const [x, y, z] = anchorOf("beyond");
    return [x, y, z + 0.9] as V3;
  })()],
  ["weymouth-end", overPin("weymouth")],
  ["milford-end", overPin("milford")],
  ["dwl-end", overPin("dwl", -0.6)],
  ["jed-end", overPin("jed", -0.4)],
  ["ctl-end", overPin("ctl", -0.4)],
]);

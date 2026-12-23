import type { ModelLabel } from "@/components/v5/story/model-stage";
import { SIZING, millions } from "@/lib/v5/spotifymatch";
import { STEP, STEP_COUNT, W, risen } from "./steps";

/*
 * Words on the model (HTML over the canvas). A step's words stay until just after the next step begins, so its
 * finished state (what reduced motion shows) carries them; the overlap, the two crates' counts and the toggle stay to
 * the end. The scene rewrites the crates' counts as the sleeves move (see labelText).
 */
const END = STEP_COUNT + 1;

const pct = (share: number) => `${Math.round(share * 100)}%`;

export const LABELS: readonly ModelLabel[] = [
  { id: "talk", text: "The talk: a track per section", kind: "part", from: W.press.to, until: STEP.match + 0.16 },
  { id: "you", text: "Your listening history", kind: "part", from: W.slideA.to - 0.06, until: STEP.song + 0.2 },
  { id: "them", text: "Theirs", kind: "part", from: W.slideB.to - 0.06, until: STEP.song + 0.2 },
  { id: "score", text: "Shared taste: the match score", kind: "count", from: W.lens.to - 0.06, until: END },
  { id: "song", text: "A song first", kind: "pin", from: W.singleFly.to - 0.02, until: STEP.money + 0.16 },
  // Gone before the last wide shot: the record's own print names it, and the toggle's words need the room there.
  { id: "blend", text: "Blend: a shared playlist", kind: "part", from: W.blendDrop.to, until: STEP.money + 0.3 },
  { id: "premium", text: `Premium: ${millions(SIZING.premium)} subscribers`, kind: "count", from: W.crates.to - 0.06, until: END },
  { id: "free", text: `Free: ${millions(SIZING.free)} users`, kind: "count", from: W.crates.to - 0.06, until: END },
  { id: "toggle", text: "One toggle, opt-in only", kind: "pin", from: W.flip.to - 0.02, until: END },
];

/** The crates' running counts: the deck's sizing, a sleeve at a time. */
export function labelText(id: string, t: number): string | null {
  if (id === "premium") {
    if (t >= W.matchOut.from + 0.04) return `${pct(SIZING.optInShare)}: ${millions(SIZING.matchUsers)} Match users`;
    if (t >= W.rise.to) return `${pct(SIZING.eligibleShare)}: ${millions(SIZING.eligible)} single, 18 to 34`;
    if (t >= W.rise.from) return `${risen(t)} of 100: single, 18 to 34`;
    return `Premium: ${millions(SIZING.premium)} subscribers`;
  }
  if (id === "free") {
    if (t >= W.upgrade.from + 0.06) return `${pct(SIZING.upgradeShare)} upgrade: ${millions(SIZING.upgrades)}`;
    return `Free: ${millions(SIZING.free)} users`;
  }
  return null;
}

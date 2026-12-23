import type { ModelLabel } from "@/components/v5/story/model-stage";
import { VIBE, n } from "@/lib/v5/vibecheck";
import { STEP, STEP_COUNT, W, loaded, pinsIn } from "./steps";

/*
 * Words on the model (HTML over the canvas). A step's words stay until just after the next step begins, so its
 * finished state (what reduced motion shows) carries them. The last step names the layers again, for the course
 * page's finished model. The scene rewrites the two running counts.
 */
const END = STEP_COUNT + 1;

export const LABELS: readonly ModelLabel[] = [
  { id: "front", text: `${VIBE.stack.front} front end`, kind: "part", from: STEP.pages + 0.34, until: STEP.backend + 0.24 },
  { id: "back", text: `${VIBE.stack.back} back end`, kind: "part", from: W.mid.to - 0.02, until: STEP.data + 0.22 },
  { id: "cache", text: "Cache", kind: "part", from: W.mid.to, until: STEP.data + 0.22 },
  { id: "empty", text: `${VIBE.stack.db}, not loaded`, kind: "part", from: W.cabinet.to - 0.02, until: STEP.data + 0.3 },
  { id: "e503", text: `${VIBE.errors.loaded.code}: database not loaded`, kind: "pin", from: 1.83, until: STEP.data + 0.16 },
  { id: "clean", text: "Cleaning code from prototype 1", kind: "part", from: W.cartridge.to - 0.02, until: STEP.request + 0.22 },
  // The scene writes the running count into this one.
  { id: "genres", text: `0 of ${VIBE.genres} genres`, kind: "count", from: W.fill.from + 0.02, until: STEP.request + 0.22 },
  { id: "first", text: `First ask: ${VIBE.stack.db}`, kind: "pin", from: 3.3, until: 3.92 },
  { id: "again", text: "Again: from the cache", kind: "pin", from: 3.78, until: STEP.errors + 0.24 },
  { id: "e422", text: `${VIBE.errors.input.code}: bad input`, kind: "pin", from: 4.26, until: STEP.mine + 0.22 },
  { id: "e404", text: `${VIBE.errors.genre.code}: unknown genre`, kind: "pin", from: 4.64, until: STEP.mine + 0.22 },
  { id: "ranges", text: `${VIBE.ranges} ranges of one audio trait`, kind: "part", from: W.slider.to, until: STEP.mine + 0.62 },
  { id: "explorer", text: VIBE.pages[2], kind: "pin", from: STEP.mine + 0.56, until: STEP.tests + 0.24 },
  { id: "genresPort", text: "Genres endpoint", kind: "pin", from: STEP.mine + 0.74, until: STEP.tests + 0.24 },
  // The scene writes the running count into this one.
  { id: "tests", text: `0 test functions`, kind: "count", from: W.pins.from + 0.02, until: END },
  { id: "endpoints", text: `${VIBE.endpoints} API endpoints`, kind: "count", from: W.ports.to - 0.04, until: END },
  { id: "front2", text: `${VIBE.stack.front} front end`, kind: "part", from: STEP.tests + 0.3, until: END },
  { id: "db2", text: `${VIBE.stack.db}: ${VIBE.genres} genres`, kind: "part", from: STEP.tests + 0.3, until: END },
];

/** The two running counts: drawers loaded, and pins in. */
export function labelText(id: string, t: number): string | null {
  if (id === "genres") {
    const k = loaded(t);
    return k >= VIBE.genres ? `${VIBE.genres} genres` : `${k} of ${VIBE.genres} genres`;
  }
  if (id === "tests") {
    const k = pinsIn(t);
    return `${n(k)} test function${k === 1 ? "" : "s"}`;
  }
  return null;
}

import type { ModelLabel } from "@/components/v5/story/model-stage";
import { CS1210, OFFER, SEARCH } from "@/lib/v5/cs1210";
import { CLIPS, COURSE, LETTER, OFFER_STEP, RESUME, STEP, STEP_COUNT, VERISK } from "./steps";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const accepted = OFFER.timeline[OFFER.timeline.length - 1];

/**
 * Words on the model. A step's words stand to its end (reduced motion shows each step finished) and fade as the camera
 * leaves for the next. The scene writes the running counts (labelText in the scene).
 */
export const LABELS: readonly ModelLabel[] = [
  { id: "topics", text: plural(CS1210.topics.length, "topic", "topics"), kind: "count", from: COURSE.type[0] + 0.1, until: STEP.resume + 0.25 },
  { id: "page", text: "One page", kind: "part", from: RESUME.print[1] - 0.04, until: STEP.letter + 0.25 },
  { id: "review", text: "Revised after a TA review", kind: "pin", from: RESUME.revise[1] - 0.02, until: STEP.letter + 0.25 },
  { id: "words", text: `About ${CS1210.letter.draft} words`, kind: "count", from: LETTER.fall[1] - 0.02, until: STEP.search + 0.25 },
  { id: "fit", text: "One page", kind: "pin", from: LETTER.away[1] - 0.04, until: STEP.search + 0.25 },
  { id: "apps", text: plural(SEARCH.applications, "application", "applications"), kind: "count", from: STEP.search + 0.1, until: STEP.invites + 0.25 },
  { id: "invites", text: plural(SEARCH.invites, "interview invite", "interview invites"), kind: "count", from: CLIPS.from + 0.02, until: STEP.verisk + 0.25 },
  { id: "days", text: `${SEARCH.daysToOffer} days from application to offer`, kind: "pin", from: VERISK.type[1] - 0.06, until: STEP.offer + 0.25 },
  // The file as the story leaves it (and on the course page's finished model).
  { id: "sumApps", text: plural(SEARCH.applications, "application", "applications"), kind: "count", from: OFFER_STEP.close[1], until: STEP_COUNT + 1 },
  { id: "sumInvites", text: plural(SEARCH.invites, "interview invite", "interview invites"), kind: "part", from: OFFER_STEP.close[1] + 0.03, until: STEP_COUNT + 1 },
  { id: "sumOffer", text: `${accepted.label} ${accepted.date}`, kind: "pin", from: OFFER_STEP.stand[1] + 0.04, until: STEP_COUNT + 1 },
];

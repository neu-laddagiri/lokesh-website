import type { ModelLabel } from "@/components/v5/story/model-stage";
import { CS1200 } from "@/lib/v5/cs1200";
import { STEP, STEP_COUNT } from "./steps";

const WEEKS = CS1200.weeks.length;
const DROPS = CS1200.droplets.length;
const CAMPUS = CS1200.commitments.length;

/** The words pinned to the model. The week and droplet names that ride with the moving beads are the scene's own. */
export const LABELS: readonly ModelLabel[] = [
  // The scene writes the running count into this one as the pins go in.
  { id: "campus", text: `${CAMPUS} campus commitments`, kind: "count", from: STEP.campus + 0.38, until: STEP.campus + 1.18 },
  { id: "resume", text: "A resume file, on a separate branch", kind: "part", from: STEP.branch + 0.62, until: STEP.merge + 0.38 },
  // Once the bead has ridden through the joint it names.
  { id: "merged", text: "One pull request, merged", kind: "pin", from: STEP.merge + 0.84, until: STEP.count + 0.45 },
  // The count, as the story ends (and on the course page's finished model).
  { id: "sumWeeks", text: `${WEEKS} weeks`, kind: "count", from: STEP.count + 0.25, until: STEP_COUNT + 1 },
  { id: "sumCampus", text: `${CAMPUS} campus commitments`, kind: "count", from: STEP.count + 0.3, until: STEP_COUNT + 1 },
  { id: "sumDrops", text: `${DROPS} droplets`, kind: "count", from: STEP.count + 0.35, until: STEP_COUNT + 1 },
  { id: "sumPr", text: `${CS1200.pullRequests} pull request`, kind: "pin", from: STEP.count + 0.4, until: STEP_COUNT + 1 },
];

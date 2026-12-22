import { honr1102 } from "@/lib/courses/honr1102";

/**
 * HONR 1102's Interactive Honors StoryMap (Honors Discovery, Fall 2025, solo work): the facts its v5 map table and
 * scroll story are built from. Values the course page already states are read from its own data, never retyped.
 *
 * Sources:
 * - src/lib/courses/honr1102.ts, `featured`: the project's title and headline; the situation (three movements: the
 *   Honors student biography; the issue, "who is affected and why geography matters when access is uneven"; the
 *   organizations creating change, "from Boston Children's Hospital and the Digital Wellness Lab to JED, Crisis Text
 *   Line, and community programs across Massachusetts", "a challenge no single institution can solve alone"); the
 *   three facets. `reflection`: the places ("Weymouth, Milford, Boston, and Northeastern"), "my hometowns", where he
 *   hopes to contribute next, and the questions he still carries. `embeds`: the Knight Lab StoryMap.
 * - public/documents/honr1102-reflection-essay.pdf (dated 11/28/2025; read with PyMuPDF):
 *   p.1: the organizations he mapped: "Boston Children's Hospital's Behavioral Health Department, The Home for Little
 *   Wanderers, the Digital Wellness Lab, JED, and Crisis Text Line", "located across Massachusetts and beyond"; what
 *   four of them do (ORGS below); "digital access" is more than a phone or Wi-Fi (CONDITIONS); every organization
 *   combined several fields (FIELDS); the slides on Weymouth and Milford, his hometowns.
 *   p.2: the barriers (BARRIERS); teens "who don't have control over where they live or how easy it is to get to a
 *   clinic"; his major, Data Science and Business Administration; the Digital Wellness Lab's work (evaluating digital
 *   tools, helping schools choose what works); JED and Minding Your Mind "combine research, storytelling, policy, and
 *   student engagement".
 *   p.4: references: Boston Children's Hospital, Behavioral Health Department; the Digital Wellness Lab, at Boston
 *   Children's Hospital; The Home for Little Wanderers, Southeast Campus Programs; Minding Your Mind, Greater Boston
 *   Programs; The JED Foundation; Crisis Text Line.
 * - Pin positions: the StoryMap's own slide locations (the embed listed in honr1102.ts) for Weymouth, Milford and the
 *   organizations; Northeastern is its Boston campus, not a building; Boston is the city's centre. The StoryMap puts
 *   the Digital Wellness Lab at Boston Children's Hospital (the same point), so its pin stands beside the hospital's.
 *   JED and Crisis Text Line are pinned outside Massachusetts on the StoryMap: here they sit on the frame, beyond the
 *   map, and no place outside Massachusetts is named. tools/blender/v5/build_honors.py reads every lon and lat below.
 *
 * Framing: the organizations are mapped as organizations creating change. Nothing here may suggest any of them took
 * part in or endorsed the project. Only the places the course page names and the organizations the essay names
 * appear; the StoryMap's other, personal slides do not.
 */

export type PlaceKind = "mine" | "org" | "city";

export type Place = {
  id: string;
  /** In plain type, as the course page or the essay writes it. */
  name: string;
  kind: PlaceKind;
  lon: number;
  lat: number;
};

/** On the map, in the order the StoryMap visits them. */
export const PLACES: readonly Place[] = [
  { id: "weymouth", name: "Weymouth", kind: "mine", lon: -70.938943, lat: 42.22234 },
  { id: "milford", name: "Milford", kind: "mine", lon: -71.519334, lat: 42.141498 },
  { id: "northeastern", name: "Northeastern", kind: "mine", lon: -71.0892, lat: 42.3398 },
  { id: "boston", name: "Boston", kind: "city", lon: -71.0589, lat: 42.3601 },
  { id: "bch", name: "Boston Children\u2019s Hospital", kind: "org", lon: -71.105236, lat: 42.337495 },
  { id: "home", name: "The Home for Little Wanderers", kind: "org", lon: -70.585279, lat: 41.855302 },
  { id: "mym", name: "Minding Your Mind", kind: "org", lon: -71.20968, lat: 42.350187 },
  { id: "dwl", name: "Digital Wellness Lab", kind: "org", lon: -71.105236, lat: 42.337495 },
];

/** Beyond Massachusetts: on the frame, not the map. */
export const BEYOND = [
  { id: "jed", name: "JED" },
  { id: "ctl", name: "Crisis Text Line" },
] as const;

export const placeName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? BEYOND.find((b) => b.id === id)?.name ?? id;

/** What four of the organizations do, in the essay's words (p.1 and p.2). */
export const ORGS = {
  bch: "clinicians work alongside digital-health researchers and developers to study which online tools actually benefit teens",
  dwl: "evaluates digital tools and communicates research findings in ways that help schools choose what works",
  home: "integrates therapeutic residential care with virtual monitoring programs",
  jed: "works with schools to build crisis-response strategies based on data",
  ctl: "trains volunteers while also running large-scale analytics to identify national trends in student distress",
  mym: "combines research, storytelling, policy, and student engagement",
} as const;

/** The barriers he saw growing up in his hometowns (essay p.2). */
export const BARRIERS = [
  "no consistent transportation",
  "waits of months for appointments",
  "not knowing digital resources existed",
] as const;

/** What digital access depends on, beyond a phone or Wi-Fi (essay p.1). */
export const CONDITIONS = ["schools", "counselors", "parents", "organizations"] as const;

/** The fields every organization combined (essay p.1: "and sometimes even policy and law"). */
export const FIELDS = ["psychology", "design", "data science", "social work", "public health", "education"] as const;

/** The course page's own words. */
export const STORYMAP = {
  title: honr1102.featured.title,
  headline: honr1102.featured.headline,
  movements: honr1102.featured.facets.map((f) => f.title),
} as const;

// The names the course page itself uses must still be there: if its words change, this file needs a look.
const COURSE_TEXT = [...honr1102.featured.situation, ...honr1102.reflection.paragraphs].join(" ");
for (const name of ["Weymouth", "Milford", "Boston", "Northeastern", "Digital Wellness Lab", "JED", "Crisis Text Line"]) {
  if (!COURSE_TEXT.includes(name)) throw new Error(`HONR 1102 no longer names ${name}: check src/lib/v5/honors.ts`);
}
if (STORYMAP.movements.length !== 3) throw new Error("HONR 1102: the StoryMap should have three movements");

import { engw1111 } from "@/lib/courses/engw1111";

/**
 * ENGW 1111's "More Than a Game" StoryMap (First-Year Writing, Spring 2026, solo work): the facts its v5 city model
 * and scroll story are built from. Values the course page already states are read from its data, never retyped.
 *
 * Sources:
 * - src/lib/courses/engw1111.ts (the course page): the project's title, badge ("Knight Lab StoryMap") and headline
 *   ("Boston, mapped through its sports venues."); the situation: "six sites: Fenway Park, TD Garden, Matthews Arena,
 *   the Huntington Avenue Grounds, the Boston Marathon finish line, and Boston Garden" (checked below), which "explores
 *   how these places have shaped Boston's identity, neighborhoods, history, and culture" and "combines research,
 *   writing, geography, historical analysis, and multimedia storytelling"; the About's "mid-course Knight Lab StoryMap
 *   project"; the reflection's heading ("Communication as a technical skill.") and its words: "organize a long-form
 *   narrative across slides, maps, and media, deciding what readers see first, how geography anchors each argument,
 *   and how visual storytelling keeps complex ideas accessible", and "balancing credibility, concision, and multimedia
 *   design, skills I now carry into data reports, project documentation, and this portfolio". `embeds`: the StoryMap.
 * - src/lib/teams.ts: no team for engw1111, so solo work. src/lib/course-projects.ts: the project page,
 *   /projects/more-than-a-game.
 * - public/documents/engw1111-syllabus.pdf (instructor-authored; pdftotext -layout), course structure only. Module Two
 *   is "Psychogeography": "stories in the landscape", "Reading the City as a Story", the readings "The Palimpsest in
 *   Urbanism" and "Boston: A Palimpsest of the Old and New", and "De Certeau: Maps vs. Tours". The Story Map's
 *   schedule sits inside that module: "Submit Story Map photos and list of sites", "Work on Story Map Introduction",
 *   "Peer Review Story Map Drafts", "Present Story Maps"; Module Three follows.
 * - Where each site is, and their order: the StoryMap's own slides (the embed listed in engw1111.ts). Its slides 1 to
 *   6 are the six sites, in the order of SITES below, and every slide draws the line to the next. Its slide 7, a place
 *   the course page does not name, is left out: the page names six sites. Names are the course page's, not the
 *   slides' headlines. tools/blender/v5/build_engw.py reads every lon and lat below. One flag moves: the finish line's
 *   slide point falls on a roof on the north side of Boylston Street, the street its slide gives as its address, so its
 *   flag stands on that street's centre line, 29 m away (the nearest point). The order and the points also give the
 *   two observations in the copy: the leg from Fenway Park to Boston Garden is the line's longest (about 3.8 km;
 *   the others 1.2, 0.1, 2.3 and 1.1 km), and TD Garden's point is about 80 m from Boston Garden's.
 * - The city around them: OpenStreetMap (ODbL), fetched by tools/blender/v5/build_engw.py into .cache/v5/engw/:
 *   buildings at their mapped heights (or storeys at 3.3 m, or a typical height for their kind where it records
 *   neither), water, parks, streets and bridges. The copy calls this "built from OpenStreetMap" and nothing more
 *   exact, and the model credits it: "Map data: OpenStreetMap contributors".
 *
 * Framing: solo work, and the page states no conclusion. The venues get their names and nothing else: no dates,
 * capacities or history. Nothing on the model or in the copy says what stands at a site today.
 */

export type Site = {
  id: string;
  /** The StoryMap's slide number (1 to 6). */
  slide: number;
  /** As the course page names it, for a sentence. */
  name: string;
  /** For a label on the model: the name without its article. */
  label: string;
  lon: number;
  lat: number;
};

/** The six sites, in the StoryMap's order (slides 1 to 6). */
export const SITES: readonly Site[] = [
  { id: "grounds", slide: 1, name: "the Huntington Avenue Grounds", label: "Huntington Avenue Grounds", lon: -71.0888, lat: 42.3388 },
  { id: "fenway", slide: 2, name: "Fenway Park", label: "Fenway Park", lon: -71.098388, lat: 42.346802 },
  { id: "boston-garden", slide: 3, name: "Boston Garden", label: "Boston Garden", lon: -71.061959, lat: 42.367173 },
  { id: "td-garden", slide: 4, name: "TD Garden", label: "TD Garden", lon: -71.061662, lat: 42.36646 },
  { id: "finish", slide: 5, name: "the Boston Marathon finish line", label: "Boston Marathon finish line", lon: -71.078582, lat: 42.350041 },
  { id: "matthews", slide: 6, name: "Matthews Arena", label: "Matthews Arena", lon: -71.084514, lat: 42.341298 },
];

export const siteOf = (id: string) => {
  const s = SITES.find((x) => x.id === id);
  if (!s) throw new Error(`ENGW 1111: no site ${id}`);
  return s;
};

/** The course page's own words. */
export const STORYMAP = {
  course: engw1111.code,
  title: engw1111.featured.title,
  badge: engw1111.featured.badge,
  headline: engw1111.featured.headline,
  /** The course page's list of the six, in its own order. */
  pageOrder: ["Fenway Park", "TD Garden", "Matthews Arena", "the Huntington Avenue Grounds", "the Boston Marathon finish line", "Boston Garden"],
  reflection: engw1111.reflection.heading.replace(/\.$/, ""),
} as const;

/** Course structure from the syllabus (the instructor's document): Module Two and the Story Map's steps. */
export const SYLLABUS = {
  module: "Psychogeography",
  steps: ["a list of sites and photos", "an introduction", "a draft for peer review", "a presentation in class"],
} as const;

/** The model's scale: 1 cm of model is 50 m of city. */
export const SCALE = 5000;

// The page's own words must still name every site: if they change, this file needs a look.
const SITUATION = engw1111.featured.situation.join(" ");
for (const name of STORYMAP.pageOrder) {
  if (!SITUATION.includes(name)) throw new Error(`ENGW 1111 no longer names ${name}: check src/lib/v5/engw.ts`);
}
if (!/six sites/.test(SITUATION)) throw new Error("ENGW 1111: the StoryMap should have six sites");
if (SITES.length !== 6 || new Set(SITES.map((s) => s.name)).size !== 6) throw new Error("ENGW 1111: six sites, each once");
const PAGE_NAMES: readonly string[] = STORYMAP.pageOrder;
for (const s of SITES) {
  if (!PAGE_NAMES.includes(s.name)) throw new Error(`ENGW 1111: ${s.name} is not one of the page's six`);
}

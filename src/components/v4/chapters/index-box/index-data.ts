import { academicSemesters } from "@/lib/coursework-archive";
import { courseColors, type CourseSlug } from "@/lib/course-colors";
import { documentsFor } from "@/lib/course-documents";
import { coursesCompleted, documentsPublished, termsCompleted } from "@/lib/site-facts";
import {
  COURSES as TRANSCRIPT_COURSES,
  SUBJECT_GROUPS,
  countWord,
  plural,
  type GroupId,
} from "@/components/scenes/transcript-data";

/*
 * The index box's data and arrangement. No three.js here, so the page's eager
 * bundle can read it.
 *
 * Every fact is derived, never typed: terms, codes, titles, and links from
 * coursework-archive.ts; document counts from course-documents.ts (which sums
 * to documentsPublished in site-facts.ts); course colours from
 * course-colors.ts; subject groups from the /coursework transcript, so the
 * chips here match that page's filters.
 */

/* ------------------------------------------------------------------ */
/* Physical sizes, in centimetres                                      */
/* ------------------------------------------------------------------ */

/** A 5 x 3 in record card with a 1/3-cut tab. */
export const CARD = { w: 12.7, h: 7.62, t: 0.03, r: 0.1, tab: { w: 3.4, h: 0.95, shoulder: 0.28, r: 0.2 } } as const;
/** A pressboard term guide, same size, 1/5-cut tab, a little taller. */
export const GUIDE = { w: 12.7, h: 7.62, t: 0.06, r: 0.1, tab: { w: 2.1, h: 1.3, shoulder: 0.3, r: 0.24 } } as const;

/**
 * The card-file box. Front at -z, floor bottom at y = 0, centred on x and z.
 * Cards stand on the floor top (y = floor) at `itemZ(i)`. A modelled box
 * that replaces the procedural one must keep these inside dimensions.
 */
export const BOX = {
  innerW: 13.5,
  wall: 0.14,
  floor: 0.16,
  /** Wall heights from the table: the sides slope from front to back. */
  frontH: 3.4,
  backH: 5.6,
  /** Room in front of the first card, so the front cards can lean forward. */
  frontGap: 2.5,
  /** Spacing between cards. A loose file, so every tab can be read. */
  pitch: 0.62,
  /** Room behind the last card for the follower block. */
  backGap: 2.4,
} as const;

/* ------------------------------------------------------------------ */
/* Terms, courses, and the order they stand in the box                 */
/* ------------------------------------------------------------------ */

/**
 * Divider colours, oldest term first. The same five as DESK_COLORS.tabs in
 * the kit (the hero's index-card stack), copied so this file stays free of
 * three.js; the scene checks they still match in development.
 */
export const TERM_COLORS = ["#ffd21f", "#e2302a", "#2f6fe4", "#1f9d6b", "#8a5cf0"] as const;
/** Print colour on each divider: ink on yellow, paper on the darker four. */
export const TERM_INK = ["#161616", "#fbf8f0", "#fbf8f0", "#fbf8f0", "#fbf8f0"] as const;

export type IxCourse = {
  /** Archive order, 0 to 18. */
  index: number;
  /** Position in the box, front to back. */
  item: number;
  code: string;
  title: string;
  href: string;
  term: number;
  docs: number;
  color: string;
  group: GroupId;
  groupLabel: string;
  /** Tab centre, cm from the card's centre, left to right as you face the card. */
  tab: number;
};

export type IxTerm = {
  index: number;
  id: string;
  label: string;
  /** "FA25", printed on the divider tab. */
  short: string;
  period: string;
  courses: IxCourse[];
  docs: number;
  cumCourses: number;
  cumDocs: number;
  color: string;
  ink: string;
  tab: number;
  item: number;
  caption: string;
};

export type IxItem = { index: number; kind: "guide"; term: number } | { index: number; kind: "card"; course: number };

/** "Financial Accounting & Reporting" reads "and" in prose. */
const plain = (text: string) => text.replaceAll(" & ", " and ");

const groupOf = new Map(TRANSCRIPT_COURSES.map((c) => [c.code, c.group]));
const groupLabel = new Map(SUBJECT_GROUPS.map((g) => [g.id, g.label]));

/** 1/5-cut guide tabs, kept inside the card's top corners. */
export function guideTabCenter(k: number) {
  const reach = CARD.w / 2 - CARD.r - GUIDE.tab.w / 2 - GUIDE.tab.shoulder;
  return -reach + (k * 2 * reach) / 4;
}
/** 1/3-cut card tabs. */
export const CARD_TAB_SLOTS = [-4.2, 0, 4.2] as const;
/** Half the width of the code printed on a card tab: what a tab in front must not cover. */
const INK_HALF = 1.6;

type Span = readonly [number, number];
const overlap = (a: Span, b: Span) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));

function buildBox() {
  const courses: IxCourse[] = [];
  const items: IxItem[] = [];
  const terms: IxTerm[] = [];
  // Paper spans of the last two tabs in front: a tab one or two places
  // ahead at the same height hides the code behind it, so each card takes
  // the 1/3 position the two items in front leave clearest.
  const front: Span[] = [];
  let lastSlot = -1;
  let cumCourses = 0;
  let cumDocs = 0;

  academicSemesters.forEach((sem, k) => {
    // The next divider's label sits on its tab just behind this term's last
    // cards; keep their tabs out of its way too.
    const nextTab = k + 1 < academicSemesters.length ? guideTabCenter(k + 1) : null;
    const nextInk: Span | null = nextTab === null ? null : [nextTab - 0.8, nextTab + 0.8];
    const guideItem = items.length;
    items.push({ index: guideItem, kind: "guide", term: k });
    const gc = guideTabCenter(k);
    front.unshift([gc - GUIDE.tab.w / 2 - GUIDE.tab.shoulder, gc + GUIDE.tab.w / 2 + GUIDE.tab.shoulder]);
    front.length = Math.min(front.length, 2);

    const termCourses: IxCourse[] = sem.courses.map((c, j0) => {
      const fromEnd = sem.courses.length - j0;
      let best = 0;
      let bestCost = Infinity;
      for (let j = 0; j < 3; j++) {
        const s = (lastSlot + 1 + j) % 3;
        const ink: Span = [CARD_TAB_SLOTS[s] - INK_HALF, CARD_TAB_SLOTS[s] + INK_HALF];
        const top: Span = [CARD_TAB_SLOTS[s] - CARD.tab.w / 2, CARD_TAB_SLOTS[s] + CARD.tab.w / 2];
        // One place ahead hides a code; two places ahead, seen from above, barely does.
        let cost = (front[0] ? overlap(front[0], ink) : 0) + (front[1] ? 0.3 * overlap(front[1], ink) : 0);
        if (nextInk && fromEnd <= 2) cost += (fromEnd === 1 ? 1.5 : 0.3) * overlap(top, nextInk);
        if (cost < bestCost - 1e-6) {
          best = s;
          bestCost = cost;
        }
      }
      lastSlot = best;
      const tab = CARD_TAB_SLOTS[best];
      front.unshift([tab - CARD.tab.w / 2 - CARD.tab.shoulder, tab + CARD.tab.w / 2 + CARD.tab.shoulder]);
      front.length = Math.min(front.length, 2);

      const slug = c.href.split("/").pop() as CourseSlug;
      const group = groupOf.get(c.code) ?? "other";
      const course: IxCourse = {
        index: courses.length,
        item: items.length,
        code: c.code,
        title: plain(c.title),
        href: c.href,
        term: k,
        docs: documentsFor(c.code).length,
        color: courseColors[slug]?.accent ?? c.accent,
        group,
        groupLabel: groupLabel.get(group) ?? "Other",
        tab,
      };
      items.push({ index: items.length, kind: "card", course: course.index });
      courses.push(course);
      return course;
    });

    const docs = termCourses.reduce((n, c) => n + c.docs, 0);
    cumCourses += termCourses.length;
    cumDocs += docs;
    terms.push({
      index: k,
      id: sem.id,
      label: sem.label,
      short: `${sem.label.slice(0, 2).toUpperCase()}${sem.label.slice(-2)}`,
      period: sem.period ?? "",
      courses: termCourses,
      docs,
      cumCourses,
      cumDocs,
      color: TERM_COLORS[k % TERM_COLORS.length],
      ink: TERM_INK[k % TERM_INK.length],
      tab: gc,
      item: guideItem,
      caption: termCaption(sem, termCourses, docs),
    });
  });
  return { courses, items, terms };
}

/** One sentence per term, written from the data. */
function termCaption(sem: (typeof academicSemesters)[number], courses: IxCourse[], docs: number) {
  const n = courses.length;
  const counted = `${n} ${plural(n, "course", "courses")} and ${docs} ${plural(docs, "document", "documents")}`;
  const first = sem.contextualBadges?.includes("First Semester");
  let line = first ? `${sem.label}, my first semester: ${counted}` : `${sem.label} added ${counted}`;
  // When one course holds most of a term's documents, say which.
  const top = [...courses].sort((a, b) => b.docs - a.docs)[0];
  if (n > 1 && top && top.docs * 2 > docs) line += `, ${top.docs} of them from ${top.code}`;
  line += ".";
  const abroad = sem.courses.filter((c) => c.institutionBadge);
  if (abroad.length > 0) {
    line += ` ${countWord(abroad.length, true)} of the ${countWord(n)} courses were at the ${abroad[0].institutionBadge}.`;
  }
  return line;
}

const built = buildBox();
export const IX_COURSES: readonly IxCourse[] = built.courses;
export const IX_ITEMS: readonly IxItem[] = built.items;
export const IX_TERMS: readonly IxTerm[] = built.terms;
export const ITEM_COUNT = IX_ITEMS.length;

export const IX_GROUPS = SUBJECT_GROUPS.map((g) => ({ id: g.id, label: g.label, count: g.count }));
export type { GroupId };

export const TOTALS = {
  courses: coursesCompleted,
  docs: documentsPublished,
  terms: termsCompleted,
} as const;

export const HEADLINE = `${TOTALS.courses} courses over ${countWord(TOTALS.terms)} terms, and ${TOTALS.docs} documents you can open`;

/** Printed on the label in the box's front. */
export const LABEL = {
  title: "Coursework",
  span: `${IX_TERMS[0].label} to ${IX_TERMS[IX_TERMS.length - 1].label}`,
} as const;

/** Inside length of the box, from the cards it holds. */
export const BOX_INNER_L = BOX.frontGap + (ITEM_COUNT - 1) * BOX.pitch + BOX.backGap;
export const BOX_OUTER = { w: BOX.innerW + 2 * BOX.wall, l: BOX_INNER_L + 2 * BOX.wall } as const;
/** Where item i stands, cm along the box from its centre (front is negative). */
export const itemZ = (i: number) => -BOX_INNER_L / 2 + BOX.frontGap + i * BOX.pitch;

/** Small fixed irregularities, so the file looks handled rather than printed. */
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export const ITEM_REST = IX_ITEMS.map((it) => ({
  /** Resting lean, degrees, positive toward the front. */
  lean: -1.6 + (hash(it.index) - 0.5) * 2.4,
  x: (hash(it.index + 40) - 0.5) * 0.16,
  yaw: (hash(it.index + 80) - 0.5) * 1.1,
  jitter: (hash(it.index + 120) - 0.5) * 2.2,
}));

/* ------------------------------------------------------------------ */
/* Scroll states                                                       */
/* ------------------------------------------------------------------ */

/** 0 = the box seen whole, 1 to 5 = each term's divider, 6 = all five terms. */
export const STATE_COUNT = IX_TERMS.length + 2;
export const ALL_STATE = STATE_COUNT - 1;
export const termState = (k: number) => k + 1;

const HOLD = 0.4;
const HEAD = 0.3;
const TAIL = 0.6;
/** Scroll units in the pinned range, one per step between states. */
export const SCROLL_UNITS = HEAD + (STATE_COUNT - 1) + TAIL;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Pinned scroll progress (0..1) to a continuous state, resting at each whole state. */
export function progressToState(p: number) {
  const seg = Math.min(STATE_COUNT - 1, Math.max(0, clamp01(p) * SCROLL_UNITS - HEAD));
  const i = Math.min(STATE_COUNT - 2, Math.floor(seg));
  const v = clamp01((seg - i - HOLD / 2) / (1 - HOLD));
  return i + v * v * (3 - 2 * v);
}

/** The progress at which state k rests, for the step buttons. */
export function stateToProgress(k: number) {
  const seg = k === ALL_STATE ? k + TAIL / 2 : k;
  return clamp01((seg + HEAD) / SCROLL_UNITS);
}

/** What the readout says at each whole state. */
export function readoutFor(k: number) {
  if (k <= 0) return { label: "Flip through, term by term", courses: 0, docs: 0, caption: "" };
  if (k >= ALL_STATE) return { label: `All ${countWord(TOTALS.terms)} terms`, courses: TOTALS.courses, docs: TOTALS.docs, caption: "" };
  const t = IX_TERMS[k - 1];
  return { label: `Through ${t.label}`, courses: t.cumCourses, docs: t.cumDocs, caption: t.caption };
}

/* ------------------------------------------------------------------ */
/* What the page tells the scene                                       */
/* ------------------------------------------------------------------ */

/** The free area the box is framed into, in stage CSS pixels. */
export type SceneFrame = { width: number; height: number; x: number; y: number; w: number; h: number };

export type IndexView = {
  /** Continuous state, 0..ALL_STATE. */
  t: number;
  filter: GroupId | null;
  /** A course lifted from the HTML list (keyboard focus or pointer). */
  focus: number | null;
  frame: SceneFrame | null;
};

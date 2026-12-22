/**
 * The home page's chapters, in order. Each chapter's FIG caption and the
 * header's section label read their numbers from here, so adding or moving a
 * chapter is one edit. The inner pages that reuse a chapter keep its number.
 */
export const CHAPTERS = {
  hero: { n: "00", name: "The desk" },
  deck: { n: "01", name: "My laptop" },
  badge: { n: "02", name: "The badge" },
  index: { n: "03", name: "The index box" },
  field: { n: "04", name: "Off the field" },
  move: { n: "05", name: "Your move" },
  // Not on the home page: the funnel opens /fbc and the Rifflect project page, and the call is kept for reuse.
  // They number past the home sequence so no two figures share a number.
  funnel: { n: "06", name: "The funnel" },
  call: { n: "07", name: "The call" },
} as const;

export type ChapterId = keyof typeof CHAPTERS;

/** "FIG. 03" */
export const fig = (id: ChapterId) => `FIG. ${CHAPTERS[id].n}`;

/** "03 / The funnel", for [data-section]. */
export const sectionLabel = (id: ChapterId) => `${CHAPTERS[id].n} / ${CHAPTERS[id].name}`;

/**
 * The home page's chapters, in order. Each chapter's FIG caption and the
 * header's section label read their numbers from here, so adding or moving a
 * chapter is one edit. The inner pages that reuse a chapter keep its number.
 */
export const CHAPTERS = {
  hero: { n: "00", name: "The desk" },
  deck: { n: "01", name: "My laptop" },
  call: { n: "02", name: "The call" },
  funnel: { n: "03", name: "The funnel" },
  badge: { n: "04", name: "The badge" },
  index: { n: "05", name: "The index box" },
  field: { n: "06", name: "Off the field" },
  move: { n: "07", name: "Your move" },
} as const;

export type ChapterId = keyof typeof CHAPTERS;

/** "FIG. 03" */
export const fig = (id: ChapterId) => `FIG. ${CHAPTERS[id].n}`;

/** "03 / The funnel", for [data-section]. */
export const sectionLabel = (id: ChapterId) => `${CHAPTERS[id].n} / ${CHAPTERS[id].name}`;

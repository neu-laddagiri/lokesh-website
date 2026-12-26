/**
 * What the header calls each part of the home page while it is on screen. The inner pages that reuse a part keep its name.
 */
export const CHAPTERS = {
  hero: "The desk",
  deck: "Projects",
  badge: "Work",
  index: "Coursework",
  field: "Off the field",
  move: "Contact",
  funnel: "Consulting",
} as const;

export type ChapterId = keyof typeof CHAPTERS;

/** The part's name, for [data-section]. */
export const sectionLabel = (id: ChapterId) => CHAPTERS[id];

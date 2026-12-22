/** The Costco story's steps, by index: the scene schedules its builds against these. */
export const STEP = {
  brief: 0,
  where: 1,
  land: 2,
  building: 3,
  site: 4,
  inside: 5,
  chile: 6,
  green: 7,
  people: 8,
  stock: 9,
  open: 10,
  reserve: 11,
  scale: 12,
  next: 13,
} as const;

export const STEP_COUNT = 14;

/** Figure 9's cost lines, in order, and the step that builds each one. */
export const LEDGER_STEP = {
  land: STEP.land,
  building: STEP.building,
  site: STEP.site,
  equipment: STEP.inside,
  chile: STEP.chile,
  green: STEP.green,
  preopen: STEP.people,
  nwc: STEP.stock,
} as const;

/** The site model is on stage from the land step through the scale step; the region otherwise. */
export const SITE_FROM = STEP.land;
export const SITE_UNTIL = STEP.next;

/** Build windows that a counter on the model also reads: [start, end] in story time, and the stagger used. */
export const WINDOWS = {
  stalls: { from: STEP.site + 0.15, to: STEP.site + 0.75, spread: 0.04, total: 800 },
  staff: { from: STEP.people + 0.1, to: STEP.people + 0.8, spread: 0.06, total: 300 },
} as const;

/** How many pieces of a staggered build are in place at story time t. */
export function built(w: { from: number; to: number; spread: number; total: number }, t: number) {
  const p = Math.min(1, Math.max(0, (t - w.from) / (w.to - w.from)));
  return Math.round(w.total * Math.min(1, Math.max(0, (p - w.spread * 0.5) / (1 - w.spread))));
}

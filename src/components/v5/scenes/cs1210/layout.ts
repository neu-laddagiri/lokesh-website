/*
 * CS 1210 as a card file on the desk, in centimetres (Y up, the viewer at +Z). The tray's and the parts' measurements
 * are kit.json's, shared with tools/blender/v5/build_cs1210.py. The tray stands right of centre with its front toward
 * the viewer; the resume and the cover letter lie on the desk to its left; the stand waits in front, to its right.
 *
 * The file, front to back: the course's card (with its tab), then the search as it was filed, each month's guide card
 * and its applications, a card each, and the follower block behind the last card. Cards stand on end and lean back.
 */

import { ease, settle, span } from "@/components/v5/story/clock";
import { OFFER, SEARCH } from "@/lib/v5/cs1210";
import K from "./kit.json";
import {
  CARD_FILINGS,
  CLIPS,
  CLOSE_UP,
  COURSE,
  FILINGS,
  GUIDES_OUT,
  GUIDE_FILINGS,
  LETTER,
  OFFER_STEP,
  RESUME,
  VERISK,
  clipAt,
} from "./steps";

export type V3 = [number, number, number];

export const TRAY = { x: 9, z: 0, ...K.tray };
export const CARD = K.card;
export const TAB = K.tab;
export const CLIP = K.clip;
export const FOLLOWER = K.follower;
export const HOLDER = K.holder;
/** The stand, in front of the tray and to its right, turned a little toward the reader. */
export const STAND = { ...K.stand, x: 25.5, z: 15.5, yaw: -0.3 };

/** How far the cards lean back in the tray. */
export const LEAN = (9 * Math.PI) / 180;
export const FLOOR = TRAY.floor;
const INNER_FRONT = TRAY.z + TRAY.l / 2 - TRAY.wall;
const INNER_BACK = TRAY.z - TRAY.l / 2 + TRAY.wall;
/** Where a guide card's tab sits along its top edge: four positions across the card, left to right. */
export const TAB_X = [-4.76, -1.59, 1.59, 4.76] as const;
/** A guide card is pressboard, this much thicker than an index card. */
export const GUIDE_THICK = TAB.t / CARD.t;

/** Feet of neighbouring cards are this far apart; a guide leaves room for its tab. */
const GAP = { card: 0.22, guide: 0.34 } as const;
/** The course card's foot, just behind the front wall. */
export const FRONT = INNER_FRONT - 0.25;

const N = SEARCH.applications;

/** A seeded random stream, so every card's small misalignment is the same on every visit. */
function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Each card's own misalignment: across the tray (cm), in its lean (radians), and a sign for its fall. Kept small: at a
 * pixel or two a card (a phone, the whole desk in view), larger differences between neighbours shimmer into noise.
 */
const JIT = (() => {
  const r = rand(1210);
  return Array.from({ length: N }, () => [(r() - 0.5) * 0.14, (r() - 0.5) * 0.014, r() < 0.5 ? -1 : 1] as const);
})();

/** The cards' tones: index stock, a shade apart, so neighbouring edges read without flickering. */
export const CARD_TONES = (() => {
  const r = rand(77);
  return Array.from({ length: N }, () => 0.965 + r() * 0.035);
})();

/* ---------------------------------------------------------------- the stack in its three arrangements */

/** Feet along z as filed (with the month guides), by card and by guide. */
const zA = new Float64Array(N);
const zGuide = new Float64Array(SEARCH.months.length);
{
  let z = FRONT;
  let prev: "guide" | "card" = "guide";
  for (const f of FILINGS) {
    z -= f.kind === "guide" || prev === "guide" ? GAP.guide : GAP.card;
    if (f.kind === "guide") zGuide[f.index] = z;
    else zA[f.index] = z;
    prev = f.kind;
  }
}

/** The Verisk card: among its month's cards, as far in as its date is into the month. */
export const VERISK_CARD = (() => {
  let first = 0;
  for (let k = 0; k < OFFER.appliedMonth; k++) first += SEARCH.months[k].n;
  const n = SEARCH.months[OFFER.appliedMonth].n;
  return first + Math.min(n - 1, Math.round(OFFER.appliedAt * (n - 1)));
})();

/** Feet with the guides lifted out (B), and with the Verisk card gone as well (C). */
const zB = Float64Array.from({ length: N }, (_, i) => FRONT - GAP.guide - i * GAP.card);
const zC = Float64Array.from({ length: N }, (_, i) => zB[i] + (i > VERISK_CARD ? GAP.card : 0));

/** A card's foot as filed, once the guides are out, and once the Verisk card has gone too (for the words on the model). */
export const restZ = { filed: (i: number) => zA[i], closed: (i: number) => zB[i], last: (i: number) => zC[i] } as const;

/** Where the month guides stand once lifted out: at the back, in order, the first month in front. */
const zParked = Float64Array.from(
  { length: SEARCH.months.length },
  (_, k) => INNER_BACK + CARD.h * Math.sin(LEAN) + 0.14 + (SEARCH.months.length - 1 - k) * GAP.guide,
);

/** The eleven clipped cards: the Verisk card and ten more, spread through the run at random, never side by side. */
export const CLIPPED = (() => {
  const r = rand(11);
  const picked = new Set<number>([VERISK_CARD]);
  let guard = 0;
  while (picked.size < SEARCH.invites && guard++ < 10000) {
    const i = 4 + Math.floor(r() * (N - 8));
    if ([...picked].every((p) => Math.abs(p - i) > 4)) picked.add(i);
  }
  // In order along the file, front to back; the clips land in that order.
  return [...picked].sort((a, b) => a - b);
})();

/* ---------------------------------------------------------------- poses */

export type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number; on: boolean };
export const pose = (): Pose => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, on: false });

/** A card's foot along the tray at t: as filed, then closed up when the guides leave, then over the Verisk card's gap. */
function stackZ(i: number, t: number) {
  const a = zA[i];
  const b = a + (zB[i] - a) * ease(t, CLOSE_UP[0], CLOSE_UP[1]);
  return b + (zC[i] - b) * ease(t, OFFER_STEP.close[0], OFFER_STEP.close[1]);
}

/** Rising or falling along a leaning card's own plane (so it slides past its neighbours): the z that goes with a rise. */
const SLIDE = Math.tan(LEAN);
/** How far above its slot a card starts its drop into the file. */
const DROP = 8.5;

/** Card i in the file: it drops into its slot along the lean, a little askew while it is above the others. */
export function cardPose(i: number, t: number, p: Pose) {
  const f = CARD_FILINGS[i];
  const [jx, jl, js] = JIT[i];
  const up = 1 - settle(t, f.at, f.at + f.each);
  const wob = up * up;
  p.on = t >= f.at;
  p.x = TRAY.x + jx + wob * 0.4 * js;
  p.y = FLOOR + up * DROP;
  p.z = stackZ(i, t) - up * DROP * SLIDE;
  p.rx = -(LEAN + jl) - wob * 0.22;
  p.ry = wob * 0.18 * js;
  p.rz = wob * 0.05 * js;
  return p;
}

/** The follower stands behind the last card (as each card starts to fall, it makes room). */
export function followerZ(t: number) {
  const back = 0.2;
  if (t >= CLOSE_UP[0]) return stackZ(N - 1, t) - back;
  // The latest filing to have started, and how far the follower has moved for it.
  let k = -1;
  while (k + 1 < FILINGS.length && FILINGS[k + 1].at <= t) k++;
  const slot = (j: number) => (j < 0 ? FRONT : FILINGS[j].kind === "guide" ? zGuide[FILINGS[j].index] : zA[FILINGS[j].index]);
  if (k < 0) return FRONT - back;
  const f = FILINGS[k];
  const s = ease(t, f.at, f.at + f.each * 0.45);
  return slot(k - 1) + (slot(k) - slot(k - 1)) * s - back;
}

/** The course's card: it drops in at the very front. */
export function coursePose(t: number, p: Pose) {
  const up = 1 - settle(t, COURSE.drop[0], COURSE.drop[1]);
  p.on = t >= COURSE.drop[0];
  p.x = TRAY.x;
  p.y = FLOOR + up * 12;
  p.z = FRONT - up * 12 * SLIDE;
  p.rx = -LEAN - up * up * 0.2;
  p.ry = 0;
  p.rz = up * up * 0.04;
  return p;
}

/** Month guide k: it drops in ahead of its cards; with the invites it lifts out, crosses to the back and stands there. */
export function guidePose(k: number, t: number, p: Pose) {
  const f = GUIDE_FILINGS[k];
  const up = 1 - settle(t, f.at, f.at + f.each);
  const [a, b] = GUIDES_OUT[k];
  const d = b - a;
  const lift = ease(t, a, a + 0.32 * d) - settle(t, a + 0.68 * d, b);
  const cross = ease(t, a + 0.25 * d, a + 0.75 * d);
  p.on = t >= f.at;
  p.x = TRAY.x;
  p.y = FLOOR + up * 12 + lift * 9.4;
  p.z = zGuide[k] + (zParked[k] - zGuide[k]) * cross - (up * 12 + lift * 9.4) * SLIDE;
  p.rx = -LEAN - up * up * 0.2 + Math.sin(cross * Math.PI) * 0.12;
  p.ry = 0;
  p.rz = 0;
  return p;
}

/** Where the Verisk card is held up to be read: over the front of the file, clear of the cards below it. */
export const SHOW = { x: TRAY.x, y: FLOOR + 10.6, z: FRONT - 3.4, lean: 0.14 } as const;

/** The card in the stand: its foot at the bottom of the slot, leaning back with it. */
const SL = (STAND.lean * Math.PI) / 180;
export const IN_STAND = {
  x: STAND.x + Math.sin(STAND.yaw) * STAND.depth * Math.sin(SL),
  y: STAND.h - STAND.depth * Math.cos(SL),
  z: STAND.z + Math.cos(STAND.yaw) * STAND.depth * Math.sin(SL),
  lean: SL,
  yaw: STAND.yaw,
} as const;

/** The Verisk card: in the file, then up out of it, forward to be read, and into the stand. */
export function veriskPose(t: number, p: Pose) {
  cardPose(VERISK_CARD, t, p);
  if (t <= VERISK.lift[0]) return p;
  const lift = ease(t, VERISK.lift[0], VERISK.lift[1]);
  const rise = 9.8;
  const top = FLOOR + rise;
  const x0 = p.x;
  const z0 = p.z - rise * SLIDE;
  p.y = FLOOR + rise * lift;
  p.z -= rise * lift * SLIDE;
  if (t <= VERISK.show[0]) return p;
  // Forward over the front cards, then down in front of the tray.
  const s = ease(t, VERISK.show[0], VERISK.show[1]);
  const fwd = ease(t, VERISK.show[0], VERISK.show[0] + (VERISK.show[1] - VERISK.show[0]) * 0.7);
  const down = ease(t, VERISK.show[0] + (VERISK.show[1] - VERISK.show[0]) * 0.55, VERISK.show[1]);
  p.x = x0 + (SHOW.x - x0) * s;
  p.z = z0 + (SHOW.z - z0) * fwd;
  p.y = top + (SHOW.y - top) * down;
  p.rx = p.rx + (-SHOW.lean - p.rx) * s;
  p.ry = 0;
  p.rz = 0;
  if (t <= OFFER_STEP.stand[0]) return p;
  // Into the stand, over a low arc.
  const g = ease(t, OFFER_STEP.stand[0], OFFER_STEP.stand[1]);
  p.x = SHOW.x + (IN_STAND.x - SHOW.x) * g;
  p.z = SHOW.z + (IN_STAND.z - SHOW.z) * g;
  p.y = SHOW.y + (IN_STAND.y - SHOW.y) * g + Math.sin(g * Math.PI) * 3;
  p.rx = -SHOW.lean + (-IN_STAND.lean + SHOW.lean) * g;
  p.ry = IN_STAND.yaw * g;
  return p;
}

/** Clip c's card (an index into the file) and where along its top edge the clip rides. */
export const CLIP_X = 3.8;

/** Clip c: it drops onto its card's top edge; it rides with the card from then on. `card` is the card's pose now. */
export function clipDrop(c: number, t: number) {
  const a = clipAt(c);
  return { on: t >= a, up: 1 - settle(t, a, a + CLIPS.each) };
}

/* ---------------------------------------------------------------- the sheets on the desk */

export const SHEET = { w: 21.59, d: 27.94, t: 0.012 } as const;

/** Each sheet's resting place: centre x and z, its turn on the desk, and its height (sheets lie on one another). */
export const DRAFT = { x: -33.8, z: -1.9, yaw: 0.075, y: 0 } as const;
export const REVISED = { x: -30.9, z: 0.4, yaw: 0.005, y: SHEET.t } as const;
/** The letter's first page; its second lies one sheet lower, under it (above the resume). */
export const LETTER_AT = { x: -13.4, z: 2.4, yaw: -0.045, y: SHEET.t * 3 } as const;
/** The letter's second page lies under the first, pushed back up the desk (and a little askew) so its top lines show. */
export const PAGE2 = { dx: 1.2, dz: -7.3, yaw: 0.04 } as const;

export type SheetPose = { x: number; y: number; z: number; yaw: number; tilt: number; roll: number; on: boolean };
export const sheetPose = (): SheetPose => ({ x: 0, y: 0, z: 0, yaw: 0, tilt: 0, roll: 0, on: false });

/** A sheet falling like paper onto the desk over [a, b]: a drift, a turn, a little rock, then flat. */
export function fall(rest: { x: number; z: number; yaw: number; y: number }, a: number, b: number, t: number, side: number, p: SheetPose) {
  const s = span(t, a, b);
  const back = 1 - s;
  p.on = t >= a;
  p.x = rest.x + side * 2.2 * Math.sin(s * Math.PI * 1.2) * back;
  p.y = rest.y + 11 * back ** 1.6;
  p.z = rest.z - 1.2 * back;
  p.yaw = rest.yaw + side * 0.32 * back;
  p.tilt = 0.22 * Math.sin(s * Math.PI * 2.1) * back;
  p.roll = side * 0.12 * Math.sin(s * Math.PI * 1.6) * back;
  return p;
}

export const draftPose = (t: number, p: SheetPose) => fall(DRAFT, RESUME.fall[0], RESUME.fall[1], t, -1, p);
export const revisedPose = (t: number, p: SheetPose) => fall(REVISED, RESUME.revise[0], RESUME.revise[1], t, 1, p);
export const letterPose = (t: number, p: SheetPose) => fall(LETTER_AT, LETTER.fall[0], LETTER.fall[1], t, 1, p);

/** The second page, in the first page's frame: under it, then slid away up the desk and lifted off once it is empty. */
export function page2Offset(t: number) {
  const s = ease(t, LETTER.away[0], LETTER.away[1]);
  return { dx: PAGE2.dx - s * 3, dz: PAGE2.dz - s * 16, y: -SHEET.t + s * s * 26, yaw: PAGE2.yaw + s * 0.2, tilt: s * 0.25, on: s < 0.999 };
}

/** The stand: off the desk until the offer step, then dropped in place with a little rock. */
export function standDrop(t: number) {
  const s = settle(t, OFFER_STEP.standIn[0], OFFER_STEP.standIn[1]);
  return { on: t >= OFFER_STEP.standIn[0], up: 1 - s };
}

/** A point in a sheet's own frame (x across, z down the page from its centre), on the desk. */
export function onSheet(p: { x: number; z: number; yaw: number; y: number }, lx: number, ly: number, lz: number): V3 {
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  return [p.x + lx * c + lz * s, p.y + ly, p.z - lx * s + lz * c];
}

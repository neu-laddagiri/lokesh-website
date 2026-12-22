import { BANKING, SLIPS_PER_DRAWER, slipsFor, slipsOf } from "@/lib/v5/banking";
import { ease, settle, span } from "@/components/v5/story/clock";
import {
  DROP,
  FILL,
  OPEN,
  PAGES,
  SORT,
  SWEEP,
  TAB_IN,
  TAB_OUT,
  TD_IN,
  TD_OUT,
  TD_SORT,
  WF_DOWN,
  WF_IN,
  WF_LIFT,
  WF_OUT,
  stagger,
} from "./steps";

/*
 * The archive on the desk, in centimetres. Mirrors tools/blender/v5/build_banking.py (Blender is Z-up with fronts to
 * -Y; here Y is up and fronts face +Z). A drawer's own coordinates: its front's outer face at z = 0, the box running
 * back to z = -40, y = 0 at the box's bottom, x = 0 on its centre line.
 */

export const N = 7;
export const SLIP = { w: 12.7, h: 7.6, t: 0.028, band: 0.9 } as const;
/**
 * Cards packed on edge: 1,000 take 26 cm. A card is modelled a hair thicker than its place, so a run's top is one
 * level surface (gaps or steps this fine turn to moire on screen).
 */
export const PITCH = 0.026;
export const BAY_W = 15;
const DIV_T = 1.2;
const SIDE_T = 1.6;
export const CAB = { w: 7 * BAY_W + 6 * DIV_T + 2 * SIDE_T, d: 42, h: 15.4 } as const;
const BAY_Z = 4.0;
const DR_RUN = 0.1;
export const BOX_BOT = 0.5;
const RUN_Y0 = 2.0;
export const LABEL = { w: 7.5, h: 2.6, y: 6.55, z: 0.08 } as const;

/** The cabinet's front plane on the desk: the case and the open drawers together are centred on the origin. */
export const FRONT_Z = 6;
/** How far the drawers come out: all of them for the overview, one a little further for a close look. */
export const OUT = 30;
export const OUT_FOCUS = 36;

export const bayX = (i: number) => -CAB.w / 2 + SIDE_T + BAY_W / 2 + i * (BAY_W + DIV_T);
export const DRAWER_Y = BAY_Z + DR_RUN;
/** A card at position j (0 at the front), in its drawer's coordinates. */
export const runZ = (j: number) => -(RUN_Y0 + j * PITCH);

export const WF = 0;
export const TD = 6;

/* ---------------------------------------------------------------- what each slip is */

/** Tab colour classes. */
export const CLS = { other: 0, checking: 1, card: 2, reports: 3 } as const;

/** Slip counts (one slip = five complaints), from the report via src/lib/v5/banking.ts. */
export const COUNTS = {
  checking: BANKING.bankList.map((b) => slipsFor(b.checking)),
  td: { checking: slipsFor(BANKING.td.checking), card: slipsFor(BANKING.td.card), reports: slipsFor(BANKING.td.reports) },
  all: {
    checking: slipsOf(BANKING.products.checking.count),
    card: slipsOf(BANKING.products.card.count),
    reports: slipsOf(BANKING.products.reports.count),
  },
} as const;

/** Where each product's section starts once all 7,000 slips are one file sorted by product (a global position). */
export const SECTIONS = [
  { cls: CLS.checking, at: 0 },
  { cls: CLS.card, at: COUNTS.all.checking },
  { cls: CLS.reports, at: COUNTS.all.checking + COUNTS.all.card },
  { cls: CLS.other, at: COUNTS.all.checking + COUNTS.all.card + COUNTS.all.reports },
] as const;

const finalClass = (g: number) => (g < SECTIONS[1].at ? CLS.checking : g < SECTIONS[2].at ? CLS.card : g < SECTIONS[3].at ? CLS.reports : CLS.other);

/** Deterministic random numbers, so the archive is the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(n: number, r: () => number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * One drawer's slips, indexed by arrival (the order the pages came in). Which arrivals were checking or savings is
 * not known, so they are spread at random; only how many is the data. The same holds for TD Bank's other products.
 */
export type DrawerPlan = {
  /** Class after the checking sort (checking or other) and after TD's sort (TD's own mix). */
  cls2: Uint8Array;
  cls4: Uint8Array;
  /** Position in the drawer after each sort. */
  pos2: Uint16Array;
  pos4: Uint16Array;
  /** Class once the whole archive is one file sorted by product: by position, not by slip. */
  cls6: Uint8Array;
  /** Sideways set of each stretch of 25 places along the run. */
  bandX: Float32Array;
};

/** Cards stand upright: any lean makes a run's top a fine sawtooth, which turns to moire on screen. */
export const LEAN = 0;

/** The stretch of 25 places a position falls in. */
export const bandOf = (pos: number) => Math.min(PAGES - 1, Math.max(0, Math.floor(Math.round(pos) / (SLIPS_PER_DRAWER / PAGES))));

function sortedPositions(cls: Uint8Array, order: readonly number[]) {
  const pos = new Uint16Array(cls.length);
  let k = 0;
  for (const c of order) for (let a = 0; a < cls.length; a++) if (cls[a] === c) pos[a] = k++;
  return pos;
}

export function planDrawer(d: number): DrawerPlan {
  const n = SLIPS_PER_DRAWER;
  const r = rng(1009 + d * 7919);
  const cls2 = new Uint8Array(n);
  const order = shuffled(n, r);
  for (let k = 0; k < COUNTS.checking[d]; k++) cls2[order[k]] = CLS.checking;
  const cls4 = cls2.slice();
  if (d === TD) {
    const rest = order.slice(COUNTS.checking[d]);
    const { card, reports } = COUNTS.td;
    rest.forEach((a, k) => (cls4[a] = k < card ? CLS.card : k < card + reports ? CLS.reports : CLS.other));
  }
  const pos2 = sortedPositions(cls2, [CLS.checking, CLS.other]);
  const pos4 = d === TD ? sortedPositions(cls4, [CLS.checking, CLS.card, CLS.reports, CLS.other]) : pos2;
  const cls6 = new Uint8Array(n);
  for (let a = 0; a < n; a++) cls6[a] = finalClass(d * n + pos4[a]);
  // Real runs of cards are a little uneven: each stretch of 25 places sits a little to one side, which shows on the
  // run's flanks. It goes by place, not by card, so a sorted run is as even as a fresh one. The tops stay level:
  // steps finer than a pixel shimmer.
  const bandX = new Float32Array(PAGES);
  for (let p = 0; p < PAGES; p++) bandX[p] = (r() - 0.5) * 0.06;
  return { cls2, cls4, pos2, pos4, cls6, bandX };
}

/* ---------------------------------------------------------------- the drawers, over story time */

/** How far drawer d is out at story time t. */
export function drawerOut(d: number, t: number) {
  let z = OUT * settle(t, ...OPEN(d));
  if (d === WF) z += (OUT_FOCUS - OUT) * (ease(t, ...WF_OUT) - ease(t, ...WF_IN));
  if (d === TD) z += (OUT_FOCUS - OUT) * (ease(t, ...TD_OUT) - ease(t, ...TD_IN));
  return z;
}

/** How many of drawer d's slips are in (or falling in) at t, and how far the pages have got (in slips). */
export function filled(d: number, t: number) {
  const [a, b] = FILL(d);
  const len = b - a;
  const pages = ((t - a) / (len * (1 - DROP))) * PAGES;
  const started = Math.min(PAGES, Math.max(0, Math.floor(pages) + 1));
  const n = t < a ? 0 : (started * SLIPS_PER_DRAWER) / PAGES;
  // The follower stays just behind the page now falling.
  const behind = Math.min(SLIPS_PER_DRAWER, Math.max(0, (pages + 1) * (SLIPS_PER_DRAWER / PAGES)));
  return { n, behind: t < a ? 0 : behind };
}

/** The follower's front face, in drawer coordinates (it backs off a little for TD Bank's penalty card). */
export function followerZ(d: number, t: number) {
  const { behind } = filled(d, t);
  let z = runZ(behind) - 0.04;
  if (d === TD) z -= 0.34 * (ease(t, ...TAB_IN) - ease(t, ...TAB_OUT));
  return z;
}

/** The penalty card in TD Bank's drawer, behind the last slip: how far in (0 to 1) and how far out again. */
export function penaltyCard(t: number) {
  return { inn: settle(t, ...TAB_IN), out: ease(t, ...TAB_OUT) };
}
export const PENALTY_Z = runZ(SLIPS_PER_DRAWER) - 0.09;

/** Lift for a card pulled clear of the others while it is moved to its new place. */
const CLEAR = 8.6;

/**
 * A sort inside one drawer, as a hand would do it: the cards that move are pulled up clear of the rest, the rest
 * close up toward the back, the pulled cards glide to the front and drop in. p is the sort's progress (0 to 1).
 * Returns the card's position (in cards from the front) and its lift.
 */
function sortMove(p: number, from: number, to: number, pulled: boolean, out: { pos: number; lift: number; tint: number }) {
  if (p <= 0) {
    out.pos = from;
    out.lift = 0;
    out.tint = 0;
    return;
  }
  const o = from / SLIPS_PER_DRAWER;
  if (pulled) {
    const up = ease(stagger(span(p, 0, 0.34), o, 0.5), 0, 1);
    const glide = ease(stagger(span(p, 0.36, 0.78), to / SLIPS_PER_DRAWER, 0.55), 0, 1);
    const down = settle(stagger(span(p, 0.7, 1), to / SLIPS_PER_DRAWER, 0.55), 0, 1);
    out.pos = from + (to - from) * glide;
    out.lift = CLEAR * (up - down);
    out.tint = up;
  } else {
    const slide = ease(stagger(span(p, 0.28, 0.7), o, 0.4), 0, 1);
    out.pos = from + (to - from) * slide;
    out.lift = 0;
    out.tint = 0;
  }
}

export type SlipState = { pos: number; lift: number; cls: number; from: number; tint: number; visible: boolean };

/**
 * The progress values that move drawer d's slips at story time t, packed into one number per window. A drawer whose
 * values have not changed since the last frame is not rewritten.
 */
export function drawerKey(d: number, t: number, out: number[]) {
  out[0] = span(t, ...FILL(d));
  out[1] = span(t, ...SORT);
  out[2] = d === WF ? span(t, WF_LIFT[0], WF_DOWN[1]) : 0;
  out[3] = d === TD ? span(t, ...TD_SORT) : 0;
  out[4] = span(t, ...SWEEP);
  return out;
}

const tmp = { pos: 0, lift: 0, tint: 0 };

/**
 * Slip a of drawer d at story time t: where it stands (in cards from the front), how high it is lifted, and its tab
 * colour, a blend from class `from` to class `cls` by `tint`. The windows never overlap, so each one starts from the
 * last one's finished state.
 */
export function slipAt(d: number, plan: DrawerPlan, a: number, t: number, out: SlipState) {
  const [f0, f1] = FILL(d);
  const len = f1 - f0;
  const page = Math.floor(a / (SLIPS_PER_DRAWER / PAGES));
  const start = f0 + (page / PAGES) * len * (1 - DROP);
  if (t < start) {
    out.visible = false;
    return out;
  }
  out.visible = true;
  // Falling in with its page, from a hand's height.
  const k = span(t, start, start + len * DROP);
  let lift = 14 * (1 - k * k);
  let pos = a;
  let from: number = CLS.other;
  let cls: number = CLS.other;
  let tint = 0;

  // Checking or savings to the front of the drawer.
  const s = span(t, ...SORT);
  if (s > 0) {
    const pulled = plan.cls2[a] === CLS.checking;
    sortMove(s, a, plan.pos2[a], pulled, tmp);
    pos = tmp.pos;
    lift += tmp.lift;
    if (pulled) {
      cls = CLS.checking;
      tint = tmp.tint;
    }
  }

  // Wells Fargo: its checking or savings slips stand up out of the run, then settle back.
  if (d === WF && plan.cls2[a] === CLS.checking) {
    const order = plan.pos2[a] / COUNTS.checking[WF];
    const up = ease(stagger(span(t, ...WF_LIFT), order, 0.45), 0, 1);
    lift += 3.4 * up * (1 - ease(t, ...WF_DOWN));
  }

  // TD Bank: its own mix sorted out behind the checking or savings slips.
  if (d === TD) {
    const p = span(t, ...TD_SORT);
    if (p > 0) {
      const c4 = plan.cls4[a];
      const pulled = c4 === CLS.card || c4 === CLS.reports;
      sortMove(p, pos, plan.pos4[a], pulled, tmp);
      pos = tmp.pos;
      lift += tmp.lift;
      if (pulled) {
        from = CLS.other;
        cls = c4;
        tint = tmp.tint;
      }
    }
  }

  // One file sorted by product: the colour runs along the whole archive, each card hopping as the sort passes it.
  const w = span(t, ...SWEEP);
  if (w > 0) {
    const g = (d * SLIPS_PER_DRAWER + plan.pos4[a]) / (N * SLIPS_PER_DRAWER);
    const h = stagger(w, g, 0.08);
    if (h > 0) {
      lift += 1.6 * Math.sin(Math.PI * h);
      from = plan.cls4[a];
      cls = plan.cls6[a];
      tint = ease(h, 0.35, 0.65);
    }
  }

  out.pos = pos;
  out.lift = lift;
  out.cls = cls;
  out.from = from;
  out.tint = tint;
  return out;
}


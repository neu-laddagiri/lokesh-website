import { ease, settle, span } from "@/components/v5/story/clock";
import { ASKED, CAB, CAR, DRAWER, GENRES, LOADER_MOUTH, PAGES, RANGES, STOP, TESTS, slotX, slotY, type V3 } from "./layout";

/** The Vibe Check story's steps, by index: every part schedules its motion against these. */
export const STEP = { pages: 0, backend: 1, data: 2, request: 3, errors: 4, mine: 5, tests: 6 } as const;
export const STEP_COUNT = 7;

type Win = { from: number; to: number };
const w = (from: number, to: number): Win => ({ from, to });
export const along = (win: Win, t: number) => span(t, win.from, win.to);

/*
 * Story-time windows. The camera arrives in a step's first fifth and the copy sits mid-screen at about 0.55, so each
 * step's motion runs from about 0.1 and is done by 0.9. Reduced motion shows every step at 0.999.
 */
export const W = {
  /** The four screens drop onto the top shelf, the home page first. */
  pages: PAGES.map((_, i) => w(STEP.pages + 0.1 + i * 0.08, STEP.pages + 0.26 + i * 0.08)),
  /** The back end's shelf and the empty cabinet slide in from behind. */
  mid: w(STEP.backend + 0.06, STEP.backend + 0.3),
  cabinet: w(STEP.backend + 0.16, STEP.backend + 0.4),
  /** The load script arrives from the left; its cartridge drops in; 114 drawers leave it for their slots. */
  loader: w(STEP.data + 0.06, STEP.data + 0.2),
  cartridge: w(STEP.data + 0.18, STEP.data + 0.28),
  fill: w(STEP.data + 0.3, STEP.data + 0.88),
  /** The asked genre's drawer comes out and goes back; the 404's search runs along the labels. */
  drawerOut: w(STEP.request + 0.3, STEP.request + 0.35),
  drawerIn: w(STEP.request + 0.42, STEP.request + 0.46),
  scan: w(STEP.errors + 0.58, STEP.errors + 0.7),
  /** The Popularity Explorer's rail drops in, and its knob steps through the ten ranges. */
  slider: w(STEP.mine + 0.1, STEP.mine + 0.18),
  sweep: w(STEP.mine + 0.2, STEP.mine + 0.5),
  /** His parts get their flags, one after another. */
  flags: w(STEP.mine + 0.52, STEP.mine + 0.84),
  /** 51 pins go into the test block; then the six ports light in turn. */
  pins: w(STEP.tests + 0.12, STEP.tests + 0.62),
  ports: w(STEP.tests + 0.62, STEP.tests + 0.8),
} as const;

/* ---------------------------------------------------------------- the lift */

type Leg = { a: number; b: number; to: number };

/** The car's trips: a leg moves it to a stop across [a, b]. It starts, and rests, at the top. */
const LEGS: readonly Leg[] = [
  // Step 1: a request with nothing loaded goes down to the database and comes back with a 503.
  { a: 1.46, b: 1.52, to: STOP.mid },
  { a: 1.56, b: 1.65, to: STOP.db },
  { a: 1.7, b: 1.82, to: STOP.top },
  // Step 3: the first request misses the cache and goes to SQLite; the repeat is answered from the cache.
  { a: 3.12, b: 3.17, to: STOP.mid },
  { a: 3.23, b: 3.3, to: STOP.db },
  { a: 3.44, b: 3.5, to: STOP.mid },
  { a: 3.58, b: 3.64, to: STOP.top },
  { a: 3.7, b: 3.75, to: STOP.mid },
  { a: 3.83, b: 3.88, to: STOP.top },
  // Step 4: bad input turns back at the back end; an unknown genre goes down and finds no drawer.
  { a: 4.14, b: 4.19, to: STOP.mid },
  { a: 4.25, b: 4.3, to: STOP.top },
  { a: 4.44, b: 4.49, to: STOP.mid },
  { a: 4.52, b: 4.58, to: STOP.db },
  { a: 4.68, b: 4.78, to: STOP.top },
];

/** The car's height (its origin, the floor's underside) at story time t. */
export function carY(t: number) {
  let at: number = STOP.top;
  for (const l of LEGS) {
    if (t >= l.b) {
      at = l.to;
      continue;
    }
    if (t > l.a) return at + (l.to - at) * ease(t, l.a, l.b);
    return at;
  }
  return at;
}

/** The car's sign: which code it shows and how far it is up (0 to 1). */
const SIGNS = [
  { code: 503, up: w(1.8, 1.85), down: w(2.04, 2.08) },
  { code: 422, up: w(4.28, 4.31), down: w(4.4, 4.43) },
  { code: 404, up: w(4.76, 4.8), down: w(5.02, 5.06) },
] as const;
export type Code = (typeof SIGNS)[number]["code"];
export function signAt(t: number): { code: Code; up: number } | null {
  for (const s of SIGNS) {
    if (t >= s.up.from && t < s.down.to) return { code: s.code, up: settle(t, s.up.from, s.up.to) * (1 - ease(t, s.down.from, s.down.to)) };
  }
  return null;
}

/** Ports that light while a request passes through the back end: [port, from, to]. */
const PASSES: readonly (readonly [number, number, number])[] = [
  [3, 1.51, 1.57],
  [2, 3.16, 3.24],
  [2, 3.74, 3.84],
  [4, 4.18, 4.26],
  [2, 4.48, 4.53],
];

/** How lit port k is at t (0 to 1): a pass glows and fades; from his step on, the genres port stays lit, then all six. */
export function portGlow(k: number, t: number, genresPort: number) {
  let g = 0;
  for (const [p, a, b] of PASSES) if (p === k) g = Math.max(g, Math.min(span(t, a, a + 0.015), 1 - span(t, b - 0.02, b)));
  if (k === genresPort) g = Math.max(g, flagUp(FLAG_ORDER.indexOf("port"), t));
  const each = (W.ports.to - W.ports.from) / 6;
  g = Math.max(g, settle(t, W.ports.from + k * each, W.ports.from + (k + 1) * each));
  return g;
}

/* ---------------------------------------------------------------- the cache */

/** The cache lid's opening (0 shut, 1 open): a check of the empty cache, the store, and the hit. */
export function lidOpen(t: number) {
  const opens = [
    [3.17, 3.19, 3.21, 3.23],
    [3.5, 3.52, 3.56, 3.58],
    [3.75, 3.77, 3.81, 3.83],
  ] as const;
  let o = 0;
  for (const [a, b, c, d] of opens) o = Math.max(o, Math.min(ease(t, a, b), 1 - ease(t, c, d)));
  return o;
}

/* ---------------------------------------------------------------- the index cards (answers) */

/** The answer: out of the asked drawer into the car, up with it, then handed to the page. */
export const HOP = w(3.35, 3.42);
export const HANDED = w(3.65, 3.68);
/** A copy goes from the car into the cache, and stays. */
export const STORE = w(3.51, 3.56);
/** The repeat: a copy from the cache into the car, which keeps it until the next request. */
export const HIT = w(3.77, 3.81);
export const HIT_HANDED = w(4.05, 4.08);

/* ---------------------------------------------------------------- the drawers */

const FLY = 0.075;
/** Fill order: column by column from the loader's side, each column from the bottom up. */
export const drawerIndex = (c: number, r: number) => c * CAB.rows + r;
export const flyFrom = (i: number) => W.fill.from + ((W.fill.to - W.fill.from - FLY) * i) / (GENRES - 1);

/** How many drawers are in by story time t (for the running count). */
export function loaded(t: number) {
  if (t >= W.fill.to) return GENRES;
  let lo = 0;
  let hi = GENRES;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (flyFrom(mid) + FLY <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export type DrawerPose = { visible: boolean; x: number; y: number; z: number; pitch: number };

const mouth = LOADER_MOUTH;
/** A drawer rises out of the loader's mouth front first, swings over in front of its slot, then slides home. */
export function drawerPose(c: number, r: number, t: number, out: DrawerPose) {
  const i = drawerIndex(c, r);
  const f0 = flyFrom(i);
  const x1 = slotX(c);
  const y1 = slotY(r);
  const z1 = CAB.z1;
  out.visible = t >= f0;
  out.pitch = 0;
  if (t >= f0 + FLY) {
    out.x = x1;
    out.y = y1;
    out.z = z1 + pulled(c, r, t);
    return out;
  }
  const k = span(t, f0, f0 + FLY);
  // Rise: the drawer comes up out of the mouth standing on end (front up), its box following.
  const RISE = 0.3;
  const SLIDE = 0.78;
  const lift = DRAWER.depth + 1.4;
  if (k < RISE) {
    const s = ease(k, 0, RISE);
    out.x = mouth[0];
    out.y = mouth[1] - 0.4 + lift * s;
    out.z = mouth[2];
    out.pitch = -Math.PI / 2;
    return out;
  }
  // Swing: along a curve to a point in front of its slot, turning to lie level, box toward the cabinet.
  const fx = x1;
  const fy = y1;
  const fz = z1 + DRAWER.depth + 0.6;
  if (k < SLIDE) {
    const s = ease(k, RISE, SLIDE);
    const ax = mouth[0];
    const ay = mouth[1] - 0.4 + lift;
    const az = mouth[2];
    // A quadratic curve whose control point sits above the line, so the drawer arcs over.
    const cx = (ax + fx) / 2;
    const cy = Math.max(ay, fy) + 3.5;
    const cz = (az + fz) / 2 + 2;
    const u = 1 - s;
    out.x = u * u * ax + 2 * u * s * cx + s * s * fx;
    out.y = u * u * ay + 2 * u * s * cy + s * s * fy;
    out.z = u * u * az + 2 * u * s * cz + s * s * fz;
    out.pitch = -Math.PI / 2 * (1 - s);
    return out;
  }
  const s = settle(k, SLIDE, 1);
  out.x = fx;
  out.y = fy;
  out.z = fz + (z1 - fz) * s;
  return out;
}

/** How far the asked genre's drawer is pulled out at t. */
function pulled(c: number, r: number, t: number) {
  if (c !== ASKED.c || r !== ASKED.r) return 0;
  return DRAWER.out * (settle(t, W.drawerOut.from, W.drawerOut.to) - ease(t, W.drawerIn.from, W.drawerIn.to));
}

/** The 404's search: how lit column c's labels are (a wave from the lift's side to the far end and gone). */
export function scanGlow(c: number, t: number) {
  const k = span(t, W.scan.from, W.scan.to);
  if (k <= 0 || k >= 1) return 0;
  const head = (1 - k) * (CAB.cols + 3) - 1.5;
  const d = Math.abs(c - head);
  return Math.max(0, 1 - d / 3);
}

/* ---------------------------------------------------------------- the front end */

/** How far page i has dropped onto the shelf (0 above, 1 in place). */
export const pageIn = (i: number, t: number) => settle(t, W.pages[i].from, W.pages[i].to);

/** The Popularity Explorer's rail, dropping in; and which range its knob is on (fractional while it moves). */
export const sliderIn = (t: number) => settle(t, W.slider.from, W.slider.to);
export function knobRange(t: number) {
  const k = span(t, W.sweep.from, W.sweep.to) * (RANGES - 1);
  const whole = Math.floor(k);
  // Each step: a quick move, then a short rest on the range.
  return Math.min(RANGES - 1, whole + ease(k - whole, 0, 0.55));
}

/* ---------------------------------------------------------------- his flags */

/** His parts, in the order their flags go in (the story's copy lists them in this order). */
export const FLAG_ORDER = ["explorer", "home", "repo", "loader", "port", "readme"] as const;
export type FlagId = (typeof FLAG_ORDER)[number];
export function flagUp(i: number, t: number) {
  const each = (W.flags.to - W.flags.from) / FLAG_ORDER.length;
  const a = W.flags.from + i * each;
  return span(t, a, a + each * 1.1);
}

/* ---------------------------------------------------------------- the tests */

const PIN = 0.05;
export const pinAt = (i: number) => W.pins.from + ((W.pins.to - W.pins.from - PIN) * i) / (TESTS.n - 1);
/** How far pin i is in (0 out of sight above, 1 home). */
export const pinIn = (i: number, t: number) => settle(t, pinAt(i), pinAt(i) + PIN);
export function pinsIn(t: number) {
  let k = 0;
  for (let i = 0; i < TESTS.n; i++) if (t >= pinAt(i) + PIN * 0.6) k++;
  return k;
}

/* ---------------------------------------------------------------- anchors that move */

/** The car's top, for its labels. */
export const carTop = (t: number): V3 => [CAR.x, carY(t) + CAR.h + 1.2, CAR.z + 1.6];

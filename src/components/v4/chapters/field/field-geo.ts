/**
 * Geography for the trip desk: one folded sheet that carries the whole route,
 * Boston to the Aegean, so a pencil can draw all ten flights in order.
 *
 * Honest about its liberties, and the map says so in print:
 * - Equirectangular, true to scale along 40 degrees north.
 * - The open Atlantic is cut short: longitudes between BAND.west and
 *   BAND.east are squeezed into a narrow hatched band.
 * - The Aegean is shown again, enlarged ZOOM times, in a round detail view.
 *
 * Airports and flights come from src/lib/greece-flights.ts; the curve of each
 * leg is the great circle between its airports (src/lib/geo.ts). Out and back
 * legs bow to opposite sides so both stay visible; the bow is drawing style.
 * No three.js here, so it can be tested and reused anywhere.
 */

import { greatCircle, type LngLat } from "@/lib/geo";
import { greeceAirports, greeceFlights, type AirportCode, type GreeceFlight } from "@/lib/greece-flights";

export type Pt = [number, number];

/** The printed sheet, in centimetres (u across, v down). */
export const SHEET = { w: 44, h: 26 } as const;
/** Printed frame inside the paper's edge. */
export const FRAME = 1.05;

/** The part of the world on the main map, in degrees. */
export const WINDOW = { west: -73.6, east: 31.2, south: 33.6, north: 56.6 } as const;

/** The squeezed Atlantic: longitudes in this band keep only `keep` of their width. */
export const BAND = { west: -64, east: -11.5, keep: 0.045 } as const;

/** The round detail view of the Aegean. */
export const AEGEAN = { lng: 24.74, lat: 36.78, radiusDeg: 1.95, zoom: 3 } as const;

const PHI = Math.cos((40 * Math.PI) / 180);

/** Longitude with the Atlantic squeezed, still in degrees. */
function squeeze(lng: number) {
  if (lng <= BAND.west) return lng;
  if (lng >= BAND.east) return BAND.west + (BAND.east - BAND.west) * BAND.keep + (lng - BAND.east);
  return BAND.west + (lng - BAND.west) * BAND.keep;
}

const x0 = squeeze(WINDOW.west) * PHI;
const x1 = squeeze(WINDOW.east) * PHI;
const spanX = x1 - x0;
const spanY = WINDOW.north - WINDOW.south;
/** Centimetres per degree of latitude on the main map. */
export const SCALE = Math.min((SHEET.w - 2 * FRAME) / spanX, (SHEET.h - 2 * FRAME) / spanY);
const padU = (SHEET.w - spanX * SCALE) / 2;
const padV = (SHEET.h - spanY * SCALE) / 2;

/** A point on the main map, in sheet centimetres from the top-left corner. */
export function project(lng: number, lat: number): Pt {
  return [padU + (squeeze(lng) * PHI - x0) * SCALE, padV + (WINDOW.north - lat) * SCALE];
}

/** The printed map area (inside the frame), in sheet centimetres. */
export const MAP_RECT = { u: padU, v: padV, w: spanX * SCALE, h: spanY * SCALE } as const;

/** Where the squeezed band sits, in sheet centimetres. */
export const BAND_RECT = {
  u0: project(BAND.west, 0)[0],
  u1: project(BAND.east, 0)[0],
} as const;

/* ---------- the Aegean detail ---------- */

const aegeanCentre = project(AEGEAN.lng, AEGEAN.lat);
const aegeanR = AEGEAN.radiusDeg * SCALE;
/** Radius of the detail circle as printed. */
const detailR = aegeanR * AEGEAN.zoom;

/**
 * The detail circle sits in the top-right corner, over eastern Europe, where
 * no route passes. `source` is the circle it magnifies on the main map.
 */
export const DETAIL = {
  source: { c: aegeanCentre, r: aegeanR },
  view: { c: [SHEET.w - FRAME - detailR - 0.75, FRAME + detailR + 0.75] as Pt, r: detailR },
  zoom: AEGEAN.zoom,
} as const;

/** A main-map point seen in the detail circle. */
export function toDetail([u, v]: Pt): Pt {
  const { source, view, zoom } = DETAIL;
  return [view.c[0] + (u - source.c[0]) * zoom, view.c[1] + (v - source.c[1]) * zoom];
}

/** Degrees to the detail circle directly. */
export function projectDetail(lng: number, lat: number): Pt {
  return toDetail(project(lng, lat));
}

function insideSource([u, v]: Pt) {
  const { c, r } = DETAIL.source;
  return Math.hypot(u - c[0], v - c[1]) < r * 0.92;
}

/* ---------- airports ---------- */

export type Mark = { code: AirportCode; city: string; at: Pt; detail: Pt | null };

const lngLat = (code: AirportCode): LngLat => [greeceAirports[code].lng, greeceAirports[code].lat];

export const MARKS: readonly Mark[] = (Object.keys(greeceAirports) as AirportCode[]).map((code) => {
  const at = project(...lngLat(code));
  return { code, city: greeceAirports[code].city, at, detail: insideSource(at) ? toDetail(at) : null };
});

/* ---------- the ten legs ---------- */

export type Leg = {
  flight: GreeceFlight;
  /** Drawn in the detail circle rather than on the main map. */
  detail: boolean;
  /** The pencil line, in sheet centimetres, start to finish. */
  pts: Pt[];
  /** Length of the line in centimetres. */
  len: number;
  /** Where the leg's number is jotted: beside its midpoint, on the bowed side. */
  label: Pt;
};

function lengthOf(pts: readonly Pt[]) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return total;
}

/** Resample a polyline to `n` points evenly spaced along its length. */
function resample(pts: readonly Pt[], n: number): Pt[] {
  const total = lengthOf(pts);
  const out: Pt[] = [];
  let seg = 0;
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (
      seg < pts.length - 2 &&
      acc + Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]) < target
    ) {
      acc += Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1]);
      seg++;
    }
    const a = pts[seg];
    const b = pts[seg + 1] ?? a;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = Math.min(1, Math.max(0, (target - acc) / l));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Bow a line to the left of travel, so a return leg lands beside its outbound twin. */
function bow(pts: readonly Pt[]): Pt[] {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const chord = Math.hypot(dx, dy) || 1;
  // Left of travel on a page whose v axis points down.
  const nx = dy / chord;
  const ny = -dx / chord;
  const amount = Math.min(1.2, Math.max(0.42, chord * 0.05));
  return pts.map(([u, v], i) => {
    const s = Math.sin((Math.PI * i) / (pts.length - 1)) * amount;
    return [u + nx * s, v + ny * s];
  });
}

const unit = (a: Pt, b: Pt): Pt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/**
 * A leg across the squeezed Atlantic. Inside the band the great circle would
 * turn into a vertical scribble, so the line is a smooth arc that leaves and
 * arrives on the great circle's own heading at each airport.
 */
function acrossTheBand(arc: readonly Pt[]): Pt[] {
  const a = arc[0];
  const b = arc[arc.length - 1];
  const ta = unit(a, arc[4]);
  const tb = unit(arc[arc.length - 5], b);
  const h = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.4;
  const p1: Pt = [a[0] + ta[0] * h, a[1] + ta[1] * h];
  const p2: Pt = [b[0] - tb[0] * h, b[1] - tb[1] * h];
  const out: Pt[] = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const m = 1 - t;
    out.push([
      m * m * m * a[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * b[0],
      m * m * m * a[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * b[1],
    ]);
  }
  return out;
}

const crossesBand = (f: GreeceFlight) => {
  const [w, e] = [greeceAirports[f.from].lng, greeceAirports[f.to].lng].sort((p, q) => p - q);
  return w < BAND.west && e > BAND.east;
};

export const LEGS: readonly Leg[] = [...greeceFlights]
  .sort((p, q) => p.order - q.order)
  .map((flight) => {
    const from = project(...lngLat(flight.from));
    const to = project(...lngLat(flight.to));
    const detail = insideSource(from) && insideSource(to);
    const arc = greatCircle(lngLat(flight.from), lngLat(flight.to), 96).map(([lng, lat]) => project(lng, lat));
    const shaped = crossesBand(flight) ? acrossTheBand(arc) : arc;
    const placed = detail ? shaped.map(toDetail) : shaped;
    const pts = bow(resample(placed, 72));
    const a = pts[0];
    const z = pts[pts.length - 1];
    const chord = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1;
    const mid = pts[Math.round((pts.length - 1) / 2)];
    const off = 0.62;
    const label: Pt = [mid[0] + ((z[1] - a[1]) / chord) * off, mid[1] - ((z[0] - a[0]) / chord) * off];
    return { flight, detail, pts, len: lengthOf(pts), label };
  });

/* ---------- the pencil's plan ---------- */

export type Step =
  | { kind: "draw"; leg: number; weight: number }
  | { kind: "lift"; from: Pt; to: Pt; weight: number }
  | { kind: "rest"; at: Pt; weight: number };

const longest = Math.max(...LEGS.map((l) => l.len));

/**
 * The order of work: draw each leg, pause on its last point (the count ticks),
 * and lift the pencil wherever the next leg starts somewhere else (between the
 * main map and the detail circle). Weights share out the scroll.
 */
export const PLAN: readonly Step[] = (() => {
  const steps: Step[] = [];
  LEGS.forEach((leg, i) => {
    const start = leg.pts[0];
    const prev = steps.length ? LEGS[i - 1].pts[LEGS[i - 1].pts.length - 1] : null;
    if (prev && Math.hypot(prev[0] - start[0], prev[1] - start[1]) > 0.05) {
      steps.push({ kind: "lift", from: prev, to: start, weight: 0.5 });
    }
    steps.push({ kind: "draw", leg: i, weight: 0.62 + 0.7 * (leg.len / longest) });
    steps.push({ kind: "rest", at: leg.pts[leg.pts.length - 1], weight: 0.2 });
  });
  return steps;
})();

const totalWeight = PLAN.reduce((sum, s) => sum + s.weight, 0);

export type PencilState = {
  /** Drawn fraction of each leg, 0..1. */
  drawn: number[];
  /** Where the tip is, in sheet centimetres. */
  tip: Pt;
  /** Height of the tip above the paper while lifting, in cm. */
  lift: number;
  /** Direction of travel (unit), for the hand's lean. */
  dir: Pt;
  /** Legs finished. */
  done: number;
  /** The leg in hand (index), or the last one finished while resting. */
  current: number;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Where everything is at `p` (0..1) through the drawing. Pure, so scrubbing works both ways. */
export function pencilAt(p: number): PencilState {
  const drawn = LEGS.map(() => 0);
  let target = Math.min(1, Math.max(0, p)) * totalWeight;
  let done = 0;
  let current = 0;
  let tip: Pt = LEGS[0].pts[0];
  let lift = 0;
  let dir: Pt = [1, 0];
  for (const s of PLAN) {
    const t = Math.min(1, target / s.weight);
    if (s.kind === "draw") {
      const leg = LEGS[s.leg];
      current = s.leg;
      drawn[s.leg] = t >= 1 ? 1 : smooth(t);
      const k = drawn[s.leg] * (leg.pts.length - 1);
      const i = Math.min(leg.pts.length - 2, Math.floor(k));
      const f = k - i;
      const a = leg.pts[i];
      const b = leg.pts[i + 1];
      tip = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      if (t >= 1) done = s.leg + 1;
    } else if (s.kind === "lift") {
      const e = smooth(t);
      tip = [s.from[0] + (s.to[0] - s.from[0]) * e, s.from[1] + (s.to[1] - s.from[1]) * e];
      lift = Math.sin(Math.PI * t) * 3.2;
      const l = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) || 1;
      dir = [(s.to[0] - s.from[0]) / l, (s.to[1] - s.from[1]) / l];
    } else {
      tip = s.at;
      lift = Math.sin(Math.PI * t) * 0.55;
    }
    if (target <= s.weight) break;
    target -= s.weight;
  }
  return { drawn, tip, lift, dir, done, current };
}

/** The scroll position (0..1) at which leg `i` is finished, for the step buttons. */
export function progressAfterLeg(i: number): number {
  let acc = 0;
  for (const s of PLAN) {
    acc += s.weight;
    if (s.kind === "draw" && s.leg === i) return Math.min(1, (acc + 0.08) / totalWeight);
  }
  return 1;
}

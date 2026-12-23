/*
 * The model's people: where each figure stands, or walks, at a story time. Visitors are yellow, residents graphite.
 *
 * - Visitors walk up the Bukchon lane and stay (a few at the gates, four into the hanok hotel). At the curfew they
 *   walk back out, all but the hotel's guests, and at 10 a.m. they come back.
 * - Each of the thirty hanoks has a family in its courtyard (an adult and a child). Twenty-eight leave down the lane.
 * - In Brooklyn, guests walk to the listed homes and go in; under Local Law 18 they come out and walk to the hotel.
 * - Residents gather with signs in both cities, then disperse.
 *
 * None of these counts is a figure from the paper: the crowd shows where the pressure falls. The thirty homes and the
 * two families that stay are the paper's.
 */

import { settle } from "@/components/v5/story/clock";
import {
  BROWNSTONES,
  BUILD_LINE,
  CANOPY_Z,
  CARD,
  CROSS,
  GROUND,
  HANOK_SPOTS,
  INN,
  INN_COURT,
  LANE,
  LANE_LEN,
  LISTED,
  LOTS,
  STAYING,
  STOOP,
  STREET,
  TOWER,
  hill,
  laneAt,
  toWorld,
  type LanePoint,
} from "./layout";
import { CURFEW, SPEED, W } from "./steps";

export type Pose = { x: number; y: number; z: number; yaw: number; scale: number };

function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** The hillside under (x, z), with a short climb at each contour's edge so walkers step up rather than jump. */
export function groundAt(x: number, z: number) {
  const h = hill(x, z) / CARD;
  const n = Math.floor(h + 1e-6);
  return GROUND + (n + smooth(0.92, 1, h - n)) * CARD;
}

/* ---------------------------------------------------------------- the build: hanoks set down, rows rising */

/** How high above its place a hanok still is at t (it drops in), or -1 before it starts. */
export function hanokDrop(order: number, t: number) {
  const span = W.hanoks[1] - W.hanoks[0] - 0.1;
  const a = W.hanoks[0] + (order / 29) * span;
  if (t < a) return -1;
  return (1 - settle(t, a, a + 0.1)) * 7;
}

export function innDrop(t: number) {
  if (t < W.inn[0]) return -1;
  return (1 - settle(t, W.inn[0], W.inn[1])) * 7;
}

/** A brownstone's height as a share of its own (it rises out of the card), or 0 before it starts. */
export function rowRise(order: number, t: number) {
  const span = W.rows[1] - W.rows[0] - 0.08;
  const a = W.rows[0] + (order / 29) * span;
  return settle(t, a, a + 0.08);
}

/* ---------------------------------------------------------------- walking a polyline */

type Path = { pts: Float32Array; cum: Float32Array; len: number };

function path(points: readonly (readonly [number, number])[]): Path {
  const pts = new Float32Array(points.length * 2);
  const cum = new Float32Array(points.length);
  let len = 0;
  points.forEach(([x, z], i) => {
    pts[i * 2] = x;
    pts[i * 2 + 1] = z;
    if (i > 0) len += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
    cum[i] = len;
  });
  return { pts, cum, len };
}

/** Where a walker is after d cm along a path; returns its heading (yaw) as it walks. */
function along(p: Path, d: number, out: Pose) {
  const n = p.cum.length;
  if (d <= 0 || n < 2) {
    out.x = p.pts[0];
    out.z = p.pts[1];
    return headingAt(p, 1);
  }
  let i = 1;
  while (i < n - 1 && p.cum[i] < d) i++;
  const k = Math.min(1, (d - p.cum[i - 1]) / Math.max(1e-6, p.cum[i] - p.cum[i - 1]));
  out.x = p.pts[(i - 1) * 2] + (p.pts[i * 2] - p.pts[(i - 1) * 2]) * k;
  out.z = p.pts[(i - 1) * 2 + 1] + (p.pts[i * 2 + 1] - p.pts[(i - 1) * 2 + 1]) * k;
  return headingAt(p, i);
}

function headingAt(p: Path, i: number) {
  return Math.atan2(p.pts[i * 2] - p.pts[(i - 1) * 2], p.pts[i * 2 + 1] - p.pts[(i - 1) * 2 + 1]);
}

const lp: LanePoint = { x: 0, z: 0, tx: 0, tz: -1, nx: 1, nz: 0 };

/** Where a lane walker is at s (and u across): sets x, z and returns the way it faces, up (+1) or down (-1) the lane. */
function onLane(s: number, u: number, dir: 1 | -1, out: Pose) {
  laneAt(s, u, lp);
  out.x = lp.x;
  out.z = lp.z;
  out.y = groundAt(lp.x, lp.z);
  out.yaw = Math.atan2(lp.tx * dir, lp.tz * dir);
}

/* ---------------------------------------------------------------- Seoul: visitors */

/** Where visitors appear, just inside the site's front edge. */
const ENTRY_S = -0.25;

type Visitor = {
  kind: "lane" | "gate" | "inn";
  s: number;
  u: number;
  /** The lateral place it walks in at. */
  u0: number;
  yaw: number;
  inAt: number;
  outAt: number;
  backAt: number;
  /** For the hotel's guests: from the lane's head into the courtyard. */
  inn?: Path;
};

/** As many as a phone draws: the first VISITORS_PHONE are spread along the whole lane too. */
export const VISITORS_DESKTOP = 300;
export const VISITORS_PHONE = 170;

export const VISITORS: readonly Visitor[] = (() => {
  const r = random(1012);
  const out: Visitor[] = [];
  const innSpots: [number, number][] = [
    [-0.7, -0.3],
    [-0.35, 0.2],
    [0.55, -0.2],
    [0.85, 0.35],
  ];
  for (let i = 0; i < VISITORS_DESKTOP; i++) {
    let kind: Visitor["kind"] = "lane";
    if (i % 13 === 5) kind = "gate";
    if (i === 7 || i === 61 || i === 133 || i === 211) kind = "inn";
    let s = 0.9 + Math.pow(r(), 0.85) * (LANE_LEN - 1.6);
    let u = (r() * 2 - 1) * (LANE.half - 0.22);
    let yaw = r() * Math.PI * 2;
    let inn: Path | undefined;
    if (kind === "gate") {
      const lot = LOTS[Math.floor(r() * LOTS.length)];
      const spot = HANOK_SPOTS[lot.kind];
      s = lot.s + (spot.gate[0] * -lot.side) * 0.9 + (r() - 0.5) * 0.3;
      u = lot.side * (LANE.half - 0.18);
      // Facing the gate.
      yaw = lot.yaw + Math.PI;
    }
    if (kind === "inn") {
      const k = out.filter((v) => v.kind === "inn").length;
      s = LANE_LEN + 0.2;
      u = 0;
      const [cx, cz] = innSpots[k % innSpots.length];
      const head = laneAt(s);
      inn = path([
        [head.x, head.z],
        toWorld(INN.x, INN.z, INN.yaw, INN_COURT.gate[0], INN_COURT.gate[1]),
        toWorld(INN.x, INN.z, INN.yaw, 0, 1.6),
        toWorld(INN.x, INN.z, INN.yaw, cx, cz),
      ]);
      yaw = INN.yaw + Math.PI + (r() - 0.5) * 1.5;
    }
    out.push({ kind, s, u, u0: (r() * 2 - 1) * 0.45, yaw, inAt: 0, outAt: 0, backAt: 0, inn });
  }
  // Farther first: those going furthest set off first, so the lane fills from its head down.
  const order = out.map((v, i) => i).sort((a, b) => out[b].s - out[a].s);
  const [w0, w1] = W.visitorsIn;
  order.forEach((i, rank) => {
    const v = out[i];
    v.inAt = w0 + (rank / (order.length - 1)) * (w1 - w0) * 0.92 + r() * (w1 - w0) * 0.08;
    // The curfew empties the lane from its foot up; at 10 a.m. the farthest set off first again.
    v.outAt = CURFEW.from + (v.s / LANE_LEN) * 0.05 + r() * 0.01;
    v.backAt = CURFEW.to + (rank / (order.length - 1)) * 0.07;
  });
  return out;
})();

/** Walking in: along the lane, drifting to its place across it; the hotel's guests go on into the courtyard. */
function walkIn(v: Visitor, d: number, out: Pose) {
  const laneLen = v.s - ENTRY_S;
  if (!v.inn || d <= laneLen) {
    const s = ENTRY_S + Math.min(d, laneLen);
    const k = Math.min(1, d / laneLen);
    onLane(s, v.u0 + (v.u - v.u0) * smooth(0.55, 1, k), 1, out);
    return d < laneLen;
  }
  const yaw = along(v.inn, d - laneLen, out);
  out.y = GROUND + INN.level + 0.03;
  out.yaw = yaw;
  return d - laneLen < v.inn.len;
}

function atRest(v: Visitor, out: Pose) {
  if (v.inn) {
    along(v.inn, v.inn.len, out);
    out.y = GROUND + INN.level + 0.03;
  } else {
    onLane(v.s, v.u, 1, out);
  }
  out.yaw = v.yaw;
}

export function visitorPose(i: number, t: number, out: Pose): boolean {
  const v = VISITORS[i];
  out.scale = 1;
  if (t < v.inAt) return false;
  const stays = v.kind === "inn";
  if (stays || t < v.outAt) {
    if (walkIn(v, (t - v.inAt) * SPEED.stroll, out)) return true;
    atRest(v, out);
    return true;
  }
  // The curfew: back down the lane and out.
  const dOut = (t - v.outAt) * SPEED.hurry;
  const sOut = v.s - dOut;
  if (sOut > ENTRY_S) {
    onLane(sOut, v.u + (v.u0 - v.u) * smooth(0, 3, dOut), -1, out);
    return true;
  }
  if (t < v.backAt) return false;
  const dBack = (t - v.backAt) * SPEED.hurry;
  if (walkIn(v, dBack, out)) return true;
  atRest(v, out);
  return true;
}

/* ---------------------------------------------------------------- Seoul: the families */

type Family = { lot: number; leaves: boolean; leaveAt: number; out: Path | null };

/** The lane walk down from a lot's gate, for a family that leaves: courtyard, gate, lane, foot. */
function familyPath(lotIndex: number, dx: number) {
  const lot = LOTS[lotIndex];
  const spot = HANOK_SPOTS[lot.kind];
  const court = toWorld(lot.x, lot.z, lot.yaw, spot.court[0] + dx, spot.court[1]);
  const gateIn = toWorld(lot.x, lot.z, lot.yaw, spot.gate[0] + dx * 0.5, spot.gate[1] - 0.45);
  const gateOut = toWorld(lot.x, lot.z, lot.yaw, spot.gate[0] + dx * 0.5, spot.gate[1] + 0.35);
  const pts: [number, number][] = [court, gateIn, gateOut];
  const u = lot.side * 0.3 + dx * 0.6;
  // Down the lane in steps of a centimetre, from the gate's place along it to the foot.
  const gate = laneAt(lot.s, u);
  pts.push([gate.x, gate.z]);
  for (let s = Math.floor(lot.s); s > ENTRY_S; s -= 1) {
    const p = laneAt(s, u);
    pts.push([p.x, p.z]);
  }
  const end = laneAt(ENTRY_S, u);
  pts.push([end.x, end.z]);
  return path(pts);
}

export const FAMILIES: readonly Family[] = (() => {
  const r = random(30);
  const leaving = LOTS.map((l) => l.i).filter((i) => !(STAYING as readonly number[]).includes(i));
  // A shuffled order, so the houses empty here and there rather than in a row.
  for (let i = leaving.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [leaving[i], leaving[j]] = [leaving[j], leaving[i]];
  }
  const [w0, w1] = W.familiesOut;
  return LOTS.map((lot) => {
    const rank = leaving.indexOf(lot.i);
    if (rank < 0) return { lot: lot.i, leaves: false, leaveAt: Infinity, out: null };
    return { lot: lot.i, leaves: true, leaveAt: w0 + (rank / (leaving.length - 1)) * (w1 - w0), out: familyPath(lot.i, 0) };
  });
})();

/** The family members: an adult and a child per house; the child walks a step to the side. */
export const RESIDENTS_SEOUL = FAMILIES.length * 2;

export function familyPose(k: number, t: number, out: Pose): boolean {
  const f = FAMILIES[k >> 1];
  const child = (k & 1) === 1;
  const lot = LOTS[f.lot];
  const drop = hanokDrop(lot.order, t);
  if (drop < 0) return false;
  out.scale = child ? 0.7 : 1;
  const spot = HANOK_SPOTS[lot.kind];
  const dx = child ? 0.24 : -0.08;
  if (!f.leaves || t < f.leaveAt || !f.out) {
    const [x, z] = toWorld(lot.x, lot.z, lot.yaw, spot.court[0] + dx, spot.court[1] + (child ? 0.12 : 0));
    out.x = x;
    out.z = z;
    out.y = GROUND + lot.level + 0.03 + drop;
    out.yaw = lot.yaw + (child ? 0.5 : -0.3);
    return true;
  }
  const d = (t - f.leaveAt) * SPEED.guest - (child ? 0.25 : 0);
  if (d >= f.out.len) return false;
  out.yaw = along(f.out, Math.max(0, d), out);
  if (child) {
    // A step to the walker's right.
    out.x += Math.cos(out.yaw) * 0.2;
    out.z -= Math.sin(out.yaw) * 0.2;
  }
  // Inside the lot, its own floor; past the gate, the hillside.
  out.y = d < 1.6 ? GROUND + lot.level + 0.03 : groundAt(out.x, out.z);
  return true;
}

/* ---------------------------------------------------------------- Brooklyn: the guests */

type Guest = { home: number; inAt: number; outAt: number; inPath: Path; outPath: Path; climbFrom: number };

/** The sidewalk on a row's side of the street. */
const walkX = (side: -1 | 1) => (side < 0 ? BUILD_LINE[0] + STREET.walk / 2 : BUILD_LINE[1] - STREET.walk / 2);

export const GUESTS: readonly Guest[] = (() => {
  const out: Guest[] = [];
  const r = random(18);
  LISTED.forEach((home, h) => {
    const b = BROWNSTONES[home];
    const foot = toWorld(b.x, b.z, b.yaw, STOOP.x, STOOP.foot + 0.05);
    const door = toWorld(b.x, b.z, b.yaw, STOOP.x, STOOP.door + 0.05);
    for (let g = 0; g < 3; g++) {
      const wx = walkX(b.side) + (r() - 0.5) * 0.4;
      const inPts: [number, number][] = [
        [wx, STREET.front - 0.15],
        [wx, foot[1]],
        foot,
        door,
      ];
      const inPath = path(inPts);
      const climbFrom = inPath.cum[2];
      const off = (g - 1) * 0.35;
      const outPath = path([
        door,
        foot,
        [wx, foot[1]],
        [wx, CROSS.z0 + 0.4],
        [STREET.x + off * 0.8 + (b.side < 0 ? -0.4 : 0.4), CROSS.z0 - CROSS.w - 0.2],
        [TOWER.x + off, CANOPY_Z - 0.2],
        [TOWER.x + off, TOWER.z + TOWER.d / 2 + 0.25],
      ]);
      const [i0, i1] = W.guestsIn;
      const [o0, o1] = W.guestsOut;
      out.push({
        home,
        inAt: i0 + (h / LISTED.length) * (i1 - i0) + g * 0.022,
        outAt: o0 + (h / LISTED.length) * (o1 - o0) + g * 0.012,
        inPath,
        outPath,
        climbFrom,
      });
    }
  });
  return out;
})();

/** Height on a guest's way: the stoop climbs from the sidewalk to the parlor floor over its last leg. */
function stoopY(p: Path, d: number, climbFrom: number, up: boolean) {
  if (up) return GROUND + STOOP.parlor * smooth(climbFrom, p.len, d);
  // Walking out: the first leg (door to foot) comes down.
  return GROUND + STOOP.parlor * (1 - smooth(0, p.cum[1], d));
}

export function guestPose(i: number, t: number, out: Pose): boolean {
  const g = GUESTS[i];
  out.scale = 1;
  if (t < g.inAt) return false;
  if (t < g.outAt) {
    const d = (t - g.inAt) * SPEED.guest;
    if (d >= g.inPath.len) return false; // inside
    out.yaw = along(g.inPath, d, out);
    out.y = stoopY(g.inPath, d, g.climbFrom, true);
    return true;
  }
  const d = (t - g.outAt) * SPEED.guest;
  if (d >= g.outPath.len) return false; // in the hotel
  out.yaw = along(g.outPath, d, out);
  out.y = stoopY(g.outPath, d, 0, false);
  return true;
}

/* ---------------------------------------------------------------- the protests */

type Protester = { city: "seoul" | "tenants" | "owners"; spot: [number, number]; yaw: number; inAt: number; offAt: number; from: [number, number] };

export const PROTESTERS: readonly Protester[] = (() => {
  const r = random(2018);
  const out: Protester[] = [];
  // Each city's protest gathers at the front of its site, close either side of the axis, facing out.
  for (let i = 0; i < 14; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    const spot: [number, number] = [-8.6 + col * 1.0 + row * 0.4 + (r() - 0.5) * 0.15, 8.8 + row * 0.95 + (r() - 0.5) * 0.15];
    out.push({ city: "seoul", spot, yaw: (r() - 0.5) * 0.4, inAt: 0, offAt: 0, from: [spot[0] + (r() - 0.5) * 1.5, 11.95] });
  }
  // Brooklyn: tenant advocates and the homeowners who hosted, two groups a step apart, each turned a little away from
  // the other.
  for (let i = 0; i < 10; i++) {
    const spot: [number, number] = [3.4 + (i % 3) * 0.9 + (r() - 0.5) * 0.12, 8.7 + Math.floor(i / 3) * 0.9 + (r() - 0.5) * 0.12];
    out.push({ city: "tenants", spot, yaw: -0.35 + (r() - 0.5) * 0.2, inAt: 0, offAt: 0, from: [spot[0], 11.95] });
  }
  for (let i = 0; i < 8; i++) {
    const spot: [number, number] = [7.9 + (i % 3) * 0.9 + (r() - 0.5) * 0.12, 8.9 + Math.floor(i / 3) * 0.9 + (r() - 0.5) * 0.12];
    out.push({ city: "owners", spot, yaw: 0.35 + (r() - 0.5) * 0.2, inAt: 0, offAt: 0, from: [spot[0], 11.95] });
  }
  let s = 0;
  let n = 0;
  for (const p of out) {
    const w = p.city === "seoul" ? W.protestSeoul : W.protestNyc;
    const k = p.city === "seoul" ? s++ / 13 : n++ / 17;
    p.inAt = w[0] + k * (w[1] - w[0] - 0.08);
    p.offAt = W.protestOff[0] + k * 0.03;
  }
  return out;
})();

const PROTEST_SPEED = 60;

/** A protester's pose, and how high its sign is held (0 down, 1 up). */
export function protesterPose(i: number, t: number, out: Pose): number {
  const p = PROTESTERS[i];
  out.scale = 1;
  if (t < p.inAt) return -1;
  const walk = Math.hypot(p.spot[0] - p.from[0], p.spot[1] - p.from[1]);
  const seoul = p.city === "seoul";
  const yAt = (x: number, z: number) => (seoul ? groundAt(x, z) : GROUND);
  if (t < p.offAt) {
    const k = Math.min(1, ((t - p.inAt) * PROTEST_SPEED) / walk);
    out.x = p.from[0] + (p.spot[0] - p.from[0]) * k;
    out.z = p.from[1] + (p.spot[1] - p.from[1]) * k;
    out.y = yAt(out.x, out.z);
    out.yaw = k < 1 ? Math.atan2(p.spot[0] - p.from[0], p.spot[1] - p.from[1]) : p.yaw;
    // The sign goes up once it has arrived.
    return k < 1 ? 0 : settle((t - p.inAt) * PROTEST_SPEED - walk, 0, 0.9);
  }
  const k = Math.min(1, ((t - p.offAt) * PROTEST_SPEED) / walk);
  if (k >= 1) return -1;
  out.x = p.spot[0] + (p.from[0] - p.spot[0]) * k;
  out.z = p.spot[1] + (p.from[1] - p.spot[1]) * k;
  out.y = yAt(out.x, out.z);
  out.yaw = Math.atan2(p.from[0] - p.spot[0], p.from[1] - p.spot[1]);
  return 0;
}

/* ---------------------------------------------------------------- counts for the labels */

/** How many of the leaving families are still home at t (out of 28). */
export function familiesHome(t: number) {
  let n = 0;
  for (const f of FAMILIES) if (!f.leaves || t < f.leaveAt) n++;
  return n;
}

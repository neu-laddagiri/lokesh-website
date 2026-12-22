/*
 * CS 1200 as a bead frame on the desk, in centimetres (Y up, the viewer at +Z). The measurements are abacus.json's,
 * shared with tools/blender/v5/build_cs1200.py. Beads are counted from the left of each rod to the right: the week
 * beads one a week, the drops one droplet at a time, and on the top rod the yellow bead, which takes the branch and
 * comes back onto the rod through the joint where the branch merges.
 */

import { span } from "@/components/v5/story/clock";
import { CS1200 } from "@/lib/v5/cs1200";
import A from "./abacus.json";
import { BRANCH, DROPS, SLIPS, WEEKS, done, dropStart, pinLand, slipLand, weekStart } from "./steps";

export const BASE = A.base;
export const FRAME = A.frame;
export const INNER = A.frame.inner / 2;
export const RZ = A.rods.z;
export const ROD = { weeks: A.rods.weeks, drops: A.rods.drops, repo: A.rods.repo } as const;
export const CORK = A.cork;
export const SLIP = A.slip;
export const PIN = A.pin;
export const PLATE = A.plate;
export const WEEK_BEAD = A.weekBead;
export const DROP = A.drop;
export const BEAD = A.bead;
export const BR = A.branch;

const WEEK_N = A.weekBead.count;
const DROP_N = A.drop.count;

/* ---------------------------------------------------------------- the week beads */

/** Week k (0 is week 1) starts as the rightmost bead of the left pile and ends at the far right, the first counted. */
export const weekFrom = (k: number) => -INNER + WEEK_BEAD.len / 2 + WEEK_BEAD.len * (WEEK_N - 1 - k);
export const weekTo = (k: number) => INNER - WEEK_BEAD.len / 2 - WEEK_BEAD.len * k;

/** A flicked bead: it gathers speed along the rod, knocks into the pile, and rebounds a millimetre. */
function flick(t: number, a: number, each: number, from: number, to: number, recoil: number) {
  if (t <= a) return from;
  const s = span(t, a, a + each);
  if (s < 1) return from + (to - from) * s * s;
  return to - Math.sign(to - from) * recoil * Math.sin(Math.PI * span(t, a + each, a + each + 0.03));
}

export const weekX = (k: number, t: number) => flick(t, weekStart(k), WEEKS.each, weekFrom(k), weekTo(k), 0.12);
export const weeksDone = (t: number) => done(t, weekStart, WEEKS.each, WEEK_N);

/* ---------------------------------------------------------------- the drops */

export const dropFrom = (j: number) => -INNER + DROP.edge + DROP.pitch * (DROP_N - 1 - j);
export const dropTo = (j: number) => INNER - DROP.edge - DROP.pitch * j;

/**
 * Drop j's place along its rod and its swing (radians about z; positive swings its foot toward +x). It leans back as
 * it gathers speed, stops against the pile with some speed left, and swings out and back, dying away.
 */
export function dropPose(j: number, t: number) {
  const a = dropStart(j);
  const from = dropFrom(j);
  const to = dropTo(j);
  if (t <= a) return { x: from, swing: 0 };
  const s = span(t, a, a + DROPS.each);
  if (s < 1) return { x: from + (to - from) * s * s * (2 - s), swing: -0.2 * Math.sin(Math.PI * s) * (1 - 1.4 * s) };
  const u = t - (a + DROPS.each);
  return { x: to, swing: u > 0.16 ? 0 : 0.3 * Math.exp(-u / 0.045) * Math.sin((u / 0.05) * Math.PI * 2 + 0.35) };
}

export const dropsDone = (t: number) => done(t, dropStart, DROPS.each, DROP_N);

/* ---------------------------------------------------------------- the slips and pins */

export const slipRest = BASE.t + CORK.t;

/** Slip i: falls like paper (a little drift and turn) onto the cork. */
export function slipPose(i: number, t: number) {
  const land = slipLand(i);
  const s = span(t, land - SLIPS.fall, land);
  const back = 1 - s;
  return {
    on: t >= land - SLIPS.fall,
    y: slipRest + 6 * back ** 1.5,
    dx: 0.9 * Math.sin(s * Math.PI * 1.3) * back * (i % 2 ? -1 : 1),
    yaw: 0.35 * back * (i % 2 ? 1 : -1),
    tilt: 0.3 * Math.sin(s * Math.PI * 2) * back,
  };
}

/** Pin i: comes straight down and is pushed in through its slip; the tip ends `sink` below the slip's face. */
export function pinPose(i: number, t: number) {
  const a = slipLand(i) + SLIPS.pin;
  const s = span(t, a, pinLand(i));
  return { on: t >= a, y: slipRest + SLIP.t - PIN.sink + 5 * (1 - s) ** 2 };
}

export const pinsIn = (t: number) => done(t, (i) => slipLand(i) + SLIPS.pin, SLIPS.push, 3);

/* ---------------------------------------------------------------- the branch and the yellow bead */

function bez(p0: number[], p1: number[], p2: number[], p3: number[], n: number) {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) ** 3;
    const b = 3 * (1 - t) ** 2 * t;
    const c = 3 * (1 - t) * t * t;
    const d = t ** 3;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}

const SPAN = BR.m - BR.s;

/** The branch's centreline from the split (u along the rod, v up from its axis), as build_cs1200.py draws it. */
const PATH = (() => {
  const b = BR.bend;
  const h = BR.rise;
  const up = bez([0, 0], [0.5 * b, 0], [0.5 * b, h], [b, h], 48);
  const down = bez([SPAN - b, h], [SPAN - 0.5 * b, h], [SPAN - 0.5 * b, 0], [SPAN, 0], 48);
  return [...up, ...down];
})();
const LENS = (() => {
  const out = [0];
  for (let i = 1; i < PATH.length; i++) out.push(out[i - 1] + Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]));
  return out;
})();
export const BRANCH_LEN = LENS[LENS.length - 1];
/** Where the bead rests on the open branch: halfway along it. */
const REST = BRANCH_LEN / 2;

/** A point d along the branch (branch frame) and the direction it runs there. */
function along(d: number) {
  const dd = Math.min(BRANCH_LEN, Math.max(0, d));
  let i = 1;
  while (i < LENS.length - 1 && LENS[i] < dd) i++;
  const k = (dd - LENS[i - 1]) / Math.max(1e-6, LENS[i] - LENS[i - 1]);
  const [u0, v0] = PATH[i - 1];
  const [u1, v1] = PATH[i];
  return { u: u0 + (u1 - u0) * k, v: v0 + (v1 - v0) * k, dir: Math.atan2(v1 - v0, u1 - u0) };
}

export const OPEN = (BR.open * Math.PI) / 180;

/** How far the branch stands open (radians about its split): open until the merge, then down, with a small knock. */
export function branchAngle(t: number) {
  const { from, to } = BRANCH.close;
  if (t <= from) return OPEN;
  if (t < to) {
    const s = span(t, from, to);
    return OPEN * (1 - s * s);
  }
  return 0.012 * Math.sin(Math.PI * span(t, to, to + BRANCH.knock));
}

/** A point on the branch in the world (x, y on the plane of the rods), with the branch turned by `angle`. */
function branchPoint(d: number, angle: number) {
  const p = along(d);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: BR.s + p.u * c - p.v * s, y: ROD.repo + p.u * s + p.v * c, rot: p.dir + angle };
}

const smooth = (s: number) => s * s * (3 - 2 * s);

/** The yellow bead: on the rod at the left end, then up onto the open branch, then through the merge to the right. */
export function beadPose(t: number) {
  const onto = BRANCH.onto;
  const through = BRANCH.through;
  const lead = BR.s - BEAD.start;
  const tail = BEAD.end - BR.m;
  if (t <= onto.from) return { x: BEAD.start, y: ROD.repo, rot: 0 };
  if (t < onto.to) {
    const d = smooth(span(t, onto.from, onto.to)) * (lead + REST);
    return d < lead ? { x: BEAD.start + d, y: ROD.repo, rot: 0 } : branchPoint(d - lead, branchAngle(t));
  }
  if (t <= through.from) return branchPoint(REST, branchAngle(t));
  if (t < through.to) {
    const d = REST + smooth(span(t, through.from, through.to)) * (BRANCH_LEN - REST + tail);
    return d < BRANCH_LEN ? branchPoint(d, branchAngle(t)) : { x: BR.m + (d - BRANCH_LEN), y: ROD.repo, rot: 0 };
  }
  return { x: BEAD.end, y: ROD.repo, rot: 0 };
}

/** Where the bead rests on the open branch (for its label). */
export const BEAD_REST = branchPoint(REST, OPEN);

/* ---------------------------------------------------------------- the moving label */

const weekPileMid = (weekTo(0) + weekTo(WEEK_N - 1)) / 2;
const dropPileMid = (dropTo(0) + dropTo(DROP_N - 1)) / 2;
const latest = (t: number, start: (i: number) => number, n: number) => {
  let k = 0;
  while (k + 1 < n && start(k + 1) <= t) k++;
  return k;
};

/**
 * The words that ride with what is moving: the week each bead stands for as it is counted (then the term), and each
 * droplet's name as it slides (then the count). Null when nothing is moving.
 */
export function mover(t: number): { text: string; at: [number, number, number]; o: number } | null {
  if (t > WEEKS.from - 0.04 && t < WEEKS.to + 0.25) {
    const o = Math.min(span(t, WEEKS.from - 0.04, WEEKS.from + 0.02), 1 - span(t, WEEKS.to + 0.15, WEEKS.to + 0.24));
    if (weeksDone(t) === WEEK_N) {
      const first = CS1200.weeks[0].date;
      return { text: `${WEEK_N} weeks, ${first} to ${CS1200.lastDayShort}`, at: [weekPileMid, ROD.weeks + WEEK_BEAD.r + 0.4, RZ], o };
    }
    const k = latest(t, weekStart, WEEK_N);
    const w = CS1200.weeks[k];
    return { text: `Week ${w.n}, ${w.date}`, at: [weekX(k, t), ROD.weeks + WEEK_BEAD.r + 0.4, RZ], o };
  }
  if (t > DROPS.from - 0.04 && t < DROPS.to + 0.25) {
    const o = Math.min(span(t, DROPS.from - 0.04, DROPS.from + 0.02), 1 - span(t, DROPS.to + 0.15, DROPS.to + 0.24));
    if (dropsDone(t) === DROP_N) return { text: `${DROP_N} droplets`, at: [dropPileMid, ROD.drops + DROP.ring + 0.5, RZ], o };
    const j = latest(t, dropStart, DROP_N);
    return { text: CS1200.droplets[j], at: [dropPose(j, t).x, ROD.drops + DROP.ring + 0.5, RZ], o };
  }
  return null;
}

export const PILES = { weeks: weekPileMid, drops: dropPileMid } as const;

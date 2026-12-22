import { ease } from "@/components/v5/story/clock";
import { BAND, PEGS, type XZ } from "./layout";
import { BANDS, MOVES, STEP, bandAt } from "./steps";

/*
 * The topic pegs as a graph: pegs are vertices (0 to 8 here, 1 to 9 on the caps), bands are edges. The story owns the
 * bands until the reader's turn; from then the reader's own bands hold until the story moves to another step.
 */

export type Edge = readonly [number, number];

/** A band as drawn: from peg `a` to peg `b`, or, while it is being stretched or carried, to a point. */
export type BandPose = { a: number; b: number; to: XZ | null; moving: boolean };

export const PEG_COUNT = PEGS.length;

/** The syllabus's order: 1 to 2, 2 to 3, ... 8 to 9. */
export const PATH: readonly Edge[] = Array.from({ length: PEG_COUNT - 1 }, (_, k) => [k, k + 1] as const);

/** The band the story moves in the graph step: 5 to 6 comes off 6 (index 5) and goes onto 2 (index 1). */
const MOVED = 4;
const OFF_PEG = 5;
const ON_PEG = 1;

const lerp2 = (p: XZ, q: XZ, k: number): XZ => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];

/** The story's bands at story time t. */
export function scriptedBands(t: number): BandPose[] {
  const out: BandPose[] = [];
  for (let k = 0; k < PATH.length; k++) {
    const [a, b] = PATH[k];
    const t0 = bandAt(k);
    if (t < t0) break;
    if (t < t0 + BANDS.each) {
      out.push({ a, b, to: lerp2(PEGS[a], PEGS[b], ease(t, t0, t0 + BANDS.each)), moving: true });
      continue;
    }
    if (k !== MOVED) {
      out.push({ a, b, to: null, moving: false });
      continue;
    }
    // The graph step's demonstration: off 6, onto 2, and back.
    const g = STEP.graph;
    const [o0, o1] = MOVES.off;
    const [b0, b1] = MOVES.back;
    if (t < g + o0 || t >= g + b1) out.push({ a, b, to: null, moving: false });
    else if (t < g + o1) out.push({ a, b, to: lerp2(PEGS[OFF_PEG], PEGS[ON_PEG], ease(t, g + o0, g + o1)), moving: true });
    else if (t < g + b0) out.push({ a, b: ON_PEG, to: null, moving: false });
    else out.push({ a, b: ON_PEG, to: lerp2(PEGS[ON_PEG], PEGS[OFF_PEG], ease(t, g + b0, g + b1)), moving: true });
  }
  return out;
}

/** The bands that are on two pegs. */
export const edgesOf = (bands: readonly BandPose[]): Edge[] => bands.filter((b) => !b.to).map((b) => [b.a, b.b] as const);

export type GraphStats = {
  bands: number;
  /** Connected pieces. */
  pieces: number;
  /** Independent loops: bands - pegs + pieces. */
  loops: number;
  /** Steps from peg 1 along bands, -1 where peg 1 cannot reach. */
  depth: number[];
};

export function graphStats(edges: readonly Edge[]): GraphStats {
  const adj: number[][] = Array.from({ length: PEG_COUNT }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const seen = new Array<number>(PEG_COUNT).fill(-1);
  let pieces = 0;
  let depthFromOne: number[] = [];
  for (let s = 0; s < PEG_COUNT; s++) {
    if (seen[s] >= 0) continue;
    pieces++;
    // Breadth first, so the depths from peg 1 are the fewest bands.
    const depth = new Array<number>(PEG_COUNT).fill(-1);
    depth[s] = 0;
    seen[s] = pieces;
    const queue = [s];
    for (let i = 0; i < queue.length; i++) {
      const v = queue[i];
      for (const w of adj[v]) {
        if (depth[w] >= 0) continue;
        depth[w] = depth[v] + 1;
        seen[w] = pieces;
        queue.push(w);
      }
    }
    if (s === 0) depthFromOne = depth;
  }
  return { bands: edges.length, pieces, loops: edges.length - PEG_COUNT + pieces, depth: depthFromOne };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The model's answer, as short as a label: "1 piece, no loop". */
export function graphLabel(s: GraphStats) {
  return `${plural(s.pieces, "piece", "pieces")}, ${s.loops === 0 ? "no loop" : plural(s.loops, "loop", "loops")}`;
}

/** The same answer as a sentence, for screen readers. */
export function graphSentence(s: GraphStats) {
  const reach = s.depth.filter((d) => d >= 0).length;
  const whole = s.pieces === 1 ? "The graph is connected" : `The graph is in ${s.pieces} pieces`;
  const loops = s.loops === 0 ? "with no loop" : `with ${plural(s.loops, "loop", "loops")}`;
  return `${plural(s.bands, "band", "bands")}. ${whole}, ${loops}. Peg 1 reaches ${reach} of ${PEG_COUNT} pegs.`;
}

/* ---------------------------------------------------------------- the reader's bands */

/** A band in the reader's hand: `fixed` stays on its peg, the other end follows the pointer. */
export type Drag = { band: number; fixed: number; from: number; to: XZ; touch: boolean } | null;

export type GraphStore = ReturnType<typeof createGraphStore>;

/**
 * The reader's board: null until their first change; then their bands, which hold until the story moves to another
 * step. `drag` is the band in hand, `picked` a peg chosen from the keyboard. `version` counts changes.
 */
export function createGraphStore() {
  const s = {
    edges: null as Edge[] | null,
    step: -1,
    drag: null as Drag,
    picked: -1,
    /** A peg the reader is over while carrying a band. */
    over: -1,
    version: 0,
  };
  return {
    state: s,
    /** The bands to draw at story time t. */
    bands(t: number): BandPose[] {
      if (s.edges && Math.floor(t) !== s.step) {
        s.edges = null;
        s.drag = null;
        s.picked = -1;
        s.version++;
      }
      if (!s.edges) return scriptedBands(t);
      const out: BandPose[] = s.edges.map(([a, b], i) => (s.drag && s.drag.band === i ? { a: s.drag.fixed, b, to: s.drag.to, moving: true } : { a, b, to: null, moving: false }));
      if (s.drag && s.drag.band === -1) out.push({ a: s.drag.fixed, b: s.drag.fixed, to: s.drag.to, moving: true });
      return out;
    },
    /** Takes the board over from the story at time t, if the reader has not already. */
    own(t: number) {
      if (s.edges && Math.floor(t) === s.step) return s.edges;
      s.edges = edgesOf(scriptedBands(t));
      s.step = Math.floor(t);
      s.version++;
      return s.edges;
    },
    /** Why a band may not join a and b (ignoring band `skip`), or null if it may. */
    refuse: (a: number, b: number, skip = -1) => refusal(s.edges, a, b, skip),
    canJoin: (a: number, b: number, skip = -1) => refusal(s.edges, a, b, skip) === null,
    set(edges: Edge[]) {
      s.edges = edges;
      s.version++;
    },
  };
}

/** Where a band end sits on its peg's shank, by its height slot (so bands on one peg do not overlap). */
export const bandHeight = (i: number) => BAND.y + (i % 3) * 0.27;

function refusal(edges: readonly Edge[] | null, a: number, b: number, skip: number): string | null {
  if (a === b) return "That is the same peg. Pick two different pegs.";
  if (edges?.some(([x, y], i) => i !== skip && ((x === a && y === b) || (x === b && y === a)))) {
    return `A band already joins ${a + 1} and ${b + 1}.`;
  }
  const k = caughtOn(a, b);
  return k >= 0 ? `A band from ${a + 1} to ${b + 1} would catch on peg ${k + 1}.` : null;
}

/**
 * The peg a straight band from a to b would run into, or -1. A rubber band cannot pass through a peg: on the grid,
 * 1 to 9 catches on 5, and 1 to 3 on 2.
 */
export function caughtOn(a: number, b: number) {
  const [ax, az] = PEGS[a];
  const [bx, bz] = PEGS[b];
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  for (let k = 0; k < PEG_COUNT; k++) {
    if (k === a || k === b) continue;
    const [px, pz] = PEGS[k];
    const u = ((px - ax) * dx + (pz - az) * dz) / len2;
    if (u <= 0 || u >= 1) continue;
    if (Math.hypot(px - (ax + dx * u), pz - (az + dz * u)) < BAND.wrap + 0.4) return k;
  }
  return -1;
}

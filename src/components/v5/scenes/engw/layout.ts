import { SITES, siteOf } from "@/lib/v5/engw";
import MAP from "./map.json";

/*
 * The city model in centimetres on the desk (Y up, north is -Z): central Boston at 1:5,000 (1 cm = 50 m), its
 * buildings at true height. map.json is written by tools/blender/v5/build_engw.py with the model; its anchors are where
 * each site's flag stands (a roof, or the street), measured from the underside of the model's acrylic sheet. The birch
 * base board is drawn on the site, under the model.
 */

type V3 = readonly [number, number, number];

/** The base board: birch ply, BASE cm thick, the map plus a margin all round. */
export const BASE = { h: 1.6, margin: 3 } as const;
export const MAP_W = MAP.widthCm;
export const MAP_H = MAP.heightCm;
export const BOARD = { w: MAP.widthCm + 2 * BASE.margin, d: MAP.heightCm + 2 * BASE.margin } as const;
/** The ground card's top, where the buildings stand. */
export const GROUND = BASE.h + MAP.groundCm;
export const SCALE = MAP.scale;

/** JSON arrays have no length in their type: each anchor is checked once and kept as a point, lifted onto the base. */
const ANCHORS: ReadonlyMap<string, V3> = new Map(
  Object.entries(MAP.anchors).map(([id, a]): [string, V3] => {
    if (a.length !== 3) throw new Error(`ENGW map: anchor ${id} is not a point`);
    return [id, [a[0], a[1] + BASE.h, a[2]]];
  }),
);
for (const s of SITES) if (!ANCHORS.has(s.id)) throw new Error(`ENGW map: no anchor for ${s.id}; rebuild the model`);

export const anchorOf = (id: string): V3 => {
  const a = ANCHORS.get(id);
  if (!a) throw new Error(`ENGW map: no anchor for ${id}`);
  return a;
};

/**
 * A flag pin: a steel rod pushed into the model where the site is, a yellow card flag at its top with the slide's
 * number. The rods all reach the same height, so the thread tied under the flags runs level, clear of every building
 * under it (the tallest the thread passes is about 3.4 cm; the model's tallest, 4.8).
 */
export const FLAG = {
  /** Where the thread is tied, above the street. */
  tie: 4.3,
  /** The flag card: width, height, thickness; it starts just above the tie. */
  w: 1.9,
  h: 1.25,
  t: 0.035,
  rod: 0.045,
  /** How far the rod goes into the card or roof. */
  push: 0.35,
} as const;
export const TIE_Y = GROUND + FLAG.tie;
export const FLAG_TOP = TIE_Y + 0.12 + FLAG.h;

/** The sites in the StoryMap's order, as flag positions. */
export const ROUTE = SITES.map((s) => ({ id: s.id, slide: s.slide, at: anchorOf(s.id) }));

/** A word over a flag: a little above its top. */
export const overFlag = (id: string, lift = 0.5): V3 => {
  const [x, , z] = anchorOf(id);
  return [x, FLAG_TOP + lift, z];
};

/** Where the city's name sits: over the Common, the park east of the Public Garden (from the model's print). */
export const CENTRE: V3 = [22, GROUND, -4];

/**
 * The side each tour step is seen from, as a direction on the map (x east, z south): across the line between its two
 * flags, so they stand side by side. Slides 1 and 2 from the south-west, the two Gardens (one north of the other) from
 * the east, slides 5 and 6 from the east-south-east.
 */
export const FACING: Readonly<Record<string, readonly [number, number]>> = {
  grounds: [-1, 1],
  fenway: [-1, 1],
  "boston-garden": [1, 0.3],
  "td-garden": [1, 0.3],
  finish: [0.88, 0.47],
  matthews: [0.88, 0.47],
};

/**
 * Which way each flag's face points (degrees from south, toward east): between its step's camera and the sun (which
 * stands to the south-west), so the card is read and lit at once. A face turned east, away from the sun, goes olive.
 */
export const FLAG_FACE: Readonly<Record<string, number>> = {
  grounds: -45,
  fenway: -45,
  "boston-garden": 35,
  "td-garden": 35,
  finish: 20,
  matthews: 20,
};

/** The side of its rod each card hangs from (1: the face's right). TD Garden's hangs away from Boston Garden's. */
export const HANG: Readonly<Record<string, 1 | -1>> = { "td-garden": -1 };

/* ---------------------------------------------------------------- the thread */

/** The thread between two flags: tied under each flag, sagging a little (0.4% of its span) in the middle. */
const SAG = 0.004;

export type ThreadPoint = { x: number; y: number; z: number; run: number };

/**
 * The whole thread, flag 1 to flag 6, as points every `step` cm with `run` (cm of thread from flag 1). `legs[k]` is
 * the run where leg k (flag k+1 to flag k+2) starts; the last entry is the total.
 */
export function threadPath(step = 0.4) {
  const pts: ThreadPoint[] = [];
  const legs: number[] = [0];
  let run = 0;
  for (let k = 0; k + 1 < ROUTE.length; k++) {
    const [ax, , az] = ROUTE[k].at;
    const [bx, , bz] = ROUTE[k + 1].at;
    const span = Math.hypot(bx - ax, bz - az);
    const n = Math.max(2, Math.ceil(span / step));
    for (let i = k === 0 ? 0 : 1; i <= n; i++) {
      const u = i / n;
      const p = { x: ax + (bx - ax) * u, y: TIE_Y - SAG * span * 4 * u * (1 - u), z: az + (bz - az) * u, run: 0 };
      if (pts.length) {
        const q = pts[pts.length - 1];
        run += Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
      }
      p.run = run;
      pts.push(p);
    }
    legs.push(run);
  }
  return { pts, legs, total: run };
}

/** Each leg's length on the model, flag k+1 to flag k+2 (cm). */
export const LEG_CM = ROUTE.slice(1).map((s, k) => {
  const [ax, , az] = ROUTE[k].at;
  const [bx, , bz] = s.at;
  return Math.hypot(bx - ax, bz - az);
});

export const siteName = (id: string) => siteOf(id).label;

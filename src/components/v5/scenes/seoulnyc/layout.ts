/*
 * Seoul and New York City as one presentation model, in centimetres on the desk (Y up, the far side is -Z).
 *
 * A birch-ply plinth carries two sites cut from card, with a steel rail between them as the comparison axis. On the
 * left, Seoul: a lane in Bukchon climbing a contoured hillside, thirty hanoks along it and the hanok hotel at its head.
 * On the right, New York City: a Brooklyn street of brownstones on flat card, the hotel tower across the cross street.
 * In front lie the instruments: the curfew dial (left), the deck's norms as word tiles across the axis, and the key
 * rack of short-term listings (right). Each city's timeline runs along the plinth's front edge.
 *
 * Buildings and figures are at 1:300 (tools/blender/v5/build_seoulnyc.py builds them; its LOT, INN, ROW and TOWER
 * sizes are the ones here). A part's front is its +Z; its origin is on the ground at the middle of its lot.
 */

/* ---------------------------------------------------------------- the plinth and the sites */

export const PLINTH = { w: 80, d: 70, t: 4, z0: -38, z1: 32 } as const;
/** The plinth's top: everything stands on it. */
export const TOP = PLINTH.t;
/** One sheet of card: the sites' base, and each contour of the hill. */
export const CARD = 0.5;
/** Street level on both sites (the base card's top). */
export const GROUND = TOP + CARD;

export const SITES = {
  seoul: { x0: -38.5, x1: -2.5, z0: -37, z1: 12 },
  nyc: { x0: 2.5, x1: 38.5, z0: -37, z1: 12 },
} as const;

/** The steel rail between the sites (the kit's Proto_Rail): 1.4 cm wide, its front end at the timeline's rail. */
export const RAIL = { w: 1.4, h: 0.8, front: 27, back: -37.5 } as const;

/* ---------------------------------------------------------------- Seoul: the hill and the lane */

/**
 * The hillside's height above the base card at (x, z): it rises toward the back about a millimetre per centimetre,
 * a little toward the left, with a shoulder behind the lane's head. Contours are cut every CARD.
 */
export function hill(x: number, z: number) {
  const back = 0.102 * (11 - z);
  const left = 0.05 * (-22 - x);
  const shoulder = 1.2 * Math.exp(-((x + 36) ** 2 + (z + 24) ** 2) / 120);
  return Math.max(0, back + left + shoulder);
}

/** The card stack's top at (x, z), above the base: whole contours only. */
export const levelAt = (x: number, z: number) => Math.floor(hill(x, z) / CARD + 1e-6) * CARD;
/** How many contours stand above the base anywhere on the site. */
export const CONTOURS = Math.ceil(hill(SITES.seoul.x0, SITES.seoul.z0) / CARD);

/** The lane: an S of 1.6 cm either way about x = -22, from its foot at the site's front to its head at the hotel. */
export const LANE = { x: -22, amp: 1.6, foot: 11.6, head: -33.6, half: 0.85 } as const;
const PERIOD = LANE.foot - LANE.head;

const laneX = (z: number) => LANE.x + LANE.amp * Math.sin((2 * Math.PI * (LANE.foot - z)) / PERIOD);

/** The lane's centre line as a table of arc length, sampled every millimetre of z. */
const TABLE = (() => {
  const out: { s: number; x: number; z: number }[] = [];
  let s = 0;
  let px = laneX(LANE.foot);
  let pz = LANE.foot;
  for (let z = LANE.foot; z >= LANE.head - 1e-6; z -= 0.1) {
    const x = laneX(z);
    s += Math.hypot(x - px, z - pz);
    out.push({ s, x, z });
    px = x;
    pz = z;
  }
  return out;
})();
/** The lane's length along its centre line. */
export const LANE_LEN = TABLE[TABLE.length - 1].s;

export type LanePoint = { x: number; z: number; tx: number; tz: number; nx: number; nz: number };

/**
 * A point on the lane at arc length s (0 at its foot; negative runs straight on out of the site's front), u across it
 * (positive toward the right-hand row, seen walking up). t is the way up the lane; n points to the right-hand row.
 */
export function laneAt(s: number, u = 0, out: LanePoint = { x: 0, z: 0, tx: 0, tz: -1, nx: 1, nz: 0 }): LanePoint {
  let x: number;
  let z: number;
  let tx: number;
  let tz: number;
  if (s <= 0) {
    const a = TABLE[0];
    const b = TABLE[1];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    tx = (b.x - a.x) / d;
    tz = (b.z - a.z) / d;
    x = a.x + tx * s;
    z = a.z + tz * s;
  } else if (s >= LANE_LEN) {
    const a = TABLE[TABLE.length - 2];
    const b = TABLE[TABLE.length - 1];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    tx = (b.x - a.x) / d;
    tz = (b.z - a.z) / d;
    x = b.x + tx * (s - LANE_LEN);
    z = b.z + tz * (s - LANE_LEN);
  } else {
    let lo = 0;
    let hi = TABLE.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (TABLE[mid].s < s) lo = mid;
      else hi = mid;
    }
    const a = TABLE[lo];
    const b = TABLE[hi];
    const k = (s - a.s) / Math.max(1e-6, b.s - a.s);
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    tx = (b.x - a.x) / d;
    tz = (b.z - a.z) / d;
    x = a.x + (b.x - a.x) * k;
    z = a.z + (b.z - a.z) * k;
  }
  out.nx = -tz;
  out.nz = tx;
  out.x = x + out.nx * u;
  out.z = z + out.nz * u;
  out.tx = tx;
  out.tz = tz;
  return out;
}

/** A hanok lot (the kit's LOT): 2.9 cm along the lane, 3.7 deep. */
export const LOT = { w: 2.9, d: 3.7 } as const;
/** The hanok hotel's lot (the kit's INN). */
export const INN_LOT = { w: 6.2, d: 5.0 } as const;
/** Where the first lot starts along the lane. */
const LOT_S0 = 0.4;

export type HanokKind = "A" | "B" | "C";
export type Lot = {
  /** 0 to 29: left row first, foot to head, then the right row. */
  i: number;
  side: -1 | 1;
  /** Along the lane (cm). */
  s: number;
  x: number;
  z: number;
  /** The house's floor: the highest contour under its lot, above GROUND (a stone base fills down to `base`). */
  level: number;
  /** The lowest contour under its lot. */
  base: number;
  yaw: number;
  kind: HanokKind;
  /** The order it is set down in, front to back. */
  order: number;
};

/** Which plan each lot has, so no two neighbours match (B is A mirrored). */
const KINDS: readonly HanokKind[] = ["A", "C", "B", "A", "B", "C", "B", "A", "C", "A", "B", "C", "B", "C", "A"];

/** The thirty lots, fifteen a side, each turned to face the lane. */
export const LOTS: readonly Lot[] = (() => {
  const out: Lot[] = [];
  const p: LanePoint = { x: 0, z: 0, tx: 0, tz: -1, nx: 1, nz: 0 };
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 15; k++) {
      const s = LOT_S0 + LOT.w * (k + 0.5);
      laneAt(s, side * (LANE.half + LOT.d / 2), p);
      // Facing the lane: the front points back across it.
      const fx = -side * p.nx;
      const fz = -side * p.nz;
      const yaw = Math.atan2(fx, fz);
      const [level, base] = footprint(p.x, p.z, yaw, LOT.w, LOT.d);
      out.push({
        i: out.length,
        side,
        s,
        x: p.x,
        z: p.z,
        level,
        base,
        yaw,
        kind: KINDS[(k + (side > 0 ? 7 : 0)) % KINDS.length],
        order: k * 2 + (side > 0 ? 1 : 0),
      });
    }
  }
  return out;
})();

/** The highest and lowest contour under a w x d footprint at (x, z), turned by yaw. */
function footprint(x: number, z: number, yaw: number, w: number, d: number): [number, number] {
  let hi = -Infinity;
  let lo = Infinity;
  for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const [px, pz] = toWorld(x, z, yaw, (u * w * 0.46), (v * d * 0.46));
    const l = levelAt(px, pz);
    hi = Math.max(hi, l);
    lo = Math.min(lo, l);
  }
  return [hi, lo];
}

/** The two lots whose families stay: across the lane from each other, near its foot. */
export const STAYING = [2, 15 + 2] as const;

/** The hanok hotel at the lane's head, facing down it. */
export const INN = (() => {
  const s = LOT_S0 + LOT.w * 15 + INN_LOT.d / 2 + 0.15;
  const p = laneAt(s);
  const yaw = Math.atan2(-p.tx, -p.tz);
  const [level, base] = footprint(p.x, p.z, yaw, INN_LOT.w, INN_LOT.d);
  return { s, x: p.x, z: p.z, yaw, level, base };
})();

/** A point in a part's own frame (front +Z) to the desk, for a part at (x, z) turned by yaw. */
export function toWorld(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw);
  const n = Math.sin(yaw);
  return [cx + lx * c + lz * n, cz - lx * n + lz * c];
}

/** In a lot's own frame: where a family stands in the courtyard, and the gate's middle, by plan (the kit's numbers). */
export const HANOK_SPOTS: Record<HanokKind, { court: [number, number]; gate: [number, number] }> = {
  A: { court: [-0.62, 0.55], gate: [-0.71, 1.75] },
  B: { court: [0.62, 0.55], gate: [0.71, 1.75] },
  C: { court: [0, 0.6], gate: [0, 1.75] },
};
/** The hotel's courtyard, in its own frame. */
export const INN_COURT = { x: [-1.3, 1.3], z: [-0.9, 0.9], gate: [0, 2.6] } as const;

/* ---------------------------------------------------------------- New York City: the street and the tower */

/** The street: its axis at x = 22; a 3 cm roadway and 1 cm sidewalks, between the building lines at 19.5 and 24.5. */
export const STREET = { x: 22, road: 3, walk: 1, front: 12, rowFront: 10 } as const;
export const BUILD_LINE = [STREET.x - STREET.road / 2 - STREET.walk, STREET.x + STREET.road / 2 + STREET.walk] as const;
/** A brownstone lot (the kit's ROW). */
export const ROW = { w: 2.03, d: 4.57 } as const;
/** The cross street behind the rows. */
export const CROSS = { z0: STREET.rowFront - 15 * ROW.w, w: 4.5 } as const;

export type Brownstone = { i: number; side: -1 | 1; k: number; x: number; z: number; yaw: number; order: number };

/** Fifteen a side, fronts on the street. */
export const BROWNSTONES: readonly Brownstone[] = (() => {
  const out: Brownstone[] = [];
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 15; k++) {
      out.push({
        i: out.length,
        side,
        k,
        x: side < 0 ? BUILD_LINE[0] - ROW.d / 2 : BUILD_LINE[1] + ROW.d / 2,
        z: STREET.rowFront - ROW.w * (k + 0.5),
        yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2,
        order: k * 2 + (side > 0 ? 1 : 0),
      });
    }
  }
  return out;
})();

/** In a brownstone's own frame: the stoop's foot and the door (the kit's numbers), and the parlor floor's height. */
export const STOOP = { x: 0.58, foot: 2.2, door: 1.25, parlor: 0.95 } as const;

/** The homes let to visitors: three guests each. An illustration of where the guests stay, not a count. */
export const LISTED = [2, 6, 11, 15 + 3, 15 + 8, 15 + 13] as const;

/** The hotel tower (the kit's TOWER) across the cross street, facing up the street; its canopy's front edge. */
export const TOWER = { x: STREET.x, z: CROSS.z0 - CROSS.w - 6.2, w: 10, d: 8, h: 17.8 } as const;
export const CANOPY_Z = TOWER.z + TOWER.d / 2 + 1.1;

/* ---------------------------------------------------------------- the instruments */

/** The curfew dial: a 24-hour face, tilted toward the viewer on a ply stand. */
export const DIAL = { x: -30.5, z: 19.6, r: 5.0, tilt: 0.42, lift: 0.25 } as const;

/**
 * The deck's norms: a row of two tiles across the axis for each, back to front (collectivism, power distance, Hall's
 * context), Seoul's tile left of the rail and New York's right. Every tile is the same size: only its words differ.
 */
export const NORMS = { gap: 1.2, len: 9.2, depth: 3.4, t: 0.5, rows: [15.6, 19.8, 24.0] as readonly number[] } as const;

/** The key rack: 10 by 10 hooks on a ply board leaning back, a tag on each, every listing before the law. */
export const RACK = { x: 30.5, z: 19.2, pitch: 0.95, n: 10, board: 10.8, lean: 0.4, yaw: -0.22, foot: 1.1, left: 9 } as const;
/** Where the tags that come off land: a loose heap on the plinth, in front of the rack and to its left. */
export const HEAP = { x: 24.5, z: 24.2, w: 8, d: 4.2 } as const;

/**
 * The timeline rail along the plinth's front edge: a ply prism whose face slopes up toward the back, a steel plate on
 * it for each city. Its profile (z, height above the plinth): front (front, low) to back (back, high).
 */
export const TRAIL = { x: 39.3, front: 31.6, back: 27.4, low: 0.7, high: 3.0 } as const;
/** The face's slope (radians from level) and length. */
export const SLOPE = Math.atan2(TRAIL.high - TRAIL.low, TRAIL.front - TRAIL.back);
export const SLOPE_LEN = Math.hypot(TRAIL.high - TRAIL.low, TRAIL.front - TRAIL.back);
/** The plates: their x ranges, and their printed height up the slope. */
export const PLATE = { seoul: [-38.8, -1.2] as const, nyc: [1.2, 38.8] as const, h: SLOPE_LEN - 0.3, t: 0.1 } as const;
export const YEARS = { from: 1915, to: 2030 } as const;
/** Where the year scale runs on each plate (cm from the plate's left end). */
export const SCALE = { from: 10.0, to: 36.9 } as const;
export const yearX = (plate: "seoul" | "nyc", year: number) => {
  const x0 = plate === "seoul" ? PLATE.seoul[0] : PLATE.nyc[0];
  return x0 + SCALE.from + ((year - YEARS.from) / (YEARS.to - YEARS.from)) * (SCALE.to - SCALE.from);
};

/** The plain massing round the Brooklyn block: neighbouring blocks, and either side of the hotel. The front-left one
 * stops short of the site's edge, leaving room where the protest gathers. */
export const CONTEXT: readonly { x0: number; x1: number; z0: number; z1: number; h: number }[] = [
  { x0: 3.6, x1: 13.8, z0: -20.4, z1: -10.8, h: 4.2 },
  { x0: 3.6, x1: 13.8, z0: -10.4, z1: -0.4, h: 4.7 },
  { x0: 3.6, x1: 13.8, z0: 0.0, z1: 7.0, h: 3.9 },
  { x0: 30.2, x1: 37.6, z0: -20.4, z1: -5.2, h: 4.4 },
  { x0: 30.2, x1: 37.6, z0: -4.8, z1: 10.0, h: 4.0 },
  { x0: 3.6, x1: 15.6, z0: -36.2, z1: -25.8, h: 5.4 },
  { x0: 28.4, x1: 37.6, z0: -36.2, z1: -25.8, h: 4.8 },
];

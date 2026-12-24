/*
 * The Parthenon, block by block, in metres. +x is east, -z is north, y = 0 is the ground beside the lowest step.
 *
 * Measurements are the usual survey figures: 8 by 17 columns, 30.88 by 69.50 m on the top step, columns 10.43 m tall and
 * 4.29 m apart (3.68 m at the corners), beams, frieze and cornice above. The blocks are one kind of each (the kit,
 * tools/blender/v5/build_parthenon.py), set where they belong. What came down in 1687 and what was put back since
 * follows the Acropolis Restoration Service: the middle of the building, eight columns on the north side, six on the
 * south, all but one column of the inner east porch.
 */

export type V3 = readonly [number, number, number];

export type Kind =
  | "Drum"
  | "DrumBroken"
  | "Capital"
  | "Architrave"
  | "Triglyph"
  | "Metope"
  | "Geison"
  | "Raking"
  | "RoofUpper"
  | "RoofLower"
  | "Ridge"
  | "Ashlar"
  | "AshlarBroken"
  | "BeamBroken"
  | "ChunkA"
  | "ChunkB"
  | "ChunkC"
  | "Slab";

/**
 * What became of a block after 1687.
 * stands: still in its place. gone: blown away. lies: on the ground beside the temple, for good.
 * back: fell, and was set back in its place. new: fell, and its place was filled with new marble.
 */
export type Fate = "stands" | "gone" | "lies" | "back" | "new";

export type Stone = {
  kind: Kind;
  /** The middle of its foot. */
  at: V3;
  /** Turned about the vertical: 0 faces south, +90 degrees east. */
  turn: number;
  /** Tilted along its own length (the gable's cornice), then down its own front (the roof). */
  tip: number;
  pitch: number;
  size: V3;
  /** Rise of its top along its length (a gable's wall slabs). */
  lean: number;
  /** When it goes up: 0 first, 1 last. */
  when: number;
  fate: Fate;
  /** When it goes back: 0 first, 1 last. */
  again: number;
  /** Where it lies after 1687 (for `lies` and `back`). */
  down: V3 | null;
  /** A number of its own, 0 to 1, for its tone, its spin and its timing. */
  seed: number;
};

/* ---------------------------------------------------------------- the survey */

export const GROUND = 0;
/** The three steps: height of each, and how far each stands out past the one above. */
const STEP_H = 0.53;
const STEP_OUT = 0.7;
export const FLOOR = STEP_H * 3;
/** Half the top step. */
export const HALF_L = 34.75;
export const HALF_W = 15.44;

/** Column axes along the sides (17) and across the fronts (8). */
export const AXES_X = Array.from({ length: 17 }, (_, i) => (i === 0 ? 33.71 : i === 16 ? -33.71 : 30.03 - (i - 1) * 4.29));
export const AXES_Z = [14.405, 10.725, 6.435, 2.145, -2.145, -6.435, -10.725, -14.405] as const;

const DRUMS = 11;
const SHAFT = 9.57;

const R_FOOT = 0.9525;
const R_NECK = 0.7405;
const CAPITAL_H = 0.86;
/** Undersides: the beams, the frieze, the cornice, the gables. */
export const BEAM_Y = FLOOR + SHAFT + CAPITAL_H;
const FRIEZE_Y = BEAM_Y + 1.35;
const CORNICE_Y = FRIEZE_Y + 1.35;
const GABLE_Y = CORNICE_Y + 0.6;
/** Outer faces of beams and frieze. */
const FACE_X = 34.595;
const FACE_Z = 15.29;
const SLOPE = (13.5 * Math.PI) / 180;
const RISE = Math.tan(SLOPE);
/** The gable cornice's underside, and the roof tiles', at the middle line. */
const RAKE_TOP = GABLE_Y + 3.52;
const TILE_TOP = RAKE_TOP + 0.42;
export const RIDGE_Y = TILE_TOP + 0.4;

/** The walled hall and its porches, on two low steps of their own. */
const CELLA_L = 29.9;
const CELLA_W = 10.86;
const CELLA_FLOOR = FLOOR + 0.7;
const WALL_Z = 10.3;

const COURSE_H = 1.04;
const PORCH_X = 29.0;
export const PORCH_Z = [10.0, 6.26, 2.09, -2.09, -6.26, -10.0] as const;

const SOUTH = 0;
const EAST = Math.PI / 2;
const NORTH = Math.PI;
const WEST = -Math.PI / 2;

/* ---------------------------------------------------------------- numbers that look thrown, and are always the same */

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

/* ---------------------------------------------------------------- what stands today */

/** Columns are counted from the east front, 1 to 17. */
const NORTH_FELL = (n: number) => n >= 4 && n <= 11;
const SOUTH_FELL = (n: number) => n >= 6 && n <= 11;
/** Drums set back up on the south side's fallen columns. */
const SOUTH_AGAIN: Record<number, number> = { 6: 8, 7: 5, 8: 3, 9: 2, 10: 3, 11: 6 };
/** The porches' columns: 10 drums and a capital. The east one, south to north, as it stands after the repairs. */
const PORCH_WHOLE = 11;
const PRONAOS_AGAIN = [PORCH_WHOLE, PORCH_WHOLE, 6, 4, 5, PORCH_WHOLE] as const;

/** How many courses of the hall's side walls stood after 1687, and after the repairs, at x. */
function wallAfter(x: number, north: boolean, wobble: number) {
  const k = Math.min(1, Math.max(0, (-x - 2) / 22));
  const high = 12 * k ** 1.5;
  return Math.max(1, Math.round(high + (north ? 1 : 2) + wobble * 1.6));
}
function wallToday(x: number, north: boolean, wobble: number) {
  const k = Math.min(1, Math.max(0, (-x + 14) / 34));
  return Math.max(wallAfter(x, north, wobble), Math.round((north ? 2 : 3) + 8.5 * k + wobble * 1.2));
}

/* ---------------------------------------------------------------- putting it up */

type Put = Partial<Omit<Stone, "kind" | "at" | "seed">> & { kind: Kind; at: V3 };

export function buildTemple() {
  const stones: Stone[] = [];
  const r = rng(447);

  /** Where the blast came from. */
  const heart: V3 = [-4, 4, 0];

  /** A place on the ground beside the temple for a fallen block that came from `at`. */
  const lying = (at: V3): V3 => {
    const side = Math.abs(at[2]) < 2 ? (r() < 0.5 ? 1 : -1) : Math.sign(at[2]);
    const out = HALF_W + STEP_OUT * 2 + 1.6 + r() * 6.2;
    return [Math.max(-38, Math.min(38, at[0] + (at[0] - heart[0]) * 0.12 + (r() - 0.5) * 9)), 0, side * out];
  };

  const put = (p: Put) => {
    stones.push({
      turn: 0,
      tip: 0,
      pitch: 0,
      size: [1, 1, 1],
      lean: 0,
      when: 0,
      fate: "stands",
      again: 0,
      down: null,
      ...p,
      seed: r(),
    });
  };

  /** The build runs from the east front to the west, level by level. */
  const order = (level: number, x: number) => Math.min(1, level * 0.8 + ((HALF_L - x) / (2 * HALF_L)) * 0.17 + r() * 0.03);

  /* ---- the steps ---- */
  for (let i = 0; i < 3; i++) {
    const hl = HALF_L + STEP_OUT * (2 - i);
    const hw = HALF_W + STEP_OUT * (2 - i);
    const y = i * STEP_H;
    put({ kind: "Slab", at: [0, y, 0], size: [2 * hl - 2, STEP_H, 2 * hw - 2], when: 0.01 + i * 0.02 });
    const n = 33;
    const w = (2 * hl) / n;
    for (let k = 0; k < n; k++) {
      const x = -hl + w * (k + 0.5);
      for (const s of [1, -1]) {
        put({ kind: "Ashlar", at: [x, y, s * (hw - 0.55)], turn: s > 0 ? SOUTH : NORTH, size: [w / 2.44, STEP_H / 1.04, 1.1 / 1.17], when: order(0.01 + i * 0.03, x) });
      }
    }
    const m = 14;
    const d = (2 * hw - 2.2) / m;
    for (let k = 0; k < m; k++) {
      const z = -hw + 1.1 + d * (k + 0.5);
      for (const s of [1, -1]) {
        put({ kind: "Ashlar", at: [s * (hl - 0.55), y, z], turn: s > 0 ? EAST : WEST, size: [d / 2.44, STEP_H / 1.04, 1.1 / 1.17], when: order(0.01 + i * 0.03, s * hl) });
      }
    }
  }

  /* ---- a column ---- */
  type ColumnPlan = {
    x: number;
    z: number;
    foot: number;
    drums: number;
    height: number;
    r0: number;
    r1: number;
    capital: number;
    /** Drums still standing right after 1687, and after the repairs (drums plus one with its capital). */
    after: number;
    today: number;
    level: number;
    span: number;
    again: number;
  };
  const column = (c: ColumnPlan) => {
    const h = c.height / c.drums;
    for (let i = 0; i <= c.drums; i++) {
      const top = i === c.drums;
      const radius = c.r0 + ((c.r1 - c.r0) * i) / c.drums;
      const at: V3 = [c.x, c.foot + h * i, c.z];
      let fate: Fate = "stands";
      if (i >= c.after) {
        const roll = r();
        // The very stones that lay around it went back up; some places took new marble.
        if (i < c.today) fate = roll < 0.3 ? "new" : "back";
        else fate = roll < 0.4 ? "lies" : "gone";
      }
      const base: Put = {
        kind: top ? "Capital" : "Drum",
        at,
        turn: r() * Math.PI * 2,
        size: top ? [c.capital, c.capital, c.capital] : [radius, h, radius],
        when: order(c.level + c.span * (i / (c.drums + 1)), c.x),
        fate,
        again: c.again + (i / (c.drums + 1)) * 0.42,
        down: fate === "lies" || fate === "back" ? lying(at) : null,
      };
      if (top) base.turn = 0;
      put(base);
      // A column that stops short ends in a broken drum.
      if (c.today < c.drums && i === c.today - 1) {
        put({ ...base, kind: "DrumBroken", at: [c.x, c.foot + h * (i + 1), c.z], fate: "back", down: lying(at), when: 2, again: base.again! + 0.05 });
      }
    }
  };

  const outer = (x: number, z: number, after: number, today: number, again: number) =>
    column({ x, z, foot: FLOOR, drums: DRUMS, height: SHAFT, r0: R_FOOT, r1: R_NECK, capital: 1, after, today, level: 0.13, span: 0.42, again });

  const WHOLE = DRUMS + 1;
  AXES_X.forEach((x, i) => {
    const n = i + 1;
    // North side, then south; the corner columns belong to the sides.
    outer(x, -14.405, NORTH_FELL(n) ? Math.floor(r() * 2.4) : WHOLE, WHOLE, 0.02 + (n / 17) * 0.4);
    outer(x, 14.405, SOUTH_FELL(n) ? Math.floor(r() * 2) : WHOLE, SOUTH_FELL(n) ? SOUTH_AGAIN[n] : WHOLE, 0.1 + (n / 17) * 0.4);
  });
  for (const z of AXES_Z.slice(1, -1)) {
    outer(33.71, z, WHOLE, WHOLE, 0);
    outer(-33.71, z, WHOLE, WHOLE, 0);
  }

  /* ---- the hall: its steps, porches and walls ---- */
  put({ kind: "Slab", at: [0, FLOOR, 0], size: [2 * CELLA_L, 0.35, 2 * CELLA_W], when: 0.12 });
  put({ kind: "Slab", at: [0, FLOOR + 0.35, 0], size: [2 * CELLA_L - 0.7, 0.35, 2 * CELLA_W - 0.7], when: 0.13 });
  PORCH_Z.forEach((z, j) => {
    const inner = { foot: CELLA_FLOOR, drums: 10, height: 9.3, r0: 0.825, r1: 0.64, capital: 0.88, level: 0.18, span: 0.4 };
    column({ ...inner, x: PORCH_X, z, after: j === 0 ? PORCH_WHOLE : 0, today: PRONAOS_AGAIN[j], again: 0.2 + j * 0.06 });
    column({ ...inner, x: -PORCH_X, z, after: PORCH_WHOLE, today: PORCH_WHOLE, again: 0 });
  });

  const block = (x: number, z: number, turn: number, course: number, w: number, after: number, today: number, thick = 1) => {
    // Twelve courses: eleven of the wall, and the band of the frieze.
    const y = CELLA_FLOOR + course * COURSE_H;
    const at: V3 = [x, y, z];
    let fate: Fate = "stands";
    if (course >= after) {
      const roll = r();
      fate = course < today ? (roll < 0.25 ? "new" : "back") : roll < 0.16 ? "lies" : "gone";
    }
    put({
      kind: "Ashlar",
      at,
      turn,
      size: [w / 2.44, 1, thick],
      when: order(0.2 + (course / 12) * 0.42, x),
      fate,
      again: 0.35 + (course / 12) * 0.5,
      down: fate === "lies" || fate === "back" ? lying(at) : null,
    });
  };

  /** A wall from a to b along x (z fixed) or along z (x fixed), in running bond, with doorways left open. */
  const wall = (o: { along: "x" | "z"; fixed: number; from: number; to: number; turn: number; stands: (p: number, wob: number) => readonly [number, number]; door?: number }) => {
    const len = o.to - o.from;
    const n = Math.round(len / 2.42);
    const w = len / n;
    for (let c = 0; c < 12; c++) {
      const odd = c % 2 === 1;
      for (let k = 0; k <= n; k++) {
        const a = o.from + w * (k - (odd ? 0.5 : 0));
        const lo = Math.max(o.from, a);
        const hi = Math.min(o.to, a + w);
        if (hi - lo < 0.2) continue;
        const mid = (lo + hi) / 2;
        if (o.door && c < 10 && Math.abs(mid) < o.door) continue;
        const [after, today] = o.stands(mid, r() - 0.5);
        if (o.along === "x") block(mid, o.fixed, o.turn, c, hi - lo, after, today);
        else block(o.fixed, mid, o.turn, c, hi - lo, after, today, 1.5);
      }
    }
  };
  for (const s of [1, -1]) {
    wall({ along: "x", fixed: s * WALL_Z, from: -26, to: 26, turn: s > 0 ? SOUTH : NORTH, stands: (x, w) => [wallAfter(x, s < 0, w), wallToday(x, s < 0, w)] });
  }
  // The west wall stands to its full height; the wall between the two rooms and the east wall are gone.
  wall({ along: "z", fixed: -25.4, from: -9.7, to: 9.7, turn: WEST, stands: () => [12, 12], door: 2.5 });
  wall({ along: "z", fixed: -10.5, from: -9.7, to: 9.7, turn: WEST, stands: (_, w) => [1, w > 0.1 ? 2 : 1] });
  wall({ along: "z", fixed: 20.6, from: -9.7, to: 9.7, turn: EAST, stands: (_, w) => [1, w > 0 ? 2 : 1], door: 2.5 });
  // The porches' beams.
  for (const s of [1, -1]) {
    for (let j = 0; j < 5; j++) {
      const z = (PORCH_Z[j] + PORCH_Z[j + 1]) / 2;
      const w = PORCH_Z[j] - PORCH_Z[j + 1];
      const y = CELLA_FLOOR + 9.3 + 0.76;
      for (let k = 0; k < 2; k++) {
        put({
          kind: "Ashlar",
          at: [s * PORCH_X, y + k * 1.25, z],
          turn: s > 0 ? EAST : WEST,
          size: [w / 2.44, 1.25 / 1.04, 1.25],
          when: order(0.62 + k * 0.05, s * PORCH_X),
          fate: s > 0 ? (r() < 0.3 ? "lies" : "gone") : "stands",
          down: s > 0 ? lying([PORCH_X, y, z]) : null,
        });
      }
    }
  }

  /* ---- beams, frieze and cornice ---- */

  /** What holds above a place on a side: whether it fell in 1687, and what has gone back. */
  type Above = { fell: boolean; beam: boolean; frieze: boolean; cornice: boolean };
  const sideAt = (x: number, north: boolean): Above => {
    // Between which columns (counted from the east): 1.0 at the first, 17.0 at the last.
    const n = x > 30.03 ? 1 + (33.71 - x) / 3.68 : x < -30.03 ? 16 + (-30.03 - x) / 3.68 : 2 + (30.03 - x) / 4.29;
    if (north) {
      const fell = n > 3.05 && n < 11.95;
      return { fell, beam: true, frieze: n < 6.2 || n > 9.8, cornice: !fell && (n < 2.6 || n > 13.4) };
    }
    const fell = n > 5.05 && n < 11.95;
    return { fell, beam: !fell, frieze: !fell, cornice: !fell && (n < 3.6 || n > 13.6) };
  };
  const fateOf = (stoodThrough: boolean, backNow: boolean, small = false): Fate => {
    const roll = r();
    if (stoodThrough) return "stands";
    if (backNow) return roll < 0.24 ? "new" : "back";
    return roll < (small ? 0.2 : 0.34) ? "lies" : "gone";
  };
  const laid = (fate: Fate, at: V3) => (fate === "lies" || fate === "back" ? lying(at) : null);

  for (const s of [1, -1]) {
    const north = s < 0;
    const turn = north ? NORTH : SOUTH;
    // Beams: one from column to column, the end ones running out to the corners.
    for (let i = 0; i < 16; i++) {
      const a = i === 0 ? FACE_X : AXES_X[i];
      const b = i === 15 ? -FACE_X : AXES_X[i + 1];
      const x = (a + b) / 2;
      const up = sideAt((AXES_X[i] + AXES_X[i + 1]) / 2, north);
      const at: V3 = [x, BEAM_Y, s * 14.405];
      const fate = fateOf(!up.fell, up.beam);
      put({ kind: "Architrave", at, turn, size: [(a - b) / 4.266, 1, 1], when: order(0.62, x), fate, again: 0.62 + (i / 16) * 0.12, down: laid(fate, at) });
    }
    // The frieze: a triglyph over every column and every gap, metopes between, plain blocks behind.
    const tri: number[] = [34.17];
    for (let i = 0; i < 16; i++) {
      const next = i === 15 ? -34.17 : AXES_X[i + 1];
      const here = tri[tri.length - 1];
      tri.push((here + next) / 2, next);
    }
    tri.forEach((x, i) => {
      const up = sideAt(x, north);
      const at: V3 = [x, FRIEZE_Y, s * FACE_Z];
      const fate = fateOf(!up.fell, up.fell && up.beam && up.frieze, true);
      const when = order(0.69, x);
      const again = 0.74 + (i / 33) * 0.1;
      put({ kind: "Triglyph", at, turn, when, fate, again, down: laid(fate, at) });
      if (i === tri.length - 1) return;
      const x2 = (x + tri[i + 1]) / 2;
      const wide = x - tri[i + 1] - 0.845;
      const at2: V3 = [x2, FRIEZE_Y, s * FACE_Z];
      const f2 = fateOf(!sideAt(x2, north).fell, up.fell && up.beam && up.frieze, true);
      put({ kind: "Metope", at: at2, turn, size: [wide / 1.3, 1, 1], when: when + 0.012, fate: f2, again: again + 0.02, down: laid(f2, at2) });
      const at3: V3 = [x2, FRIEZE_Y, s * (FACE_Z - 1.1)];
      put({ kind: "Ashlar", at: at3, turn, size: [(x - tri[i + 1]) / 2.44, 1.35 / 1.04, 1.32 / 1.17], when: when - 0.01, fate: f2, again: again + 0.01, down: laid(f2, at3) });
    });
    // The cornice.
    const n = 33;
    const w = (2 * (FACE_X + 0.77)) / n;
    for (let k = 0; k < n; k++) {
      const x = FACE_X + 0.77 - w * (k + 0.5);
      const up = sideAt(x, north);
      const at: V3 = [x, CORNICE_Y, s * FACE_Z];
      const fate = up.cornice ? "stands" : r() < 0.22 ? "lies" : "gone";
      put({ kind: "Geison", at, turn, size: [w / 2.125, 1, 1], when: order(0.75, x), fate, down: laid(fate, at) });
    }
  }

  for (const s of [1, -1]) {
    const east = s > 0;
    const turn = east ? EAST : WEST;
    for (let j = 0; j < 7; j++) {
      const a = j === 0 ? 13.52 : AXES_Z[j];
      const b = j === 6 ? -13.52 : AXES_Z[j + 1];
      put({ kind: "Architrave", at: [s * 33.71, BEAM_Y, (a + b) / 2], turn, size: [(a - b) / 4.266, 1, 1], when: order(0.62, s * 33.71) });
    }
    const tri: number[] = [14.87];
    for (let j = 0; j < 7; j++) {
      const next = j === 6 ? -14.87 : AXES_Z[j + 1];
      const here = tri[tri.length - 1];
      tri.push((here + next) / 2, next);
    }
    tri.forEach((z, i) => {
      const when = order(0.69, s * FACE_X);
      put({ kind: "Triglyph", at: [s * FACE_X, FRIEZE_Y, z], turn, when });
      if (i === tri.length - 1) return;
      const z2 = (z + tri[i + 1]) / 2;
      const gap = z - tri[i + 1];
      put({ kind: "Metope", at: [s * FACE_X, FRIEZE_Y, z2], turn, size: [(gap - 0.845) / 1.3, 1, 1], when: when + 0.012 });
      if (Math.abs(z2) < 14) put({ kind: "Ashlar", at: [s * (FACE_X - 1.1), FRIEZE_Y, z2], turn, size: [gap / 2.44, 1.35 / 1.04, 1.32 / 1.17], when: when - 0.01 });
    });
    const n = 14;
    const w = (2 * FACE_Z) / n;
    for (let k = 0; k < n; k++) {
      put({ kind: "Geison", at: [s * FACE_X, CORNICE_Y, FACE_Z - w * (k + 0.5)], turn, size: [w / 2.125, 1, 1], when: order(0.75, s * FACE_X) });
    }

    /* ---- the gable: its wall of upright slabs, and the cornice that runs up over it ---- */
    const slabs = 14;
    const sw = 28.6 / slabs;
    for (let k = 0; k < slabs; k++) {
      const z = 14.3 - sw * (k + 0.5);
      const h = RAKE_TOP - Math.abs(z) * RISE - GABLE_Y;
      const drop = (sw / 2) * RISE + 0.02;
      // Only the corners are left: more of them at the west end.
      const kept = Math.abs(z) > (east ? (z > 0 ? 8.5 : 10.5) : 6.2);
      const at: V3 = [s * (FACE_X - 0.5), GABLE_Y - drop, z];
      const fate: Fate = kept ? "stands" : r() < 0.3 ? "lies" : "gone";
      // Along the slab's own length (north at the east front, south at the west one) the top climbs to the middle.
      const climb = (east ? 1 : -1) * Math.sign(z) * RISE;
      put({ kind: "Ashlar", at, turn, size: [sw / 2.44, (h + drop) / 1.04, 0.6 / 1.17], lean: climb, when: order(0.79, s * FACE_X), fate, down: laid(fate, at) });
    }
    const per = 8;
    const run = (FACE_Z + 0.7) / per;
    for (const side of [1, -1]) {
      for (let k = 0; k < per; k++) {
        const z = side * (FACE_Z + 0.7 - run * (k + 0.5));
        const kept = Math.abs(z) > (east ? (side > 0 ? 9.5 : 12.2) : 7.5);
        const at: V3 = [s * FACE_X, RAKE_TOP - Math.abs(z) * RISE, z];
        const fate: Fate = kept ? "stands" : r() < 0.3 ? "lies" : "gone";
        put({
          kind: "Raking",
          at,
          turn,
          tip: (east ? 1 : -1) * side * SLOPE,
          size: [run / Math.cos(SLOPE) / 2.184, 1, 1],
          when: order(0.84, s * FACE_X),
          fate,
          down: laid(fate, at),
        });
      }
    }
  }

  /* ---- the roof ---- */
  const strips = 33;
  const sw = (2 * (FACE_X - 0.2)) / strips;
  const down = 8.3;
  for (let k = 0; k < strips; k++) {
    const x = FACE_X - 0.2 - sw * (k + 0.5);
    for (const s of [1, -1]) {
      const turn = s > 0 ? SOUTH : NORTH;
      put({ kind: "RoofLower", at: [x, TILE_TOP - down * Math.sin(SLOPE), s * down * Math.cos(SLOPE)], turn, pitch: SLOPE, size: [sw / 2.145, 1, 1], when: order(0.9, x), fate: "gone" });
      put({ kind: "RoofUpper", at: [x, TILE_TOP, 0], turn, pitch: SLOPE, size: [sw / 2.145, 1, 1], when: order(0.94, x), fate: "gone" });
    }
    put({ kind: "Ridge", at: [x, TILE_TOP + 0.12, 0], size: [sw / 2.133, 1, 1], when: order(0.98, x), fate: "gone" });
  }

  /* ---- broken stones that lie around it from 1687 on ---- */
  const lumps: readonly Kind[] = ["ChunkA", "ChunkB", "ChunkC", "AshlarBroken", "BeamBroken", "ChunkB", "ChunkA"];
  for (let i = 0; i < 90; i++) {
    const kind = lumps[i % lumps.length];
    const a = r() * Math.PI * 2;
    const from: V3 = [heart[0] + Math.cos(a) * r() * 14, 5 + r() * 8, heart[2] + Math.sin(a) * r() * 8];
    const inside = i % 3 === 0;
    const to: V3 = inside
      ? [-8 + (r() - 0.35) * 34, CELLA_FLOOR, (r() - 0.5) * 17]
      : [(r() - 0.5) * 78, 0, (r() < 0.5 ? 1 : -1) * (HALF_W + 2.6 + r() * 7)];
    const s = kind === "BeamBroken" ? 0.8 : 0.7 + r() * 0.5;
    put({ kind, at: from, turn: r() * Math.PI * 2, size: [s, s, s], when: 2, fate: "lies", down: to });
  }

  return stones;
}

import { COLS, LAUNCH, RANK_OF, ROWS, SCHOOLS, TESTS } from "./funnel-data";

/**
 * Sizes and resting places for "The funnel", in centimetres. No three.js here: the page's HTML labels
 * and the scene both read it, so they line up.
 *
 * Coordinates are "region" centimetres: x to the right and z down the screen from the top-left corner
 * of the token grid (the `.fn-region` box in the page). The scene adds the region's offset on the desk.
 *
 * DIMS is the contract for the models: a Blender asset that replaces a procedural object has to keep
 * these sizes and the origin described next to each one (see funnel-objects.tsx).
 */
export const DIMS = {
  /** A cream plastic game counter. Origin: centre of the bottom face; +y up. */
  token: { r: 1.0, h: 0.42, dishY: 0.35 },
  /** A round yellow dot sticker; sits in the counter's dish. Origin: centre of its bottom face. */
  sticker: { r: 0.62, h: 0.016 },
  /** An 18-inch steel rule, thick enough to push counters. Long axis along x. Origin: footprint centre, bottom face. */
  rule: { length: 45, width: 3.5, thickness: 0.5 },
  /** A printed card strip that slides under the row of candidates. Long axis along x. */
  strip: { length: 33.5, width: 3.4, thickness: 0.05 },
  /**
   * A shallow tray. Outer footprint `w` x `d`; three walls `wall` thick and `height` tall; the front
   * (toward -z, the desk) is a low lip `lipT` thick whose top is `lipH` above the desk; counters are
   * pushed over it. Floor top at `floor`. Origin: centre of the outer footprint, bottom face.
   */
  tray: { w: 47, d: 25, wall: 1.0, height: 1.3, lipT: 0.3, lipH: 0.45, floor: 0.2 },
  /**
   * The stability peg board: a base slab and a top plate with holes. A column of pockets on the left
   * holds the six counters; 9 columns of peg holes on a `pitch` grid; a header band on top for the
   * test numbers. Origin: centre of the footprint, bottom face.
   */
  board: { pitch: 2.5, pocketCol: 3.2, margin: 1.0, head: 2.0, base: 0.9, plate: 0.3, pocketR: 1.13, holeR: 0.34 },
  /** Pegs: a domed head on the plate (solid), or a ring (hollow). Origin: centre, at the plate's top. */
  peg: { headR: 0.56, headH: 0.42, ringInner: 0.3, shaftR: 0.3, shaftL: 0.28 },
} as const;

/** Grid spacing: 2 cm counters with a 3 mm gap. */
export const PITCH = 2.3;
/** The token grid fills the region: 34.5 x 29.9 cm. The CSS sizes `.fn-region` to match. */
export const REGION_W = COLS * PITCH;
export const REGION_H = ROWS * PITCH;

export type P2 = readonly [number, number];

export function home(i: number): P2 {
  return [((i % COLS) + 0.5) * PITCH, (Math.floor(i / COLS) + 0.5) * PITCH];
}

/** The rule lies square along the top of the grid before the sweep. */
export const RULE_HOME: P2 = [REGION_W / 2, -(0.8 + DIMS.rule.width / 2)];

/** The tray sits below the grid; its lip is the edge the counters are pushed over. */
export const TRAY_LIP = REGION_H + 0.6;
export const TRAY_CENTER: P2 = [REGION_W / 2, TRAY_LIP - DIMS.tray.lipT + DIMS.tray.d / 2];
export const TRAY_INNER = {
  minX: TRAY_CENTER[0] - DIMS.tray.w / 2 + DIMS.tray.wall,
  maxX: TRAY_CENTER[0] + DIMS.tray.w / 2 - DIMS.tray.wall,
  minZ: TRAY_LIP,
  maxZ: TRAY_CENTER[1] + DIMS.tray.d / 2 - DIMS.tray.wall,
};

/** After the sweep the rule rests across the lip, its front edge 8 mm into the tray. */
export const RULE_PUSH_END = TRAY_LIP + 0.8;
export const RULE_REST: P2 = [REGION_W / 2, RULE_PUSH_END - DIMS.rule.width / 2];

/** The candidates in a row, in illustrative rank order, on the score strip. */
export const ROW_Z = REGION_H / 2;
export const ROW_PITCH = 3.0;
export function rowSlot(rank: number): P2 {
  return [REGION_W / 2 + (rank - 5) * ROW_PITCH, ROW_Z];
}
export const STRIP_CENTER: P2 = [REGION_W / 2, ROW_Z];

/** The five who step back, and where they wait while the board is out. */
export const BACK_Z = ROW_Z - 3.6;
export const FIVE_Z = 3.0;

/** The peg board, left-aligned in the region. */
const B = DIMS.board;
export const BOARD_W = B.margin + B.pocketCol + TESTS * B.pitch + B.margin;
export const BOARD_D = B.head + LAUNCH * B.pitch + B.margin;
export const BOARD_LEFT = 0.3;
export const BOARD_TOP = 7.6;
export const BOARD_CENTER: P2 = [BOARD_LEFT + BOARD_W / 2, BOARD_TOP + BOARD_D / 2];

/** Pocket for launch campus `row` (0 to 5), board-local. */
export function pocketLocal(row: number): P2 {
  return [B.margin + B.pocketCol / 2 - BOARD_W / 2, B.head + (row + 0.5) * B.pitch - BOARD_D / 2];
}
/** Peg hole for launch campus `row` in test `test` (0 to 8), board-local. */
export function holeLocal(row: number, test: number): P2 {
  return [B.margin + B.pocketCol + (test + 0.5) * B.pitch - BOARD_W / 2, B.head + (row + 0.5) * B.pitch - BOARD_D / 2];
}
/** The same, in region centimetres. */
export function pocketSlot(row: number): P2 {
  const [x, z] = pocketLocal(row);
  return [BOARD_CENTER[0] + x, BOARD_CENTER[1] + z];
}
export function holeSlot(row: number, test: number): P2 {
  const [x, z] = holeLocal(row, test);
  return [BOARD_CENTER[0] + x, BOARD_CENTER[1] + z];
}

/** Heights a counter rests at. */
export const REST_Y = {
  desk: 0,
  strip: DIMS.strip.thickness,
  tray: DIMS.tray.floor,
  pocket: DIMS.board.base,
} as const;
/** The top of the board's plate, where pegs sit. */
export const PLATE_TOP = DIMS.board.base + DIMS.board.plate;

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R = DIMS.token.r;

/**
 * Where the 184 screened-out counters lie in the tray when nothing has moved them: loose rows from the
 * rule's resting edge back, as a sweep leaves them, relaxed so none overlap. Region centimetres.
 */
function trayPile(count: number): P2[] {
  const rand = mulberry(0x7a5);
  const pts: [number, number][] = [];
  let row = 0;
  while (pts.length < count) {
    const n = row % 2 === 0 ? 18 : 17;
    const z = RULE_PUSH_END + R + 0.12 + row * 1.76;
    for (let k = 0; k < n && pts.length < count; k++) {
      pts.push([TRAY_CENTER[0] + (k - (n - 1) / 2) * 2.04 + (rand() - 0.5) * 0.5, z + (rand() - 0.5) * 0.45]);
    }
    row++;
  }
  for (let it = 0; it < 40; it++) {
    for (let a = 0; a < pts.length; a++) {
      for (let b = a + 1; b < pts.length; b++) {
        const dx = pts[b][0] - pts[a][0];
        const dz = pts[b][1] - pts[a][1];
        const d = Math.hypot(dx, dz);
        const min = 2 * R + 0.03;
        if (d >= min || d === 0) continue;
        const push = (min - d) / 2;
        pts[a][0] -= (dx / d) * push;
        pts[a][1] -= (dz / d) * push;
        pts[b][0] += (dx / d) * push;
        pts[b][1] += (dz / d) * push;
      }
    }
    for (const p of pts) {
      p[0] = Math.min(TRAY_INNER.maxX - R, Math.max(TRAY_INNER.minX + R, p[0]));
      p[1] = Math.min(TRAY_INNER.maxZ - R, Math.max(RULE_PUSH_END + R, p[1]));
    }
  }
  return pts;
}

/** Screened-out counters, from the bottom of the grid up: the first ones swept end up deepest. */
const SCREENED = Array.from({ length: SCHOOLS }, (_, i) => i)
  .filter((i) => RANK_OF[i] < 0)
  .sort((a, b) => home(b)[1] - home(a)[1] || home(a)[0] - home(b)[0]);
let pileCache: { all: P2[]; of: Map<number, P2> } | null = null;
/** The 184 spots in the tray (computed once, on first use). */
function pileData() {
  if (pileCache) return pileCache;
  const all = trayPile(SCREENED.length);
  // The deepest spots go to the bottom of the grid.
  const byDepth = all.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const of = new Map<number, P2>();
  SCREENED.forEach((i, k) => of.set(i, byDepth[k]));
  pileCache = { all, of };
  return pileCache;
}
export function pile(): readonly P2[] {
  return pileData().all;
}
/** Tray spot of screened-out counter i. */
export function pileOf(i: number): P2 {
  return pileData().of.get(i)!;
}

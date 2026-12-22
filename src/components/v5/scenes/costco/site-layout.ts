/**
 * The site plan for the Costco model, in metres (the scene scales it by 1/500). Built from the plan's numbers:
 * a 6 ha lot (300 x 200 m), a 14,500 m² warehouse (145 x 100 m), about 800 parking spaces at ground level (exactly
 * 800 stalls here), about 1 MW of rooftop solar, about 300 staff, and a truck court for the docks. Everything else
 * (bays, panel widths, rack rows) is ordinary big-box construction, not a claim about the plan.
 *
 * Axes: x east, z south (toward the viewer: the front of the building faces +z), y up. Origin: the lot's centre.
 * Each placement carries `order` in [0, 1): when its step builds it (stagger), so the scene can animate any list.
 */

export type Place = { x: number; y: number; z: number; ry: number; sx: number; order: number; kind?: number };

export const LOT = { minX: -150, maxX: 150, minZ: -100, maxZ: 100 } as const;
export const BUILDING = { minX: -72.5, maxX: 72.5, minZ: -62, maxZ: 38, eave: 10.5 } as const;
/**
 * Heights from the kit (tools/blender/v5/build_costco_kit.py): girders sit on the column caps at 10.5, the joists'
 * seats put them at 10.527, the roof deck rests on the joists at 11.427 and is 0.3 thick; the walls rise past it
 * as a parapet.
 */
export const LEVELS = { girder: 10.5, joist: 10.527, roof: 11.427, roofTop: 11.73, wallScale: 1.16 } as const;
export const STALL = { w: 2.6, d: 5.4 } as const;
export const PARKING_TARGET = 800;
export const STAFF = 300;

const bw = BUILDING.maxX - BUILDING.minX;
const bd = BUILDING.maxZ - BUILDING.minZ;

/** Deterministic random numbers, so the model is the same on every visit. */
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

const place = (x: number, z: number, ry = 0, order = 0, y = 0, sx = 1, kind?: number): Place => ({ x, y, z, ry, sx, order, kind });

/** Spread orders evenly over a list in its current sequence. */
function sequence<T extends { order: number }>(list: T[]): T[] {
  list.forEach((p, i) => (p.order = list.length > 1 ? i / list.length : 0));
  return list;
}

/* ---------- the building ---------- */

const BAY_X = 14.5;
const BAY_Z = 12.5;
export const CRANE = { x: -96, z: -18 } as const;
/** The glazed entrance: the front wall's fifth and sixth panels (of 16). */
export const ENTRANCE_X = BUILDING.minX + 5 * (bw / 16);

export function columns(): Place[] {
  const out: Place[] = [];
  for (let i = 1; i < 10; i++) for (let j = 1; j < 8; j++) out.push(place(BUILDING.minX + i * BAY_X, BUILDING.minZ + j * BAY_Z));
  // Nearest the crane first.
  out.sort((a, b) => Math.hypot(a.x - CRANE.x, a.z - CRANE.z) - Math.hypot(b.x - CRANE.x, b.z - CRANE.z));
  return sequence(out);
}

export function girders(): Place[] {
  const out: Place[] = [];
  for (let j = 1; j < 8; j++)
    for (let i = 0; i < 10; i++) out.push(place(BUILDING.minX + (i + 0.5) * BAY_X, BUILDING.minZ + j * BAY_Z, 0, 0, LEVELS.girder));
  out.sort((a, b) => a.x - b.x || a.z - b.z);
  return sequence(out);
}

/** Open-web joists span north-south between girder lines, every 1.8 m. */
export function joists(): Place[] {
  const out: Place[] = [];
  const n = Math.floor(bw / 1.8);
  for (let j = 0; j < 8; j++)
    for (let k = 0; k <= n; k++)
      out.push(place(BUILDING.minX + 0.6 + (k * (bw - 1.2)) / n, BUILDING.minZ + (j + 0.5) * BAY_Z, Math.PI / 2, 0, LEVELS.joist));
  out.sort((a, b) => a.x - b.x || a.z - b.z);
  return sequence(out);
}

/**
 * Tilt-up wall panels around the perimeter, standing; `ry` faces each panel outward. `kind`: 0 plain, 1 dock door,
 * 2 glazed entrance. The scene tips each one up from lying flat inside the footprint (about its bottom edge).
 */
export function wallPanels(): Place[] {
  const out: Place[] = [];
  const front = 16;
  const side = 11;
  const wF = bw / front;
  const wS = bd / side;
  for (let i = 0; i < front; i++) {
    const x = BUILDING.minX + (i + 0.5) * wF;
    // Front (+z): the entrance is two glazed panels left of centre.
    out.push(place(x, BUILDING.maxZ, 0, 0, 0, wF / 9, i === 4 || i === 5 ? 2 : 0));
  }
  for (let i = side - 1; i >= 0; i--) out.push(place(BUILDING.maxX, BUILDING.minZ + (i + 0.5) * wS, Math.PI / 2, 0, 0, wS / 9, 0));
  for (let i = front - 1; i >= 0; i--) {
    const x = BUILDING.minX + (i + 0.5) * wF;
    // Back (-z): dock doors along the middle.
    out.push(place(x, BUILDING.minZ, Math.PI, 0, 0, wF / 9, i >= 3 && i <= 12 && i % 2 === 1 ? 1 : 0));
  }
  for (let i = 0; i < side; i++) out.push(place(BUILDING.minX, BUILDING.minZ + (i + 0.5) * wS, -Math.PI / 2, 0, 0, wS / 9, 0));
  return sequence(out);
}

export function roofStrips(): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 8; j++) out.push(place(BUILDING.minX + (i + 0.5) * BAY_X, BUILDING.minZ + (j + 0.5) * BAY_Z, 0, 0, LEVELS.roof));
  out.sort((a, b) => a.x - b.x || a.z - b.z);
  return sequence(out);
}

export function hvac(): Place[] {
  const out: Place[] = [];
  for (const [i, j] of [[1, 1], [3, 2], [5, 1], [7, 2], [9, 1], [2, 5], [4, 6], [6, 5], [8, 6], [1, 4], [5, 4], [9, 4]])
    out.push(place(BUILDING.minX + (i + 0.5) * BAY_X, BUILDING.minZ + (j + 0.5) * BAY_Z, 0, 0, LEVELS.roofTop));
  return sequence(out);
}

/** About 1 MW: rows of modules over the roof, laid west to east (the scene sweeps them in in that order). */
export function solarPanels(): Place[] {
  const out: Place[] = [];
  const pitchX = 2.08;
  const pitchZ = 1.62;
  const keepOut = hvac();
  for (let z = BUILDING.minZ + 4; z < BUILDING.maxZ - 3; z += pitchZ) {
    for (let x = BUILDING.minX + 3.5; x < BUILDING.maxX - 3.5; x += pitchX) {
      if (keepOut.some((h) => Math.abs(h.x - x) < 4.2 && Math.abs(h.z - z) < 2.8)) continue;
      // Two maintenance walkways across the roof.
      if (Math.abs(x - BUILDING.minX - bw / 3) < 1.6 || Math.abs(x - BUILDING.minX - (2 * bw) / 3) < 1.6) continue;
      out.push(place(x, z, 0, 0, LEVELS.roofTop));
    }
  }
  out.sort((a, b) => a.x - b.x || a.z - b.z);
  return sequence(out.slice(0, 2500));
}

/* ---------- the lot ---------- */

/**
 * Exactly 800 stalls: three double rows across the front lot (split by the entry drive) and three double rows in
 * the east lot, trimmed at the row ends nearest the building corner for planting islands. `ry` faces the stall
 * into its row (the car's nose).
 */
export function stalls(): Place[] {
  const out: Place[] = [];
  // Front lot: rows run east-west; stalls face north or south.
  for (const zc of [57, 75, 93]) {
    for (const [z, ry] of [[zc - STALL.d / 2, 0], [zc + STALL.d / 2, Math.PI]] as const) {
      for (const [x0, x1] of [[-144, -8], [8, 144]] as const) {
        const n = Math.floor((x1 - x0) / STALL.w);
        for (let k = 0; k < n; k++) out.push(place(x0 + (k + 0.5) * STALL.w, z, ry));
      }
    }
  }
  // East lot: rows run north-south; stalls face east or west.
  for (const xc of [93, 111, 129]) {
    for (const [x, ry] of [[xc - STALL.d / 2, -Math.PI / 2], [xc + STALL.d / 2, Math.PI / 2]] as const) {
      const n = Math.floor(86 / STALL.w);
      for (let k = 0; k < n; k++) out.push(place(x, -52 + (k + 0.5) * STALL.w, ry));
    }
  }
  // Trim to the plan's figure, dropping stalls nearest the building's front-east corner.
  const corner = { x: BUILDING.maxX, z: BUILDING.maxZ };
  out.sort((a, b) => Math.hypot(a.x - corner.x, a.z - corner.z) - Math.hypot(b.x - corner.x, b.z - corner.z));
  const kept = out.slice(out.length - PARKING_TARGET);
  // Painted row by row, nearest the building first.
  kept.sort((a, b) => Math.abs(a.z - BUILDING.maxZ) + Math.abs(a.x) * 0.02 - (Math.abs(b.z - BUILDING.maxZ) + Math.abs(b.x) * 0.02));
  return sequence(kept);
}

/** Stalls with an EV charger at their head: the front row nearest the entrance, east of the entry drive. */
export function evChargers(all: Place[]): Place[] {
  const row = all.filter((s) => Math.abs(s.z - (57 - STALL.d / 2)) < 0.1 && s.x > 10 && s.x < 44);
  return sequence(
    row.slice(0, 12).map((s) => place(s.x, s.z - STALL.d / 2 - 0.3, 0)),
  );
}

export function trees(): Place[] {
  const out: Place[] = [];
  const r = rng(7);
  // The lot's edge, every 12 m, except across the entry drive and the truck court's gate.
  for (let x = LOT.minX + 6; x <= LOT.maxX - 6; x += 12) if (Math.abs(x) > 12) out.push(place(x, LOT.maxZ - 3, r() * 6));
  for (let z = LOT.minZ + 30; z <= LOT.maxZ - 6; z += 12) {
    out.push(place(LOT.minX + 3, z, r() * 6));
    out.push(place(LOT.maxX - 3, z, r() * 6));
  }
  // Islands at the ends of the front rows.
  for (const zc of [57, 75, 93]) for (const x of [-146, -6, 6, 146]) out.push(place(x, zc, r() * 6));
  out.forEach((t) => (t.sx = 0.85 + r() * 0.35));
  out.sort(() => r() - 0.5);
  return sequence(out);
}

/** The opening-day lot: cars in most stalls, the nearest ones first. */
export function cars(all: Place[]): Place[] {
  const r = rng(11);
  const out = all.filter(() => r() < 0.62).map((s) => place(s.x, s.z, s.ry + (r() - 0.5) * 0.05));
  return sequence(out);
}

/** About 300 staff, assembled in front of the entrance as the step counts them in. */
export function staff(): Place[] {
  const out: Place[] = [];
  const cols = 25;
  const rows = STAFF / cols;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) out.push(place(ENTRANCE_X + (i - (cols - 1) / 2) * 1.25, BUILDING.maxZ + 3 + j * 1.25, Math.PI));
  return sequence(out);
}

/* ---------- inside ---------- */

export function rackBays(): Place[] {
  const out: Place[] = [];
  for (let x = -62; x <= 40; x += 5.2) for (let k = 0; k < 20; k++) out.push(place(x, -54 + k * 2.85, Math.PI / 2));
  out.sort((a, b) => a.x - b.x || a.z - b.z);
  return sequence(out);
}

/** Opening stock: two pallets on each of three levels in every rack bay, filled in a random order. */
export function pallets(bays: Place[]): Place[] {
  const r = rng(23);
  const out: Place[] = [];
  for (const b of bays) for (const lvl of [0.15, 2.1, 4.05]) for (const off of [-0.68, 0.68]) out.push(place(b.x, b.z + off, b.ry, 0, lvl));
  out.sort(() => r() - 0.5);
  return sequence(out);
}

export function checkouts(): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < 16; i++) out.push(place(-66 + i * 3.3, 28, 0));
  return sequence(out);
}

export const COOLERS: readonly Place[] = [place(-58, -56, 0), place(-34, -56, 0), place(-10, -56, 0)];
export const KITCHEN = { x: 58, z: 30, w: 22, d: 10, h: 4.2 } as const;
export const CANOPY = place(46, BUILDING.maxZ + 4.5, 0);
export const LOCKERS: readonly Place[] = [place(ENTRANCE_X + 13, BUILDING.maxZ + 1.2, 0), place(ENTRANCE_X + 20.5, BUILDING.maxZ + 1.2, 0)];
export const TANKS: readonly Place[] = [place(-112, -44, 0), place(-112, -32, 0), place(-112, -20, 0)];

export function foodTables(): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) out.push(place(CANOPY.x - 9 + i * 4.5, CANOPY.z - 1.8 + j * 3.6, 0));
  return sequence(out);
}

/** A truck backed up to each dock door. */
export function trucks(panels: Place[]): Place[] {
  return sequence(panels.filter((p) => p.kind === 1).map((p) => place(p.x, BUILDING.minZ - 9.5, 0)));
}

/** Survey stakes: the building's corners and every 18 m along its edges. */
export function stakes(): Place[] {
  const out: Place[] = [];
  for (let x = BUILDING.minX; x <= BUILDING.maxX + 0.1; x += bw / 8) {
    out.push(place(x, BUILDING.minZ));
    out.push(place(x, BUILDING.maxZ));
  }
  for (let z = BUILDING.minZ + bd / 6; z < BUILDING.maxZ - 0.1; z += bd / 6) {
    out.push(place(BUILDING.minX, z));
    out.push(place(BUILDING.maxX, z));
  }
  return sequence(out);
}

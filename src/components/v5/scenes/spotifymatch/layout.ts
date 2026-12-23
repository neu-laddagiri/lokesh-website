/*
 * The Spotify Match model, in centimetres on the desk (Y up, the far side is -Z), the v4 desk convention. A birch-ply
 * record player stands in the middle with the talk on its platter; two listeners' records come together in front of
 * it; two record crates stand behind it, Premium on the left and Free on the right, 100 sleeves each, so a sleeve is
 * 1% of its crate. tools/blender/v5/build_spotifymatch.py builds the same parts to these numbers.
 */

/** The turntable's plinth: birch ply on four feet. */
export const PLINTH = { x0: -22.5, x1: 22.5, z0: -18, z1: 18, y0: 1.6, y1: 6.0 } as const;
/** The spindle: the platter, the mat and every record on it turn about this point. */
export const SPINDLE = { x: -4.5, z: 0 } as const;
export const PLATTER = { r: 15, y1: 8.55 } as const;
/** A record on the platter rests on the mat's top. */
export const MAT_TOP = 8.83;

/** A 12-inch LP and a 7-inch single, lying flat (the kit's Proto_Record and Proto_Single). */
export const RECORD = { r: 15.24, t: 0.19, label: 5.0, grooveIn: 5.35, grooveOut: 14.65 } as const;
export const SINGLE = { r: 8.89, t: 0.17, label: 4.5, hole: 1.905 } as const;

/**
 * The tonearm turns about its pillar (yaw) and lifts about its bearing (pitch). Its stylus, in the arm's own frame
 * with the arm at rest (pointing to +Z): the tube runs to 20.5 cm, the headshell turns 22 degrees inward, the stylus
 * sits 3.6 cm along it, 1.18 cm below the pivot.
 */
export const ARM = { x: 15.5, y: 10.2, z: -10.0 } as const;
const OFFSET = (22 * Math.PI) / 180;
export const STYLUS = { x: -3.6 * Math.sin(OFFSET), y: -1.18, z: 20.5 + 3.6 * Math.cos(OFFSET) } as const;
export const ARM_LENGTH = Math.hypot(STYLUS.x, STYLUS.z);

/** Where the stylus lands on the desk's plan for a yaw (radians, about +Y). */
function stylusAt(yaw: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [ARM.x + STYLUS.x * c + STYLUS.z * s, ARM.z - STYLUS.x * s + STYLUS.z * c] as const;
}

/** The yaw that puts the stylus on a groove `r` cm from the spindle (the arm swings in from rest at yaw 0). */
export function yawFor(r: number) {
  let lo = -1.2;
  let hi = 0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const [x, z] = stylusAt(mid);
    // Swinging further in (more negative) brings the stylus nearer the spindle.
    if (Math.hypot(x - SPINDLE.x, z - SPINDLE.z) > r) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** The toggle on the plinth's front left: its lever leans back (off) or forward (on). */
export const TOGGLE = { x: -18.3, y: 6.55, z: 13.2, off: -0.36, on: 0.36 } as const;

/** The two listeners' records on the desk in front: B lies over A, and the lens is where they overlap. */
export const PAIR = { a: { x: -10.5, z: 37.0 }, b: { x: 10.5, z: 39.5 } } as const;
/** B rests on A where they overlap, so it lies a record's thickness up. */
export const B_Y = RECORD.t;
/** Where the single comes to rest on B: on B's far side from A, clear of the overlap. */
export const SINGLE_AT = { x: 14.5, z: 42.0 } as const;

/** The overlap of two equal circles: its outline (in the desk's plan), its centre and its size. */
export function lensOutline(n = 48) {
  const ax = PAIR.a.x;
  const az = PAIR.a.z;
  const bx = PAIR.b.x;
  const bz = PAIR.b.z;
  const R = RECORD.r;
  const d = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / d;
  const uz = (bz - az) / d;
  // The chord through the two crossing points is halfway between the centres, perpendicular to them.
  const h = Math.sqrt(R * R - (d / 2) * (d / 2));
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;
  const half = Math.asin(h / R);
  const toB = Math.atan2(uz, ux);
  const pts: [number, number][] = [];
  // A's arc inside B (around A's centre, facing B), then B's arc inside A.
  for (let i = 0; i <= n; i++) {
    const a = toB - half + (2 * half * i) / n;
    pts.push([ax + R * Math.cos(a), az + R * Math.sin(a)]);
  }
  for (let i = 0; i <= n; i++) {
    const a = toB + Math.PI - half + (2 * half * i) / n;
    pts.push([bx + R * Math.cos(a), bz + R * Math.sin(a)]);
  }
  return { pts, centre: [mx, mz] as const, width: 2 * R - d, height: 2 * h };
}

/** A record crate: side walls slope from the back (24 cm) down to the front (14 cm). */
export const CRATE = { w: 35.6, d: 36.0, hBack: 24, hFront: 14, t: 1.2 } as const;
export const CRATES = { premium: { x: -19.2, z: -47 }, free: { x: 19.2, z: -47 } } as const;
/** Where the crates start, behind their places, before they are pushed in. */
export const CRATE_FROM = -34;

/** An LP jacket, standing in a crate. 100 to a crate at 3.2 mm a sleeve, the front one just behind the divider. */
export const SLEEVE = { w: 31.4, h: 31.4, t: 0.3, pitch: 0.32, front: 16.0, y0: CRATE.t } as const;
export const SLEEVES = 100;
/** A sleeve's centre (crate's own frame): k = 0 at the front. */
export const sleeveZ = (k: number) => SLEEVE.front - SLEEVE.pitch / 2 - k * SLEEVE.pitch;
/** The divider card at the front of each crate, its printed face to the front. */
export const DIVIDER = { w: 32, h: 32, tabH: 3.4, z: 16.4 } as const;
/** How far a counted sleeve stands up, and how far a Match record stands out of its sleeve. */
export const RAISE = 9;
export const RECORD_OUT = 9;

function shuffled(n: number, seed: number) {
  const out = Array.from({ length: n }, (_, i) => i);
  let s = seed >>> 0;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Premium: 40 of 100 sleeves stand up (about 40% single and 18 to 34), and 2 of those 40 (the 5% opt-in target)
 * hold a Match record. Spread through the crate in a fixed order, so the story is the same on every visit.
 */
export const ELIGIBLE: readonly number[] = shuffled(SLEEVES, 2201).slice(0, 40);
/** The two that opt in: one near the front, one further back, both clear of the divider's tab. */
export const MATCHED: readonly number[] = (() => {
  const byDepth = [...ELIGIBLE].sort((a, b) => a - b);
  return [byDepth[Math.floor(byDepth.length * 0.3)], byDepth[Math.floor(byDepth.length * 0.72)]];
})();
/** Free: 1 of 100 sleeves (1% of free users) moves up to Premium. */
export const UPGRADE = 23;

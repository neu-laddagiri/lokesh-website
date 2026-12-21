/**
 * The tennis ball on the court desk: picked up, thrown, it falls, bounces,
 * rolls with a little resistance, and rebounds off the edges of the desk and
 * off the clipboard's clip. Adapted from the hero's sim.ts (the drag spring,
 * the throw cap, friction, and bounds). Centimetres and seconds.
 */

export type Ball = {
  mode: "rest" | "drag" | "free";
  x: number;
  z: number;
  /** Height of the ball's lowest point above the desk. */
  y: number;
  vx: number;
  vz: number;
  vy: number;
  /** Pointer target while held. */
  px: number;
  pz: number;
  /** Distance rolled this step, for the spin. */
  rollX: number;
  rollZ: number;
};

export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
/** Round things the ball bounces off: [x, z, radius]. */
export type Obstacle = readonly [number, number, number];

export const RADIUS = 3.35;
const G = 980;
const HOLD = 3.2;
const MAX_THROW = 460;

export function makeBall(x: number, z: number): Ball {
  return { mode: "rest", x, z, y: 0, vx: 0, vz: 0, vy: 0, px: x, pz: z, rollX: 0, rollZ: 0 };
}

export function grab(b: Ball, x: number, z: number) {
  b.mode = "drag";
  b.px = x;
  b.pz = z;
  b.vy = 0;
}

export function release(b: Ball, keepMomentum: boolean) {
  const sp = Math.hypot(b.vx, b.vz);
  if (!keepMomentum) {
    b.vx = b.vz = 0;
  } else if (sp > MAX_THROW) {
    b.vx *= MAX_THROW / sp;
    b.vz *= MAX_THROW / sp;
  }
  b.mode = "free";
}

/** A throw from the button: toward open desk, with a hop. */
export function toss(b: Ball, bounds: Bounds, seed: number) {
  let s = (seed % 2147483646) + 1;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const toCentre = Math.atan2(cz - b.z, cx - b.x);
  const ang = toCentre + (rand() - 0.5) * 2.2;
  const speed = 210 + rand() * 170;
  b.vx = Math.cos(ang) * speed;
  b.vz = Math.sin(ang) * speed;
  b.vy = 190 + rand() * 90;
  b.y = Math.max(b.y, 0.01);
  b.mode = "free";
}

/** Advance the ball. Returns true while it still moves. */
export function step(b: Ball, dt: number, bounds: Bounds, obstacles: readonly Obstacle[]): boolean {
  dt = Math.min(dt, 1 / 30);
  const x0 = b.x;
  const z0 = b.z;
  let moving = false;

  if (b.mode === "drag") {
    const k = 420;
    const c = 2 * Math.sqrt(k) * 0.9;
    b.vx += (k * (b.px - b.x) - c * b.vx) * dt;
    b.vz += (k * (b.pz - b.z) - c * b.vz) * dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y += (HOLD - b.y) * (1 - Math.exp(-dt * 16));
    moving = true;
  } else if (b.mode === "free") {
    if (b.y > 0 || b.vy !== 0) {
      b.vy -= G * dt;
      b.y += b.vy * dt;
      if (b.y <= 0) {
        b.y = 0;
        // Felt and rubber: a lively first bounce, then it settles.
        b.vy = -b.vy * 0.58;
        b.vx *= 0.9;
        b.vz *= 0.9;
        if (Math.abs(b.vy) < 34) b.vy = 0;
      }
    }
    const air = b.y > 0;
    const f = Math.exp(-dt * (air ? 0.12 : 0.85));
    b.vx *= f;
    b.vz *= f;
    if (!air) {
      // Rolling resistance brings it to a stop instead of a slow crawl.
      const sp = Math.hypot(b.vx, b.vz);
      const next = Math.max(0, sp - 22 * dt);
      if (sp > 0) {
        b.vx *= next / sp;
        b.vz *= next / sp;
      }
    }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    if (Math.hypot(b.vx, b.vz) < 0.5 && b.y === 0 && b.vy === 0) {
      b.vx = b.vz = 0;
      b.mode = "rest";
    } else moving = true;
  }

  // Off the clip and anything else round on the desk (a held ball passes over).
  for (const [ox, oz, or] of obstacles) {
    const dx = b.x - ox;
    const dz = b.z - oz;
    const d = Math.hypot(dx, dz);
    const min = RADIUS * 0.82 + or;
    if (d >= min || d === 0 || b.y > 1.6) continue;
    const nx = dx / d;
    const nz = dz / d;
    b.x = ox + nx * min;
    b.z = oz + nz * min;
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      b.vx -= 1.6 * vn * nx;
      b.vz -= 1.6 * vn * nz;
    }
    if (b.mode === "rest") b.mode = "free";
    moving = true;
  }

  // The edges of the desk.
  const r = RADIUS;
  if (b.x - r < bounds.minX) {
    b.x = bounds.minX + r;
    if (b.vx < 0) b.vx = -b.vx * 0.7;
  }
  if (b.x + r > bounds.maxX) {
    b.x = bounds.maxX - r;
    if (b.vx > 0) b.vx = -b.vx * 0.7;
  }
  if (b.z - r < bounds.minZ) {
    b.z = bounds.minZ + r;
    if (b.vz < 0) b.vz = -b.vz * 0.7;
  }
  if (b.z + r > bounds.maxZ) {
    b.z = bounds.maxZ - r;
    if (b.vz > 0) b.vz = -b.vz * 0.7;
  }

  b.rollX = b.x - x0;
  b.rollZ = b.z - z0;
  return moving;
}

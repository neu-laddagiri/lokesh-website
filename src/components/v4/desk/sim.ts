/**
 * A small 2D simulation for the desk: objects slide on the table plane with
 * friction, bump each other as circle sets, and spring back to their slots
 * when tidied. Height (y) is only used for drops, hops, and hover lifts.
 * Units are centimetres and seconds.
 */

export type Mode = "wait" | "drop" | "tidy" | "rest" | "drag" | "free";

export type Body = {
  id: string;
  mode: Mode;
  x: number;
  z: number;
  y: number;
  yaw: number;
  vx: number;
  vz: number;
  vy: number;
  vyaw: number;
  /** Slot the object returns to when tidied. */
  tx: number;
  tz: number;
  tyaw: number;
  /** Hover or drag lift target, and its current value. */
  lift: number;
  liftNow: number;
  /** Visual tilt in radians, eased toward velocity. */
  tiltX: number;
  tiltZ: number;
  /** Pointer target while dragging, and where on the object it was grabbed. */
  px: number;
  pz: number;
  gx: number;
  gz: number;
  circles: readonly (readonly [number, number, number])[];
  mass: number;
  delay: number;
  settle: number;
  bounce: number;
  /** Distance rolled this step, for the ball. */
  rollX: number;
  rollZ: number;
};

export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

const G = 980;

export function makeBody(
  id: string,
  circles: Body["circles"],
  mass: number,
  tx: number,
  tz: number,
  tyaw: number,
): Body {
  return {
    id,
    mode: "rest",
    x: tx,
    z: tz,
    y: 0,
    yaw: tyaw,
    vx: 0,
    vz: 0,
    vy: 0,
    vyaw: 0,
    tx,
    tz,
    tyaw,
    lift: 0,
    liftNow: 0,
    tiltX: 0,
    tiltZ: 0,
    px: 0,
    pz: 0,
    gx: 0,
    gz: 0,
    circles,
    mass,
    delay: 0,
    settle: 0,
    bounce: 0.28,
    rollX: 0,
    rollZ: 0,
  };
}

function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Nearest equivalent of the target yaw, so tidying never spins the long way. */
function nearestYaw(current: number, target: number, symmetric: boolean) {
  const step = symmetric ? Math.PI : Math.PI * 2;
  let t = target;
  while (t - current > step / 2) t -= step;
  while (t - current < -step / 2) t += step;
  return t;
}

function worldCircles(b: Body) {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  return b.circles.map(([lx, lz, r]) => [b.x + lx * c + lz * s, b.z - lx * s + lz * c, r] as const);
}

export function drop(bodies: Body[], order: string[], seed = 1) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  order.forEach((id, i) => {
    const b = bodies.find((x) => x.id === id);
    if (!b) return;
    const ang = rand() * Math.PI * 2;
    const dist = 5 + rand() * 9;
    b.x = b.tx + Math.cos(ang) * dist;
    b.z = b.tz + Math.sin(ang) * dist;
    b.yaw = b.tyaw + (rand() - 0.5) * 1.2;
    b.y = 55 + rand() * 30;
    b.vx = b.vz = b.vyaw = 0;
    b.vy = 0;
    b.delay = 0.12 + i * 0.085;
    b.mode = "wait";
    b.settle = 0;
    b.tiltX = (rand() - 0.5) * 0.6;
    b.tiltZ = (rand() - 0.5) * 0.6;
  });
}

export function tidy(bodies: Body[], stagger = 0.045) {
  bodies.forEach((b, i) => {
    if (b.mode === "drag") return;
    b.mode = "tidy";
    b.delay = i * stagger;
    b.tyaw = nearestYaw(b.yaw, b.tyaw, false);
  });
}

export function mess(bodies: Body[], bounds: Bounds, seed = Date.now()) {
  let s = seed % 2147483647 || 1;
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  for (const b of bodies) {
    if (b.mode === "drag") continue;
    b.mode = "free";
    // Mostly outward from the middle of the desk, with some chaos.
    const ox = b.x - cx;
    const oz = b.z - cz;
    const len = Math.hypot(ox, oz) || 1;
    const speed = 90 + rand() * 160;
    const ang = Math.atan2(oz, ox) + (rand() - 0.5) * 2.2;
    b.vx = Math.cos(ang) * speed + (ox / len) * 20;
    b.vz = Math.sin(ang) * speed + (oz / len) * 20;
    b.vyaw = (rand() - 0.5) * 14;
    b.vy = 60 + rand() * 80;
  }
}

/**
 * Advance the world. Returns true while anything still moves, so the caller
 * keeps requesting frames only when needed.
 */
export function step(bodies: Body[], dt: number, bounds: Bounds): boolean {
  dt = Math.min(dt, 1 / 30);
  let moving = false;

  for (const b of bodies) {
    b.rollX = 0;
    b.rollZ = 0;
    const x0 = b.x;
    const z0 = b.z;
    switch (b.mode) {
      case "wait": {
        b.delay -= dt;
        if (b.delay <= 0) b.mode = "drop";
        moving = true;
        break;
      }
      case "drop": {
        b.vy -= G * dt;
        b.y += b.vy * dt;
        b.yaw += b.vyaw * dt;
        if (b.y <= 0) {
          b.y = 0;
          b.vy = -b.vy * b.bounce;
          if (Math.abs(b.vy) < 25) b.vy = 0;
        }
        b.tiltX *= Math.exp(-dt * 6);
        b.tiltZ *= Math.exp(-dt * 6);
        if (b.y === 0 && b.vy === 0) {
          b.settle += dt;
          if (b.settle > 0.16) {
            b.mode = "tidy";
            b.delay = 0;
            b.tyaw = nearestYaw(b.yaw, b.tyaw, false);
          }
        }
        moving = true;
        break;
      }
      case "tidy": {
        if (b.delay > 0) {
          b.delay -= dt;
          moving = true;
          break;
        }
        const k = 95;
        const c = 2 * Math.sqrt(k) * 1.02;
        const ax = k * (b.tx - b.x) - c * b.vx;
        const az = k * (b.tz - b.z) - c * b.vz;
        const ar = 140 * (b.tyaw - b.yaw) - 2 * Math.sqrt(140) * b.vyaw;
        b.vx += ax * dt;
        b.vz += az * dt;
        b.vyaw += ar * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.yaw += b.vyaw * dt;
        // Hop over neighbours while travelling, land as it arrives.
        const dist = Math.hypot(b.tx - b.x, b.tz - b.z);
        const hop = Math.min(4, dist * 0.22);
        b.y += (hop - b.y) * (1 - Math.exp(-dt * 14));
        if (b.vy !== 0 || b.y < 0) b.vy = 0;
        if (dist < 0.02 && Math.hypot(b.vx, b.vz) < 0.5 && Math.abs(b.tyaw - b.yaw) < 0.002) {
          b.x = b.tx;
          b.z = b.tz;
          b.yaw = b.tyaw = wrapAngle(b.tyaw);
          b.y = 0;
          b.vx = b.vz = b.vyaw = 0;
          b.mode = "rest";
        }
        moving = true;
        break;
      }
      case "drag": {
        const c = Math.cos(b.yaw);
        const s = Math.sin(b.yaw);
        const wx = b.px - (b.gx * c + b.gz * s);
        const wz = b.pz - (-b.gx * s + b.gz * c);
        const k = 420;
        const cc = 2 * Math.sqrt(k) * 0.9;
        b.vx += (k * (wx - b.x) - cc * b.vx) * dt;
        b.vz += (k * (wz - b.z) - cc * b.vz) * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.vyaw *= Math.exp(-dt * 8);
        b.yaw += b.vyaw * dt;
        moving = true;
        break;
      }
      case "free": {
        if (b.vy !== 0 || b.y > 0) {
          b.vy -= G * dt;
          b.y += b.vy * dt;
          if (b.y <= 0) {
            b.y = 0;
            b.vy = -b.vy * 0.25;
            if (Math.abs(b.vy) < 25) b.vy = 0;
          }
        }
        const f = Math.exp(-dt * (b.y > 0 ? 0.4 : 3.2));
        b.vx *= f;
        b.vz *= f;
        b.vyaw *= Math.exp(-dt * (b.y > 0 ? 0.6 : 3.6));
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.yaw += b.vyaw * dt;
        if (Math.hypot(b.vx, b.vz) < 0.6 && Math.abs(b.vyaw) < 0.05 && b.y === 0 && b.vy === 0) {
          b.vx = b.vz = b.vyaw = 0;
          b.mode = "rest";
        } else moving = true;
        break;
      }
      case "rest":
        break;
    }

    // Lift toward hover or drag height.
    const liftTarget = b.mode === "drag" ? 3.2 : b.lift;
    const dl = liftTarget - b.liftNow;
    if (Math.abs(dl) > 0.005) {
      b.liftNow += dl * (1 - Math.exp(-dt * 16));
      moving = true;
    } else b.liftNow = liftTarget;

    // Tilt leans into motion, then settles.
    if (b.mode !== "wait" && b.mode !== "drop") {
      const tx = Math.max(-0.22, Math.min(0.22, b.vz * 0.0035));
      const tz = Math.max(-0.22, Math.min(0.22, -b.vx * 0.0035));
      b.tiltX += (tx - b.tiltX) * (1 - Math.exp(-dt * 10));
      b.tiltZ += (tz - b.tiltZ) * (1 - Math.exp(-dt * 10));
      if (Math.abs(b.tiltX) > 0.0005 || Math.abs(b.tiltZ) > 0.0005) moving = true;
    }

    b.rollX = b.x - x0;
    b.rollZ = b.z - z0;
  }

  // Collisions between objects on the table (tidying objects hop over).
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.mode === "wait" || a.mode === "drop" || a.mode === "tidy") continue;
    const ca = worldCircles(a);
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.mode === "wait" || b.mode === "drop" || b.mode === "tidy") continue;
      if (a.mode === "rest" && b.mode === "rest") continue;
      const cb = worldCircles(b);
      for (const [ax, az, ar] of ca) {
        for (const [bx, bz, br] of cb) {
          const dx = bx - ax;
          const dz = bz - az;
          const d = Math.hypot(dx, dz);
          const min = ar + br;
          if (d >= min || d === 0) continue;
          const nx = dx / d;
          const nz = dz / d;
          const pen = min - d;
          const ia = a.mode === "drag" ? 0 : 1 / a.mass;
          const ib = b.mode === "drag" ? 0 : 1 / b.mass;
          const sum = ia + ib || 1;
          a.x -= nx * pen * (ia / sum);
          a.z -= nz * pen * (ia / sum);
          b.x += nx * pen * (ib / sum);
          b.z += nz * pen * (ib / sum);
          const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rv < 0) {
            const jimp = (-(1 + 0.35) * rv) / sum;
            a.vx -= jimp * ia * nx;
            a.vz -= jimp * ia * nz;
            b.vx += jimp * ib * nx;
            b.vz += jimp * ib * nz;
            // Off-centre hits spin things.
            const tang = (b.vx - a.vx) * -nz + (b.vz - a.vz) * nx;
            a.vyaw += tang * 0.004 * ia;
            b.vyaw -= tang * 0.004 * ib;
          }
          if (a.mode === "rest") a.mode = "free";
          if (b.mode === "rest") b.mode = "free";
          moving = true;
        }
      }
    }
  }

  // Keep everything on the desk.
  for (const b of bodies) {
    if (b.mode === "wait" || b.mode === "drop" || b.mode === "tidy") continue;
    for (const [cx, cz, r] of worldCircles(b)) {
      if (cx - r < bounds.minX) {
        b.x += bounds.minX - (cx - r);
        if (b.vx < 0) b.vx = -b.vx * 0.45;
      }
      if (cx + r > bounds.maxX) {
        b.x -= cx + r - bounds.maxX;
        if (b.vx > 0) b.vx = -b.vx * 0.45;
      }
      if (cz - r < bounds.minZ) {
        b.z += bounds.minZ - (cz - r);
        if (b.vz < 0) b.vz = -b.vz * 0.45;
      }
      if (cz + r > bounds.maxZ) {
        b.z -= cz + r - bounds.maxZ;
        if (b.vz > 0) b.vz = -b.vz * 0.45;
      }
    }
  }

  return moving;
}

export function isTidy(bodies: Body[]) {
  return bodies.every(
    (b) => (b.mode === "rest" || b.mode === "tidy") && Math.hypot(b.x - b.tx, b.z - b.tz) < 0.5,
  );
}

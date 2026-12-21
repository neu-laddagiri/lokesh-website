/**
 * Motion for "The call", as plain math (no three.js): the rain that builds
 * the two piles, and the toy cards a visitor throws. Units are centimetres
 * and seconds. The piles are the data, so the rain always ends with exactly
 * PILES[i].count cards on pile i, and a toy card never stays on a pile.
 */
import { CARD } from "./call-data";

export type Pose = { x: number; y: number; z: number; yaw: number; tiltX: number; tiltZ: number; s: number };

export type RainCard = {
  pile: 0 | 1;
  k: number;
  /** Landing time, seconds after the rain starts. */
  land: number;
  /** Seconds in the air. */
  fall: number;
  /** Drop height above its resting place. */
  h: number;
  /** Resting offset from the pile centre, and resting yaw. */
  rx: number;
  rz: number;
  ryaw: number;
  /** Offset at release, and at touchdown (it skids the last bit). */
  dx: number;
  dz: number;
  dyaw: number;
  sx: number;
  sz: number;
  syaw: number;
  /** Tumble while falling. */
  ax: number;
  az: number;
  ph: number;
};

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Cards per second for the k-th card of a pile: a few single cards, a
 * downpour, then a slow tail. Both piles share it, so the home pile stops
 * first and the away pile's last cards fall on their own.
 */
function rate(k: number) {
  if (k < 26) return 8 + 112 * smooth(k / 26);
  if (k < 170) return 120;
  if (k < 198) return 120 - 98 * smooth((k - 170) / 28);
  return 22;
}

const G_RAIN = 560;

/** The rain for both piles, landing in order within each pile. */
export function makeRain(counts: readonly [number, number], seed = 7): RainCard[] {
  const rand = rng(seed);
  const cards: RainCard[] = [];
  for (let p = 0 as 0 | 1; p < 2; p = (p + 1) as 0 | 1) {
    const n = counts[p];
    // A gentle lean so the pile is neat but not machined.
    const ph = [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28];
    let t = 0.12 + p * 0.035;
    for (let k = 0; k < n; k++) {
      const r = rate(k);
      const jitter = (rand() - 0.5) * Math.min(0.7 / r, 0.09);
      const land = t + jitter;
      t += 1 / r;
      const h = 14 + rand() * 18;
      const fall = Math.sqrt((2 * h) / G_RAIN);
      const outlier = rand() < 0.03;
      const rx =
        0.07 * Math.sin(k * 0.031 + ph[0]) + 0.04 * Math.sin(k * 0.087 + ph[1]) + (rand() - 0.5) * 0.1 + (outlier ? (rand() - 0.5) * 0.5 : 0);
      const rz =
        0.08 * Math.sin(k * 0.027 + ph[2]) + 0.04 * Math.sin(k * 0.073 + ph[3]) + (rand() - 0.5) * 0.1 + (outlier ? (rand() - 0.5) * 0.5 : 0);
      const ryaw = 0.012 * Math.sin(k * 0.045 + ph[4]) + (rand() - 0.5) * 0.012 + (outlier ? (rand() - 0.5) * 0.07 : 0);
      const ang = rand() * Math.PI * 2;
      const drift = 0.8 + rand() * 2.2;
      const dx = Math.cos(ang) * drift;
      const dz = Math.sin(ang) * drift;
      const skid = 0.12 + rand() * 0.2;
      const dyaw = (rand() < 0.5 ? -1 : 1) * (0.3 + rand() * 1);
      cards.push({
        pile: p,
        k,
        land,
        fall,
        h,
        rx,
        rz,
        ryaw,
        dx,
        dz,
        dyaw,
        sx: (dx / drift) * skid,
        sz: (dz / drift) * skid,
        syaw: Math.sign(dyaw) * 0.02,
        ax: (rand() < 0.5 ? -1 : 1) * (0.06 + rand() * 0.16),
        az: (rand() < 0.5 ? -1 : 1) * (0.06 + rand() * 0.16),
        ph: rand() * 6.28,
      });
    }
  }
  return cards;
}

/** When the last card of the rain has settled. */
export function rainEnd(cards: readonly RainCard[]) {
  let end = 0;
  for (const c of cards) end = Math.max(end, c.land);
  return end + 0.3;
}

/** How many cards of each pile have landed by time t. */
export function landedCounts(cards: readonly RainCard[], t: number, out: [number, number]) {
  out[0] = 0;
  out[1] = 0;
  for (const c of cards) if (t >= c.land) out[c.pile]++;
  return out;
}

/**
 * Where a rain card is at time t, relative to its pile's centre on the table.
 * Before release it is hidden (s = 0); after touchdown it skids into place.
 */
export function rainPose(c: RainCard, t: number, out: Pose): Pose {
  const restY = c.k * CARD.t;
  const t0 = c.land - c.fall;
  if (t < t0) {
    out.s = 0;
    out.x = c.rx;
    out.z = c.rz;
    out.y = restY;
    out.yaw = c.ryaw;
    out.tiltX = out.tiltZ = 0;
    return out;
  }
  out.s = 1;
  if (t < c.land) {
    const u = (t - t0) / c.fall;
    const v = 1 - u;
    out.y = restY + c.h * (1 - u * u);
    out.x = c.rx + c.sx + (c.dx - c.sx) * v * v;
    out.z = c.rz + c.sz + (c.dz - c.sz) * v * v;
    out.yaw = c.ryaw + c.syaw + (c.dyaw - c.syaw) * v * v;
    out.tiltX = c.ax * v * Math.sin(c.ph + u * 9);
    out.tiltZ = c.az * v * Math.cos(c.ph * 1.3 + u * 7);
    return out;
  }
  const e = Math.exp(-(t - c.land) / 0.045);
  out.y = restY;
  out.x = c.rx + c.sx * e;
  out.z = c.rz + c.sz * e;
  out.yaw = c.ryaw + c.syaw * e;
  out.tiltX = out.tiltZ = 0;
  return out;
}

/** The resting pose (reduced motion, or the rain already done). */
export function restPose(c: RainCard, out: Pose): Pose {
  out.s = 1;
  out.x = c.rx;
  out.z = c.rz;
  out.y = c.k * CARD.t;
  out.yaw = c.ryaw;
  out.tiltX = out.tiltZ = 0;
  return out;
}

/* ---------- toy cards ---------- */

export type ToyPhase = "off" | "fly" | "slide" | "fall" | "floor" | "rest";

export type Toy = {
  phase: ToyPhase;
  pile: 0 | 1;
  t: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  vyaw: number;
  tiltX: number;
  tiltZ: number;
  /** Flight: start, touchdown, duration, tumble. */
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  tf: number;
  ax: number;
  az: number;
  ph: number;
  floorY: number;
  /** Where the pile was when thrown (centre and top). */
  px: number;
  pz: number;
};

export function makeToy(): Toy {
  return {
    phase: "off",
    pile: 0,
    t: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    vyaw: 0,
    tiltX: 0,
    tiltZ: 0,
    x0: 0,
    y0: 0,
    z0: 0,
    x1: 0,
    y1: 0,
    z1: 0,
    tf: 1,
    ax: 0,
    az: 0,
    ph: 0,
    floorY: 0,
    px: 0,
    pz: 0,
  };
}

const G = 980;
const MU_G = 0.36 * G;
const HALF_W = CARD.w / 2;
const HALF_D = CARD.d / 2;

export type PileSpot = { x: number; z: number; top: number; side: -1 | 1 };

/**
 * Throw a toy card at a pile: it flies in from the front (the camera side),
 * lands on top, skids across, and drops off the back onto the desk.
 */
export function throwToy(toy: Toy, pile: 0 | 1, spot: PileSpot, rand: () => number) {
  toy.phase = "fly";
  toy.pile = pile;
  toy.t = 0;
  toy.px = spot.x;
  toy.pz = spot.z;
  toy.x1 = spot.x + (rand() - 0.5) * 2.2;
  toy.z1 = spot.z + 1 + rand() * 1.6;
  toy.y1 = spot.top;
  toy.x0 = toy.x1 - spot.side * (4 + rand() * 6);
  toy.z0 = toy.z1 + 46 + rand() * 8;
  toy.y0 = spot.top + 20 + rand() * 10;
  toy.tf = 0.5 + rand() * 0.08;
  toy.yaw = (rand() - 0.5) * 1.4;
  toy.vyaw = (rand() < 0.5 ? -1 : 1) * (7 + rand() * 6);
  toy.ax = (rand() - 0.5) * 0.9;
  toy.az = (rand() - 0.5) * 0.9;
  toy.ph = rand() * 6.28;
  toy.x = toy.x0;
  toy.y = toy.y0;
  toy.z = toy.z0;
  toy.tiltX = toy.tiltZ = 0;
}

/** Put a toy straight where it would end up (reduced motion). */
export function placeToy(toy: Toy, pile: 0 | 1, spot: PileSpot, rand: () => number, toys: readonly Toy[]) {
  toy.phase = "rest";
  toy.pile = pile;
  toy.px = spot.x;
  toy.pz = spot.z;
  toy.x = spot.x + spot.side * (2 + rand() * 4);
  toy.z = spot.z - HALF_D - 6 - rand() * 4;
  toy.yaw = (rand() - 0.5) * 2;
  toy.tiltX = toy.tiltZ = 0;
  toy.y = floorAt(toy, toys);
}

function floorAt(toy: Toy, toys: readonly Toy[]) {
  let y = 0;
  for (const o of toys) {
    if (o === toy || (o.phase !== "rest" && o.phase !== "floor")) continue;
    if (Math.hypot(o.x - toy.x, o.z - toy.z) < 5.5) y = Math.max(y, o.y + CARD.t);
  }
  return y;
}

/** Keep a card on the desk clear of both piles (a disc of radius r around its centre). */
function clearOfPiles(toy: Toy, spots: readonly PileSpot[], r: number) {
  for (const s of spots) {
    const dx = toy.x - s.x;
    const dz = toy.z - s.z;
    const qx = Math.max(Math.abs(dx) - HALF_W, 0);
    const qz = Math.max(Math.abs(dz) - HALF_D, 0);
    const d = Math.hypot(qx, qz);
    if (d >= r) continue;
    if (d > 1e-4) {
      const k = (r - d) / d;
      toy.x += Math.sign(dx) * qx * k;
      toy.z += Math.sign(dz) * qz * k;
    } else {
      toy.z = s.z - HALF_D - r;
    }
  }
}

/** Advance every toy. Returns true while any of them moves. */
export function stepToys(toys: Toy[], dt: number, spots: readonly PileSpot[]): boolean {
  dt = Math.min(dt, 1 / 30);
  let moving = false;
  for (const toy of toys) {
    switch (toy.phase) {
      case "off":
      case "rest":
        break;
      case "fly": {
        toy.t += dt;
        const u = Math.min(1, toy.t / toy.tf);
        const tt = u * toy.tf;
        const vy0 = (toy.y1 - toy.y0 + 0.5 * G * toy.tf * toy.tf) / toy.tf;
        toy.x = toy.x0 + (toy.x1 - toy.x0) * u;
        toy.z = toy.z0 + (toy.z1 - toy.z0) * u;
        toy.y = toy.y0 + vy0 * tt - 0.5 * G * tt * tt;
        toy.yaw += toy.vyaw * dt;
        const v = 1 - u;
        toy.tiltX = toy.ax * v * Math.sin(toy.ph + u * 8);
        toy.tiltZ = toy.az * v * Math.cos(toy.ph + u * 6);
        if (u >= 1) {
          // Touchdown: it keeps some of its speed and skids back across the top.
          const keep = 0.95 + Math.random() * 0.3;
          toy.vx = ((toy.x1 - toy.x0) / toy.tf) * keep;
          toy.vz = ((toy.z1 - toy.z0) / toy.tf) * keep;
          toy.vy = 0;
          toy.y = toy.y1;
          toy.tiltX = toy.tiltZ = 0;
          toy.phase = "slide";
          toy.t = 0;
        }
        moving = true;
        break;
      }
      case "slide": {
        const sp = Math.hypot(toy.vx, toy.vz);
        const dec = Math.min(sp, MU_G * dt);
        if (sp > 1e-6) {
          toy.vx -= (toy.vx / sp) * dec;
          toy.vz -= (toy.vz / sp) * dec;
        }
        toy.x += toy.vx * dt;
        toy.z += toy.vz * dt;
        // The pile can still be growing under it during the rain.
        toy.y = Math.max(toy.y, spots[toy.pile].top);
        toy.vyaw *= Math.exp(-dt * 7);
        toy.yaw += toy.vyaw * dt;
        const off = Math.abs(toy.x - toy.px) > HALF_W * 0.9 || Math.abs(toy.z - toy.pz) > HALF_D * 0.9;
        if (off || Math.hypot(toy.vx, toy.vz) < 18) {
          // Over the edge (or nearly stopped): a toy never stays, it tips off the back.
          const s = Math.hypot(toy.vx, toy.vz) || 1;
          const want = Math.max(s, 45);
          toy.vx = (toy.vx / s) * want;
          toy.vz = (toy.vz / s) * want;
          if (toy.vz > -20) toy.vz = -30;
          toy.vy = 0;
          toy.phase = "fall";
          toy.t = 0;
        }
        moving = true;
        break;
      }
      case "fall": {
        toy.t += dt;
        toy.vy -= G * dt;
        toy.x += toy.vx * dt;
        toy.z += toy.vz * dt;
        toy.y += toy.vy * dt;
        toy.yaw += toy.vyaw * dt;
        const floor = floorAt(toy, toys);
        // Tips over the edge first, then flattens on the air as it nears the desk.
        const tip = Math.min(1, toy.t * 7) * Math.min(1, 0.15 + Math.max(0, toy.y - floor) / 8);
        const sp = Math.hypot(toy.vx, toy.vz) || 1;
        // Leading edge down: moving -z dips the back edge, moving +x dips the right edge.
        toy.tiltX = (toy.vz / sp) * tip;
        toy.tiltZ = -(toy.vx / sp) * tip;
        if (toy.y - 4 * Math.sin(tip) <= floor && toy.t > 0.06) {
          clearOfPiles(toy, spots, 4.6);
          toy.y = floorAt(toy, toys);
          toy.vy = 0;
          toy.vx *= 0.45;
          toy.vz *= 0.45;
          toy.vyaw *= 0.5;
          toy.tiltX = toy.tiltZ = 0;
          toy.phase = "floor";
        }
        moving = true;
        break;
      }
      case "floor": {
        const sp = Math.hypot(toy.vx, toy.vz);
        const dec = Math.min(sp, MU_G * 1.4 * dt);
        if (sp > 1e-6) {
          toy.vx -= (toy.vx / sp) * dec;
          toy.vz -= (toy.vz / sp) * dec;
        }
        toy.x += toy.vx * dt;
        toy.z += toy.vz * dt;
        toy.vyaw *= Math.exp(-dt * 10);
        toy.yaw += toy.vyaw * dt;
        clearOfPiles(toy, spots, 4.6);
        if (Math.hypot(toy.vx, toy.vz) < 0.8 && Math.abs(toy.vyaw) < 0.05) {
          toy.vx = toy.vz = toy.vyaw = 0;
          toy.y = floorAt(toy, toys);
          toy.phase = "rest";
        } else moving = true;
        break;
      }
    }
  }
  return moving;
}

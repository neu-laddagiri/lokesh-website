/*
 * Layout and motion for "The badge", as plain functions (no three.js, no
 * React). Units are centimetres and seconds; x runs right, z runs down the
 * screen, y is up from the table.
 *
 * Tickets move by flights: a toss from wherever they are to their target,
 * with a ballistic arc, a little flutter, and a short settle when they land.
 * A flight is a pure function of time, so scrolling back simply starts a new
 * flight home from the ticket's current pose.
 */

/**
 * Progress through the pinned part of the chapter (0 at the pin, 1 at its
 * end) where each search step happens. Shared by the captions, the step
 * buttons, and the scene, so they always agree.
 */
export const SCROLL = { sortFrom: 0.1, sortTo: 0.78, invitesFrom: 0.6, invitesTo: 0.84 } as const;
/**
 * The home page keeps the chapter short: the pile, then sorted. The interview invites are not dealt into their own
 * row any more; the video (the hero's play button) tells the rest of the search.
 */
export const DEAL_INVITES = false;
/** Where the step buttons land for the pile and sorted. */
export const STEP_AT = [0.03, 0.88] as const;
/** The caption shown at pinned progress u. */
export const captionFor = (u: number) => (u < SCROLL.sortFrom ? 0 : 1);

export type Pose = { x: number; y: number; z: number; yaw: number; rx: number; rz: number };

export const pose = (x = 0, y = 0, z = 0, yaw = 0, rx = 0, rz = 0): Pose => ({ x, y, z, yaw, rx, rz });

export function copyPose(to: Pose, from: Pose) {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.yaw = from.yaw;
  to.rx = from.rx;
  to.rz = from.rz;
  return to;
}

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Small seeded generator, so the pile is the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), s | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  const u = Math.max(1e-6, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** Nearest equivalent of `target` to `current`, so turns never go the long way. */
export function nearestAngle(current: number, target: number) {
  let t = target;
  while (t - current > Math.PI) t -= Math.PI * 2;
  while (t - current < -Math.PI) t += Math.PI * 2;
  return t;
}

export type Rect = { x: number; z: number; w: number; d: number };

/* ---------- the pile ---------- */

/**
 * A heap of `n` tickets (w x d each) dropped inside an ellipse fitted to
 * `area`. Each ticket rests on whatever is already under it (a coarse
 * height field), so later tickets cover earlier ones the way a real pile
 * does. Index 0 is at the bottom.
 */
export function pileLayout(n: number, area: Rect, w: number, d: number, thickness: number, seed = 20260929): Pose[] {
  const r = seeded(seed);
  const cell = 0.45;
  const cols = Math.ceil((area.w + 12) / cell);
  const rows = Math.ceil((area.d + 12) / cell);
  const ox = area.x - 6;
  const oz = area.z - 6;
  const field = new Float32Array(cols * rows);
  const cx = area.x + area.w / 2;
  const cz = area.z + area.d / 2;
  // Keep centres far enough in that a ticket at any angle stays (nearly) inside the area.
  const ax = Math.max(0.8, area.w / 2 - d * 0.46);
  const az = Math.max(0.6, area.d / 2 - d * 0.46);
  const out: Pose[] = [];
  const samples: [number, number][] = [];
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) samples.push([(j * w) / 2.4, (i * d) / 4.8]);

  for (let k = 0; k < n; k++) {
    let x = cx;
    let z = cz;
    for (let tries = 0; tries < 12; tries++) {
      x = cx + gauss(r) * ax * 0.36;
      z = cz + gauss(r) * az * 0.6;
      if (((x - cx) / ax) ** 2 + ((z - cz) / az) ** 2 <= 1) break;
    }
    const yaw = r() * Math.PI * 2;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    let top = 0;
    const cellsHit: number[] = [];
    for (const [lx, lz] of samples) {
      const wx = x + lx * c + lz * s;
      const wz = z - lx * s + lz * c;
      const ci = Math.floor((wx - ox) / cell);
      const ri = Math.floor((wz - oz) / cell);
      if (ci < 0 || ri < 0 || ci >= cols || ri >= rows) continue;
      const idx = ri * cols + ci;
      cellsHit.push(idx);
      top = Math.max(top, field[idx]);
    }
    const y = top + 0.002;
    for (const idx of cellsHit) field[idx] = y + thickness;
    // Tickets resting on others lean a little; the bottom layer lies flat.
    const lean = top > 0 ? 0.06 : 0.0;
    out.push(pose(x, y, z, yaw, (r() - 0.5) * lean, (r() - 0.5) * lean));
  }
  return out;
}

/* ---------- trays and the invite row ---------- */

export const TRAY_PAD = 0.32;

/** The shared step between tickets, so the fullest tray is exactly full and fill compares honestly. */
export function trayStep(innerLength: number, slipW: number, maxCount: number) {
  return Math.max(0.12, (innerLength - 2 * TRAY_PAD - slipW) / Math.max(1, maxCount - 1));
}

/**
 * Ticket `k` in a tray, shingled left to right: each one lies on the one
 * before, so the left edge of every ticket shows and the last lies whole.
 */
export function trayPose(inner: Rect, k: number, step: number, slipW: number, floorTop: number, jitter: () => number): Pose {
  const x = inner.x + TRAY_PAD + slipW / 2 + k * step;
  const z = inner.z + inner.d / 2 + (jitter() - 0.5) * 0.22;
  const yaw = (jitter() - 0.5) * 0.045;
  if (k === 0) return pose(x, floorTop + 0.003, z, yaw, 0, 0);
  return pose(x, floorTop + 0.07 + k * 0.004, z, yaw, 0, -0.052);
}

/** The invite row: tickets side by side with a hand-laid wobble. */
export function invitePose(area: Rect, i: number, n: number, slipW: number, jitter: () => number): Pose {
  const pitch = Math.min(slipW + 0.5, (area.w - slipW) / Math.max(1, n - 1));
  const span = pitch * (n - 1);
  const x = area.x + (area.w - span) / 2 + i * pitch;
  const z = area.z + area.d / 2 + (jitter() - 0.5) * 0.3;
  return pose(x, 0.002, z, (jitter() - 0.5) * 0.08, 0, 0);
}

/* ---------- flights ---------- */

export type Flight = {
  from: Pose;
  to: Pose;
  t0: number;
  dur: number;
  arc: number;
  spin: number;
  flutter: number;
  phase: number;
};

export const SETTLE = 0.34;

/** A toss from `from` to `to`, starting after `delay`. Longer trips take longer and arc higher. */
export function makeFlight(from: Pose, to: Pose, now: number, delay: number, r: () => number, scale = 1): Flight {
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  const target = { ...to, yaw: nearestAngle(from.yaw, to.yaw) };
  // Now and then a ticket spins a whole turn on the way, the way paper does.
  const spin = dist > 8 && r() < 0.22 ? (r() < 0.5 ? -1 : 1) * Math.PI * 2 : 0;
  return {
    from: { ...from },
    to: target,
    t0: now + delay,
    dur: Math.min(0.95, 0.42 + dist * 0.011) * scale,
    arc: Math.min(7.5, 2.2 + dist * 0.13),
    spin,
    flutter: 0.18 + r() * 0.22,
    phase: r() * Math.PI * 2,
  };
}

/**
 * Where a flight is at time t. Returns 0 before it starts, 1 while flying,
 * 2 while settling, and 3 once it has come to rest.
 */
export function flightAt(f: Flight, t: number, out: Pose): 0 | 1 | 2 | 3 {
  const k = (t - f.t0) / f.dur;
  if (k <= 0) {
    copyPose(out, f.from);
    return 0;
  }
  if (k < 1) {
    // Air drag: fast off the hand, slowing toward the landing.
    const e = 1 - Math.pow(1 - k, 1.7);
    out.x = lerp(f.from.x, f.to.x, e);
    out.z = lerp(f.from.z, f.to.z, e);
    out.y = lerp(f.from.y, f.to.y, k) + f.arc * 4 * k * (1 - k);
    out.yaw = lerp(f.from.yaw, f.to.yaw + f.spin, e);
    const air = Math.sin(Math.PI * k);
    out.rx = lerp(f.from.rx, f.to.rx, e) + f.flutter * air * Math.sin(f.phase + k * 13);
    out.rz = lerp(f.from.rz, f.to.rz, e) + f.flutter * air * Math.cos(f.phase * 1.3 + k * 11);
    return 1;
  }
  const s = t - (f.t0 + f.dur);
  copyPose(out, f.to);
  out.yaw = f.to.yaw + f.spin;
  if (s < SETTLE) {
    // Paper lands with a tiny hop and a wobble that dies away.
    const decay = Math.exp(-s / 0.07);
    out.y += 0.16 * decay * Math.abs(Math.sin(s * 34));
    out.rx += 0.05 * decay * Math.sin(f.phase + s * 46);
    out.rz += 0.05 * decay * Math.cos(f.phase + s * 41);
    return 2;
  }
  return 3;
}

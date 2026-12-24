import * as THREE from "three";
import { span } from "@/components/v5/story/clock";
import { WHEN } from "./steps";
import type { Kind, Stone, V3 } from "./temple";

/*
 * Where every block is at a moment of the story: dropped into place as the temple goes up, thrown out by the blast,
 * lying on the ground, and lifted back. A pure function of story time, so the scroll can stop anywhere in it.
 */

/** Height of each kind's own middle, in its own units (a drum is 1 tall). */
const MIDDLE: Partial<Record<Kind, number>> = {
  Drum: 0.5,
  DrumBroken: 0.35,
  Capital: 0.45,
  Architrave: 0.675,
  Triglyph: 0.675,
  Metope: 0.675,
  Geison: 0.3,
  Raking: 0.3,
  Ashlar: 0.52,
  AshlarBroken: 0.5,
  BeamBroken: 0.65,
  ChunkA: 0.4,
  ChunkB: 0.3,
  ChunkC: 0.4,
};

/** One block, worked out ahead: what does not change with time. */
export type Set = {
  stone: Stone;
  /** Its place in the temple, turn and all. */
  rest: THREE.Matrix4;
  mid: THREE.Vector3;
  /** Thrown: how long it is in the air, its speed, its spin, and when it goes. */
  air: number;
  speed: THREE.Vector3;
  axis: THREE.Vector3;
  spin: number;
  wait: number;
  /** On the ground: its middle and how it lies. */
  ground: THREE.Vector3;
  lies: THREE.Quaternion;
};

const G = 9.8;
/** Seconds the blast takes, start to last landing; the scroll plays them. */
export const BLAST_SECONDS = 4.4;
const HEART = new THREE.Vector3(-4, 4, 0);

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();
const m2 = new THREE.Matrix4();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

function restMatrix(s: Stone) {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, s.turn);
  q.multiply(q1.setFromAxisAngle(Z, s.tip)).multiply(q2.setFromAxisAngle(X, s.pitch));
  const m = new THREE.Matrix4().compose(v1.set(...s.at), q, v2.set(...s.size));
  if (s.lean) {
    // Its top (and foot) climb along its length: a shear, in the block's own units.
    const shear = new THREE.Matrix4();
    shear.elements[1] = (s.lean * s.size[0]) / s.size[1];
    m.multiply(shear);
  }
  return m;
}

const frac = (x: number) => x - Math.floor(x);

export function setStones(stones: readonly Stone[]): Set[] {
  return stones.map((stone) => {
    const s = stone.seed;
    const s2 = frac(s * 57.31);
    const s3 = frac(s * 131.7);
    const rest = restMatrix(stone);
    const half = (MIDDLE[stone.kind] ?? 0.5) * stone.size[1];
    const mid = new THREE.Vector3(0, MIDDLE[stone.kind] ?? 0.5, stone.kind === "RoofUpper" || stone.kind === "RoofLower" ? 4 : 0).applyMatrix4(rest);
    const away = v1.copy(mid).sub(HEART);
    const far = Math.max(1, Math.hypot(away.x, away.z));
    const lies = new THREE.Quaternion().setFromAxisAngle(UP, s2 * Math.PI * 2);
    const ground = new THREE.Vector3();
    let air: number;
    const speed = new THREE.Vector3();
    if (stone.down) {
      // On its side (a drum rolls over), or flat with a little tilt.
      const rolled = stone.kind === "Drum" && s3 < 0.8;
      if (rolled) lies.multiply(q1.setFromAxisAngle(Z, Math.PI / 2));
      else lies.multiply(q1.setFromAxisAngle(X, (s3 - 0.5) * 0.3)).multiply(q2.setFromAxisAngle(Z, (s - 0.5) * 0.24));
      ground.set(stone.down[0], stone.down[1] + (rolled ? stone.size[0] * 0.96 : half), stone.down[2]);
      air = 1.5 + s2 * 1.5 + Math.max(0, mid.y - 6) * 0.05;
      speed.set((ground.x - mid.x) / air, (ground.y - mid.y + 0.5 * G * air * air) / air, (ground.z - mid.z) / air);
    } else {
      air = 2.3 + s2 * 1.3;
      const hard = (13 + s3 * 15) / (1 + far / 40);
      speed.set((away.x / far) * hard + (s - 0.5) * 9, 9 + s2 * 13, (away.z / far) * hard + (s3 - 0.5) * 9);
      ground.set(mid.x + speed.x * air, -1, mid.z + speed.z * air);
    }
    return {
      stone,
      rest,
      mid,
      air,
      speed,
      axis: new THREE.Vector3(s - 0.5, s2 - 0.5, s3 - 0.5).normalize(),
      spin: (2 + s3 * 5) * (s < 0.5 ? 1 : -1),
      wait: far / 42 + s3 * 0.1,
      ground,
      lies,
    };
  });
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** How long one block takes to come down into place, as a share of the whole build (and of the whole repair). */
const DROP = 0.1;
const LIFT = 0.24;

/** A block's place moved by `d` (metres), turned by `q` about its own middle and scaled about it. */
function moved(out: THREE.Matrix4, p: Set, to: THREE.Vector3, q: THREE.Quaternion | null, k: number) {
  // Rest, taken to its own middle, turned and scaled there, then set down at `to`.
  m1.makeTranslation(-p.mid.x, -p.mid.y, -p.mid.z).multiply(p.rest);
  if (q) m1.premultiply(m2.makeRotationFromQuaternion(q));
  if (k !== 1) m1.premultiply(m2.makeScale(k, k, k));
  return out.copy(m1).premultiply(m2.makeTranslation(to.x, to.y, to.z));
}

/** The turn from a block's place in the temple to how it lies: its own rest turn taken off first. */
const free = new THREE.Quaternion();
const turned = new THREE.Quaternion();
const spot = new THREE.Vector3();
const lying = new THREE.Quaternion();
const NONE = new THREE.Quaternion();

function lieTurn(p: Set) {
  const s = p.stone;
  free.setFromAxisAngle(UP, s.turn).multiply(q1.setFromAxisAngle(Z, s.tip)).multiply(q2.setFromAxisAngle(X, s.pitch)).invert();
  return lying.copy(p.lies).multiply(free);
}

/** Writes the block's place at story time t into `out`. */
export function poseAt(p: Set, t: number, out: THREE.Matrix4) {
  const s = p.stone;

  if (t < WHEN.blast[0] || s.fate === "stands") {
    if (s.when > 1.5) return out.copy(ZERO);
    const b = clamp01((span(t, WHEN.build[0], WHEN.build[1]) - s.when * (1 - DROP)) / DROP);
    if (b <= 0) return out.copy(ZERO);
    if (b >= 1) return out.copy(p.rest);
    if (s.kind === "Slab") return out.copy(p.rest).scale(v1.set(1, smooth(b), 1));
    const high = 4 + s.seed * 4;
    return moved(out, p, spot.copy(p.mid).addScaledVector(UP, (1 - easeOut(b)) * high), null, Math.min(1, 0.35 + b * 2.4));
  }

  const back = s.fate === "back" || s.fate === "new";
  if (back) {
    const c = clamp01((span(t, WHEN.repair[0], WHEN.repair[1]) - s.again * (1 - LIFT)) / LIFT);
    if (c >= 1) return out.copy(p.rest);
    if (c > 0) {
      if (s.fate === "new" || !s.down) {
        // New marble comes down from above, as in the first build.
        return moved(out, p, spot.copy(p.mid).addScaledVector(UP, (1 - easeOut(c)) * 7), null, Math.min(1, 0.2 + c * 2.4));
      }
      // Up off the ground, across, and down onto its place.
      const across = smooth(clamp01((c - 0.15) / 0.65));
      spot.lerpVectors(p.ground, p.mid, across);
      const y = p.ground.y + (p.mid.y - p.ground.y) * smooth(clamp01(c / 0.7));
      spot.y = y + Math.sin(Math.PI * c) * 3.2;
      return moved(out, p, spot, turned.slerpQuaternions(lieTurn(p), NONE, smooth(clamp01((c - 0.05) / 0.7))), 1);
    }
  }

  // The blast.
  const sec = span(t, WHEN.blast[0], WHEN.blast[1]) * BLAST_SECONDS - p.wait;
  if (sec <= 0) return s.when > 1.5 ? out.copy(ZERO) : out.copy(p.rest);
  if (sec >= p.air) {
    if (s.down) return moved(out, p, p.ground, lieTurn(p), 1);
    return out.copy(ZERO);
  }
  const f = sec / p.air;
  spot.copy(p.mid).addScaledVector(p.speed, sec);
  spot.y -= 0.5 * G * sec * sec;
  if (s.down) {
    // Spins on the way, and comes to rest the way it lies.
    turned.setFromAxisAngle(p.axis, p.spin * (1 - f)).multiply(lieTurn(p));
    turned.slerp(NONE, 0);
    const start = clamp01(f * 5);
    return moved(out, p, spot, start < 1 ? turned.slerpQuaternions(NONE, turned.clone(), start) : turned, s.when > 1.5 ? Math.min(1, f * 6) : 1);
  }
  turned.setFromAxisAngle(p.axis, p.spin * f * 1.6);
  return moved(out, p, spot, turned, f > 0.55 ? Math.max(0.001, 1 - (f - 0.55) / 0.45) : 1);
}

/** Whether anything is moving between two moments (the stones are left alone while nothing is). */
export function phaseOf(t: number) {
  const inside = (w: readonly [number, number]) => t > w[0] && t < w[1];
  if (inside(WHEN.build)) return t;
  if (inside(WHEN.blast)) return t;
  if (inside(WHEN.repair)) return t;
  return t <= WHEN.build[0] ? 0 : t < WHEN.blast[0] + 1e-6 ? 1 : t < WHEN.repair[0] + 1e-6 ? 2 : 3;
}

export type { V3 };

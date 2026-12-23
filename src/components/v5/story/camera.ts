import * as THREE from "three";

/**
 * A camera key for a scroll story: at story time `at` the camera sits at `pos` looking at `look`. Between two keys
 * it eases from one to the next; a key marked `cut` is not eased into: the camera holds the previous key until
 * `at`, then jumps (a cut, usually hidden by a transition).
 */
export type Shot = {
  at: number;
  pos: readonly [number, number, number];
  look: readonly [number, number, number];
  fov?: number;
  cut?: boolean;
  /**
   * The aspect this shot was framed for. On a narrower stage the camera stands back so the same width still fits
   * (wide shots of a whole model); 0 or unset: no fitting (close-ups stay close).
   */
  fit?: number;
};

type V3 = readonly [number, number, number];
export type Pose = { pos: V3; look: V3; fov?: number; fit?: number };

/**
 * A held shot for one step: the camera arrives at `a` a little into the step, drifts to `b` while the step plays, and
 * stays until the step's very end, so a step's finished state (what reduced motion shows) is seen from its own shot.
 * The move to the next shot happens early in the next step.
 */
export function hold(step: number, a: Pose, b: Pose = a, arrive = 0.3, leave = 0.97): Shot[] {
  return [
    { at: step + arrive, ...a },
    { at: step + leave, ...b },
  ];
}

/**
 * Turns `orbit` (see placeCamera) toward the pointer, up to `yaw` and `pitch` radians at the stage's edge, and back
 * once it has left: eased, so the view does not jump when the pointer comes or goes. Returns whether it is still
 * turning.
 */
export function turnToward(orbit: { yaw: number; pitch: number }, p: { x: number; y: number; active: boolean }, yaw: number, pitch: number, dt: number) {
  const wantYaw = p.active ? p.x * yaw : 0;
  const wantPitch = p.active ? -p.y * pitch : 0;
  // The first frame after a rest counts as one frame, not as the whole rest.
  const k = 1 - Math.exp(-Math.min(dt, 1 / 30) * 10);
  orbit.yaw += (wantYaw - orbit.yaw) * k;
  orbit.pitch += (wantPitch - orbit.pitch) * k;
  return Math.abs(wantYaw - orbit.yaw) > 1e-4 || Math.abs(wantPitch - orbit.pitch) > 1e-4;
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const a = new THREE.Vector3();
const b = new THREE.Vector3();

/**
 * Writes the camera for story time t. `orbit` (radians) turns the camera about its look point (yaw, then pitch),
 * for pointer parallax or a drag. Returns the look point.
 */
export function placeCamera(
  camera: THREE.PerspectiveCamera,
  shots: readonly Shot[],
  t: number,
  orbit: { yaw: number; pitch: number } = { yaw: 0, pitch: 0 },
  out = new THREE.Vector3(),
) {
  let i = 0;
  while (i < shots.length - 1 && t >= shots[i + 1].at) i++;
  const s0 = shots[i];
  const s1 = shots[Math.min(shots.length - 1, i + 1)];
  const blend = s1 === s0 || s1.cut ? 0 : smooth(Math.min(1, Math.max(0, (t - s0.at) / (s1.at - s0.at))));
  a.set(...s0.pos).lerp(b.set(...s1.pos), blend);
  out.set(...s0.look).lerp(b.set(...s1.look), blend);
  const fov = (s0.fov ?? 30) + ((s1.fov ?? 30) - (s0.fov ?? 30)) * blend;
  const fit = (s0.fit ?? 0) + ((s1.fit ?? 0) - (s0.fit ?? 0)) * blend;

  // Orbit about the look point; narrower stages stand further back.
  a.sub(out);
  const len = a.length() || 1;
  const r = len * (fit > 0 ? Math.max(1, fit / Math.max(0.3, camera.aspect)) : 1);
  let yaw = Math.atan2(a.x, a.z) + orbit.yaw;
  let pitch = Math.asin(Math.min(1, Math.max(-1, a.y / len))) + orbit.pitch;
  pitch = Math.min(1.45, Math.max(0.08, pitch));
  yaw = yaw % (Math.PI * 2);
  camera.position.set(out.x + r * Math.cos(pitch) * Math.sin(yaw), out.y + r * Math.sin(pitch), out.z + r * Math.cos(pitch) * Math.cos(yaw));
  camera.lookAt(out);
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return out;
}

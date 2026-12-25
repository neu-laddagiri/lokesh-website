import * as THREE from "three";
import { lookAt, type RegionId } from "./places-data";

/** How fast the camera settles (per second), and how far it stands back halfway from one relief to another. */
const PACE = 3.6;
const HOP = 0.5;
const DEG = Math.PI / 180;

/** The numbers that fly: the point looked at, the bearing, the height angle, the distance, and the hop. */
const N = 7;

/**
 * The camera over the table. Every number is a critically damped spring, so a new pick can turn a flight around at any
 * moment without a jolt; from one relief to another it stands back and comes down again.
 */
export function flyRig() {
  const at = new Float64Array(N);
  const speed = new Float64Array(N);
  const want = new Float64Array(N);
  const look = new THREE.Vector3();
  let region: RegionId | null | undefined;

  return {
    /** Pins grow with this, so they are as large on screen from far away. */
    near: () => Math.min(3.1, Math.max(1, (at[5] * (1 + Math.max(0, at[6]))) / 30)),
    /** Flies toward the pick; true while on the way. */
    fly(camera: THREE.PerspectiveCamera, pick: number, orbit: { yaw: number; pitch: number }, dt: number, cut: boolean) {
      const to = lookAt(pick, camera.aspect);
      want.set([to.look[0], to.look[1], to.look[2], to.bearing * DEG, to.up * DEG, to.dist, 0]);
      if (region === undefined || cut) {
        at.set(want);
        speed.fill(0);
      } else if (to.region !== region && to.region && region) {
        speed[6] += HOP * PACE * Math.E;
      }
      region = to.region;
      const fade = Math.exp(-PACE * dt);
      let moving = false;
      for (let i = 0; i < N; i++) {
        const off = at[i] - want[i];
        const push = (speed[i] + PACE * off) * dt;
        at[i] = want[i] + (off + push) * fade;
        speed[i] = (speed[i] - PACE * push) * fade;
        if (Math.abs(at[i] - want[i]) > 2e-4 || Math.abs(speed[i]) > 2e-3) moving = true;
        else {
          at[i] = want[i];
          speed[i] = 0;
        }
      }
      const yaw = at[3] - orbit.yaw;
      const up = Math.min(1.4, Math.max(0.12, at[4] + orbit.pitch));
      const dist = at[5] * (1 + Math.max(0, at[6]));
      look.set(at[0], at[1], at[2]);
      camera.position.set(look.x - Math.sin(yaw) * Math.cos(up) * dist, look.y + Math.sin(up) * dist, look.z + Math.cos(yaw) * Math.cos(up) * dist);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      return moving;
    },
  };
}

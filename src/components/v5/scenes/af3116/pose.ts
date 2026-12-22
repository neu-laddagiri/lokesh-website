import { span } from "@/components/v5/story/clock";
import { PIVOT, hangPoint } from "./layout";
import { beamAt, restingTilt } from "./loads";
import { CVP_BACK, SALES, unitsAt } from "./steps";
import type { UnitsStore } from "./store";

/**
 * The balance this frame, worked out once (before the parts read it): the beam's angle, the pans' hang points, and the
 * units sold (fractional while a sale's coins are in the air, so the slider glides). `reader` is the reader's units,
 * or null while the story holds the slider.
 */
export type Pose = {
  tilt: number;
  units: number;
  reader: number | null;
  /** Left and right hang points, world x and y (z is the beam's plane). */
  left: [number, number];
  right: [number, number];
  /** The reader's beam is still swinging. */
  moving: boolean;
};

export const createPose = (): Pose => ({ tilt: 0, units: 0, reader: null, left: [0, 0], right: [0, 0], moving: false });

/** Units sold at story time t, counting the sale in the air by how far its coins have flown. */
export function storyUnits(t: number) {
  if (t >= CVP_BACK[0]) return SALES.length;
  const u = unitsAt(t);
  return u >= SALES.length ? u : u + span(t, SALES[u].fly, SALES[u].done);
}

/** A spring for the reader's beam: about 2 Hz, lightly damped, like a balance's beam on its knife edge. */
const K = 150;
const C = 2 * 0.32 * Math.sqrt(K);

export function updatePose(p: Pose, t: number, store: UnitsStore, dt: number, still: boolean) {
  const reader = store.units(t);
  const s = store.state;
  p.reader = reader;
  if (reader === null) {
    p.tilt = beamAt(t);
    p.units = storyUnits(t);
    s.tilt = p.tilt;
    s.spin = 0;
    p.moving = false;
  } else {
    const target = restingTilt(reader);
    if (still) {
      s.tilt = target;
      s.spin = 0;
    } else {
      // Two half steps: stable at any frame rate the clamp allows.
      const h = Math.min(dt, 1 / 30) / 2;
      for (let i = 0; i < 2; i++) {
        s.spin += (K * (target - s.tilt) - C * s.spin) * h;
        s.tilt += s.spin * h;
      }
    }
    p.tilt = s.tilt;
    p.units = reader;
    p.moving = Math.abs(target - s.tilt) > 2e-5 || Math.abs(s.spin) > 2e-4;
  }
  const [lx, ly] = hangPoint(-1, p.tilt);
  const [rx, ry] = hangPoint(1, p.tilt);
  p.left[0] = PIVOT[0] + lx;
  p.left[1] = PIVOT[1] + ly;
  p.right[0] = PIVOT[0] + rx;
  p.right[1] = PIVOT[1] + ry;
}

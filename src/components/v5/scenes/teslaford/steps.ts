import { RATIOS } from "@/lib/v5/teslaford";
import { heightsFor, tiltFor } from "./layout";

/** The Tesla vs Ford story's steps, by index. */
export const STEP = { filings: 0, statements: 1, linked: 2, profit: 3, turnover: 4, leverage: 5, report: 6 } as const;
export const STEP_COUNT = 7;

/* ---------------------------------------------------------------- the statements come out of Tesla's filing */

/** Statement flight order o leaves the filing at flightAt(o) and hangs on the line FLIGHT later. */
export const flightAt = (order: number) => STEP.statements + 0.1 + order * 0.19;
export const FLIGHT = 0.26;

/* ---------------------------------------------------------------- the links */

export const W = {
  /** The income statement's two pins, then the far ends' pins. */
  pinsNear: [STEP.linked + 0.08, STEP.linked + 0.16],
  pinsFar: [STEP.linked + 0.14, STEP.linked + 0.22],
  /** Each thread is strung out from the income statement. */
  threads: [
    [STEP.linked + 0.22, STEP.linked + 0.42],
    [STEP.linked + 0.3, STEP.linked + 0.5],
  ],
  /** The report lands. */
  report: [STEP.report + 0.3, STEP.report + 0.52],
} as const;

/* ---------------------------------------------------------------- the weighings */

/** When each ratio's weights land on the pans (story time), in the report's order (RATIOS). */
export const DROPS = [3.12, 3.34, 3.56, 3.78, 4.14, 4.42, 4.7, 5.14, 5.52] as const;
if (DROPS.length !== RATIOS.length) throw new Error("Tesla vs Ford: a drop time for every ratio");
/** The weights fall this long (story time) before they land, and leave this long before the next pair lands. */
export const FALL = 0.05;
export const LIFT = 0.12;
export const LIFT_DUR = 0.06;
/** The last pair comes off in the report step. */
export const CLEAR = STEP.report + 0.08;
/** How far above the pan a falling weight starts, and how high a lifted one goes (out of the picture). */
export const FALL_H = 26;
export const LIFT_H = 40;

/** When ratio k's weights start to leave. */
export const leaveAt = (k: number) => (k + 1 < DROPS.length ? DROPS[k + 1] - LIFT : CLEAR);

export const PAIRS = RATIOS.map((r) => ({ ratio: r, tilt: tiltFor(r.tesla, r.ford), heights: heightsFor(r.tesla, r.ford) }));

/** Which pair of weights is on (or on its way to or from) the pans at t, and where it is: -1 for none. */
export function pairAt(t: number): number {
  for (let k = 0; k < DROPS.length; k++) {
    if (t >= DROPS[k] - FALL && t < leaveAt(k) + LIFT_DUR) return k;
  }
  return -1;
}

/** The ratio the labels name at t: the pair on the pans, until the next pair starts to fall. */
export function ratioAt(t: number): number {
  let k = 0;
  for (let i = 0; i < DROPS.length; i++) if (t >= DROPS[i] - FALL) k = i;
  return k;
}

/** A weight's height above its pan's floor at t, for pair k (0 when seated). */
export function weightLift(k: number, t: number): number {
  const land = DROPS[k];
  if (t < land) {
    const s = Math.max(0, (t - (land - FALL)) / FALL);
    return FALL_H * (1 - s * s);
  }
  const off = leaveAt(k);
  if (t <= off) return 0;
  const s = Math.min(1, (t - off) / LIFT_DUR);
  return LIFT_H * s * s;
}

/* ---------------------------------------------------------------- the beam: a damped swing after each change */

/** Swing period and damping, in story time: it settles in about a tenth of a step. */
const OMEGA = (2 * Math.PI) / 0.045;
const ZETA = 0.22;
const DECAY = ZETA * OMEGA;
const WD = OMEGA * Math.sqrt(1 - ZETA * ZETA);

type Segment = { at: number; target: number; x0: number; v0: number };

/** Each change of load (a pair lands: its tilt; a pair leaves: level), with the beam's state as it happens. */
const SEGMENTS: readonly Segment[] = (() => {
  const events: { at: number; target: number }[] = [];
  PAIRS.forEach((p, k) => {
    events.push({ at: DROPS[k], target: p.tilt });
    events.push({ at: leaveAt(k), target: 0 });
  });
  events.sort((a, b) => a.at - b.at);
  const out: Segment[] = [];
  let angle = 0;
  let speed = 0;
  let at = 0;
  let target = 0;
  for (const e of events) {
    // Where the swing toward the old target has got to by this event.
    const [x, v] = swing(angle - target, speed, e.at - at);
    angle = x + target;
    speed = v;
    at = e.at;
    target = e.target;
    out.push({ at, target, x0: angle - target, v0: speed });
  }
  return out;
})();

/** A damped swing from offset x0 and speed v0, tau later: [offset, speed]. */
function swing(x0: number, v0: number, tau: number): [number, number] {
  if (tau <= 0) return [x0, v0];
  const a = x0;
  const b = (v0 + DECAY * x0) / WD;
  const e = Math.exp(-DECAY * tau);
  const c = Math.cos(WD * tau);
  const s = Math.sin(WD * tau);
  return [e * (a * c + b * s), e * ((-DECAY * a + WD * b) * c + (-DECAY * b - WD * a) * s)];
}

/** The beam's turn at story time t (radians; positive lowers Tesla's end). */
export function beamAngle(t: number): number {
  let seg: Segment | null = null;
  for (const s of SEGMENTS) {
    if (s.at <= t) seg = s;
    else break;
  }
  if (!seg) return 0;
  return seg.target + swing(seg.x0, seg.v0, t - seg.at)[0];
}

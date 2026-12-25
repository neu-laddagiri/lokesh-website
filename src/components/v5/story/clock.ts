/** A stretch of story time, from and to. */
export type Passage = readonly [from: number, to: number];

/**
 * Story time for a scroll story: `target` is the furthest the reader's scroll has put the story (step index plus
 * progress through that step, 0 to steps), `shown` is what the scene draws, eased toward the target each frame. The scene
 * reads both in its frame loop; React never re-renders for either. When the reader stops, the story goes on by itself
 * to the step's finished state (`play`), so nobody reads "114 genres" beside a count that stopped at 55.
 */
export type StoryClock = {
  readonly steps: number;
  /** Where scrolling (or a step button) puts the story. */
  target: number;
  /** What the scene shows; eased toward target by `advance`. */
  shown: number;
  /** Jump straight to the target (reduced motion, step buttons far away). */
  snap: boolean;
  /**
   * Stretches the story goes through on its own and never rests in: a cut behind a full screen of colour. A reader who
   * stops inside one gets whichever end of it is nearer. The scene sets them (`passThrough`).
   */
  passages: readonly Passage[];
  set(t: number, snap?: boolean): void;
  /** Goes on to `t` by itself, at the story's own pace, until `set` leads it somewhere else. */
  play(t: number): void;
  /** Starts over from `from` and goes on to `to` by itself (a tap on a step of a story that has been told). */
  replay(from: number, to: number): void;
  /** Eases `shown` toward `target`; returns true while still moving. */
  advance(dt: number): boolean;
  subscribe(fn: () => void): () => void;
};

/** How long a passage takes a reader who strolls or stops there, in seconds. */
const PASSAGE_TIME = 0.7;
/** How fast `shown` follows `target`, per second. */
const FOLLOW = 7.5;
/** How fast the story goes on by itself, in steps a second, and how long it takes to get up to that, in seconds. */
const PLAY = 0.4;
const PLAY_IN = 0.35;
/** The fastest a step is taken back when the reader scrolls up into the one before it, in steps a second. */
const BACK = 2.6;

/** Where the scene heads: the reader's place, or the nearer end of a passage it falls in. */
function headed(t: number, passages: readonly Passage[]) {
  for (const [a, b] of passages) if (t > a && t < b) return t - a < b - t ? a : b;
  return t;
}

/** The passage `shown` is in, or about to enter, on its way (`d` is how far it has to go). */
function crossing(shown: number, d: number, passages: readonly Passage[]) {
  return passages.find(([a, b]) => (d > 0 ? shown > a - 0.02 && shown + d > a + 1e-3 && shown < b : shown < b + 0.02 && shown + d < b - 1e-3 && shown > a));
}

export function createStoryClock(steps: number): StoryClock {
  const listeners = new Set<() => void>();
  /** Going on by itself, and how fast right now. */
  let playing = false;
  let pace = 0;
  const clock: StoryClock = {
    steps,
    target: 0,
    shown: 0,
    snap: false,
    passages: [],
    set(t, snap = false) {
      const v = Math.min(steps, Math.max(0, t));
      if (v === clock.target && !snap) return;
      clock.target = v;
      playing = false;
      if (snap) clock.snap = true;
      for (const fn of listeners) fn();
    },
    play(t) {
      clock.set(t);
      playing = true;
      pace = 0;
    },
    replay(from, to) {
      clock.snap = false;
      clock.shown = Math.min(steps, Math.max(0, from));
      clock.target = Math.min(steps, Math.max(0, to));
      playing = true;
      pace = 0;
      for (const fn of listeners) fn();
    },
    advance(since) {
      // The first frame after a rest counts as one frame, not as the whole rest.
      const dt = Math.min(since, 0.05);
      const goal = headed(clock.target, clock.passages);
      if (clock.snap) {
        clock.snap = false;
        clock.shown = goal;
        return false;
      }
      const d = goal - clock.shown;
      if (Math.abs(d) < 1e-4) {
        clock.shown = goal;
        return false;
      }
      // Critically damped toward the scroll position: fast enough to feel attached, smooth on a wheel's steps.
      let by = d * (1 - Math.exp(-dt * FOLLOW));
      if (playing && d > 0) {
        pace = Math.min(PLAY, pace + (PLAY / PLAY_IN) * dt);
        by = Math.min(by, pace * dt);
      } else if (d < 0 && d > -1.5) by = Math.max(by, -BACK * dt);
      // A passage plays at its own pace, unless the reader is already well past it.
      const p = crossing(clock.shown, d, clock.passages);
      if (p) {
        const long = p[1] - p[0];
        const most = dt * (long / PASSAGE_TIME + FOLLOW * Math.max(0, Math.abs(d) - long));
        by = Math.min(most, Math.max(-most, by));
      }
      clock.shown += by;
      return true;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return clock;
}

/** Gives the story its passages (see StoryClock). */
export function passThrough(clock: StoryClock, passages: readonly Passage[]) {
  clock.passages = passages;
}

/** 0 to 1 across [a, b], clamped. */
export const span = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : Math.min(1, Math.max(0, (t - a) / (b - a))));

/** Smooth 0 to 1 across [a, b]. */
export const ease = (t: number, a: number, b: number) => {
  const x = span(t, a, b);
  return x * x * (3 - 2 * x);
};

/** Ease-out cubic 0 to 1 across [a, b]: arrivals that settle. */
export const settle = (t: number, a: number, b: number) => {
  const x = span(t, a, b);
  return 1 - (1 - x) ** 3;
};

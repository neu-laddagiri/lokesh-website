/**
 * Story time for a scroll story: `target` is where the reader's scroll puts the story (step index plus progress
 * through that step, 0 to steps), `shown` is what the scene draws, eased toward the target each frame. The scene
 * reads both in its frame loop; React never re-renders for either.
 */
export type StoryClock = {
  readonly steps: number;
  /** Where scrolling (or a step button) puts the story. */
  target: number;
  /** What the scene shows; eased toward target by `advance`. */
  shown: number;
  /** Jump straight to the target (reduced motion, step buttons far away). */
  snap: boolean;
  set(t: number, snap?: boolean): void;
  /** Eases `shown` toward `target`; returns true while still moving. */
  advance(dt: number): boolean;
  subscribe(fn: () => void): () => void;
};

export function createStoryClock(steps: number): StoryClock {
  const listeners = new Set<() => void>();
  const clock: StoryClock = {
    steps,
    target: 0,
    shown: 0,
    snap: false,
    set(t, snap = false) {
      const v = Math.min(steps, Math.max(0, t));
      if (v === clock.target && !snap) return;
      clock.target = v;
      if (snap) clock.snap = true;
      for (const fn of listeners) fn();
    },
    advance(dt) {
      if (clock.snap) {
        clock.snap = false;
        clock.shown = clock.target;
        return false;
      }
      const d = clock.target - clock.shown;
      if (Math.abs(d) < 1e-4) {
        clock.shown = clock.target;
        return false;
      }
      // Critically damped toward the scroll position: fast enough to feel attached, smooth on a wheel's steps.
      clock.shown += d * (1 - Math.exp(-dt * 7.5));
      return true;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return clock;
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

import type { ReactNode } from "react";

/**
 * A button's words when they change: the old ones leave upwards, the new ones come up from below. Both sit in one grid
 * cell, so the button keeps the width of the longer pair; with `fit` it takes the width of the words it shows.
 */
export function Swap({ on, a, b, fit }: { on: boolean; a: ReactNode; b: ReactNode; fit?: boolean }) {
  return (
    <span className="swap" data-on={on || undefined} data-fit={fit || undefined}>
      <span className="swap__a" aria-hidden={on}>
        {a}
      </span>
      <span className="swap__b" aria-hidden={!on}>
        {b}
      </span>
    </span>
  );
}

/** The same for more than two pairs of words: `at` is the one that shows. */
export function SwapOf({ at, of }: { at: number; of: readonly ReactNode[] }) {
  return (
    <span className="swap">
      {of.map((words, i) => (
        <span key={i} data-at={i === at ? "now" : i < at ? "past" : "next"} aria-hidden={i !== at}>
          {words}
        </span>
      ))}
    </span>
  );
}

/** Two icons in one place: the old one shrinks out of focus while the new one comes up through it. */
export function Cross({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) {
  return (
    <span className="cross" data-on={on || undefined} aria-hidden="true">
      <span>{a}</span>
      <span>{b}</span>
    </span>
  );
}

/** A tick that draws itself when its half of a Swap comes up. */
export function Tick() {
  return (
    <svg className="swap__tick" viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
      <path
        d="M2.6 8.7 6.3 12.2 13.4 4"
        pathLength={1}
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

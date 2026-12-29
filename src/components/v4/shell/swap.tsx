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

/** Play and pause as one icon: the triangle's two halves bend into the two bars, and back. */
export function PlayPause({ playing }: { playing: boolean }) {
  return <span className="plps" data-on={playing || undefined} aria-hidden="true" />;
}

/** A magnifier whose plus folds into a minus once it is zoomed in. */
export function ZoomIcon({ zoomed }: { zoomed: boolean }) {
  return (
    <svg className="zmi" data-on={zoomed || undefined} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.4 15.4 20 20M7.8 10.5h5.4" />
      <path className="zmi__up" d="M10.5 7.8v5.4" />
    </svg>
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

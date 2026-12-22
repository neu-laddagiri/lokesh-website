"use client";

import { useMemo, type ReactNode } from "react";
import { createStoryClock, type StoryClock } from "./clock";
import "./story.css";

/**
 * A story's stage at its last step, standing still: the model finished, for a page that links to the full story (a
 * course page showing its class project). The pointer still turns it a little.
 */
export function FinalStage({
  steps,
  label,
  children,
}: {
  steps: number;
  label: string;
  children: (clock: StoryClock, active: number) => ReactNode;
}) {
  const clock = useMemo(() => {
    const c = createStoryClock(steps);
    c.set(steps - 0.001, true);
    return c;
  }, [steps]);
  return (
    <figure className="mdl-final" aria-label={label}>
      {children(clock, steps - 1)}
    </figure>
  );
}

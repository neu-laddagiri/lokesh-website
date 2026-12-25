"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How long a tip stays up after the pointer has left (ms): enough to reach the next thing. */
const LINGER = 110;

/**
 * A hover tip that goes along. It fades a blink after the pointer leaves; if the pointer is on another thing by then,
 * the same tip glides over there and changes its words, so it never starts over (`.dk-tip`, v4-kit.css).
 * `same` says that two tips are alike, so a pointer resting on one thing draws nothing; keep it outside the component.
 */
export function useTip<T extends object>(same: (a: T, b: T) => boolean) {
  const [tip, setTip] = useState<(T & { leaving: boolean }) | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = useCallback(
    (next: T | null) => {
      window.clearTimeout(timer.current);
      if (next) {
        setTip((prev) => (prev && !prev.leaving && same(prev, next) ? prev : { ...next, leaving: false }));
        return;
      }
      setTip((prev) => prev && { ...prev, leaving: true });
      timer.current = window.setTimeout(() => setTip(null), LINGER);
    },
    [same],
  );

  return [tip, show] as const;
}

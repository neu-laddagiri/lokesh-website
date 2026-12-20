"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Wraps the Off the field scene and starts its one-time motions when each
 * piece first scrolls into view. It only writes data attributes; CSS does the
 * moving (off-the-field.css).
 *
 * - [data-oft-scene] pieces that start below the fold get data-oft-armed (their
 *   start pose), then data-oft-in when they are half on screen. Anything
 *   already on screen when the page loads stays still, in its final state.
 * - The route map runs on a CSS scroll timeline. Browsers without one get the
 *   same drawing once, on a clock, through the same two attributes.
 * - Reduced motion: nothing is armed, so every piece shows its final state.
 *
 * The server HTML is the final state, so the scene reads fine without scripts.
 */
export function OffTheFieldScene({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const pieces = Array.from(root.querySelectorAll<HTMLElement>("[data-oft-scene]"));
    if (!CSS.supports("animation-timeline: view()")) {
      const route = root.querySelector<HTMLElement>("[data-oft-route]");
      if (route) pieces.push(route);
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-oft-in", "");
          io.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    );

    const armed: HTMLElement[] = [];
    for (const piece of pieces) {
      if (piece.hasAttribute("data-oft-in")) continue;
      const box = piece.getBoundingClientRect();
      if (box.top < window.innerHeight && box.bottom > 0) continue;
      piece.setAttribute("data-oft-armed", "");
      armed.push(piece);
      io.observe(piece);
    }

    return () => {
      io.disconnect();
      for (const piece of armed) {
        if (!piece.hasAttribute("data-oft-in")) piece.removeAttribute("data-oft-armed");
      }
    };
  }, []);

  return (
    <div ref={ref} className="oft wrap">
      {children}
    </div>
  );
}

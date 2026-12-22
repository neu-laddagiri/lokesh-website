"use client";

import { useEffect, useRef } from "react";

type CountUpProps = {
  value: number;
  /** Decimal places shown. */
  decimals?: number;
  /** Milliseconds for the climb. */
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
};

const format = (n: number, decimals: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/**
 * A number that climbs to its value when it first scrolls into view.
 *
 * The server HTML holds the final number, and the number only drops to zero
 * while it is still offscreen, about one screen before the reader reaches it.
 * Anything already on screen (including after a layout change) stays still,
 * and printing always shows the real value.
 */
export function CountUp({
  value,
  decimals = 0,
  duration = 1200,
  prefix = "",
  suffix = "",
  className,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = `${prefix}${format(value, decimals)}${suffix}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let armed = false;
    const show = (n: number) => {
      el.textContent = `${prefix}${format(n, decimals)}${suffix}`;
    };
    // On screen or not, from the observer's own measurement: reading the layout here instead
    // made each number on a page lay the page out again, right after the last one reset its text.
    const onScreen = (entry: IntersectionObserverEntry) =>
      entry.boundingClientRect.top < window.innerHeight && entry.boundingClientRect.bottom > 0;

    // Phase 2: count once it is properly in view.
    const run = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || !armed) return;
        run.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          show(value * (1 - Math.pow(1 - t, 4)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );

    // Phase 1: one screen before it arrives, and only if it is still offscreen, drop to zero.
    const arm = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        arm.disconnect();
        if (onScreen(entry)) return;
        armed = true;
        show(0);
        run.observe(el);
      },
      { rootMargin: "0px 0px 100% 0px" },
    );

    // Its first report says where the number is now; one already on screen stays still.
    arm.observe(el);

    const restore = () => {
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
    window.addEventListener("beforeprint", restore);
    return () => {
      arm.disconnect();
      run.disconnect();
      window.removeEventListener("beforeprint", restore);
      restore();
    };
  }, [value, decimals, duration, prefix, suffix, final]);

  return (
    <span className={className}>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden className="pnum">
        {final}
      </span>
    </span>
  );
}

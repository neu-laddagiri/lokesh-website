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
 * The server HTML already holds the final number, so crawlers, screen readers,
 * and visitors without scripts get the real value. Only numbers that start
 * below the fold animate; anything already on screen stays still.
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

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;

    el.textContent = `${prefix}${format(0, decimals)}${suffix}`;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          el.textContent = `${prefix}${format(value * eased, decimals)}${suffix}`;
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
  }, [value, decimals, duration, prefix, suffix, final]);

  return (
    <span className={className}>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden className="tnum">
        {final}
      </span>
    </span>
  );
}

"use client";

import { useEffect, useRef } from "react";

type MarqueeProps = {
  children: React.ReactNode;
  /** Seconds for one full loop. */
  seconds?: number;
  label: string;
  className?: string;
};

/**
 * A slow CSS ticker that answers the page's scroll: scrolling down speeds it
 * up, scrolling up runs it backward, and it eases back to its idle drift.
 * The first copy is the accessible one; the second only closes the loop.
 * Hover or keyboard focus pauses it, and it stops for reduced motion.
 */
export function Marquee({ children, seconds = 48, label, className = "" }: MarqueeProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let target = 1;
    let rate = 1;
    let frame = 0;
    let visible = false;

    const anims = () => el.getAnimations({ subtree: true });

    const step = () => {
      target += (1 - target) * 0.04;
      rate += (target - rate) * 0.12;
      for (const a of anims()) a.playbackRate = rate;
      if (visible && (Math.abs(rate - 1) > 0.01 || Math.abs(target - 1) > 0.01)) frame = requestAnimationFrame(step);
      else frame = 0;
    };
    const onScroll = () => {
      const now = performance.now();
      const dy = window.scrollY - lastY;
      const dt = Math.max(16, now - lastT);
      lastY = window.scrollY;
      lastT = now;
      const v = dy / dt; // px per ms
      target = Math.max(-5, Math.min(6, 1 + v * 3.2));
      if (!frame && visible) frame = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
    });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`marquee ${className}`}
      style={{ "--marquee-dur": `${seconds}s` } as React.CSSProperties}
      role="region"
      aria-label={label}
    >
      <div className="marquee__track">{children}</div>
      <div className="marquee__track" aria-hidden>
        {children}
      </div>
    </div>
  );
}

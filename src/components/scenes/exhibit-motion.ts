"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/**
 * The entrance for every exhibit figure.
 *
 * The server renders the final, real state with data-xp="ssr". CSS in
 * exhibit-motion.css hides the marks only while html has .js (scripts run) and
 * the figure has not played, so visitors without JavaScript, printers, and
 * crawlers always get the result. On mount the hook sets "wait"; when the
 * figure scrolls into view it sets "play" and the marks transition to their
 * final state. Under reduced motion it sets "rest" at once: no tweening.
 *
 * Numbers marked data-count climb to their value while the marks move. Their
 * server text is the final value, and the climb ends on that same text, so
 * React never sees a different string.
 */
export function useExhibitMotion<T extends HTMLElement>({
  threshold = 0.35,
  onPlay,
}: { threshold?: number; onPlay?: () => void } = {}) {
  const ref = useRef<T>(null);
  const played = useEffectEvent(() => onPlay?.());

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.dataset.xp = "rest";
      return;
    }
    el.dataset.xp = "wait";
    let frame = 0;
    let stopCount: (() => void) | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        // Two frames, so the hidden start state is painted before the change.
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            el.dataset.xp = "play";
            stopCount = countUp(el);
            played();
          });
        });
      },
      { threshold },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      stopCount?.();
    };
  }, [threshold]);

  return ref;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** Climb every [data-count] inside root from zero to its value. */
function countUp(root: HTMLElement): () => void {
  const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-count]"));
  if (nodes.length === 0) return () => {};
  const items = nodes.map((node) => ({
    node,
    final: node.textContent ?? "",
    value: Number(node.dataset.count),
    decimals: Number(node.dataset.dec ?? 0),
    delay: Number(node.dataset.delay ?? 0),
    duration: Number(node.dataset.ms ?? 1000),
    prefix: node.dataset.prefix ?? "",
    suffix: node.dataset.suffix ?? "",
  }));
  const format = (n: number, decimals: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  for (const item of items) item.node.textContent = `${item.prefix}${format(0, item.decimals)}${item.suffix}`;
  const start = performance.now();
  let frame = 0;
  const tick = (now: number) => {
    let running = false;
    for (const item of items) {
      const t = Math.min(1, Math.max(0, (now - start - item.delay) / item.duration));
      if (t < 1) running = true;
      item.node.textContent =
        t >= 1 ? item.final : `${item.prefix}${format(item.value * easeOut(t), item.decimals)}${item.suffix}`;
    }
    if (running) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    for (const item of items) item.node.textContent = item.final;
  };
}

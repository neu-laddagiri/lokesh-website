"use client";

import { useEffect, type RefObject } from "react";

/*
 * A width wave for big condensed type: letters near the pointer open up on
 * Archivo's width axis, and their neighbours make room.
 *
 * Changing a variable font's width changes layout, which shows up as layout
 * shift. So each letter is two spans: a hidden ghost at the resting width
 * that holds the layout, and the visible glyph absolutely centred over it.
 * The glyph widens freely; neighbours are nudged aside with transforms
 * (--dx), and transforms never count as layout shift.
 *
 * Markup per letter:
 *   <span class="wv-letter"><span class="wv-ghost">A</span><span class="wv-glyph">A</span></span>
 */
export function useWidthWave(
  container: RefObject<HTMLElement | null>,
  {
    min = 62,
    max = 112,
    radius = 140,
    enabled = true,
    anchor = "start",
    rest = min,
    conserve = false,
    wall,
  }: {
    min?: number;
    max?: number;
    radius?: number;
    enabled?: boolean;
    anchor?: "start" | "center";
    /** Resting width (the ghosts use --wv-rest in CSS; keep them equal). */
    rest?: number;
    /** Keep each line's total width: letters far from the pointer narrow to pay for the near ones. */
    conserve?: boolean;
    /** How far right a line may reach (in the window, px). Letters open less where the line would run into it. */
    wall?: () => number;
  } = {},
) {
  useEffect(() => {
    const root = container.current;
    if (!root || !enabled) return;
    if (!matchMedia("(hover: hover) and (min-width: 900px)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const letters = Array.from(root.querySelectorAll<HTMLElement>(".wv-letter"));
    const glyphs = letters.map((l) => l.querySelector<HTMLElement>(".wv-glyph")!);
    const ghosts = letters.map((l) => l.querySelector<HTMLElement>(".wv-ghost")!);
    // Letters on the same line push each other; a new line starts again.
    const lineOf = letters.map((l) => l.closest<HTMLElement>(".wv-line") ?? root);
    const now = letters.map(() => rest);
    const target = letters.map(() => rest);
    // How many px each letter gains per step on the width axis. Measured when the pointer comes in, for the wall.
    let gain: number[] | null = null;
    const last = letters.map((_, i) => lineOf[i + 1] !== lineOf[i]);
    const shift = letters.map(() => 0);
    let mx = -9999;
    let my = -9999;
    let raf = 0;

    const measure = () => {
      glyphs.forEach((g) => g.style.setProperty("--w", String(max)));
      const wide = glyphs.map((g) => g.offsetWidth);
      glyphs.forEach((g, i) => g.style.setProperty("--w", now[i].toFixed(2)));
      return wide.map((w, i) => (w - ghosts[i].offsetWidth) / (max - rest));
    };

    const frame = () => {
      raf = 0;
      let moving = false;
      for (let i = 0; i < letters.length; i++) {
        const r = ghosts[i].getBoundingClientRect();
        const d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
        target[i] = rest + (max - rest) * Math.exp(-(d * d) / (2 * radius * radius));
      }
      if (conserve) {
        const lines = new Map<HTMLElement, number[]>();
        lineOf.forEach((l, i) => lines.set(l, [...(lines.get(l) ?? []), i]));
        for (const idx of lines.values()) {
          const mean = idx.reduce((sum, i) => sum + (target[i] - rest), 0) / idx.length;
          for (const i of idx) target[i] = Math.min(max, Math.max(min, target[i] - mean));
        }
      }
      if (wall && gain) {
        const limit = wall();
        for (let i = 0, from = 0; i < letters.length; i++) {
          if (!last[i]) continue;
          const room = Math.max(0, limit - (ghosts[i].getBoundingClientRect().right - shift[i]));
          let want = 0;
          for (let k = from; k <= i; k++) want += (target[k] - rest) * gain[k];
          if (want > room) for (let k = from; k <= i; k++) target[k] = rest + ((target[k] - rest) * room) / want;
          from = i + 1;
        }
      }
      for (let i = 0; i < letters.length; i++) {
        const step = (target[i] - now[i]) * 0.18;
        if (Math.abs(target[i] - now[i]) > 0.05) moving = true;
        now[i] += step;
        glyphs[i].style.setProperty("--w", now[i].toFixed(2));
      }
      // Measure the widened glyphs, then slide neighbours apart (per line).
      const extras = letters.map((_, i) => glyphs[i].getBoundingClientRect().width - ghosts[i].getBoundingClientRect().width);
      const totals = new Map<HTMLElement, number>();
      extras.forEach((e, i) => totals.set(lineOf[i], (totals.get(lineOf[i]) ?? 0) + e));
      let offset = 0;
      let line: HTMLElement | null = null;
      for (let i = 0; i < letters.length; i++) {
        if (lineOf[i] !== line) {
          line = lineOf[i];
          offset = anchor === "center" ? -(totals.get(line) ?? 0) / 2 : 0;
        }
        shift[i] = offset + extras[i] / 2;
        letters[i].style.setProperty("--dx", `${shift[i].toFixed(2)}px`);
        offset += extras[i];
      }
      if (moving) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (wall && !gain) gain = measure();
      kick();
    };
    const leave = () => {
      mx = my = -9999;
      gain = null;
      kick();
    };
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, [container, min, max, radius, enabled, anchor, rest, conserve, wall]);
}

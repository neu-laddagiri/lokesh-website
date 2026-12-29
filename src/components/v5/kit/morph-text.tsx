"use client";

import { useLayoutEffect, useRef } from "react";
import "./morph-text.css";

type Line = { text: string; at: number[] };

/** The letters two lines share, in order: pairs of places, the most there are (a longest common subsequence). */
function shared(a: string, b: string): [number, number][] {
  const n = b.length + 1;
  const best = new Uint16Array((a.length + 1) * n);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      best[i * n + j] = a[i] === b[j] ? best[(i + 1) * n + j + 1] + 1 : Math.max(best[(i + 1) * n + j], best[i * n + j + 1]);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (best[(i + 1) * n + j] >= best[i * n + j + 1]) i++;
    else j++;
  }
  return pairs;
}

const GLIDE = { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

/**
 * A short line whose letters go to their new places when it changes ("Fall 2026" to "Spring 2026"): the ones both
 * lines have glide along, the rest fade out and in. For decoration: the words themselves have to be told elsewhere.
 */
export function MorphText({ text }: { text: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const last = useRef<Line | null>(null);

  useLayoutEffect(() => {
    const el = line.current;
    if (!el) return;
    const letters = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hasAttribute("data-gone"));
    const now: Line = { text, at: letters.map((c) => c.offsetLeft) };
    const was = last.current;
    last.current = now;
    if (!was || was.text === text || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pairs = shared(was.text, text);
    const kept = new Map(pairs.map(([i, j]) => [j, i]));
    letters.forEach((c, j) => {
      const i = kept.get(j);
      if (i !== undefined) c.animate({ translate: [`${was.at[i] - now.at[j]}px 0`, "0 0"] }, GLIDE);
      else c.animate({ opacity: [0, 1], filter: ["blur(3px)", "blur(0)"], translate: ["0 5px", "0 0"] }, { ...GLIDE, delay: 60, fill: "backwards" });
    });
    // The old line's other letters leave from where they stood.
    const stay = new Set(pairs.map(([i]) => i));
    [...was.text].forEach((ch, i) => {
      if (stay.has(i) || ch === " ") return;
      const g = document.createElement("span");
      g.textContent = ch;
      g.toggleAttribute("data-gone", true);
      g.style.left = `${was.at[i]}px`;
      el.append(g);
      g.animate({ opacity: [1, 0], filter: ["blur(0)", "blur(3px)"], translate: ["0 0", "0 -5px"] }, { duration: 150, easing: "ease-out", fill: "forwards" }).finished.then(
        () => g.remove(),
        () => g.remove(),
      );
    });
  }, [text]);

  return (
    <span ref={line} className="mtxt">
      {[...text].map((ch, i) => (
        <span key={i}>{ch === " " ? "\u00a0" : ch}</span>
      ))}
    </span>
  );
}

"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./built-today.css";

/** 438 BC to 2026, with no year 0 between them. */
const YEARS = 438 + 2026 - 1;

const PICTURES = [
  { file: "today", alt: "Today: the roof and much of the long sides are gone, blocks lie along the steps, and patches of new marble show in the columns." },
  { file: "built", alt: "As finished in 438 BC: every column stands, under a roof of marble tiles." },
] as const;

/**
 * The temple finished and as it stands, seen from one spot: a line to drag across it. Both are the model of the story
 * above, in the light of its last evening. The line comes in from the finished side once, when it is first seen.
 */
export function BuiltToday() {
  const [at, setAt] = useState(50);
  const [arriving, setArriving] = useState<"no" | "off" | "on" | "done">("no");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        // Set back while it is out of sight, then on its way once most of it is on the screen.
        if (!entry.isIntersecting) setArriving((was) => (was === "no" ? "off" : was));
        else if (entry.intersectionRatio > 0.6) {
          setArriving("on");
          seen.disconnect();
        }
      },
      { threshold: [0, 0.62] },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  return (
    <figure className="bt wrap">
      <figcaption className="bt-say">
        <h3 className="bt-title">The same spot, {YEARS.toLocaleString("en-US")} years apart</h3>
        <p>Drag the line from the finished temple to how it stands now.</p>
      </figcaption>
      <div ref={box} className="bt-view" data-arriving={arriving} style={{ "--p": at / 100 } as CSSProperties}>
        {PICTURES.map(({ file, alt }) => (
          // eslint-disable-next-line @next/next/no-img-element -- two pictures that must stay pixel on pixel
          <img
            key={file}
            className={`bt-img bt-img--${file}`}
            src={`/v5/greece/parthenon-${file}-960.webp`}
            srcSet={`/v5/greece/parthenon-${file}-960.webp 960w, /v5/greece/parthenon-${file}.webp 1904w`}
            sizes="(max-width: 760px) 190vw, (max-width: 1180px) 100vw, 1104px"
            width={1904}
            height={829}
            alt={alt}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ))}
        <input
          className="bt-range"
          type="range"
          min={0}
          max={100}
          value={at}
          aria-label="How much of the finished temple shows"
          aria-valuetext={`${at} percent finished temple`}
          onChange={(e) => {
            setArriving("done");
            setAt(Number(e.target.value));
          }}
        />
        <span className="bt-line" aria-hidden="true">
          <svg className="bt-grip" viewBox="0 0 44 44" width="44" height="44">
            <path d="M17 15l-7 7 7 7M27 15l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="bt-when bt-when--built" aria-hidden="true">
          438 BC
        </span>
        <span className="bt-when bt-when--today" aria-hidden="true">
          2026
        </span>
      </div>
    </figure>
  );
}

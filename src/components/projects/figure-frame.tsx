"use client";

import "../scenes/exhibit-motion.css";
import "./projects.css";
import type { CSSProperties, ReactNode } from "react";
import { useExhibitMotion } from "@/components/scenes/exhibit-motion";

export type Vars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * The frame every case-page exhibit shares: a visible title, an optional
 * subtitle with the data's scope, the figure, a caption that states the
 * result, and the source. The entrance runs through useExhibitMotion.
 */
export function FigureFrame({
  title,
  sub,
  caption,
  source,
  className = "",
  children,
}: {
  title: string;
  sub?: ReactNode;
  caption: ReactNode;
  source?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const ref = useExhibitMotion<HTMLElement>({ threshold: 0.25 });
  return (
    <figure ref={ref} className={`pj-fig ${className}`} data-xp="ssr">
      <header className="pj-fig-head">
        <h2 className="pj-fig-title">{title}</h2>
        {sub ? <p className="pj-fig-sub">{sub}</p> : null}
      </header>
      {children}
      <figcaption className="pj-fig-cap">{caption}</figcaption>
      {source ? <p className="pj-fig-src">{source}</p> : null}
    </figure>
  );
}

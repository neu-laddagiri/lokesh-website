"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EMAIL } from "@/lib/site-facts";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { CopyEmail } from "./copy-email";
import { Skyline } from "./skyline/skyline";
import { useWidthWave } from "./width-wave";
import { Arrow } from "@/components/v4/shell/arrow";

/** "December 2026", set when the site is built (next.config.ts). */
const UPDATED = process.env.SITE_UPDATED ?? "";

const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

/**
 * The sign-off, which the page lifts off as it ends: links, Boston in pen and ink, and the name it stands on, set
 * across the whole width in letters that widen near the pointer.
 */
export function V4Footer() {
  const nameRef = useRef<HTMLParagraphElement>(null);
  const [now, setNow] = useState<string | null>(null);

  // The first time in Eastern Time loads the time zone data, so it waits for an idle moment.
  useEffect(() => {
    const tick = () => setNow(clock.format(new Date()));
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const idle = w.requestIdleCallback?.(tick, { timeout: 2000 });
    const late = idle === undefined ? window.setTimeout(tick, 200) : undefined;
    const id = window.setInterval(tick, 15_000);
    return () => {
      if (idle !== undefined) w.cancelIdleCallback?.(idle);
      if (late !== undefined) window.clearTimeout(late);
      window.clearInterval(id);
    };
  }, []);

  // The name opens up near the pointer without moving layout; far letters narrow to pay for it,
  // so the full-width line never spills off the edge.
  useWidthWave(nameRef, { rest: 68, max: 100, radius: 130, conserve: true });

  return (
    <footer className="v4f">
      <div className="v4f__in">
        <div className="v4f__row">
          <div className="v4f__col">
            <p className="v4f__label">Contact</p>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <CopyEmail />
          </div>
          <div className="v4f__col">
            <p className="v4f__label">Elsewhere</p>
            <a href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn <Arrow to="out" />
            </a>
            <a href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer">
              GitHub <Arrow to="out" />
            </a>
            <a href={PROFILE_LINKS.instagram} target="_blank" rel="noopener noreferrer">
              Instagram <Arrow to="out" />
            </a>
            <a href={PROFILE_LINKS.resume} target="_blank" rel="noopener noreferrer">
              Resume (PDF) <Arrow to="out" />
            </a>
          </div>
          <div className="v4f__col">
            <p className="v4f__label">On this site</p>
            <Link href="/projects">Projects</Link>
            <Link href="/coursework">Coursework archive</Link>
            <Link href="/fbc">Consulting</Link>
            <Link href="/greece-2026">Greece 2026</Link>
          </div>
          <div className="v4f__col v4f__col--end">
            <p className="v4f__label">Boston</p>
            <p className="v4f__clock">{now ? `${now}, Eastern Time` : "Eastern Time"}</p>
            <button
              type="button"
              className="v4f__top"
              onClick={() =>
                window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
              }
            >
              Back to the desk <Arrow to="up" />
            </button>
          </div>
        </div>
        <Skyline minute={now} />
        <p ref={nameRef} className="v4f__name wv-line">
          <span className="sr-only">Lokesh Addagiri</span>
          {Array.from("LOKESH ADDAGIRI").map((ch, i) =>
            ch === " " ? (
              <span key={i} className="v4f__gap" aria-hidden="true" />
            ) : (
              <span key={i} className="wv-letter" aria-hidden="true">
                <span className="wv-ghost">{ch}</span>
                <span className="wv-glyph">{ch}</span>
              </span>
            ),
          )}
        </p>
        <div className="v4f__base">
          <span>Every object here is drawn to scale, Boston included. Every project number links to its report.</span>
          <span>
            © {UPDATED.slice(-4)} Lokesh Addagiri. Updated {UPDATED}.
          </span>
          <span className="v4f__credit">
            The sun, the moon and the stars are where Boston sees them right now. Building shapes ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
              OpenStreetMap contributors
            </a>
            .
          </span>
        </div>
      </div>
    </footer>
  );
}

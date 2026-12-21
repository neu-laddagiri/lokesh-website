"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EMAIL } from "@/lib/site-facts";
import { PROFILE_LINKS } from "@/lib/profile-links";

const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

/** The sign-off: the name set across the whole width, letters that widen near the pointer. */
export function V4Footer() {
  const nameRef = useRef<HTMLParagraphElement>(null);
  const [now, setNow] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const tick = () => setNow(clock.format(new Date()));
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const el = nameRef.current;
    if (!el || !matchMedia("(hover: hover) and (min-width: 900px)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = Array.from(el.querySelectorAll<HTMLElement>("span[data-l]"));
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    const paint = () => {
      raf = 0;
      for (const l of letters) {
        const r = l.getBoundingClientRect();
        const d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
        l.style.setProperty("--w", String(62 + 50 * Math.exp(-(d * d) / (2 * 120 * 120))));
      }
    };
    const move = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const leave = () => {
      mx = my = -9999;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <footer className="v4f">
      <div className="v4f__row">
        <div className="v4f__col">
          <p className="v4f__label">Contact</p>
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <button type="button" onClick={copy}>
            {copied ? "Copied" : "Copy email"}
          </button>
        </div>
        <div className="v4f__col">
          <p className="v4f__label">Elsewhere</p>
          <a href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn ↗
          </a>
          <a href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer">
            GitHub ↗
          </a>
          <a href={PROFILE_LINKS.resume} target="_blank" rel="noopener noreferrer">
            Resume (PDF) ↗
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
            Back to the desk <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
      <p ref={nameRef} className="v4f__name">
        <span className="sr-only">Lokesh Addagiri</span>
        {Array.from("LOKESH ADDAGIRI").map((ch, i) =>
          ch === " " ? (
            <span key={i} className="v4f__gap" aria-hidden="true" />
          ) : (
            <span key={i} data-l aria-hidden="true">
              {ch}
            </span>
          ),
        )}
      </p>
      <div className="v4f__base">
        <span>Every object here is drawn to scale. Every project number links to its report.</span>
        <span>© 2026 Lokesh Addagiri</span>
      </div>
    </footer>
  );
}

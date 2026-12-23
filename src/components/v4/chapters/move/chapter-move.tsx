"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AVAILABILITY, EMAIL } from "@/lib/site-facts";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import type { MoveLayout } from "./move-scene";
import "./move.css";
import { fig, sectionLabel } from "../order";

const MoveScene = dynamic(() => import("./move-scene"), { ssr: false });

const SEASON = "Summer 2027";
const OTHER = "Something else";

/** Envelope, stamp, and card resting places, in cm inside the desk region. */
const SLOTS = {
  envelope: { x: 0, y: 3.2, w: 16.2, h: 11.4 },
  stamp: { x: 18.2, y: 0.6, w: 6.4, h: 3.0 },
  card: { x: 17.6, y: 6.4, w: 8.9, h: 5.1 },
} as const;
const REGION_W = 26.5;

/** Mount the 3D desk only while the section is near the viewport. */
function useNear(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return near;
}

export function ChapterMove() {
  const stage = useRef<HTMLElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const options = [...AVAILABILITY.roles, OTHER];
  const [role, setRole] = useState<string>(AVAILABILITY.roles[1] ?? AVAILABILITY.roles[0]);
  const [stampKey, setStampKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const name = useId();
  const webgl = useWebGL();
  const dark = useDarkTheme();
  const reduced = useReducedMotion();
  const fonts = useDeskFonts(stage);
  const near = useNear(stage);

  const subject = role === OTHER ? "Hello from your website" : `${SEASON} ${role} internship`;
  const href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
  const stampRole = role === OTHER ? "Hello" : role;

  const readLayout = useCallback((): MoveLayout | null => {
    const st = stage.current;
    const rg = region.current;
    if (!st || !rg) return null;
    const sr = st.getBoundingClientRect();
    const rr = rg.getBoundingClientRect();
    const scale = rr.width / REGION_W;
    const at = (s: { x: number; y: number; w: number; h: number }) => ({
      cx: rr.left - sr.left + (s.x + s.w / 2) * scale,
      cy: rr.top - sr.top + (s.y + s.h / 2) * scale,
    });
    return {
      scale,
      width: sr.width,
      height: sr.height,
      envelope: at(SLOTS.envelope),
      stamp: at(SLOTS.stamp),
      card: at(SLOTS.card),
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
    <section ref={stage} className="mv" id="contact" data-section={sectionLabel("move")} aria-labelledby="mv-title">
      <div className="mv-mat" aria-hidden="true" />
      <div className="mv-copy">
        <p className="mv-kicker">{fig("move")} / Your move</p>
        <h2 id="mv-title" className="mv-title">
          Hiring for summer 2027?
        </h2>
        <p className="mv-lede">
          I&apos;m at Verisk from January to June 2027, then looking for {AVAILABILITY.search}. Email is the fastest way
          to reach me.
        </p>

        <fieldset className="mv-roles">
          <legend>What role are you hiring for?</legend>
          <div className="mv-chips">
            {options.map((o) => (
              <label key={o} className="mv-chip" data-on={o === role || undefined}>
                <input
                  type="radio"
                  className="sr-only"
                  name={name}
                  value={o}
                  checked={o === role}
                  onChange={() => {
                    setRole(o);
                    setStampKey((k) => k + 1);
                  }}
                />
                {o}
              </label>
            ))}
          </div>
        </fieldset>

        <p className="mv-subject" aria-live="polite">
          <span>Subject</span> {subject}
        </p>

        <div className="mv-actions">
          <a className="mv-btn mv-btn--primary" href={href}>
            Write the email <span aria-hidden="true">↗</span>
          </a>
          <button type="button" className="mv-btn" onClick={copy}>
            {copied ? "Copied" : "Copy email"}
          </button>
          <a className="mv-btn mv-btn--quiet" href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a className="mv-btn mv-btn--quiet" href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a className="mv-btn mv-btn--quiet" href={PROFILE_LINKS.instagram} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
        </div>
        <p className="mv-email">{EMAIL}</p>
      </div>

      <div ref={region} className="mv-region" aria-hidden="true">
        {Object.entries(SLOTS).map(([id, s]) => (
          <span
            key={id}
            className="mv-slot"
            style={{
              left: `calc(${s.x} * var(--mv-cm))`,
              top: `calc(${s.y} * var(--mv-cm))`,
              width: `calc(${s.w} * var(--mv-cm))`,
              height: `calc(${s.h} * var(--mv-cm))`,
            }}
          />
        ))}
        {webgl === false && (
          // eslint-disable-next-line @next/next/no-img-element -- a fallback still, fetched only when WebGL is missing
          <img
            className="mv-still"
            src={dark ? "/v4/move-still-dark.webp" : "/v4/move-still-light.webp"}
            alt=""
            width={1556}
            height={950}
            decoding="async"
          />
        )}
      </div>
      {webgl !== false && (
        <p className="mv-fig" aria-hidden="true">
          Pick a role and the stamp prints it. The card flips.
        </p>
      )}

      {webgl && fonts && near && (
        <div className="mv-canvas" aria-hidden="true">
          <MoveScene
            stage={stage}
            readLayout={readLayout}
            fonts={fonts}
            dark={dark}
            reduced={reduced}
            role={stampRole}
            season={SEASON}
            stampKey={stampKey}
            onEnvelope={() => window.location.assign(href)}
          />
        </div>
      )}
    </section>
  );
}

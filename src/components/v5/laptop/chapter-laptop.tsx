"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDeskFonts, useReducedMotion, useWebGL } from "@/components/v4/desk/kit/hooks";
import { usePhoneWake } from "@/components/v4/desk/kit/canvas-still";
import { fig, sectionLabel } from "@/components/v4/chapters/order";
import { useNear } from "@/components/v5/kit/use-near";
import { DECK, numberWord } from "@/components/v4/chapters/deck/deck-data";
import { createLaptopStore } from "./laptop-store";
import "./chapter-laptop.css";

const HomeLaptopScene = dynamic(() => import("./home-laptop-scene"), { ssr: false });

const N = DECK.length;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Chapter 01 on the home page: his laptop, built from its parts as the section scrolls, its Slash lighting in Aura's
 * rainbow, then opening, with the projects coming out of the screen as cards. The same laptop, with his mouse, opens
 * /projects. Under it, every project as a plain list (what a screen reader, a phone before its first touch, and a
 * browser without WebGL get).
 */
export function ChapterLaptop() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const store = useMemo(() => createLaptopStore(), []);
  const fonts = useDeskFonts(section);
  const webgl = useWebGL();
  const reduced = useReducedMotion();
  const near = useNear(section);
  const [awake] = usePhoneWake();
  const [live, setLive] = useState(false);
  const router = useRouter();

  // Scroll through the pinned track drives the build, 0 to 1.
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = track.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const room = Math.max(1, r.height - innerHeight);
      store.setOut(Math.min(1, Math.max(0, -r.top / room)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [store]);

  const onOpen = useCallback((i: number) => router.push(DECK[i].entry.href), [router]);
  const scene = near && awake && webgl === true && fonts !== null;

  return (
    <section ref={section} className="lpc" data-section={sectionLabel("deck")} aria-labelledby="lpc-title">
      <div ref={track} className="lpc-track" data-static={reduced || undefined}>
        <div ref={stage} className="lpc-stage" data-live={live || undefined}>
          <div className="dk-mat" aria-hidden="true" />
          {scene ? <HomeLaptopScene stage={stage} fonts={fonts} store={store} onOpen={onOpen} onReady={() => setLive(true)} /> : null}
          <div className="lpc-copy">
            <p className="dk-kicker">
              <span className="dk-dot" /> Projects / My laptop
            </p>
            <h2 id="lpc-title" className="lpc-title">
              {upper(numberWord(N))} projects, out of my laptop
            </h2>
            <p className="lpc-lede">
              This is my laptop, a white ROG Zephyrus G14. Scroll and it builds itself, part by part; then my projects come out
              of the screen. Click a card to open one.
            </p>
            <p className="lpc-actions">
              <Link href="/projects" className="dk-btn" transitionTypes={["nav-forward"]}>
                Use the laptop
              </Link>
            </p>
          </div>
          <p className="lpc-fig" aria-hidden="true">
            {fig("deck")} / My laptop, part by part / Scroll to build it
          </p>
        </div>
      </div>

      <div className="lpc-index">
        <h3 className="lpc-index__title">The {numberWord(N)} projects, as a list</h3>
        <ol className="lpc-list">
          {DECK.map((d, i) => (
            <li key={d.entry.id}>
              <Link href={d.entry.href} className="lpc-link">
                <span className="lpc-link__n" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="lpc-link__title">{d.entry.title}</span>
                <span className="lpc-link__meta">{d.stat ?? d.entry.meta}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

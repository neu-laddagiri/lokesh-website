"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useDeskFonts, useReducedMotion, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { usePhoneWake } from "@/components/v4/desk/kit/canvas-still";
import { fig, sectionLabel } from "@/components/v4/chapters/order";
import { Swap } from "@/components/v4/shell/swap";
import { useFetchAhead, useMountAhead, whenPaused } from "@/components/v5/kit/mount-ahead";
import { usePlayOnce } from "@/components/v5/kit/play-once";
import { DECK } from "@/components/v4/chapters/deck/deck-data";
import type { CaseKind } from "@/lib/project-cases";
import { createLaptopStore } from "./laptop-store";
import { APART_LABELS, APART_NUMBER, PART_LABELS } from "./laptop-parts";
import { PAGE } from "./home-plan";
import { LaptopPlan } from "./laptop-plan";
import { layOpening } from "./plan-view";
import { KRILLION_HANDLE, KRILLION_URL, SPOTIFY_GREEN, SPOTIFY_PATH, n, share, shortDate, useNow, type Now } from "./now/now-data";
import "./chapter-laptop.css";

const fetchLaptop = () => import("./home-laptop-scene");
const HomeLaptopScene = guarded(dynamic(fetchLaptop, { ssr: false }));

/** The screen's two halves in words: the song (linked to Spotify, as its rules ask) and the dive. */
function NowLine({ now }: { now: Now | null }) {
  const sp = now?.spotify ?? null;
  const kr = now?.krillion ?? null;
  if (!sp && !kr) return null;
  return (
    <p className="lpc-now" aria-live="polite">
      {sp ? (
        <span>
          {/* Spotify's mark, shown with its data whenever the line shows (it does while one of its links has focus). */}
          <svg className="lpc-now__mark" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path fill={SPOTIFY_GREEN} d={SPOTIFY_PATH} />
          </svg>{" "}
          {sp.status === "playing" ? "Listening to" : sp.status === "paused" ? "Paused on" : "Last played"}{" "}
          <a href={sp.trackUrl} target="_blank" rel="noopener noreferrer">
            {sp.track}
          </a>{" "}
          by{" "}
          {sp.artists.map((a, i) => (
            <span key={a}>
              {i > 0 ? ", " : null}
              {sp.artistUrls[i] ? (
                <a href={sp.artistUrls[i]} target="_blank" rel="noopener noreferrer">
                  {a}
                </a>
              ) : (
                a
              )}
            </span>
          ))}
          , on Spotify.
        </span>
      ) : null}{" "}
      {kr ? (
        <span>
          Krillion dive #{kr.dive}
          {kr.isToday ? " today" : `, ${shortDate(kr.date)}`}: {n(kr.depth)} m, {n(kr.points)} points
          {kr.betterThan !== null ? `, better than ${share(kr.betterThan)} of that day's players` : null} (
          <a href={KRILLION_URL} target="_blank" rel="noopener noreferrer">
            add me, @{KRILLION_HANDLE}
          </a>
          ).
        </span>
      ) : null}
    </p>
  );
}

/**
 * Chapter 01 on the home page: his laptop, built from its parts as the section scrolls, its screen showing what he is
 * playing on Spotify and his Krillion dive of the day, and his projects coming out of it into a card drawer. The same
 * laptop, with his mouse, opens /projects. Under it, every project as a plain list: for screen readers and keyboards,
 * and for everyone when the laptop can't be drawn (no WebGL, or its model never arrived).
 */
export function ChapterLaptop() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLDivElement>(null);
  const store = useMemo(() => createLaptopStore(), []);
  const fonts = useDeskFonts(section);
  const webgl = useWebGL(HomeLaptopScene);
  const none = webgl === false;
  const reduced = useReducedMotion();
  // Sets up in a pause before the section is reached (a screen away at the latest); lets go far away, which phones
  // need for GPU memory further down the page.
  const near = useMountAhead(section, { near: 1 });
  // The hero's desk sets itself up first (on a phone, once the first touch wakes it); this scene waits for the pause
  // after it, or for the visitor to scroll it into view (it starts right under the hero, so "close by" is always true).
  const close = useMountAhead(section, { near: -0.04, ahead: -0.04 });
  const [awake] = usePhoneWake();
  useFetchAhead(fetchLaptop);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!awake || settled) return;
    return whenPaused(() => setSettled(true), 6000);
  }, [awake, settled]);
  const [live, setLive] = useState(false);
  const [progress, setProgress] = useState({ built: false, late: false });
  const [apart, setApart] = useState(false);
  const router = useRouter();

  // Scroll through the pinned track drives the build, 0 to 1, once: built, it stays built. It waits for the laptop: on a
  // slow phone the reader can be here first, and the build would have played before it could be seen.
  const play = usePlayOnce(
    "laptop",
    track,
    stage,
    (out) => {
      store.setOut(out);
      // Built once the screen is on.
      setProgress({ built: out >= PAGE.build[1] - 0.002, late: out >= PAGE.cards[0] - 0.01 });
    },
    { on: !reduced && !none, wait: !live },
  );
  const planned = !reduced && !none;

  // Until the scene draws, the plan lies where its first shot will have the laptop; then the scene keeps it there.
  useEffect(() => {
    const el = stage.current;
    const sheet = plan.current;
    const copy = el?.querySelector(".lpc-copy");
    if (!planned || live || !el || !sheet || !copy) return;
    const lay = () => {
      const s = el.getBoundingClientRect();
      const c = copy.getBoundingClientRect();
      const top = s.top + el.clientTop;
      layOpening(sheet, el.clientWidth, el.clientHeight, [c.left - s.left, c.top - top, c.right - s.left, c.bottom - top, Math.min(el.clientHeight, innerHeight)]);
      sheet.toggleAttribute("data-laid", true);
    };
    const ro = new ResizeObserver(lay);
    ro.observe(el);
    ro.observe(copy);
    return () => ro.disconnect();
  }, [planned, live]);
  // With reduced motion it stands finished from the start, and the words sit above the stage, so they stay.
  const built = reduced || progress.built;
  // Once the cards come out, the words step back and leave the drawer the stage.
  const late = !reduced && progress.late;

  const onOpen = useCallback((i: number) => router.push(DECK[i].entry.href), [router]);
  // The list on /projects reads the kind from the address (project-index.tsx).
  const onOpenKind = useCallback((kind: CaseKind) => router.push(`/projects#${kind}`), [router]);
  const scene = near && awake && (settled || close) && webgl === true && fonts !== null;
  const now = useNow(near);

  return (
    <section ref={section} className="lpc" data-section={sectionLabel("deck")} aria-labelledby="lpc-title">
      <div ref={track} className="lpc-track" style={{ "--told": play.told } as CSSProperties} data-static={reduced || none || undefined} data-none={none || undefined}>
        {/* Late (the cards out) or taken apart, the words fold away and leave the laptop the stage. */}
        <div ref={stage} className="lpc-stage" data-live={live || undefined} data-late={(!none && (late || (apart && !reduced))) || undefined} data-apart={apart || undefined}>
          <div className="dk-mat" aria-hidden="true" />
          {planned ? <LaptopPlan ref={plan} /> : null}
          {scene ? <HomeLaptopScene stage={stage} fonts={fonts} store={store} onOpen={onOpen} onOpenKind={onOpenKind} onReady={() => setLive(true)} now={now} /> : null}
          <div className="lpc-labels" aria-hidden="true">
            {PART_LABELS.map((l) => (
              <span key={l.key} className="lpc-label" data-label={l.key} data-sub={l.sub || undefined}>
                <i className="lpc-label__lead" />
                <i className="lpc-label__dot" data-n={APART_NUMBER.get(l.key)} />
                <span className="lpc-label__box">
                  <b>{l.label}</b>
                  {l.detail ? <small>{l.detail}</small> : null}
                </span>
              </span>
            ))}
          </div>
          {/* Phones, taken apart: the numbered dots' names, above the laptop. */}
          <ol className="lpc-legend" aria-hidden="true">
            {APART_LABELS.map((l, i) => (
              <li key={l.key} data-sub={l.sub || undefined}>
                <b>{i + 1}</b>
                <span>{l.label}</span>
              </li>
            ))}
          </ol>
          <div className="lpc-copy">
            <p className="dk-kicker">
              <span className="dk-dot" /> Projects / My laptop
            </p>
            <h2 id="lpc-title" className="lpc-title">
              Projects, out of my laptop
            </h2>
            {none ? (
              <p className="lpc-lede">The 3D laptop that belongs here didn&apos;t load, so here is every project as a list.</p>
            ) : reduced ? (
              <p className="lpc-lede">
                This is my laptop, a white ROG Zephyrus G14. Its screen shows what I&apos;m playing on Spotify and my
                Krillion dive of the day, and my projects are filed in the drawer beside it. Click a card to open one.
              </p>
            ) : (
              <p className="lpc-lede">
                This is my laptop, a white ROG Zephyrus G14. Scroll and it builds itself, part by part. Its screen shows
                what I&apos;m playing on Spotify and my Krillion dive of the day; then my projects come out of it into the
                drawer. Click a card to open one.
              </p>
            )}
            <NowLine now={now} />
            <p className="lpc-actions">
              <Link href="/projects" className="dk-btn" transitionTypes={["nav-forward"]}>
                {none ? "All projects" : "Use the laptop"}
              </Link>
              {built && scene ? (
                <button
                  type="button"
                  className="dk-btn"
                  aria-pressed={apart}
                  onClick={() => {
                    store.setApart(!apart);
                    setApart(!apart);
                  }}
                >
                  <Swap fit on={apart} a="Take it apart" b="Put it back together" />
                </button>
              ) : null}
            </p>
          </div>
          {none ? null : (
            <p className="lpc-fig" aria-hidden="true">
              <span className="lpc-fig__what">
                {fig("deck")} / My laptop, part by part{!built ? " / Scroll to build it" : apart ? "" : " / "}
              </span>
              {built && !apart ? (
                <span className="lpc-fig__tip">
                  <span className="lpc-fig__mouse">Point at</span>
                  <span className="lpc-fig__finger">Tap</span> the keyboard to see inside
                </span>
              ) : null}
            </p>
          )}
        </div>
      </div>

      {/* The drawer's cards in plain links, for screen readers and keyboards; the drawer is what shows, when it can. */}
      <div className={none ? "lpc-index" : "lpc-index sr-only"}>
        <h3 className="lpc-index__title">Every project, as a list</h3>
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

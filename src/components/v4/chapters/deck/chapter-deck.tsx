"use client";

import "./deck.css";
import { usePhoneWake } from "../../desk/kit/canvas-still";
import "./flat-card.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import { useTip } from "../../desk/kit/use-tip";
import { DECK, FILTERS, KIND_COUNT, capitalize, countOf, matches, numberWord, type FilterId, printLength } from "./deck-data";
import { deckFootprint, readSpec, slotCenter, type DeckGeometry, type Spec } from "./deck-layout";
import type { DeckGate, DeckSceneApi } from "./deck-scene";
import { fig, sectionLabel } from "../order";

const DeckScene = guarded(dynamic(() => import("./deck-scene"), { ssr: false }));

const N = DECK.length;
const HEADLINE = `${capitalize(numberWord(N))} projects, each with its numbers and where they come from.`;
const LEDE =
  `${capitalize(numberWord(KIND_COUNT.analysis))} analyses, ${numberWord(KIND_COUNT.consulting)} strategy and planning ` +
  `projects, ${numberWord(KIND_COUNT.research)} research and writing projects, and ${numberWord(KIND_COUNT.apps)} apps, ` +
  `in the order of the projects page, not a ranking. Each big yellow figure is a sample size or a headline result; a ` +
  `card with neither says APP or CLASS instead.`;

type Tip = { i: number; x: number; y: number; yb: number; below: boolean };
const sameTip = (a: Tip, b: Tip) =>
  a.i === b.i && a.below === b.below && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/**
 * Chapter C, "The deck". The hero's project cards, every one, dealt across the
 * desk as the section scrolls in. Hover lifts a card and tilts it toward the
 * pointer; a click opens its case. Filters send the other cards back into the
 * deck and re-spread the rest, the same cards moving. The list under the desk
 * mirrors the cards and is the keyboard path: focusing an item lifts its card.
 */
export function ChapterDeck({ heading = "h2" }: { heading?: "h1" | "h2" } = {}) {
  const Heading = heading;
  // The list title sits one level under the chapter title, whichever level that is.
  const SubHeading = heading === "h1" ? "h2" : "h3";
  const section = useRef<HTMLElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const api = useRef<DeckSceneApi | null>(null);
  // Under the home page's hero, a phone builds the deck after the first scroll or touch: it is
  // near enough to load at once, and it is below the first screen. Opening /projects it loads as before.
  const [awake] = usePhoneWake();
  const ok3d = heading === "h1" || awake;
  const gate = useRef<DeckGate>({ deckSeen: false, revealed: 0 });
  const filterNow = useRef<FilterId>("all");
  const [filter, setFilter] = useState<FilterId>("all");
  const [near, setNear] = useState(false);
  const [dealt, setDealt] = useState(false);
  const [tip, showTip] = useTip(sameTip);
  const [active, setActive] = useState(-1);
  const [deckCount, setDeckCount] = useState(N);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(DeckScene);
  const fonts = useDeskFonts(section);
  const router = useRouter();

  // Mount the canvas only near the viewport; browsers cap live WebGL contexts.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => setNear(en.isIntersecting), { rootMargin: "50% 0px 50% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The first deal waits for the page: the deck on screen, then each slot as it scrolls in.
  // Only while the deck is near: far away nothing here can change. The arrangement comes from
  // CSS and changes only with the window, so it is read once and again after a resize.
  useEffect(() => {
    if (!near) return;
    let raf = 0;
    let arrangement: Spec | null = null;
    const read = () => {
      raf = 0;
      const rg = region.current;
      if (!rg) return;
      const spec = (arrangement ??= readSpec(rg));
      const rr = rg.getBoundingClientRect();
      const vh = innerHeight;
      const g = gate.current;
      const deckBottom = rr.top + (spec.deck.y + deckFootprint(spec, N).d / 2) * spec.scale;
      const deckSeen = g.deckSeen || deckBottom <= vh * 0.97;
      const n = countOf(filterNow.current);
      let revealed = 0;
      for (let j = 0; j < n; j++) {
        if (rr.top + slotCenter(spec, j, n).y * spec.scale > vh * 0.9) break;
        revealed = j + 1;
      }
      revealed = Math.max(g.revealed, revealed);
      if (deckSeen !== g.deckSeen || revealed !== g.revealed) {
        g.deckSeen = deckSeen;
        g.revealed = revealed;
        api.current?.poke();
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    const onResize = () => {
      arrangement = null;
      onScroll();
    };
    raf = requestAnimationFrame(read);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [near]);

  // The night lamp's glow on the mat follows the pointer, as on the hero.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    const paint = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${mx - r.left}px`);
      el.style.setProperty("--my", `${my - r.top}px`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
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

  // Kinetic headline: words rise from a mask when the section arrives (never if already on screen).
  useEffect(() => {
    const el = section.current;
    const h = title.current;
    if (!el || !h || reduced) return;
    if (h.getBoundingClientRect().top < innerHeight * 0.9) return;
    el.classList.add("dck-armed");
    const io = new IntersectionObserver(
      ([en]) => {
        if (!en.isIntersecting) return;
        el.classList.add("dck-in");
        io.disconnect();
      },
      { threshold: 0.3 },
    );
    io.observe(h);
    return () => io.disconnect();
  }, [reduced]);

  const readGeometry = useCallback((): DeckGeometry | null => {
    const rg = region.current;
    const w = wrap.current;
    if (!rg || !w) return null;
    const spec = readSpec(rg);
    const rr = rg.getBoundingClientRect();
    const wr = w.getBoundingClientRect();
    return { ...spec, ox: rr.left - wr.left, oy: rr.top - wr.top, width: wr.width, height: wr.height };
  }, []);

  const onHover = useCallback((i: number, x: number, y: number, yb: number) => {
    if (i < 0) {
      showTip(null);
      setActive(-1);
      return;
    }
    // Above the card when there is room on screen, otherwise below it.
    const below = (wrap.current?.getBoundingClientRect().top ?? 0) + y < 190;
    showTip({ i, x, y, yb, below });
    setActive(i);
  }, [showTip]);

  const onOpen = useCallback(
    (i: number, newTab: boolean) => {
      const href = DECK[i].entry.href;
      if (newTab) window.open(href, "_blank", "noopener");
      else router.push(href);
    },
    [router],
  );

  const onDealStart = useCallback(() => setDealt(true), []);

  const choose = (id: FilterId) => {
    filterNow.current = id;
    setFilter(id);
    showTip(null);
  };

  const listOn = (i: number) => {
    setActive(i);
    api.current?.focus(i);
  };
  const listOff = () => {
    setActive(-1);
    api.current?.focus(-1);
  };

  const shown = countOf(filter);
  const label = FILTERS.find((f) => f.id === filter)?.label ?? "All";
  const inDeck = webgl === false ? N - shown : deckCount;
  const tipEntry = tip ? DECK[tip.i] : null;

  return (
    <section ref={section} className="dck" data-section={sectionLabel("deck")} data-lead={heading === "h1" || undefined} aria-labelledby="dck-title">
      <div className="dk-mat" aria-hidden="true" />
      <div className="dck-stage">
        <div className="dck-copy">
          <p className="dk-kicker">
            <span className="dk-dot" /> Projects / The deck
          </p>
          <Heading id="dck-title" ref={title} className="dck-title">
            {HEADLINE.split(" ").map((w, k) => (
              <span key={k}>
                <span className="dck-w">
                  <span className="dck-wi" style={{ "--i": k } as CSSProperties}>
                    {w}
                  </span>
                </span>{" "}
              </span>
            ))}
          </Heading>
          <p className="dck-lede">{LEDE}</p>
          <div className="dck-filters" role="group" aria-label="Show projects by kind">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="dck-chip"
                aria-pressed={filter === f.id}
                onClick={() => choose(f.id)}
              >
                <span>{f.label}</span>
                <span className="dck-chip__n">{countOf(f.id)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="dck-desk" style={{ "--dck-n": N } as CSSProperties}>
          <div ref={region} className="dck-region" aria-hidden="true">
            <span className="dck-crop" />
            <span className="dck-deckmark" />
            {webgl === false && (
              <div className="dck-flat">
                {DECK.filter((d) => matches(filter, d.entry)).map((d) => (
                  <div key={d.entry.id} className="dck-flat__card">
                    <span className="dck-flat__kicker">{d.print.kicker}</span>
                    <span className="dck-flat__title">{d.print.title}</span>
                    <span className="dck-flat__value" style={{ "--len": printLength(d.print.value) } as CSSProperties}>
                      {d.print.value}
                    </span>
                    <span className="dck-flat__unit">{d.print.unit}</span>
                  </div>
                ))}
              </div>
            )}
            <div ref={wrap} className="dck-canvas">
              {webgl && fonts && near && ok3d && (
                <DeckScene
                  section={section}
                  wrap={wrap}
                  readGeometry={readGeometry}
                  fonts={fonts}
                  dark={dark}
                  reduced={reduced}
                  filter={filter}
                  restore={dealt}
                  gate={gate}
                  apiRef={api}
                  onHover={onHover}
                  onOpen={onOpen}
                  onDeckCount={setDeckCount}
                  onDealStart={onDealStart}
                />
              )}
              {tip && tipEntry && (
                <div
                  className={`dk-tip dck-tip${tip.below ? " dck-tip--below" : ""}`}
                  data-leaving={tip.leaving || undefined}
                  style={{ translate: `${tip.x}px ${tip.below ? tip.yb : tip.y}px` }}
                >
                  <span className="dk-tip__kicker">{tipEntry.entry.meta}</span>
                  <span className="dk-tip__note">{tipEntry.entry.title}</span>
                  {tipEntry.stat && <span className="dck-tip__stat">{tipEntry.stat}</span>}
                  <span className="dk-tip__hint">Click to open the {tipEntry.opens}</span>
                </div>
              )}
            </div>
          </div>
          <div className="dck-deckui">
            <span className="dck-deckui__label" aria-hidden="true">
              Deck / {inDeck} of {N}
            </span>
            {!reduced && webgl !== false && (
              <button
                type="button"
                className="dk-btn dk-btn--ghost dck-again"
                data-ready={webgl === true && fonts !== null}
                onClick={() => api.current?.dealAgain()}
              >
                <span className="dk-btn__icon" aria-hidden="true">
                  ↺
                </span>
                Deal again
              </button>
            )}
          </div>
          <p className="dck-fig" aria-hidden="true">
            {fig("deck")} / The project deck, to scale /{" "}
            <span className="dck-fig__hover">Hover to lift, click to open</span>
            <span className="dck-fig__touch">Tap a card to open it</span>
          </p>
        </div>

        <div className="dck-index">
          <div className="dck-index__head">
            <SubHeading className="dck-index__title">The {numberWord(N)} cards, as a list</SubHeading>
            <p className="dck-index__note">Each opens its project page</p>
          </div>
          <p className="sr-only" aria-live="polite">
            {filter === "all" ? `Showing all ${N} projects` : `Showing ${shown} of ${N} projects: ${label}`}
          </p>
          <ol className="dck-list">
            {DECK.map((d, i) => (
              <li key={d.entry.id} className="dck-item" hidden={!matches(filter, d.entry)} data-active={active === i || undefined}>
                <Link
                  href={d.entry.href}
                  className="dck-link"
                  onFocus={() => listOn(i)}
                  onBlur={listOff}
                  onPointerEnter={() => listOn(i)}
                  onPointerLeave={listOff}
                >
                  <span className="dck-item__n" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="dck-item__title">{d.entry.title}</span>
                  <span className="dck-item__stat">{d.stat ?? d.entry.meta}</span>
                  <span className="dck-item__go" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

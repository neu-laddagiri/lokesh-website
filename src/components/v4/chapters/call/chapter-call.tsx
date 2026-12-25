"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL, writeStyle } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import type { CallApi, CallLabels, CallLayout } from "./call-scene";
import { AXIS, FACTS, PILES, STEPS, STEP_TARGETS, SUMMARY, signed, stepFor } from "./call-data";
import "./call.css";
import { fig, sectionLabel } from "../order";
import { Arrow } from "@/components/v4/shell/arrow";

const CallScene = guarded(dynamic(() => import("./call-scene"), { ssr: false }));

const MOBILE = "(max-width: 760px)";

/** Headline letters that rise from a mask, word by word. */
function Kinetic({ text }: { text: string }) {
  const words = text.split(" ");
  let c = 0;
  return (
    <span className="cl-kin" aria-hidden="true">
      {words.map((word, w) => (
        <span key={w}>
          <span className="cl-word">
            {Array.from(word).map((ch) => {
              const i = c++;
              return (
                <span key={i} className="cl-ch" style={{ "--w": w, "--c": i } as CSSProperties}>
                  {ch}
                </span>
              );
            })}
          </span>
          {w < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

/** Without WebGL: the same two results, drawn flat at the same scale. */
function Fallback({ step }: { step: 0 | 1 | 2 }) {
  const pct = (v: number) => `${((v - AXIS.min) / (AXIS.max - AXIS.min)) * 100}%`;
  return (
    <div className="cl-fb" data-step={step} aria-hidden="true">
      <div className="cl-fb__piles">
        {PILES.map((p) => (
          <div key={p.id} className="cl-fb__pile">
            <span className="cl-fb__k">{p.label}</span>
            <b className="cl-fb__n">{p.count}</b>
            <span className="cl-fb__stack" style={{ "--n": p.count } as CSSProperties} />
          </div>
        ))}
      </div>
      <div className="cl-fb__gauge">
        <div className="cl-fb__bar">
          <span className="cl-fb__ci" style={{ left: pct(FACTS.lo), width: `calc(${pct(FACTS.hi)} - ${pct(FACTS.lo)})` }} />
          <span className="cl-fb__zero" style={{ left: pct(0) }} />
          <span className="cl-fb__est" style={{ left: pct(FACTS.estimate) }} />
        </div>
        <div className="cl-fb__ticks">
          {[AXIS.min, FACTS.lo, FACTS.estimate, 0, FACTS.hi, AXIS.max].map((v) => (
            <span key={v} style={{ left: pct(v) }}>
              {signed(v)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChapterCall() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const hit = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const api = useRef<CallApi | null>(null);
  const pilesRef = useRef<HTMLDivElement>(null);
  const awayRef = useRef<HTMLDivElement>(null);
  const homeRef = useRef<HTMLDivElement>(null);
  const awayNRef = useRef<HTMLSpanElement>(null);
  const homeNRef = useRef<HTMLSpanElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const estRef = useRef<HTMLDivElement>(null);
  const zeroRef = useRef<HTMLDivElement>(null);
  const loRef = useRef<HTMLDivElement>(null);
  const hiRef = useRef<HTMLDivElement>(null);
  const labels = useMemo<CallLabels>(
    () => ({
      piles: pilesRef,
      away: awayRef,
      home: homeRef,
      awayN: awayNRef,
      homeN: homeNRef,
      gauge: gaugeRef,
      est: estRef,
      zero: zeroRef,
      lo: loRef,
      hi: hiRef,
    }),
    [],
  );
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [near, setNear] = useState(false);
  const [armed, setArmed] = useState(false);
  const [seen, setSeen] = useState(false);
  const [ready, setReady] = useState(false);
  const [hoverPile, setHoverPile] = useState<0 | 1 | null>(null);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const webgl = useWebGL(CallScene);
  const fonts = useDeskFonts(stage);

  // Scroll position: which step, whether the stage is in view, and progress for the step rail.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      const total = Math.max(1, r.height - vh);
      const p = Math.min(1, Math.max(0, -r.top / total));
      writeStyle(el, "--cl-p", p.toFixed(4), "0.0000");
      setStep(stepFor(p));
      if (r.top < vh * 0.6 && r.bottom > vh * 0.4) setSeen(true);
      if (r.top < vh * 0.4 && r.bottom > vh * 0.5) setArmed(true);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    raf = requestAnimationFrame(read);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Mount the 3D only near the viewport; browsers cap live WebGL contexts.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting);
        if (!entry.isIntersecting) {
          setArmed(false);
          setReady(false);
        }
      },
      { rootMargin: "50% 0px 50% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const readLayout = useCallback((): CallLayout | null => {
    const st = stage.current;
    const rg = region.current;
    const pr = probe.current;
    if (!st || !rg || !pr) return null;
    const sr = st.getBoundingClientRect();
    const rr = rg.getBoundingClientRect();
    return {
      width: sr.width,
      height: sr.height,
      scale: pr.getBoundingClientRect().width / 100,
      cx: rr.left - sr.left + rr.width / 2,
      cy: rr.top - sr.top + rr.height / 2,
      mobile: matchMedia(MOBILE).matches,
    };
  }, []);

  const goTo = useCallback(
    (i: number) => {
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - innerHeight;
      scrollTo({ top: scrollY + r.top + STEP_TARGETS[i] * total, behavior: reduced ? "instant" : "smooth" });
    },
    [reduced],
  );

  const replay = useCallback(() => {
    if (step !== 0) goTo(0);
    api.current?.replay();
  }, [step, goTo]);

  const onReady = useCallback(() => setReady(true), []);
  const onPileHover = useCallback((p: 0 | 1 | null) => setHoverPile(p), []);

  const showScene = webgl === true && fonts !== null && near;

  return (
    <section
      ref={section}
      className="cl"
      data-section={sectionLabel("call")}
      aria-labelledby="cl-title"
      data-step={step}
      data-seen={seen}
      data-webgl={webgl === false ? "off" : "on"}
    >
      <div ref={stage} className="cl-stage">
        <div className="dk-mat" aria-hidden="true" />
        <span ref={probe} className="cl-probe" aria-hidden="true" />
        <div ref={region} className="cl-region" aria-hidden="true">
          {webgl === false && <Fallback step={step} />}
        </div>

        <div ref={hit} className="cl-hit">
          {showScene && (
            <div className="cl-canvas-wrap" data-ready={ready} aria-hidden="true">
              <CallScene
                events={hit}
                section={section}
                readLayout={readLayout}
                fonts={fonts}
                dark={dark}
                reduced={reduced}
                step={step}
                armed={armed}
                apiRef={api}
                labels={labels}
                onPileHover={onPileHover}
                onReady={onReady}
              />
            </div>
          )}
        </div>

        {showScene && (
          <>
            <div ref={pilesRef} className="cl-tags" data-on="false" data-hover={hoverPile ?? "none"} aria-hidden="true">
              {PILES.map((p, i) => (
                <div key={p.id} ref={i === 0 ? awayRef : homeRef} className="cl-tag" data-pile={i}>
                  <div className="cl-tag__in">
                    <span className="cl-tag__k">{p.label}</span>
                    <span ref={i === 0 ? awayNRef : homeNRef} className="cl-tag__n">
                      0
                    </span>
                    <span className="cl-tag__u">per 100 matches</span>
                    <span className="cl-tag__hint">Click to throw one</span>
                  </div>
                </div>
              ))}
            </div>
            <div ref={gaugeRef} className="cl-marks" data-on="false" aria-hidden="true">
              <div ref={estRef} className="cl-mark cl-mark--est">
                <div className="cl-mark__in">
                  <span className="cl-mark__sub">estimate</span>
                  <b>{signed(FACTS.estimate)}</b>
                </div>
              </div>
              <div ref={zeroRef} className="cl-mark cl-mark--zero">
                <div className="cl-mark__in">
                  <span className="cl-mark__sub">no difference</span>
                  <b>0</b>
                </div>
              </div>
              <div ref={loRef} className="cl-mark cl-mark--below cl-mark--lo">
                <div className="cl-mark__in">
                  <b>{signed(FACTS.lo)}</b>
                  <span className="cl-mark__sub">{FACTS.level}% interval</span>
                </div>
              </div>
              <div ref={hiRef} className="cl-mark cl-mark--below cl-mark--hi">
                <div className="cl-mark__in">
                  <b>{signed(FACTS.hi)}</b>
                  <span className="cl-mark__sub">past zero</span>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="cl-copy">
          <p className="dk-kicker cl-kicker">
            <span className="dk-dot" /> The call / DS 3000 referee study
          </p>
          <h2 id="cl-title" className="sr-only">
            The call: do Premier League referees favor the home team?
          </h2>
          <p className="sr-only">{SUMMARY}</p>

          <div className="cl-panels">
            {STEPS.map((s, i) => (
              <div key={s.id} className="cl-panel" data-active={i === step} aria-hidden={i !== step}>
                <p className="cl-panel__step">
                  {String(i + 1).padStart(2, "0")} / {s.label}
                </p>
                <h3 className="cl-head">
                  <Kinetic text={s.headline} />
                  <span className="sr-only">{s.headline}</span>
                </h3>
                <p className="cl-cap">{s.caption}</p>
                <p className="cl-src">{s.source}</p>
                {s.key && (
                  <p className="cl-key">
                    <span className="cl-key__card" aria-hidden="true" />
                    {s.key}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="cl-controls">
            <nav className="cl-steps" aria-label="Steps of the referee study">
              <ol>
                {STEPS.map((s, i) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="cl-step"
                      aria-current={i === step ? "step" : undefined}
                      onClick={() => goTo(i)}
                    >
                      <span className="cl-step__n">{String(i + 1).padStart(2, "0")}</span>
                      <span className="cl-step__l">{s.label}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            {webgl !== false && (
              <div className="cl-play">
                {/* The toy lives with the piles; after step one this goes back to them. Both labels share one cell. */}
                <button
                  type="button"
                  className="dk-btn dk-btn--primary cl-throw"
                  data-mode={step === 0 ? "throw" : "back"}
                  aria-label={step === 0 ? "Throw a toy card onto a pile" : "Back to the piles"}
                  onClick={() => (step === 0 ? api.current?.throwCard() : goTo(0))}
                >
                  <span className="cl-throw__label" aria-hidden="true">
                    <span className="cl-throw__card" /> Throw a card
                  </span>
                  <span className="cl-throw__label" aria-hidden="true">
                    <Arrow to="up" /> To the piles
                  </span>
                </button>
                <button type="button" className="dk-btn cl-replay" onClick={replay}>
                  <span aria-hidden="true">↻</span> Replay
                </button>
                <p className="cl-note">Toy cards don’t count.</p>
              </div>
            )}
            <p className="cl-links">
              <a href={FACTS.report}>
                Read the report (PDF) <Arrow to="out" />
              </a>
              <a href={FACTS.course}>
                DS 3000 course page <Arrow to="next" />
              </a>
            </p>
          </div>
        </div>

        <p className="cl-fig" aria-hidden="true">
          {fig("call")} / {FACTS.matches} matches, {FACTS.cardEvents} card events / Cards at real size, 8 x 11 cm
        </p>
      </div>
    </section>
  );
}

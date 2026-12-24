"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { createStoryClock, type StoryClock } from "./clock";
import { useStoryHeadingLevel } from "./heading-level";
import "./story.css";

/** The stacked layout (the stage on top, the steps under it): phones, and tablets held upright (story.css). */
const STACKED = "(max-width: 760px), (max-width: 1099px) and (orientation: portrait)";

/** Where in a step its story is told: builds done, counts at their number, the camera still on them. */
const REST = 0.97;
/** How long the scroll has to be still before the story goes on by itself, in milliseconds. */
const STILL = 180;

export type StoryStep = {
  id: string;
  /** A word or two for the step rail and the step's small label (sentence case). */
  label: string;
  title: string;
  body: ReactNode;
  /** Where in the step (0 to 1) the scene stands finished, for a step that is not at its very end (REST). */
  rest?: number;
};

/**
 * A scroll story: the steps are ordinary text that scrolls; beside them (above them on phones) a pinned stage
 * shows the scene for wherever the reader is. Scrolling sets the story clock to "step index + progress through
 * that step"; the scene eases toward it each frame. When the reader stops to read, the step plays itself out, and it
 * stays finished until they are in another one; a step reached from below is finished already. Buttons on the step
 * rail reach every step without scrolling. Reduced motion shows each step's finished state. Without scripts the steps are a plain list and the stage is
 * not drawn.
 */
export function ScrollStory({
  id,
  label,
  steps,
  stage,
}: {
  id: string;
  /** Accessible name for the story region. */
  label: string;
  steps: readonly StoryStep[];
  /** The pinned stage: the scene and its overlays, given the clock and the step being read. */
  stage: (clock: StoryClock, active: number) => ReactNode;
}) {
  const section = useRef<HTMLElement>(null);
  const clock = useMemo(() => createStoryClock(steps.length), [steps.length]);
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    // Dev only: lets a test script read where the story is.
    ((window as unknown as { __stories?: Record<string, StoryClock> }).__stories ??= {})[id] = clock;
  }
  const reduced = useReducedMotion();
  const Title = useStoryHeadingLevel() === 2 ? "h2" : "h3";
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const items = [...el.querySelectorAll<HTMLElement>("[data-story-step]")];
    // Step positions relative to the section: content above can move the section without moving these.
    let rel: number[] = [];
    let ends: number[] = [];
    // Where on the screen a step "is being read": the middle on wide screens, low on phones (the stage is on top).
    let anchor = 0.55;
    const measure = () => {
      anchor = matchMedia(STACKED).matches ? 0.8 : 0.55;
      const base = el.getBoundingClientRect().top;
      rel = items.map((it) => it.getBoundingClientRect().top - base);
      ends = items.map((it, i) => (i + 1 < items.length ? rel[i + 1] : rel[i] + it.offsetHeight));
      // How tall each text is: stacked, that decides where it holds its place (story.css).
      const cards = items.map((it) => it.querySelector<HTMLElement>(".sty-card"));
      const tall = cards.map((c) => c?.offsetHeight ?? 0);
      cards.forEach((c, i) => c?.style.setProperty("--sty-h", `${tall[i]}px`));
    };
    const pin = el.querySelector<HTMLElement>(".sty-stage");
    const restOf = (i: number) => i + Number(items[i]?.dataset.rest ?? REST);
    // The step being read, and whether it has played out.
    let at = 0;
    let told = false;
    let raf = 0;
    const read = () => {
      raf = 0;
      // One layout read per frame: where the section is now.
      const mid = innerHeight * anchor - el.getBoundingClientRect().top;
      let i = 0;
      while (i < items.length - 1 && mid >= rel[i + 1]) i++;
      const p = Math.min(1, Math.max(0, (mid - rel[i]) / Math.max(1, ends[i] - rel[i])));
      if (i !== at) {
        told = i < at;
        at = i;
      }
      // Reduced motion: each step's finished state, never the frames in between.
      clock.set(reduced ? restOf(i) : told ? Math.max(i + p, restOf(i)) : i + p, reduced);
      setActive((prev) => (prev === i ? prev : i));
    };
    // The reader has stopped: if most of the stage is on screen, the step they are at plays itself out.
    let still: ReturnType<typeof setTimeout> | undefined;
    const goOn = () => {
      if (reduced || told || !pin) return;
      const r = pin.getBoundingClientRect();
      if (Math.min(innerHeight, r.bottom) - Math.max(0, r.top) < 0.6 * Math.min(innerHeight, r.height)) return;
      told = true;
      clock.play(Math.max(clock.target, restOf(at)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
      clearTimeout(still);
      still = setTimeout(goOn, STILL);
    };
    const onResize = () => {
      measure();
      onScroll();
    };
    measure();
    read();
    onScroll();
    const ro = new ResizeObserver(onResize);
    ro.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    return () => {
      ro.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
      clearTimeout(still);
    };
  }, [clock, reduced]);

  const goTo = (i: number) => {
    const el = section.current?.querySelectorAll<HTMLElement>("[data-story-step]")[i];
    if (!el) return;
    const anchor = matchMedia(STACKED).matches ? 0.8 : 0.55;
    // Land a little into the step, so its build has played and its copy is in place.
    const r = el.getBoundingClientRect();
    const y = scrollY + r.top + Math.min(r.height * 0.6, innerHeight * 0.5) - innerHeight * anchor;
    const far = Math.abs(i - active) > 2;
    scrollTo({ top: y, behavior: reduced || far ? "auto" : "smooth" });
    // Its title, whatever level the page gives it (h2 on a project page, h3 on a course page).
    el.querySelector<HTMLElement>(".sty-card__title")?.focus({ preventScroll: true });
  };

  return (
    <section ref={section} id={id} className="sty" aria-label={label} data-active={active}>
      <div className="sty-stage">
        {stage(clock, active)}
        <nav className="sty-rail" aria-label={`${label}: steps`}>
          <ol>
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="sty-rail__btn"
                  aria-current={i === active ? "step" : undefined}
                  data-done={i < active || undefined}
                  onClick={() => goTo(i)}
                >
                  <span className="sty-rail__tick" aria-hidden="true" />
                  <span className="sty-rail__label">{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <ol className="sty-steps">
        {steps.map((s, i) => (
          <li key={s.id} className="sty-step" data-story-step={i} data-rest={s.rest} data-on={i === active || undefined}>
            <div className="sty-card">
              <p className="sty-card__label">{s.label}</p>
              <Title className="sty-card__title" tabIndex={-1}>
                {s.title}
              </Title>
              <div className="sty-card__body">{s.body}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

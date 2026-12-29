"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { Chevron } from "@/components/v4/shell/chevron";
import { glideInPlace, undrawn } from "@/components/v4/shell/scroll-place";
import { giveWith, keepStory, recallStory } from "@/components/v5/kit/play-once";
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
 * shows the scene. Scrolling sets the story clock to "step index + progress through that step"; the scene eases
 * toward it each frame. The story is told once: the clock keeps to the furthest point reached, so scrolling back up
 * leaves the stage as it stands. When the reader stops to read, the step plays itself out. Buttons on the step rail
 * reach every step without scrolling, and an earlier one brings its finished scene back. What has been told gives its
 * scroll back (play-once.ts): a step above the screen keeps the room of its text, and once the reader is past the story
 * it folds into one screen, the finished stage beside the list of its steps, each of which opens and plays again at a
 * tap. Reduced motion shows each step's finished state. Without scripts the steps are a plain list and the stage is not drawn.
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
  /** The pinned stage: the scene and its overlays, given the clock and the step the scene is at. */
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
  /** The step being read, and the furthest one the story has been told to: the stage's. */
  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(0);
  /** Folded, and the step that is open then. A page the reader comes back to has its story as it was left. */
  const [start] = useState(() => recallStory(id));
  const [over, setOver] = useState(start.over);
  const [open, setOpen] = useState(steps.length - 1);
  // A step someone opened comes in; the one that is open when the story folds has been read, and stands still.
  const [hand, setHand] = useState(false);
  /** Brings an earlier step's finished scene back (its button on the rail). */
  const bringBack = useRef<(i: number) => void>(() => {});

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
    // The furthest the story has been told, in steps, and the step a button is taking the reader back to.
    let far = 0;
    let going = -1;
    let raf = 0;
    const tell = (t: number, snap: boolean) => {
      far = t;
      clock.set(t, snap);
      setReached(Math.min(items.length - 1, Math.floor(t)));
    };
    let folded = el.hasAttribute("data-over");
    const read = () => {
      raf = 0;
      if (folded) return;
      // One layout read per frame: where the section is now.
      const mid = innerHeight * anchor - el.getBoundingClientRect().top;
      let i = 0;
      while (i < items.length - 1 && mid >= rel[i + 1]) i++;
      const p = Math.min(1, Math.max(0, (mid - rel[i]) / Math.max(1, ends[i] - rel[i])));
      setActive(i);
      // On the way back to an earlier step, the ones in between do not count as told again.
      if (going >= 0 && i !== going) return;
      going = -1;
      // Reduced motion: each step's finished state, never the frames in between.
      const here = reduced ? restOf(i) : i + p;
      if (here > far) tell(here, reduced);
    };
    bringBack.current = (i) => {
      going = i;
      tell(restOf(i), true);
    };
    // The reader has stopped: if most of the stage is on screen, the step the story is at plays itself out.
    let still: ReturnType<typeof setTimeout> | undefined;
    const goOn = () => {
      going = -1;
      if (folded) return;
      const end = restOf(Math.min(items.length - 1, Math.floor(far)));
      if (reduced || !pin || far >= end) return;
      const r = pin.getBoundingClientRect();
      if (Math.min(innerHeight, r.bottom) - Math.max(0, r.top) < 0.6 * Math.min(innerHeight, r.height)) return;
      far = end;
      clock.play(end);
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
    /** The px the section has lost since it was this tall, whole ones: the rest of one stays in it as room (--sty-odd). */
    const lost = (before: number) => {
      el.style.removeProperty("--sty-odd");
      const d = before - el.getBoundingClientRect().height;
      const whole = Math.floor(d + 1e-3);
      el.style.setProperty("--sty-odd", `${Math.max(0, d - whole).toFixed(3)}px`);
      return whole;
    };
    const last = restOf(items.length - 1);
    let told = items.filter((it) => it.hasAttribute("data-told")).length;
    const fold = () => {
      folded = true;
      flushSync(() => {
        tell(last, true);
        setOver(true);
      });
    };
    const path = location.pathname;
    if (folded) tell(last, true);
    else if (start.far > 0) tell(start.far, true);
    measure();
    read();
    onScroll();
    const stop = giveWith(() => {
      if (folded) return null;
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0) {
        return () => {
          undrawn([el]);
          fold();
          return lost(r.height);
        };
      }
      // Told to its end and below the screen: nothing above the reader changes.
      if (r.top >= innerHeight && far >= last - 1e-3) {
        return () => {
          fold();
          return 0;
        };
      }
      let n = told;
      while (n < Math.min(items.length - 1, Math.floor(far)) && items[n].getBoundingClientRect().bottom <= 0) n++;
      if (n === told) return null;
      return () => {
        items[0].parentElement?.toggleAttribute("data-told", true);
        for (; told < n; told++) items[told].toggleAttribute("data-told", true);
        undrawn(items.slice(0, n));
        return lost(r.height);
      };
    });
    const ro = new ResizeObserver(onResize);
    ro.observe(el);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onResize);
    return () => {
      stop();
      keepStory(path, id, { far, told, over: folded });
      ro.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
      clearTimeout(still);
      bringBack.current = () => {};
    };
  }, [clock, reduced, id, start]);

  /** Folded: opens a step and plays it again. Stacked, its row stays where it was tapped while another step closes. */
  const again = (i: number, row: HTMLElement) => {
    const end = i + Number(steps[i].rest ?? REST);
    const list = row.closest(".sty-steps");
    if (list)
      glideInPlace(
        () => {
          setHand(true);
          setOpen(i);
          setActive(i);
          setReached(i);
        },
        { list, fold: ".sty-card__fold", keep: matchMedia(STACKED).matches ? row : undefined },
      );
    if (reduced) clock.set(end, true);
    else clock.replay(i, end);
  };

  const goTo = (i: number) => {
    const el = section.current?.querySelectorAll<HTMLElement>("[data-story-step]")[i];
    if (!el) return;
    const anchor = matchMedia(STACKED).matches ? 0.8 : 0.55;
    // Land a little into the step, so its build has played and its copy is in place.
    const r = el.getBoundingClientRect();
    const y = scrollY + r.top + Math.min(r.height * 0.6, innerHeight * 0.5) - innerHeight * anchor;
    if (i < reached) bringBack.current(i);
    const far = Math.abs(i - active) > 2;
    scrollTo({ top: y, behavior: reduced || far ? "auto" : "smooth" });
    // Its title, whatever level the page gives it (h2 on a project page, h3 on a course page).
    el.querySelector<HTMLElement>(".sty-card__title")?.focus({ preventScroll: true });
  };

  return (
    <section ref={section} id={id} className="sty" aria-label={label} data-active={active} data-over={over || undefined} data-hand={hand || undefined}>
      <div className="sty-stage">
        {stage(clock, reached)}
        {over ? null : <nav className="sty-rail" aria-label={`${label}: steps`}>
          <ol>
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="sty-rail__btn"
                  aria-current={i === active ? "step" : undefined}
                  data-done={i <= reached || undefined}
                  onClick={() => goTo(i)}
                >
                  <span className="sty-rail__tick" aria-hidden="true" />
                  <span className="sty-rail__label">{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>}
      </div>
      <ol className="sty-steps" data-told={start.told > 0 || undefined}>
        {steps.map((s, i) => (
          <li key={s.id} className="sty-step" data-story-step={i} data-rest={s.rest} data-on={over || i <= reached || i === active || undefined} data-told={i < start.told || undefined} data-open={(over && i === open) || undefined}>
            <div className="sty-card">
              {over ? (
                <button type="button" className="sty-card__row" aria-expanded={i === open} aria-controls={`${id}-${s.id}`} onClick={(e) => again(i, e.currentTarget)}>
                  <span>{s.label}</span>
                  <span className="sty-card__end">
                    {i === open && !reduced ? <span className="sty-card__again">Play again</span> : null}
                    <Chevron />
                  </span>
                </button>
              ) : (
                // Over a title only a date says something the title does not.
                /\d/.test(s.label) && <p className="sty-card__label">{s.label}</p>
              )}
              <div className="sty-card__fold">
                <Title className="sty-card__title" tabIndex={-1}>
                  {s.title}
                </Title>
                <div id={`${id}-${s.id}`} className="sty-card__body">
                  {s.body}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

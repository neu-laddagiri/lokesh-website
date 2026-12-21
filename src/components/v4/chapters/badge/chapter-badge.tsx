"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import {
  COMPANIES,
  COOP_LINE,
  DAYS_TO_OFFER,
  FIRST_DATE,
  FIRST_ROLE_YEAR,
  FIRST_YEAR,
  INVITES,
  MAX_OUTCOME,
  OUTCOMES,
  PEOPLE_MET,
  RESUMES,
  ROLES,
  STEPS,
  STEP_SPAN_DAYS,
  TOTAL,
  WATCH,
  YES_DATE,
  type Role,
} from "./badge-data";
import { STEP_AT, captionFor } from "./badge-motion";
import "./badge.css";
import { useCoop } from "@/components/coop/coop-provider";
import { fig, sectionLabel } from "../order";

const BadgeScene = dynamic(() => import("./badge-scene"), { ssr: false });

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const STEP_NAMES = ["The pile", "Sorted", "Invites", "The yes", "Work"] as const;
const NEWEST = ROLES[ROLES.length - 1].id;
const COUNT = Object.fromEntries(OUTCOMES.map((o) => [o.id, o.count])) as Record<(typeof OUTCOMES)[number]["id"], number>;

export type ChapterBadgeProps = {
  /**
   * INTEGRATOR SLOT: wire this to the existing Verisk intro (useCoop().playIntro).
   * Without it, the button opens the intro on the live home page (/?intro=1).
   */
  onWatch?: (trigger: HTMLElement) => void;
};

const NARROW = "(max-width: 760px)";

/** Phones lay the rule down the page, newest at the top, the way the resume reads. */
function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(NARROW);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => matchMedia(NARROW).matches,
    () => false,
  );
}

/** Mount the 3D desk only while the section is near the viewport. */
function useNear(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "50% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return near;
}

/**
 * Dated labels along the lanyard. Steps on the same day share one label.
 * `at` is the true position along the printed day scale (0..1); `shown` is
 * where the label sits after a forward and a backward pass keep labels at
 * least `gap` apart and inside the scale. A leader joins the two.
 */
function placeSteps(gap: number) {
  const groups: { iso: string; date: string; at: number; items: (typeof STEPS)[number][] }[] = [];
  for (const s of STEPS) {
    const last = groups[groups.length - 1];
    if (last && last.iso === s.iso) last.items.push(s);
    else groups.push({ iso: s.iso, date: s.date, at: s.day / Math.max(1, STEP_SPAN_DAYS), items: [s] });
  }
  const pos = groups.map((g) => g.at);
  for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + gap);
  pos[pos.length - 1] = Math.min(pos[pos.length - 1], 1);
  for (let i = pos.length - 2; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - gap);
  return groups.map((g, i) => ({ ...g, shown: Math.max(0, pos[i]) }));
}
const PLACED = placeSteps(0.17);

function RoleDetail({ role, id }: { role: Role; id?: string }) {
  return (
    <div className="bdg-detail" id={id}>
      <p className="bdg-detail__kicker">
        {role.band} / {role.period}
      </p>
      <p className="bdg-detail__role">{role.role}</p>
      <p className="bdg-detail__org">
        {role.org}, {role.location}
      </p>
      <ul className="bdg-detail__points">
        {role.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {role.href ? (
        <a className="bdg-detail__link" href={role.href}>
          {role.linkLabel ?? "Read more"} <span aria-hidden="true">↗</span>
        </a>
      ) : null}
    </div>
  );
}

export function ChapterBadge({ onWatch }: ChapterBadgeProps = {}) {
  const { playIntro } = useCoop();
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const yesTitle = useRef<HTMLHeadingElement>(null);
  const workTitle = useRef<HTMLHeadingElement>(null);
  const counts = useRef<(HTMLSpanElement | null)[]>([]);

  const webgl = useWebGL();
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const fonts = useDeskFonts(section);
  const near = useNear(section);
  const narrow = useNarrow();
  const roles = narrow ? [...ROLES].reverse() : ROLES;

  const [cap, setCap] = useState(0);
  const [manual, setManual] = useState(2);
  const [picked, setPicked] = useState<string>(NEWEST);
  const [hovered, setHovered] = useState<string | null>(null);
  const shown = hovered ?? picked;
  const shownRole = ROLES.find((r) => r.id === shown) ?? ROLES[ROLES.length - 1];
  const step = reduced ? manual : cap;
  const sceneOn = Boolean(webgl && fonts && near);

  // Scroll picks the caption while the search is pinned.
  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const p = pin.current;
      const s = stage.current;
      if (!p || !s) return;
      const r = p.getBoundingClientRect();
      const u = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - s.offsetHeight)));
      setCap(captionFor(u));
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
  }, [reduced]);

  // The night lamp's glow on the mat follows the pointer.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      raf = 0;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    el.addEventListener("pointermove", move);
    return () => {
      el.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Without the 3D desk, the trays read their real counts.
  useEffect(() => {
    if (sceneOn) return;
    OUTCOMES.forEach((o, i) => {
      const el = counts.current[i];
      if (el) {
        el.textContent = String(o.count);
        el.parentElement?.removeAttribute("data-empty");
      }
    });
  }, [sceneOn]);

  const onTally = useCallback((tally: readonly number[]) => {
    tally.forEach((n, i) => {
      const el = counts.current[i];
      if (!el) return;
      el.textContent = String(n);
      if (n === 0) el.parentElement?.setAttribute("data-empty", "");
      else el.parentElement?.removeAttribute("data-empty");
    });
  }, []);

  const go = (i: number) => {
    if (reduced && i <= 2) {
      setManual(i);
      return;
    }
    const p = pin.current;
    const s = stage.current;
    let top = 0;
    if (i <= 2 && p && s) {
      const r = p.getBoundingClientRect();
      top = scrollY + r.top + STEP_AT[i] * (r.height - s.offsetHeight);
    } else {
      const el = i === 3 ? yes.current : work.current;
      if (!el) return;
      top = scrollY + el.getBoundingClientRect().top;
    }
    scrollTo({ top, behavior: reduced ? "instant" : "smooth" });
    if (i >= 3) (i === 3 ? yesTitle : workTitle).current?.focus({ preventScroll: true });
  };

  const watch = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (onWatch) onWatch(e.currentTarget);
    else playIntro(e.currentTarget);
  };

  const offer = STEPS.find((s) => s.short.startsWith("Offer")) ?? STEPS[STEPS.length - 2];

  return (
    <section
      ref={section}
      className="bdg"
      id="work"
      data-section={sectionLabel("badge")}
      data-motion={reduced ? "reduced" : "scroll"}
      data-gl={webgl === false ? "off" : "on"}
      data-step={step}
      aria-labelledby="bdg-title"
    >
      {/* The one canvas: sticky over the whole section, above the printed desk, below the controls. */}
      <div className="bdg-gl-track" aria-hidden="true">
        <div className="bdg-gl-wrap">
          {sceneOn && fonts && (
          <BadgeScene
            section={section}
            pin={pin}
            stage={stage}
            yes={yes}
            work={work}
            fonts={fonts}
            dark={dark}
            reduced={reduced}
            manual={manual}
            activeRole={shown}
            onTally={onTally}
            onHoverRole={setHovered}
            onPickRole={setPicked}
            />
          )}
        </div>
      </div>

      {/* Part 1: the search, pinned while it sorts. */}
      <div ref={pin} className="bdg-pin">
        <div ref={stage} className="bdg-stage">
          <div className="bdg-copy">
            <p className="bdg-kicker">
              <span className="bdg-dot" aria-hidden="true" /> {fig("badge")} / The co-op search, fall {FIRST_YEAR}
            </p>
            <h2 id="bdg-title" className="bdg-title">
              <span className="bdg-title__n">{TOTAL}</span>{" "}
              <span className="bdg-title__line">applications.</span>{" "}
              <span className="bdg-title__line bdg-title__line--yes">One yes.</span>
            </h2>
            <div className="bdg-caps">
              <p className="bdg-cap" data-on={step === 0 || undefined}>
                Each ticket is one co-op application I sent: {TOTAL} to {COMPANIES} companies, the first on{" "}
                {FIRST_DATE}, {FIRST_YEAR}. The tickets carry no names, and the pile is illustrative.
              </p>
              <p className="bdg-cap" data-on={step === 1 || undefined}>
                Sorted by where each stood when I said yes on {YES_DATE}: {COUNT.rejected} rejected,{" "}
                {COUNT.withdrawn} withdrawn, {COUNT.pending} still pending, and {COUNT.yes} yes. Which ticket lands where is
                illustrative; the counts are real.
              </p>
              <p className="bdg-cap" data-on={step === 2 || undefined}>
                {INVITES} of the {TOTAL} led to an interview invite. That is a separate count, so the stamped tickets get
                their own row instead of a tray.
              </p>
            </div>
            <dl className="bdg-ledger">
              <div>
                <dt>Companies</dt>
                <dd>{COMPANIES}</dd>
              </div>
              <div>
                <dt>Tailored resumes</dt>
                <dd>{RESUMES}</dd>
              </div>
              <div>
                <dt>People met along the way</dt>
                <dd>{PEOPLE_MET}</dd>
              </div>
            </dl>
          </div>

          <div className="bdg-region">
            <div className="bdg-row bdg-row--top">
              <p className="bdg-label bdg-label--pile" data-on={step === 0 || undefined}>
                <span className="bdg-label__n">{TOTAL}</span>
                <span className="bdg-label__t">applications, unsorted</span>
              </p>
              <p className="bdg-label bdg-label--invites" data-on={step === 2 || undefined}>
                <span className="bdg-label__n">{INVITES}</span>
                <span className="bdg-label__t">interview invites, counted on their own</span>
              </p>
              <span className="bdg-slot bdg-slot--invites" data-bdg-slot="invites">
                {Array.from({ length: INVITES }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span className="bdg-slot bdg-slot--pile" data-bdg-slot="pile" />
              <span className="bdg-slot bdg-slot--stamp" data-bdg-slot="stamp" />
            </div>
            {OUTCOMES.map((o, i) => (
              <div key={o.id} className="bdg-row" data-id={o.id}>
                <p className="bdg-label">
                  <span
                    className="bdg-label__n"
                    aria-hidden="true"
                    ref={(el) => {
                      counts.current[i] = el;
                    }}
                  >
                    {o.count}
                  </span>
                  <span className="bdg-label__t" aria-hidden="true">
                    {o.label}
                  </span>
                  <span className="sr-only">
                    {o.count} {o.label}
                  </span>
                </p>
                <span
                  className="bdg-slot bdg-slot--tray"
                  data-bdg-slot={`tray-${o.id}`}
                  style={{ "--fill": o.count / MAX_OUTCOME } as React.CSSProperties}
                />
              </div>
            ))}
          </div>

          <p className="bdg-fig" aria-hidden="true">
            Tickets to scale, 2.5 x 5 cm / Brush over them
          </p>
          <span className="bdg-probe" data-bdg-probe aria-hidden="true" />
        </div>

        {/* Controls sit above the canvas, so they live in their own pinned layer. */}
        <div className="bdg-ui-track">
          <div className="bdg-ui">
          <nav className="bdg-stepper" aria-label="The co-op search, step by step">
            <ol>
              {STEP_NAMES.map((name, i) => (
                <li key={name}>
                  <button type="button" aria-current={step === i ? "step" : undefined} onClick={() => go(i)}>
                    <span className="bdg-stepper__n" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="bdg-stepper__name">{name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          </div>
        </div>
      </div>

      <div className="bdg-after">
        {/* Part 2: the one yes. */}
        <div ref={yes} className="bdg-yes">
          <div className="bdg-yes__copy">
            <p className="bdg-kicker">{fig("badge")}B / The one yes</p>
            <h3 id="bdg-yes-title" ref={yesTitle} tabIndex={-1} className="bdg-h">
              {COOP_LINE.company} said yes {DAYS_TO_OFFER} days after I applied
            </h3>
            <p className="bdg-lede">
              {COOP_LINE.title} in {COOP_LINE.city}, {COOP_LINE.dates}. The offer came on {offer.date}, the
              afternoon of the panel interview. The lanyard counts the days, one tick each.
            </p>
            <button type="button" className="bdg-watch" data-coop-watch-slot onClick={watch}>
              <span className="bdg-watch__glyph" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 12 12">
                  <path d="M3.2 1.6v8.8L10.4 6z" fill="currentColor" />
                </svg>
              </span>
              <span>Watch how I landed it</span>
              <span className="bdg-watch__time bdg-watch__time--wide" aria-hidden="true">
                ({WATCH.wide})
              </span>
              <span className="bdg-watch__time bdg-watch__time--narrow" aria-hidden="true">
                ({WATCH.narrow})
              </span>
            </button>
          </div>
          <div className="bdg-yes__desk">
            <div className="bdg-lanyard" data-bdg-slot="lanyard">
              <p className="bdg-span" style={{ "--to": offer.day / Math.max(1, STEP_SPAN_DAYS) } as React.CSSProperties}>
                <span>
                  {DAYS_TO_OFFER} days, application to offer
                </span>
              </p>
              <ol className="bdg-tl" aria-label={`${COOP_LINE.company}, step by step`}>
                {PLACED.map((g, i) => (
                  <li
                    key={g.iso}
                    className="bdg-tl__step"
                    data-side={i % 2 === 0 ? "below" : "above"}
                    data-align={i % 2 === 0 && g.at > 0.5 ? "end" : "start"}
                    style={{ "--at": g.at, "--shown": g.shown } as React.CSSProperties}
                  >
                    <span
                      className="bdg-tl__elbow"
                      aria-hidden="true"
                      data-dir={g.at > g.shown ? "down" : "up"}
                      style={{ "--len": Math.abs(g.at - g.shown) } as React.CSSProperties}
                    />
                    <time dateTime={g.iso}>{g.date}</time>
                    {g.items.map((s) => (
                      <span key={s.label} className="bdg-tl__what">
                        <span aria-hidden="true">{s.short}</span>
                        <span className="sr-only">{s.label}</span>
                      </span>
                    ))}
                  </li>
                ))}
              </ol>
            </div>
            <span className="bdg-slot bdg-slot--badge" data-bdg-slot="badge" />
          </div>
        </div>

        {/* Part 3: work, along a steel rule. */}
        <div ref={work} className="bdg-work">
          <div className="bdg-work__copy">
            <p className="bdg-kicker">{fig("badge")}C / Work, in order</p>
            <h3 id="bdg-work-title" ref={workTitle} tabIndex={-1} className="bdg-h">
              {NUMBER_WORDS[ROLES.length] ?? ROLES.length} roles since {FIRST_ROLE_YEAR}, the newest at{" "}
              {COOP_LINE.company}
            </h3>
            <p className="bdg-note">
              {narrow
                ? "Down the rule by start date, newest first. The spacing is even, not to time scale. Tap a role for what I did there."
                : "Laid along the rule by start date, oldest first. The spacing is even, not to time scale. Hover or focus a role for what I did there."}
            </p>
            <div className="bdg-detail-wrap bdg-detail-wrap--side">
              <RoleDetail role={shownRole} id="bdg-role-detail" />
            </div>
          </div>
          <div className="bdg-work__desk">
            <span className="bdg-slot bdg-slot--rule" data-bdg-slot="rule" />
            <ol className="bdg-roles">
              {roles.map((r) => (
                <li key={r.id} className="bdg-role" data-on={shown === r.id || undefined} data-coop={r.isCoop || undefined}>
                  <span className="bdg-slot bdg-slot--card" data-bdg-slot={`card-${r.id}`} />
                  <button
                    type="button"
                    className="bdg-role__btn"
                    aria-expanded={shown === r.id}
                    onClick={() => setPicked(r.id)}
                    onFocus={() => setPicked(r.id)}
                    onMouseEnter={() => setHovered(r.id)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <span className="bdg-role__start">{r.start}</span>
                    <span className="bdg-role__name">{r.role}</span>
                    <span className="bdg-role__org">{r.org}</span>
                  </button>
                  {shown === r.id ? (
                    <div className="bdg-detail-wrap bdg-detail-wrap--inline">
                      <RoleDetail role={r} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

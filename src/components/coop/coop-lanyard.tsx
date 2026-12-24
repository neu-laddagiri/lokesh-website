"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { COOP, DAYS_TO_OFFER, TIMELINE, dayNumber } from "@/lib/coop";
import { LANDS_AT, flyFrom, type Quad } from "./coop-arrival";
import { hang } from "./coop-swing";
import { LOGO } from "./verisk-logo";

/**
 * The film ends on the co-op badge, lying on the desk with its lanyard. The card picks both up: the strap is
 * printed with one tick a day from the application to the yes, each step stands beside its day, and the badge
 * hangs from the end of it.
 */

type Day = { iso: string; date: string; day: number; labels: string[] };

const APPLIED = dayNumber(TIMELINE[0].iso);

/** One entry a day: the panel interview and the offer came on the same one. */
const DAYS = TIMELINE.reduce<Day[]>((days, step) => {
  const last = days[days.length - 1];
  if (last?.iso === step.iso) last.labels.push(step.label);
  else days.push({ iso: step.iso, date: step.date, day: dayNumber(step.iso) - APPLIED, labels: [step.label] });
  return days;
}, []);

const SPAN = DAYS[DAYS.length - 1].day;

/** Space above a label's date line for its leader to meet the middle of it. */
const DATE_MIDDLE = 8;
const GAP = 10;

type Plan = { perDay: number; first: number; tops: number[]; height: number };

const same = (a: Plan | null, b: Plan) =>
  a !== null &&
  a.perDay === b.perDay &&
  a.first === b.first &&
  a.height === b.height &&
  a.tops.every((top, i) => top === b.tops[i]);

/**
 * Days sit at their true places on the strap; labels sit beside them, moved only as far as they need to clear each
 * other. On a wide screen the strap's length is given (--fill: 1) and the labels end where it ends; on a phone each
 * day is a fixed length and the strap runs on past the last label.
 */
function planLabels(box: HTMLElement, list: HTMLElement): Plan {
  const style = getComputedStyle(box);
  const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  const heights = [...list.children].map((li) => (li as HTMLElement).offsetHeight);
  const fill = px("--fill") === 1;
  const first = px("--first");
  const tail = px("--tail");
  const perDay = fill ? Math.max(4, Math.floor(((box.clientHeight - first - tail) / SPAN) * 2) / 2) : px("--per-day");
  const tops = DAYS.map((d) => first + d.day * perDay - DATE_MIDDLE);
  for (let i = 1; i < tops.length; i++) tops[i] = Math.max(tops[i], tops[i - 1] + heights[i - 1] + GAP);
  const end = tops.length - 1;
  if (fill) {
    tops[end] = Math.min(tops[end], first + SPAN * perDay + tail - heights[end]);
    for (let i = end - 1; i >= 0; i--) tops[i] = Math.min(tops[i], tops[i + 1] - GAP - heights[i]);
  }
  const height = Math.max(first + SPAN * perDay + tail, tops[end] + heights[end]);
  return { perDay, first, tops: tops.map(Math.round), height: Math.ceil(height) };
}

export function CoopSteps() {
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const list = listRef.current;
    if (!box || !list) return;
    const measure = () => {
      const next = planLabels(box, list);
      setPlan((now) => (same(now, next) ? now : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    for (const item of list.children) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  const place = plan
    ? ({ "--day": `${plan.perDay}px`, "--first-day": `${plan.first}px`, "--tall": `${plan.height}px` } as CSSProperties)
    : undefined;

  return (
    <div ref={boxRef} className="ce-steps" style={place} data-placed={plan ? "" : undefined}>
      <span className="ce-strap" aria-hidden>
        <span className="ce-strap__days" style={{ height: `calc(${SPAN} * var(--day, 10px) + 1.5px)` }} />
        {DAYS.map((d) => (
          <i key={d.iso} style={{ "--at": d.day } as CSSProperties} />
        ))}
      </span>
      <p className="ce-span" aria-hidden style={{ "--at": DAYS_TO_OFFER } as CSSProperties}>
        <span>{DAYS_TO_OFFER} days</span>
      </p>
      <svg className="ce-leaders" aria-hidden width="100%" height="100%">
        {plan
          ? DAYS.map((d, i) => {
              const from = Math.round(plan.first + d.day * plan.perDay) + 0.5;
              const to = plan.tops[i] + DATE_MIDDLE + 0.5;
              return <path key={d.iso} d={`M0 ${from}H7L17 ${to}H24`} style={{ "--i": i } as CSSProperties} />;
            })
          : null}
      </svg>
      <ol ref={listRef} className="ce-steps__list" aria-label="How it went">
        {DAYS.map((d, i) => (
          <li key={d.iso} style={{ "--i": i, top: plan?.tops[i] } as CSSProperties}>
            <time dateTime={d.iso}>{d.date}</time>
            {d.labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Bar and gap widths, repeated; a pattern, not a code. */
const BARS = [3, 1, 2, 1, 1, 2, 1, 1, 3, 2, 1, 1, 2, 2, 1, 3, 1, 1, 3, 2, 2, 1, 1, 1, 2, 2, 1, 1, 3, 1, 2, 2, 1, 1, 1, 2, 3, 1, 2, 1, 1, 1, 3, 2, 1, 2, 2, 1, 1, 1, 3];
const BARS_WIDE = BARS.reduce((sum, w) => sum + w, 0);
const BARS_PATH = BARS.reduce<{ x: number; d: string }>(
  ({ x, d }, w, i) => ({ x: x + w, d: i % 2 === 0 ? `${d}M${x} 0h${w}v10h-${w}z` : d }),
  { x: 0, d: "" },
).d;

/** The clip: a split ring and a sprung steel jaw. */
function Clip() {
  return (
    <svg className="ce-clip" viewBox="0 0 33 24" aria-hidden>
      <defs>
        <linearGradient id="ce-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b4b6bc" />
          <stop offset="0.12" stopColor="#8d9098" />
          <stop offset="0.8" stopColor="#7f828a" />
          <stop offset="1" stopColor="#64676e" />
        </linearGradient>
        <linearGradient id="ce-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c3c5ca" />
          <stop offset="0.45" stopColor="#7a7d85" />
          <stop offset="1" stopColor="#5b5e65" />
        </linearGradient>
      </defs>
      <circle cx="16.5" cy="7.4" r="5.9" fill="none" stroke="url(#ce-ring)" strokeWidth="2.3" />
      <rect x="0.4" y="10.6" width="32.2" height="13" rx="2" fill="url(#ce-steel)" />
      <rect x="1.4" y="11.6" width="30.2" height="0.6" rx="0.3" fill="#d6d8dc" opacity="0.8" />
      <rect x="1.4" y="21.4" width="30.2" height="0.5" rx="0.25" fill="#3f4147" opacity="0.5" />
    </svg>
  );
}

type BadgeProps = {
  still: boolean;
  /** The film's last frame, if that is what the card follows: the badge starts over the one lying in it. */
  from: Quad | null;
};

/** The badge itself, as the film prints it, with the company's own logo. */
export function CoopBadge({ still, from }: BadgeProps) {
  const flyRef = useRef<HTMLDivElement>(null);
  const hangRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const [fly, el, face] = [flyRef.current, hangRef.current, faceRef.current];
    if (!fly || !el || !face || still) return;
    if (!from) return hang(el);
    const flight = flyFrom(fly, face, from);
    const letGo = hang(el, LANDS_AT);
    return () => {
      flight.cancel();
      letGo();
    };
  }, [still, from]);

  return (
    <div className="ce-badge">
      <span className="ce-badge__strap" aria-hidden />
      <div ref={flyRef} className="ce-fly">
        <div ref={hangRef} className="ce-hang">
          <Clip />
          <div className="ce-lean">
            <div ref={faceRef} className="ce-id">
              <p className="ce-id__band">
                <span className="ce-id__slot" aria-hidden />
                Co-op
              </p>
              <span className="ce-id__la" aria-hidden>
                LA
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small brand mark at a fixed size */}
              <img className="ce-id__logo" src={LOGO.src} alt={COOP.company} width={LOGO.width} height={LOGO.height} draggable={false} />
              <p className="ce-id__role">{COOP.title}</p>
              <p className="ce-id__meta">
                {COOP.city}
                <br />
                {COOP.dates}
              </p>
              <svg className="ce-id__bars" viewBox={`0 0 ${BARS_WIDE} 10`} preserveAspectRatio="none" aria-hidden>
                <path d={BARS_PATH} />
              </svg>
              <span className="ce-id__sheen" aria-hidden />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

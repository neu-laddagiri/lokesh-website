"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import { COOP, longDate, shortDate } from "@/lib/coop";

/**
 * Where today sits against the co-op's dates (coop-data.json), as a small
 * figure: the co-op is the interval, today is the point. Before the start it
 * counts the days, during the co-op it names the week, and afterwards it is
 * just the dates. Days are counted on Boston's calendar, where the co-op is,
 * and only after mount, so the server and the browser never disagree.
 */

const BOSTON_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in Boston, as "2026-12-20". */
function bostonToday(): string {
  const parts = Object.fromEntries(BOSTON_DAY.formatToParts(new Date()).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Whole days since 1970 for an ISO date. */
function dayNumber(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

const START = dayNumber(COOP.startDate);
const END = dayNumber(COOP.endDate);

type Status = { kind: "before"; days: number } | { kind: "during"; week: number } | { kind: "after" };

function statusOn(today: number): Status {
  if (today < START) return { kind: "before", days: START - today };
  if (today <= END) return { kind: "during", week: Math.floor((today - START) / 7) + 1 };
  return { kind: "after" };
}

function headline(status: Status | null): string {
  if (!status || status.kind === "after") return COOP.dates;
  if (status.kind === "during") return `Week ${status.week} of the co-op`;
  return status.days === 1 ? "Starts tomorrow" : `Starts in ${status.days} days`;
}

/** A label pinned to a point on the axis: its start, middle, or end sits on the point. */
function pinned(percent: number, anchor: "start" | "middle" | "end"): CSSProperties {
  const shift = anchor === "start" ? "-6px" : anchor === "end" ? "calc(-100% + 6px)" : "-50%";
  return { left: `${percent}%`, transform: `translateX(${shift})` };
}

export function CoopCountdown() {
  const titleId = useId();
  const [todayIso, setTodayIso] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setTodayIso(bostonToday());
    tick();
    // The count changes at Boston's midnight; checking once a minute is plenty.
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayIso ? dayNumber(todayIso) : null;
  const status = today === null ? null : statusOn(today);

  // The axis runs from whichever comes first, today or the start, to whichever comes last.
  const from = today === null ? START : Math.min(today, START);
  const to = today === null ? END : Math.max(today, END);
  const at = (day: number) => ((day - from) / (to - from)) * 100;
  const start = at(START);
  const end = at(END);
  const now = today === null ? null : at(today);
  const nowAnchor = now === null ? "middle" : now < 10 ? "start" : now > 90 ? "end" : "middle";

  const label =
    todayIso === null || status === null
      ? `The co-op runs ${COOP.dates}.`
      : status.kind === "before"
        ? `Today, ${longDate(todayIso)}, is ${status.days} ${status.days === 1 ? "day" : "days"} before the co-op starts. It runs ${COOP.dates}.`
        : status.kind === "during"
          ? `Today, ${longDate(todayIso)}, is in week ${status.week} of the co-op, which runs ${COOP.dates}.`
          : `The co-op ran ${COOP.dates}. Today is ${longDate(todayIso)}.`;

  return (
    <section aria-labelledby={titleId} className="rounded-xl border border-rule bg-paper px-5 pt-4 pb-3.5 shadow-pop">
      <h3 id={titleId} className="text-[20px] leading-tight font-bold text-ink">
        {headline(status)}
      </h3>
      {/* The figure: labels stay 13 px at any panel width, so it is laid out in HTML, not a scaled SVG. */}
      <div role="img" aria-label={label} className="relative mx-2 mt-2 h-[60px] text-[13px] leading-none">
        {now !== null && (now < start || now > end) ? (
          <span
            aria-hidden
            className="absolute top-[30px] border-t-[1.5px] border-dashed border-rule-strong"
            style={{ left: `${Math.min(now, end)}%`, width: `${Math.abs(now < start ? start - now : now - end)}%` }}
          />
        ) : null}
        <span
          aria-hidden
          className="absolute top-[23px] h-[16px] border-x-[2.5px] border-estimate"
          style={{ left: `${start}%`, width: `${end - start}%` }}
        >
          <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-estimate" />
        </span>
        {now !== null ? (
          <>
            <span
              aria-hidden
              className="absolute top-[31px] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-paper bg-ink box-content"
              style={{ left: `${now}%` }}
            />
            <span aria-hidden className="absolute top-0 font-bold whitespace-nowrap text-ink" style={pinned(now, nowAnchor)}>
              Today
            </span>
          </>
        ) : null}
        <span
          aria-hidden
          className="absolute bottom-0 whitespace-nowrap text-graphite"
          style={pinned(start, now !== null && now < start ? "middle" : "start")}
        >
          {shortDate(COOP.startDate)}
        </span>
        <span
          aria-hidden
          className="absolute bottom-0 whitespace-nowrap text-graphite"
          style={pinned(end, now !== null && now > end ? "middle" : "end")}
        >
          {shortDate(COOP.endDate)}
        </span>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import { COOP, dayNumber, longDate, shortDate } from "@/lib/coop";

/**
 * Where today sits against the co-op's dates (coop-data.json), on a steel rule marked in weeks and months: the
 * co-op is the painted stretch, today is the pointer. Before the start it counts the days, during the co-op it
 * names the week, and afterwards it is just the dates. Days are counted on Boston's calendar, where the co-op is,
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

const START = dayNumber(COOP.startDate);
const END = dayNumber(COOP.endDate);
const DAY_MS = 86_400_000;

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

/** The first of every month inside the span, with its short name. */
function monthsIn(from: number, to: number) {
  const months: { day: number; name: string }[] = [];
  const first = new Date(from * DAY_MS);
  for (let m = 1; ; m++) {
    const at = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + m, 1));
    const day = at.getTime() / DAY_MS;
    if (day > to) return months;
    months.push({ day, name: at.toLocaleString("en-US", { month: "short", timeZone: "UTC" }) });
  }
}

/** One mark a week, counted from the first day of the co-op. */
function weeksIn(from: number, to: number) {
  const weeks: number[] = [];
  for (let day = START - Math.floor((START - from) / 7) * 7; day <= to; day += 7) weeks.push(day);
  return weeks;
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

  // The rule runs from whichever comes first, today or the start, to whichever comes last.
  const from = today === null ? START : Math.min(today, START);
  const to = today === null ? END : Math.max(today, END);
  const at = (day: number) => ((day - from) / (to - from)) * 100;
  const place = (day: number) => ({ "--at": `${at(day)}%` }) as CSSProperties;

  const label =
    todayIso === null || status === null
      ? `The co-op runs ${COOP.dates}.`
      : status.kind === "before"
        ? `Today, ${longDate(todayIso)}, is ${status.days} ${status.days === 1 ? "day" : "days"} before the co-op starts. It runs ${COOP.dates}.`
        : status.kind === "during"
          ? `Today, ${longDate(todayIso)}, is in week ${status.week} of the co-op, which runs ${COOP.dates}.`
          : `The co-op ran ${COOP.dates}. Today is ${longDate(todayIso)}.`;

  return (
    <section aria-labelledby={titleId} className="ce-count">
      <h3 id={titleId} className="ce-count__title">
        {headline(status)}
      </h3>
      <div role="img" aria-label={label} className="ce-count__figure">
        <div aria-hidden className="ce-rule">
          {weeksIn(from, to).map((day) => (
            <i key={day} className="ce-rule__week" style={place(day)} />
          ))}
          {monthsIn(from, to).map(({ day, name }) => (
            <i key={day} className="ce-rule__month" style={place(day)}>
              {name}
            </i>
          ))}
          <span className="ce-rule__span" style={{ left: `${at(START)}%`, width: `${at(END) - at(START)}%` }} />
          {today !== null ? <span className="ce-rule__today" style={place(today)} /> : null}
        </div>
        {today !== null ? (
          <span aria-hidden className="ce-count__label ce-count__label--today" data-side={at(today) > 80 ? "end" : undefined} style={place(today)}>
            Today
          </span>
        ) : null}
        <span aria-hidden className="ce-count__label" data-side={at(START) > 80 ? "end" : undefined} style={place(START)}>
          {shortDate(COOP.startDate)}
        </span>
        <span aria-hidden className="ce-count__label" data-side={at(END) > 20 ? "end" : undefined} style={place(END)}>
          {shortDate(COOP.endDate)}
        </span>
      </div>
    </section>
  );
}

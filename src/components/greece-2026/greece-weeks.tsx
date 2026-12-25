import type { CSSProperties } from "react";
import { greeceTimeline } from "@/lib/greece-2026";
import { TOTAL_FLIGHTS, greeceFlights } from "@/lib/greece-flights";
import { GreeceSectionHead } from "./section-label";
import { CalendarStamps, StopStamp } from "./stamps";
import { PIECES, PRINTED, PRINTS, WEEKDAYS, dayNumber, isClassDay, monthOf, noteSpot } from "./weeks-data";
import "./greece-weeks.css";

/** A flight's own time, so the calendar and the flight log can't disagree. */
function flightTime(ref: string) {
  const [id, end] = ref.split(":");
  const flight = greeceFlights.find((f) => f.id === id);
  return end === "arrival" ? flight?.arrival : flight?.departure;
}

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/**
 * The five weeks as the wall calendar they were: 35 days from a Saturday to a Friday, the school's dates printed on it,
 * the trips taped over them and a photo on the day it was taken. The calendar is a picture (aria-hidden); the stops
 * after it are the text, laid into its empty days on a wide screen and listed under it on a narrow one.
 *
 * Each week fills once as it comes in (data-mark, reveal-observer.tsx) and stays filled.
 */
export function GreeceWeeks() {
  return (
    <section id="timeline" className="wrap section-pad scroll-mt-24" aria-labelledby="timeline-title">
      <GreeceSectionHead
        id="timeline-title"
        title="How the five weeks ran"
        intro={<p>Class on weekdays, a flight out most weekends. Each photo sits on the day it was taken.</p>}
      />

      <div className="gw">
        <div className="gw-board">
          <div className="gw-sun" aria-hidden />
          <div className="gw-paper" aria-hidden />
          <div className="gw-top" aria-hidden>
            <div className="gw-head">
              <p className="gw-head__title">May 16 to June 19</p>
              <p className="gw-head__note">35 days, {TOTAL_FLIGHTS} flights</p>
              <CalendarStamps />
            </div>
            <div className="gw-names">
              {WEEKDAYS.map((name) => (
                <span key={name}>
                  {name.slice(0, 3)}
                  <i>{name.slice(3)}</i>
                </span>
              ))}
            </div>
          </div>

          <div className="gw-weeks" aria-hidden>
            {[0, 1, 2, 3, 4].map((week) => (
              <div key={week} className="gw-week" data-mark>
                {WEEKDAYS.map((_, col) => {
                  const day = week * 7 + col;
                  const month = monthOf(day);
                  return (
                    <div key={col} className="gw-day" data-weekend={col < 2 || undefined} data-class={isClassDay(day) || undefined} style={vars({ "--c": col + 1 })}>
                      <span className="gw-day__num">{dayNumber(day)}</span>
                      {month ? <span className="gw-day__month">{month}</span> : null}
                      {PRINTED[day] ? <span className="gw-day__text">{PRINTED[day]}</span> : null}
                    </div>
                  );
                })}

                {PRINTS.filter((p) => Math.floor(p.day / 7) === week).map((p, i) => (
                  <figure
                    key={p.src}
                    className="gw-print"
                    style={vars({ "--c": (p.day % 7) + 1, "--n": p.span ?? 1, "--tilt": `${p.tilt}deg`, "--at": p.at ?? "center", "--w": p.width, "--ar": p.ratio, "--i": i })}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- small static crops, already at their size */}
                    <img src={`/v5/greece/weeks/${p.src}.webp`} alt="" loading="lazy" decoding="async" />
                    <figcaption>{p.caption}</figcaption>
                  </figure>
                ))}

                {PIECES.filter((p) => p.week === week).map((p, i) => (
                  <div key={p.label + p.col} className="gw-tape" data-kind={p.kind} data-open={p.open} style={vars({ "--c": p.col, "--n": p.span, "--i": i })}>
                    {p.start ? <span className="gw-tape__time">{flightTime(p.start)}</span> : null}
                    <b className="gw-tape__label">{p.label}</b>
                    <b className="gw-tape__short">{p.short}</b>
                    {p.end ? <span className="gw-tape__time">{flightTime(p.end)}</span> : null}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <ol className="gw-notes">
            {greeceTimeline.map((item) => {
              const spot = noteSpot(item.id);
              return (
                <li
                  key={item.id}
                  className="gw-note"
                  data-mark
                  data-kind={spot.kind}
                  style={vars({ "--r": spot.week + 1, "--c": spot.col, "--n": spot.span })}
                >
                  <StopStamp stop={item.id} />
                  <p className="gw-note__date pnum">{item.date}</p>
                  <h3 className="gw-note__label">{item.label}</h3>
                  <p className="gw-note__text">{item.description}</p>
                </li>
              );
            })}
          </ol>
          <div className="gw-shade" aria-hidden />
          <div className="gw-branch" aria-hidden />
        </div>
      </div>
    </section>
  );
}

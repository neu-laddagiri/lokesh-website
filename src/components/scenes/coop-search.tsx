"use client";

import { useEffect, useRef } from "react";
import { VeriskLogoPlate } from "@/components/coop/verisk-logo";
import { CARD_STATS, DOTS, TIMELINE } from "@/lib/coop";
import data from "@/lib/coop-data.json";
import "./coop-search.css";

/*
 * The fall 2026 co-op search, from coop-data.json (through coop.ts where it
 * already derives a value). Only totals exist: no per-application dates,
 * statuses, or companies, and no cross-tab between the interview invites and
 * the outcomes. So the figure shows four disjoint outcome groups that sum to
 * the total, the invites as a separate row, and the Verisk track. The squares
 * start in a shuffled grid that means nothing, then sort into their groups.
 */

const { search } = data;
const TOTAL = DOTS.total;

const OUTCOMES = [
  { kind: "rejected", count: search.rejected, label: "rejected" },
  { kind: "withdrawn", count: search.withdrawn, label: "withdrawn" },
  { kind: "pending", count: search.stillPendingWhenAccepted, label: "still pending when I said yes" },
  { kind: "yes", count: search.accepted, label: "yes" },
] as const;

const DAYS_TO_OFFER = CARD_STATS.find((stat) => stat.label === "days from application to offer")?.value;
const [busiestMonth, busiestCount] = Object.entries(search.applicationsByMonth).reduce((best, entry) =>
  entry[1] > best[1] ? entry : best,
);
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const busiestName = MONTH_NAMES[Number(busiestMonth.split("-")[1]) - 1];

/** Short labels for the five dated steps in coop-data.json, in order. The full ones are read aloud. */
const SHORT_STEPS = ["Applied", "Invited to a video interview", "Panel of eight", "Offer, same afternoon", "Accepted"];

const rowsLabel = `${TOTAL} co-op applications by where each stood when I said yes: ${OUTCOMES.map(
  (o) => `${o.count} ${o.kind === "yes" ? "yes, from Verisk" : o.label}`,
).join(", ")}.`;

/** Small seeded generator, so the shuffle is the same on every visit. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * Puts every square at its start: a slot in one shuffled grid laid over the
 * squares' column. Offsets come from layout positions (offsetLeft and
 * offsetTop ignore transforms), so this can run again just before playing.
 */
function placeStart(figure: HTMLElement) {
  const squares = Array.from(figure.querySelectorAll<HTMLElement>(".cps-sq"));
  const rows = figure.querySelector<HTMLElement>(".cps-rows");
  if (squares.length < 2 || !rows) return;
  const x0 = squares[0].offsetLeft;
  const y0 = squares[0].offsetTop;
  const pitch = Math.max(1, squares[1].offsetLeft - x0);
  const columns = Math.max(1, Math.floor((rows.clientWidth - x0 + pitch - squares[0].offsetWidth) / pitch));
  const random = seeded(20261104);
  const slots = shuffled(squares.length, random);
  squares.forEach((square, i) => {
    const slot = slots[i];
    const dx = x0 + (slot % columns) * pitch - square.offsetLeft;
    const dy = y0 + Math.floor(slot / columns) * pitch - square.offsetTop;
    square.style.setProperty("--dx", `${dx}px`);
    square.style.setProperty("--dy", `${dy}px`);
    square.style.setProperty("--pop", `${Math.round(random() * 520)}ms`);
    square.style.setProperty("--sort", `${Math.round(720 + (i / squares.length) * 320)}ms`);
  });
}

export function CoopSearch() {
  const ref = useRef<HTMLElement>(null);

  // Plays once, the first time the figure is half on screen. Reduced motion,
  // or a figure already on screen at load, keeps the final (server) state.
  useEffect(() => {
    const figure = ref.current;
    if (!figure) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = figure.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;

    placeStart(figure);
    figure.setAttribute("data-cps", "armed");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        placeStart(figure);
        figure.setAttribute("data-cps", "play");
      },
      { threshold: 0.5 },
    );
    io.observe(figure);
    return () => {
      io.disconnect();
      if (figure.getAttribute("data-cps") === "armed") figure.removeAttribute("data-cps");
    };
  }, []);

  return (
    <figure ref={ref} className="cps" aria-labelledby="cps-title">
      <p id="cps-title" className="cps-title">
        {TOTAL} applications, one yes
      </p>
      <div className="cps-body">
        <div>
          <div className="cps-rows" role="img" aria-label={rowsLabel}>
            {OUTCOMES.map((outcome) => (
              <div key={outcome.kind} className="cps-row" data-kind={outcome.kind}>
                <p className="cps-label">
                  <span className="cps-n pnum">{outcome.count}</span> {outcome.label}
                </p>
                <div className="cps-squares">
                  {Array.from({ length: outcome.count }, (_, i) => (
                    <span key={i} className="cps-sq">
                      <span className="cps-sq__in" />
                    </span>
                  ))}
                  {outcome.kind === "yes" ? <VeriskLogoPlate height={22} className="cps-logo" /> : null}
                </div>
              </div>
            ))}
          </div>
          <div className="cps-invites">
            <span className="cps-rings" aria-hidden="true">
              {Array.from({ length: search.interviewInvites }, (_, i) => (
                <span key={i} className="cps-ring" style={{ "--i": i } as React.CSSProperties} />
              ))}
            </span>
            <p className="cps-invites__text">
              {search.interviewInvites} of the {TOTAL} led to an interview invite
            </p>
          </div>
        </div>

        <div className="cps-track">
          <p className="cps-track__title">
            Verisk{DAYS_TO_OFFER ? `: ${DAYS_TO_OFFER} days from application to offer` : ""}
          </p>
          <ol className="cps-steps">
            {TIMELINE.map((step, i) => (
              <li
                key={`${step.iso}-${step.label}`}
                className="cps-step"
                data-last={i === TIMELINE.length - 1 ? "" : undefined}
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="cps-step__date pnum">{step.date}</span>
                <span className="cps-step__label" aria-hidden={SHORT_STEPS[i] ? true : undefined}>
                  {SHORT_STEPS[i] ?? step.label}
                </span>
                {SHORT_STEPS[i] ? <span className="sr-only">{step.label}</span> : null}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <figcaption className="cps-caption">
        Each square is one co-op application from fall 2026, sorted by where it stood when I said yes.{" "}
        {busiestCount} of the {TOTAL} went out in {busiestName}.
      </figcaption>
    </figure>
  );
}

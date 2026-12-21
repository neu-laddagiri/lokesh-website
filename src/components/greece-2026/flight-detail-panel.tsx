"use client";

import {
  categoryLabel,
  formatTime12h,
  greeceAirports,
  sortFlightsByOrder,
  type GreeceFlight,
} from "@/lib/greece-flights";
import { motion, useReducedMotion } from "framer-motion";
import { useMounted } from "@/lib/use-mounted";
import { GREECE_EASE } from "./motion-presets";
import { sentenceCase } from "./text";

/** A solid panel over the map: no glass, no glow. */
const PANEL = "rounded-xl border border-rule bg-paper-2 shadow-pop";

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d={direction === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-start gap-3 border-b border-rule py-2.5 last:border-0">
      <dt className="text-[13px] leading-5 text-graphite">{label}</dt>
      <dd className="pnum text-right text-[14px] leading-5 font-medium text-ink">{value}</dd>
    </div>
  );
}

export function FlightDetailPanel({
  flight,
  flights,
  onNavigate,
  onClose,
  compact = false,
}: {
  flight: GreeceFlight | null;
  flights: GreeceFlight[];
  onNavigate: (id: string) => void;
  /** Only needed for the compact drawer variant. */
  onClose?: () => void;
  compact?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  /** The server HTML shows the panel; only later changes of flight slide in. */
  const mounted = useMounted();
  const sorted = sortFlightsByOrder(flights);
  const index = flight ? sorted.findIndex((item) => item.id === flight.id) : -1;
  const previous = index > 0 ? sorted[index - 1] : null;
  const next = index >= 0 && index < sorted.length - 1 ? sorted[index + 1] : null;

  if (!flight) {
    return (
      <div className={`${PANEL} flex h-full min-h-72 items-center justify-center p-8 text-center`}>
        <p className="text-[15px] text-graphite">Choose a route to see its details.</p>
      </div>
    );
  }

  const from = greeceAirports[flight.from];
  const to = greeceAirports[flight.to];
  const arrivalSuffix = flight.arrivalDayOffset ? ` +${flight.arrivalDayOffset} day` : "";

  return (
    <motion.article
      key={flight.id}
      initial={mounted && !reduceMotion ? { opacity: 0, x: 12 } : false}
      animate={{ opacity: 1, x: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, x: 8 }}
      transition={{ duration: reduceMotion ? 0 : 0.28, ease: GREECE_EASE }}
      className={`${PANEL} flex h-full max-h-full min-h-0 flex-col overflow-hidden`}
    >
      <div className="flex min-h-14 items-center justify-between border-b border-rule px-3">
        <button
          type="button"
          disabled={!previous}
          onClick={() => previous && onNavigate(previous.id)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-graphite transition-colors hover:bg-paper-3 hover:text-ink disabled:opacity-30"
          aria-label="Previous flight"
        >
          <ChevronIcon direction="left" />
        </button>
        <div className="text-center">
          <p className="pnum text-[13px] font-bold text-ink">
            Flight {index + 1} of {sorted.length}
          </p>
          <p className="pnum mt-0.5 text-[12px] text-graphite">Journey #{flight.order}</p>
        </div>
        <button
          type="button"
          disabled={!next}
          onClick={() => next && onNavigate(next.id)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-graphite transition-colors hover:bg-paper-3 hover:text-ink disabled:opacity-30"
          aria-label="Next flight"
        >
          <ChevronIcon direction="right" />
        </button>
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto px-5 py-5"
        role="region"
        aria-label={`Details for ${flight.from} to ${flight.to}, ${flight.dateDisplay}`}
        tabIndex={0}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={compact ? "flight-detail-dialog-title" : undefined}
              className="text-[1.65rem] font-bold tracking-[-0.03em] text-ink"
            >
              {flight.from} <span className="text-graphite">→</span> {flight.to}
            </h2>
            <p className="mt-1 text-[14px] text-graphite">
              {from.city} to {to.city}
            </p>
          </div>
          <span className="mt-1.5 inline-flex shrink-0 items-center text-[13px] text-graphite">
            {sentenceCase(categoryLabel(flight.category))}
          </span>
        </div>

        <dl className="mt-5">
          <DetailRow label="Date" value={flight.dateDisplay} />
          <DetailRow label="Departure" value={`${formatTime12h(flight.departure)}, ${flight.from}`} />
          <DetailRow
            label="Arrival"
            value={`${formatTime12h(flight.arrival)}${arrivalSuffix}, ${flight.to}`}
          />
          <DetailRow label="Duration" value={flight.duration} />
          <DetailRow label="Airline" value={flight.airline} />
          <DetailRow label="Flight no." value={flight.flightNumber} />
          {flight.seat && <DetailRow label="Seat" value={flight.seat} />}
        </dl>

        {flight.notes && (
          <p className="mt-4 border-t border-rule pt-3 text-[13px] leading-5 text-graphite">
            {flight.notes}
          </p>
        )}

      </div>

      {compact && (
        <div className="border-t border-rule p-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-lg border border-rule bg-paper px-4 text-[14px] font-medium text-ink transition-colors hover:border-rule-strong"
          >
            Close details
          </button>
        </div>
      )}
    </motion.article>
  );
}

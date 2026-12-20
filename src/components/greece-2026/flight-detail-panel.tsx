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
const PANEL =
  "rounded-xl border border-white/[0.14] bg-[#0a0d13] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)]";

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
    <div className="grid grid-cols-[88px_1fr] items-start gap-3 border-b border-white/[0.07] py-2.5 last:border-0">
      <dt className="text-[13px] leading-5 text-white/65">{label}</dt>
      <dd className="pnum text-right text-[14px] leading-5 font-medium text-white">{value}</dd>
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
        <p className="text-[15px] text-white/70">Choose a route to see its details.</p>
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
      <div className="flex min-h-14 items-center justify-between border-b border-white/[0.08] px-3">
        <button
          type="button"
          disabled={!previous}
          onClick={() => previous && onNavigate(previous.id)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-white disabled:opacity-30"
          aria-label="Previous flight"
        >
          <ChevronIcon direction="left" />
        </button>
        <div className="text-center">
          <p className="pnum text-[13px] font-bold text-white/85">
            Flight {index + 1} of {sorted.length}
          </p>
          <p className="pnum mt-0.5 text-[12px] text-white/60">Journey #{flight.order}</p>
        </div>
        <button
          type="button"
          disabled={!next}
          onClick={() => next && onNavigate(next.id)}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-white disabled:opacity-30"
          aria-label="Next flight"
        >
          <ChevronIcon direction="right" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={compact ? "flight-detail-dialog-title" : undefined}
              className="text-[1.65rem] font-bold tracking-[-0.03em] text-white"
            >
              {flight.from} <span style={{ color: flight.arcColor }}>→</span> {flight.to}
            </h2>
            <p className="mt-1 text-[14px] text-white/70">
              {from.city} to {to.city}
            </p>
          </div>
          <span
            className="mt-1.5 inline-flex shrink-0 items-center gap-1.5 text-[13px] text-white/75"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: flight.arcColor }} aria-hidden />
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
          <p className="mt-4 border-t border-white/[0.1] pt-3 text-[13px] leading-5 text-white/70">
            {flight.notes}
          </p>
        )}

      </div>

      {compact && (
        <div className="border-t border-white/[0.08] p-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-lg border border-white/[0.16] bg-white/[0.06] px-4 text-[14px] font-medium text-white transition-colors hover:bg-white/[0.12] focus-visible:outline-white"
          >
            Close details
          </button>
        </div>
      )}
    </motion.article>
  );
}

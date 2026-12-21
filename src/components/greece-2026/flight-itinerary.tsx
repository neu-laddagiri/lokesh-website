"use client";

import {
  categoryLabel,
  computeTotalJourneyTime,
  formatTime12h,
  greeceAirports,
  sortFlightsByOrder,
  type GreeceFlight,
} from "@/lib/greece-flights";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { sentenceCase } from "./text";

function PlaneIcon({ className }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
    </svg>
  );
}

function ArrowIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      width="17"
      height="17"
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

function FlightCard({
  flight,
  selected,
  previewed,
  onSelect,
  onPreviewStart,
  onPreviewEnd,
  buttonRef,
}: {
  flight: GreeceFlight;
  selected: boolean;
  previewed: boolean;
  onSelect: () => void;
  onPreviewStart: () => void;
  onPreviewEnd: () => void;
  buttonRef: (node: HTMLButtonElement | null) => void;
}) {
  const from = greeceAirports[flight.from];
  const to = greeceAirports[flight.to];
  const emphasized = selected || previewed;
  const arrivalSuffix = flight.arrivalDayOffset ? ` +${flight.arrivalDayOffset}` : "";

  return (
    <button
      ref={buttonRef}
      type="button"
      data-flight-id={flight.id}
      onClick={onSelect}
      onPointerEnter={onPreviewStart}
      onPointerLeave={onPreviewEnd}
      onFocus={onPreviewStart}
      onBlur={onPreviewEnd}
      aria-pressed={selected}
      aria-label={`${flight.from} to ${flight.to}, ${flight.airline} ${flight.flightNumber}, ${flight.dateDisplay}`}
      className={`w-[82vw] max-w-[320px] shrink-0 snap-start rounded-xl border bg-paper-2 p-4 text-left transition-[border-color,box-shadow] duration-200 sm:w-[300px] xl:w-[286px] ${
        emphasized
          ? "border-ink shadow-[inset_0_0_0_1px_var(--ink)]"
          : "border-rule hover:border-rule-strong"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold ${
              selected ? "bg-estimate text-on-estimate" : "bg-paper-3 text-ink"
            }`}
          >
            {flight.order}
          </span>
          <div>
            <p className="pnum text-[13px] font-bold text-ink">{flight.dateDisplay}</p>
            <p className="mt-0.5 text-[12px] text-graphite">{sentenceCase(categoryLabel(flight.category))}</p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[1.3rem] font-bold tracking-[-0.03em] text-ink">
        {flight.from} <span className="text-graphite">→</span> {flight.to}
      </p>
      <p className="mt-0.5 text-[13px] text-graphite">
        {from.city} to {to.city}
      </p>
      <p className="mt-1 text-[13px] text-graphite">
        {flight.airline}, {flight.flightNumber}
      </p>

      <div className="mt-4 flex items-start gap-2">
        <div className="min-w-[58px] text-left">
          <p className="pnum text-[14px] font-bold text-ink">{formatTime12h(flight.departure)}</p>
          <p className="mt-0.5 text-[12px] text-graphite">{flight.from}</p>
        </div>
        <div className="relative mt-2 flex flex-1 flex-col items-center px-1">
          <div className="h-px w-full border-t border-dashed border-rule-strong" />
          <PlaneIcon className="absolute -top-[7px] text-graphite" />
          <p className="pnum mt-2 text-[12px] font-medium text-graphite">{flight.duration}</p>
        </div>
        <div className="min-w-[58px] text-right">
          <p className="pnum text-[14px] font-bold text-ink">
            {formatTime12h(flight.arrival)}
            {arrivalSuffix && <span className="ml-1 text-[12px] font-medium text-graphite">{arrivalSuffix}</span>}
          </p>
          <p className="mt-0.5 text-[12px] text-graphite">{flight.to}</p>
        </div>
      </div>
    </button>
  );
}

export function FlightItinerary({
  flights,
  selectedId,
  previewId,
  onSelect,
  onPreviewStart,
  onPreviewEnd,
  className = "",
}: {
  flights: GreeceFlight[];
  selectedId: string | null;
  previewId: string | null;
  onSelect: (id: string) => void;
  onPreviewStart: (id: string) => void;
  onPreviewEnd: (id: string) => void;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const sorted = sortFlightsByOrder(flights);
  const totalTime = computeTotalJourneyTime(sorted);

  useEffect(() => {
    if (!selectedId) return;
    const scroller = scrollerRef.current;
    const card = cardRefs.current.get(selectedId);
    if (!scroller || !card) return;
    scroller.scrollTo({
      left: card.offsetLeft - (scroller.clientWidth - card.clientWidth) / 2,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [reduceMotion, selectedId]);

  const scroll = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({
      left: direction * Math.min(scrollerRef.current.clientWidth * 0.82, 640),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  return (
    <section
      className={`flex h-full flex-col ${className}`}
      aria-labelledby="flight-itinerary-heading"
    >
      <div className="wrap flex items-center justify-between gap-4 pt-4">
        <div>
          <h2 id="flight-itinerary-heading" className="text-[15px] font-bold text-ink">
            Route itinerary
          </h2>
          <p className="pnum mt-0.5 text-[13px] text-graphite">
            {sorted.length} flight{sorted.length === 1 ? "" : "s"}, {totalTime} in the air
          </p>
        </div>
        <div className="flex items-center gap-1" aria-label="Scroll flight itinerary">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="press flex h-11 w-11 items-center justify-center rounded-lg border border-rule bg-[var(--gr-bg)] text-graphite transition-colors hover:border-rule-strong hover:text-ink"
            aria-label="Earlier flights"
          >
            <ArrowIcon direction="left" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="press flex h-11 w-11 items-center justify-center rounded-lg border border-rule bg-[var(--gr-bg)] text-graphite transition-colors hover:border-rule-strong hover:text-ink"
            aria-label="Later flights"
          >
            <ArrowIcon direction="right" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="gr-rail hide-scrollbar mt-3 flex flex-1 snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:gap-4"
      >
        {sorted.map((flight) => (
          <FlightCard
            key={flight.id}
            flight={flight}
            selected={selectedId === flight.id}
            previewed={previewId === flight.id}
            onSelect={() => onSelect(flight.id)}
            onPreviewStart={() => onPreviewStart(flight.id)}
            onPreviewEnd={() => onPreviewEnd(flight.id)}
            buttonRef={(node) => {
              if (node) cardRefs.current.set(flight.id, node);
              else cardRefs.current.delete(flight.id);
            }}
          />
        ))}
      </div>
    </section>
  );
}

"use client";

import { useCallback, useMemo, useState } from "react";
import {
  TOTAL_FLIGHTS,
  categoryLabel,
  computeTotalJourneyTime,
  filterFlights,
  greeceFlightFilters,
  greeceFlights,
  type FlightFilterId,
} from "@/lib/greece-flights";
import { greeceHero, greeceStats } from "@/lib/greece-2026";
import { FlightDetailPanel } from "./flight-detail-panel";
import { FlightItinerary } from "./flight-itinerary";
import { FlightMap } from "./flight-map";
import { sentenceCase } from "./text";

/** The site header is sticky and 64 px tall, so the hero fills what is left of the screen. */
const HEADER_H = 64;
/** The filter row plus the itinerary rail, measured from the hero bottom. */
const RAIL_H = 392;
/** The title, subtitle, and facts row, measured from the hero top. */
const TITLE_H = 236;
/**
 * The desktop panel's right edge sits on the content column (.wrap, 1104 px
 * of content), so the route keeps clear of the panel plus a 16 px gap.
 */
const PANEL_W = 300;
const PANEL_RIGHT = "max(48px, calc((100% - 1104px) / 2))";

const stat = (label: string) => greeceStats.find((s) => s.label === label)?.value;
const WEEKS = stat("Weeks abroad");
const COURSES = stat("Courses");
const GPA = stat("GPA abroad");

export function GreeceRouteHero() {
  const [filter, setFilter] = useState<FlightFilterId>("all");
  const [selectedId, setSelectedId] = useState<string | null>(
    greeceFlights[0]?.id ?? null,
  );
  const [previewId, setPreviewId] = useState<string | null>(null);

  const filteredFlights = useMemo(
    () => filterFlights(greeceFlights, filter),
    [filter],
  );
  const selectedFlight = useMemo(
    () => filteredFlights.find((flight) => flight.id === selectedId) ?? null,
    [filteredFlights, selectedId],
  );
  const previewFlight = useMemo(
    () => filteredFlights.find((flight) => flight.id === previewId) ?? null,
    [filteredFlights, previewId],
  );
  const activeId = previewFlight?.id ?? selectedFlight?.id ?? null;
  const totalJourneyTime = useMemo(
    () => computeTotalJourneyTime(greeceFlights),
    [],
  );

  /**
   * The title sits over the top of the map and the rail over the bottom, so the
   * route is fitted into the band between them rather than the whole viewport.
   */
  const insets = useMemo(() => ({ top: TITLE_H, bottom: RAIL_H, left: 40, right: PANEL_W + 168 + 16 }), []);

  const handleFilter = (next: FlightFilterId) => {
    const nextFlights = filterFlights(greeceFlights, next);
    setFilter(next);
    setPreviewId(null);
    setSelectedId((current) =>
      nextFlights.some((flight) => flight.id === current)
        ? current
        : (nextFlights[0]?.id ?? null),
    );
  };

  const handleSelect = useCallback((id: string) => {
    setSelectedId(id);
    setPreviewId(null);
  }, []);
  const handlePreviewStart = useCallback((id: string) => setPreviewId(id), []);
  const handlePreviewEnd = useCallback(
    (id: string) =>
      setPreviewId((current) => (current === id ? null : current)),
    [],
  );

  return (
    <section
      id="route"
      aria-labelledby="greece-title"
      className="gr-hero relative w-full overflow-hidden"
      style={{ "--gr-header-h": `${HEADER_H}px` } as React.CSSProperties}
    >
      <div className="absolute inset-0">
        <FlightMap
          flights={filteredFlights}
          filter={filter}
          selectedFlight={selectedFlight}
          previewFlight={previewFlight}
          activeId={activeId}
          onSelect={handleSelect}
          onPreviewStart={handlePreviewStart}
          onPreviewEnd={handlePreviewEnd}
          insets={insets}
        />
      </div>

      {/* Legibility scrims only: no panels floating over the middle. */}
      <div className="gr-scrim gr-scrim--top pointer-events-none absolute inset-x-0 top-0 z-10 h-[44%]" aria-hidden />
      <div className="gr-scrim gr-scrim--bottom pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[52%]" aria-hidden />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 pt-8 lg:pt-11">
        <div className="wrap">
          <h1
            id="greece-title"
            className="text-[clamp(2.5rem,1rem+5vw,4.75rem)] leading-[0.98] font-bold tracking-[-0.035em] text-ink"
          >
            {greeceHero.title}
          </h1>
          <p className="mt-3 max-w-xl font-serif text-[clamp(1.1rem,1rem+0.6vw,1.375rem)] leading-[1.4] text-ink-2">
            {greeceHero.subtitle}
          </p>

          <ul className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[14px] text-graphite">
            <li className="font-bold text-ink">{sentenceCase(greeceHero.eyebrow)}</li>
            <li>
              <span className="pnum font-bold text-ink">{WEEKS}</span> weeks
            </li>
            <li>
              <span className="pnum font-bold text-ink">{COURSES}</span> courses,{" "}
              <span className="pnum font-bold text-ink">{GPA}</span>
            </li>
            <li>
              <span className="pnum font-bold text-ink">{TOTAL_FLIGHTS}</span> flights
            </li>
            <li>
              <span className="pnum font-bold text-ink">{totalJourneyTime}</span> in the air
            </li>
          </ul>
        </div>
      </header>

      {/* Desktop detail panel, in the dead space right of the route and above the rail. */}
      <div
        className="pointer-events-none absolute top-8 z-20 hidden flex-col justify-center lg:flex"
        style={{ bottom: RAIL_H + 8, right: PANEL_RIGHT, width: PANEL_W }}
      >
        <div className="pointer-events-auto flex max-h-full min-h-0 flex-col">
          <FlightDetailPanel
            flight={selectedFlight}
            flights={filteredFlights}
            onNavigate={handleSelect}
          />
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 pb-5">
        <div className="wrap">
          <div
            className="hide-scrollbar mb-3 flex gap-2 overflow-x-auto pb-0.5"
            role="group"
            aria-label="Filter routes"
          >
            {greeceFlightFilters.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleFilter(item.id)}
                  aria-pressed={active}
                  className={`press flex min-h-11 shrink-0 items-center rounded-lg border px-3.5 text-[14px] font-medium transition-colors duration-150 ${
                    active
                      ? "border-ink bg-ink text-paper"
                      : "border-rule bg-[var(--gr-bg)] text-graphite hover:border-rule-strong hover:text-ink"
                  }`}
                >
                  {sentenceCase(item.id === "all" ? item.label : categoryLabel(item.id))}
                </button>
              );
            })}
          </div>
        </div>

        <FlightItinerary
          flights={filteredFlights}
          selectedId={selectedId}
          previewId={previewId}
          onSelect={handleSelect}
          onPreviewStart={handlePreviewStart}
          onPreviewEnd={handlePreviewEnd}
        />
      </div>
    </section>
  );
}

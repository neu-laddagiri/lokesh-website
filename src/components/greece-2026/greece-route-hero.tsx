"use client";

import { useCallback, useMemo, useState } from "react";
import {
  CATEGORY_COLORS,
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
import { GreekFlag } from "./greek-flag";
import { sentenceCase } from "./text";

/** The site header is sticky and 64 px tall, so the hero fills what is left of the screen. */
const HEADER_H = 64;
/** The filter row plus the itinerary rail, measured from the hero bottom. */
const RAIL_H = 392;
/** The flag, title, subtitle, and facts row, measured from the hero top. */
const TITLE_H = 268;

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
  const insets = useMemo(() => ({ top: TITLE_H, bottom: RAIL_H, left: 40, right: 356 }), []);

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
      className="gr-hero relative w-full overflow-hidden bg-[#02040a]"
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
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[44%] bg-gradient-to-b from-[#02040a] via-[#02040a]/70 to-transparent"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[52%] bg-gradient-to-t from-[#02040a] via-[#02040a]/78 to-transparent"
        aria-hidden
      />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 pt-8 lg:pt-11">
        <div className="wrap">
          <GreekFlag className="h-[20px] w-[30px] rounded-[2px] ring-1 ring-white/20" />
          <h1
            id="greece-title"
            className="mt-4 text-[clamp(2.5rem,1rem+5vw,4.75rem)] leading-[0.98] font-bold tracking-[-0.035em] text-white"
          >
            {greeceHero.title}
          </h1>
          <p className="mt-3 max-w-xl font-serif text-[clamp(1.1rem,1rem+0.6vw,1.375rem)] leading-[1.4] text-white/80">
            {greeceHero.subtitle}
          </p>

          <ul className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[14px] text-white/70">
            <li className="font-bold text-white">{sentenceCase(greeceHero.eyebrow)}</li>
            <li>
              <span className="pnum font-bold text-white">{WEEKS}</span> weeks
            </li>
            <li>
              <span className="pnum font-bold text-white">{COURSES}</span> courses,{" "}
              <span className="pnum font-bold text-white">{GPA}</span>
            </li>
            <li>
              <span className="pnum font-bold text-white">{TOTAL_FLIGHTS}</span> flights
            </li>
            <li>
              <span className="pnum font-bold text-white">{totalJourneyTime}</span> in the air
            </li>
          </ul>
        </div>
      </header>

      {/* Desktop detail panel, in the dead space right of the route and above the rail. */}
      <div
        className="pointer-events-none absolute top-8 right-6 z-20 hidden w-[300px] flex-col justify-center lg:flex xl:right-10"
        style={{ bottom: RAIL_H + 8 }}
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
              const color =
                item.id === "all"
                  ? null
                  : CATEGORY_COLORS[item.id as keyof typeof CATEGORY_COLORS]
                      .stroke;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleFilter(item.id)}
                  aria-pressed={active}
                  className={`press flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-white ${
                    active
                      ? "border-white bg-white text-[#02040a]"
                      : "border-white/[0.16] bg-[#02040a]/70 text-white/75 hover:border-white/35 hover:text-white"
                  }`}
                >
                  {color && (
                    <span
                      className="h-1.5 w-4 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden
                    />
                  )}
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

import { greeceAirports, greeceFlights, type FlightCategory, type GreeceFlight } from "@/lib/greece-flights";
import { NEXT_DAY, PLANE, type FlapCell, type FlapLayout, type Glyph } from "./flap-board";

/*
 * The ten flights, set for the split-flap board: which column shows what, for a wide board, a middle one and a
 * phone's, where every flight takes two lines.
 */

export const FLIGHTS: readonly GreeceFlight[] = [...greeceFlights].sort((a, b) => a.order - b.order);

export type TripId = "all" | FlightCategory;

/** The trips the flights belong to, each with its flap's colour (the site's four). */
export const TRIPS: readonly { id: TripId; label: string; color: string; ink: string; count: number }[] = [
  { id: "all", label: "All", color: "#f4f0e6", ink: "#131313", count: FLIGHTS.length },
  ...(
    [
      { id: "main", label: "Boston", color: "#ffd21f", ink: "#131313" },
      { id: "santorini", label: "Santorini", color: "#2f6fe4", ink: "#ffffff" },
      { id: "crete", label: "Crete", color: "#1f9d6b", ink: "#131313" },
      { id: "rome", label: "Rome", color: "#dc2b25", ink: "#ffffff" },
    ] as const
  ).map((t) => ({ ...t, count: FLIGHTS.filter((f) => f.category === t.id).length })),
];
export const CHIPS = TRIPS.filter((t) => t.id !== "all").map((t) => t.color);

export const flightsOf = (trip: TripId) => (trip === "all" ? FLIGHTS : FLIGHTS.filter((f) => f.category === trip));

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return { month: MONTHS[m - 1], d };
};
/** "May 16" */
export const dayText = (iso: string) => `${day(iso).month} ${day(iso).d}`;
export const airText = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
};
export const cityOf = (code: GreeceFlight["from"]) => greeceAirports[code].city;

/** What the flights on the board come to, in a sentence. */
export function summary(trip: TripId): string {
  const list = flightsOf(trip);
  const first = list[0].dateIso;
  const last = list[list.length - 1].dateIso;
  const when = first === last ? dayText(first) : `${dayText(first)} to ${dayText(last)}`;
  const air = airText(list.reduce((sum, f) => sum + f.durationMinutes, 0));
  const what = trip === "all" ? `${list.length} flights` : trip === "main" ? `${list.length} flights between Boston and Athens, by way of Dublin` : `${list.length} flights, Athens to ${cityOf(list[0].to)} and back`;
  return `${what}, ${when}, ${first.slice(0, 4)}, with ${air} in the air. Times are local.`;
}

/* ---------------------------------------------------------------- columns */

type Column = { label: string; n: number; text: (f: GreeceFlight) => readonly Glyph[] };

const left = (t: string, n: number): Glyph[] => [...t.toUpperCase().padEnd(n)].slice(0, n);
const right = (t: string, n: number): Glyph[] => [...t.toUpperCase().padStart(n)].slice(-n);

const CHIP: Column = { label: "", n: 1, text: (f) => [`chip:${TRIPS.find((t) => t.id === f.category)?.color}`] };
const DATE: Column = {
  label: "Date",
  n: 6,
  text: (f) => left(`${day(f.dateIso).month.slice(0, 3)} ${String(day(f.dateIso).d).padStart(2)}`, 6),
};
const DEPARTS: Column = { label: "Departs", n: 5, text: (f) => left(f.departure, 5) };
const FROM: Column = { label: "From", n: 9, text: (f) => left(cityOf(f.from), 9) };
const TO_PLANE: Column = { label: "", n: 1, text: () => [PLANE] };
const TO: Column = { label: "To", n: 9, text: (f) => left(cityOf(f.to), 9) };
const FLIGHT: Column = { label: "Flight", n: 7, text: (f) => left(f.flightNumber, 7) };
const LANDS: Column = { label: "Lands", n: 6, text: (f) => [...left(f.arrival, 5), f.arrivalDayOffset ? NEXT_DAY : " "] };
const AIR: Column = { label: "In the air", n: 6, text: (f) => right(airText(f.durationMinutes), 6) };

export type BoardMode = "wide" | "middle" | "small";
/** Lines of a flight, the gap before each column but the first, and the rows' pitch, all in cell widths. */
type Plan = { lines: readonly (readonly { col: Column; gap: number }[])[]; head: number; pitch: number; between: number };

const cols = (gap: number, ...list: readonly (Column | [number, Column])[]) => list.map((c, i) => (Array.isArray(c) ? { col: c[1], gap: c[0] } : { col: c, gap: i ? gap : 0 }));

const PLANS: Record<BoardMode, Plan> = {
  wide: { lines: [cols(1.1, CHIP, DATE, DEPARTS, FROM, [0.45, TO_PLANE], [0.45, TO], FLIGHT, LANDS, AIR)], head: 1.35, pitch: 1.7, between: 0 },
  middle: { lines: [cols(0.85, CHIP, DATE, DEPARTS, FROM, [0.4, TO_PLANE], [0.4, TO], FLIGHT)], head: 1.35, pitch: 1.7, between: 0 },
  small: { lines: [cols(0.6, CHIP, DATE, DEPARTS, FLIGHT), cols(0.9, FROM, TO_PLANE, TO)], head: 0, pitch: 1.62, between: 0.62 },
};

/** The board's proportions for each mode, for the stylesheet (flight-board.css has the same numbers) and the drawing. */
export function layoutOf(mode: BoardMode): FlapLayout {
  const plan = PLANS[mode];
  const cells: FlapCell[] = [];
  const labels: { x: number; text: string }[] = [];
  let w = 0;
  FLIGHTS.forEach((_, row) => {
    plan.lines.forEach((line, l) => {
      let x = 0;
      let col = 0;
      const y = plan.head + (row * plan.lines.length + l) * plan.pitch + row * plan.between;
      for (const { col: c, gap } of line) {
        x += gap;
        if (row === 0 && plan.head && c.label) labels.push({ x, text: c.label });
        for (let i = 0; i < c.n; i++) cells.push({ x: x + i, y, row: row * plan.lines.length + l, col: col++ });
        x += c.n;
      }
      w = Math.max(w, x);
    });
  });
  const lines = FLIGHTS.length * plan.lines.length;
  // The last flap ends a little before the next cell would start.
  return { cells, labels, w: w - 0.1, h: plan.head + lines * plan.pitch + (FLIGHTS.length - 1) * plan.between - (plan.pitch - 1.46) };
}

/** The letters for every cell with these flights at the top and nothing under them. */
export function lettersOf(mode: BoardMode, flights: readonly GreeceFlight[]): Glyph[] {
  const out: Glyph[] = [];
  FLIGHTS.forEach((_, row) => {
    for (const line of PLANS[mode].lines) {
      for (const { col } of line) out.push(...(flights[row] ? col.text(flights[row]) : Array<Glyph>(col.n).fill(" ")));
    }
  });
  return out;
}

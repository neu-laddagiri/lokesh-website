/**
 * Every fact "Off the field" shows, read from the site's data files so the
 * chapter can never say something the rest of the site does not:
 * - Refereeing and coaching: `experience` in src/lib/site-facts.ts.
 * - Tennis: the resume's only line about it, "Tennis (Four-Year Varsity)",
 *   which v3 also used (src/components/scenes/off-the-field.tsx). No years,
 *   records, or counts exist, so none are shown.
 * - Greece: src/lib/greece-2026.ts and src/lib/greece-flights.ts. Grades are
 *   never shown, so greeceHero.description and the GPA stat are not used.
 * - The DS 3000 link: REFEREE in src/lib/lab/findings.ts.
 */

import { experience, type ExperienceEntry } from "@/lib/site-facts";
import { greeceAcademicsMeta, greeceStats, greeceTimeline } from "@/lib/greece-2026";
import {
  TOTAL_FLIGHTS,
  computeTotalJourneyTime,
  formatTime12h,
  greeceAirports,
  greeceFlights,
  type GreeceFlight,
} from "@/lib/greece-flights";
import { REFEREE } from "@/lib/lab/findings";

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Off the field: missing ${what} in the data files`);
  return value;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "Sep 2019 to May 2025" to its parts. */
function period(job: ExperienceEntry) {
  const m = job.period.match(/^(\w{3}) (\d{4}) to (\w{3}) (\d{4})$/);
  if (!m) throw new Error(`Off the field: unexpected period "${job.period}"`);
  const from = MONTHS.indexOf(m[1]);
  const to = MONTHS.indexOf(m[3]);
  return {
    short: job.period,
    long: `${MONTHS_LONG[from]} ${m[2]} to ${MONTHS_LONG[to]} ${m[4]}`,
    upper: job.period.toUpperCase(),
  };
}

export const referee = must(
  experience.find((job) => job.org === "U.S. Soccer Federation"),
  "the refereeing entry",
);
export const refereePeriod = period(referee);

export const coach = must(
  experience.find((job) => job.org === "Milford Biddy Basketball"),
  "the coaching entry",
);
export const coachPeriod = period(coach);

/** The resume's line, the only tennis fact on the site. */
export const TENNIS = "Four-year varsity";

/** The DS 3000 study, for the "later I tested it" link. */
export const DS3000 = { href: REFEREE.course, label: "tested whether Premier League referees favor the home team" };

/* ---------- Greece ---------- */

const stat = (label: string) => must(greeceStats.find((s) => s.label === label)?.value, `the "${label}" stat`);

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const inWords = (value: string) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : value;
};

export const weeks = stat("Weeks abroad");
export const weeksWord = inWords(weeks);
export const coursesAbroad = stat("Courses");
export const coursesWord = inWords(coursesAbroad);
export const flightsTotal = TOTAL_FLIGHTS;
export const flightsWord = inWords(String(TOTAL_FLIGHTS));
export const airportsTotal = Object.keys(greeceAirports).length;
export const inTheAir = computeTotalJourneyTime(greeceFlights);
export const campus = greeceAcademicsMeta.campus;
/** "Summer I 2026, May 16 to June 19" to "May 16 to June 19, 2026". */
export const termDates = (() => {
  const m = greeceAcademicsMeta.term.match(/(\d{4}), (.+)$/);
  return m ? `${m[2]}, ${m[1]}` : greeceAcademicsMeta.term;
})();

const timeline = (id: string) =>
  must(
    greeceTimeline.find((t) => t.id === id),
    `the "${id}" milestone`,
  );
export const sideTrips = {
  santorini: timeline("santorini").date,
  crete: timeline("crete").date,
  rome: timeline("rome").date,
};

const hm = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
};

export type LogRow = {
  n: number;
  /** "May 16" */
  day: string;
  from: string;
  to: string;
  fromCity: string;
  toCity: string;
  number: string;
  airline: string;
  departs: string;
  air: string;
  flight: GreeceFlight;
};

/** The ten flights in order, as the log prints them. */
export const LOG: readonly LogRow[] = [...greeceFlights]
  .sort((a, b) => a.order - b.order)
  .map((f) => ({
    n: f.order,
    day: f.dateDisplay.replace(/, \d{4}$/, ""),
    from: f.from,
    to: f.to,
    fromCity: greeceAirports[f.from].city,
    toCity: greeceAirports[f.to].city,
    number: f.flightNumber,
    airline: f.airline,
    departs: formatTime12h(f.departure),
    air: hm(f.durationMinutes),
    flight: f,
  }));

export const pad2 = (n: number) => String(n).padStart(2, "0");

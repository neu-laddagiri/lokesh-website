import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { greatCircle, type LngLat } from "@/lib/geo";
import { GREECE_GALLERY_DIR, galleryEntries, greeceAcademicsMeta, greeceStats } from "@/lib/greece-2026";
import {
  TOTAL_FLIGHTS,
  computeTotalJourneyTime,
  formatTime12h,
  greeceAirports,
  greeceFlights,
  type AirportCode,
  type GreeceFlight,
} from "@/lib/greece-flights";
import { REFEREE } from "@/lib/lab/findings";
import { experience, type ExperienceEntry } from "@/lib/site-facts";
import { RefereeCard } from "./off-the-field-card";
import { LAND_DOTS, ROUTE_MAP } from "./off-the-field-land";
import { OffTheFieldScene } from "./off-the-field-motion";
import "./off-the-field.css";

/*
 * Every fact here comes from the data files:
 * - Refereeing and coaching: `experience` in src/lib/site-facts.ts.
 * - Tennis: the resume's only line about it, "Tennis (Four-Year Varsity)"
 *   (public/documents/lokesh-addagiri-resume.pdf). No years, records, or
 *   counts exist, so none are shown.
 * - Greece: src/lib/greece-2026.ts and src/lib/greece-flights.ts.
 */

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Off the field: missing ${what} in the data files`);
  return value;
}

const referee = must(
  experience.find((job) => job.org === "U.S. Soccer Federation"),
  "the refereeing entry",
);
const coach = must(
  experience.find((job) => job.org === "Milford Biddy Basketball"),
  "the coaching entry",
);
const TENNIS = "Four-year varsity";

/*
 * A tennis court as a broadcast camera sees it, drawn once on a 260 by 120
 * grid: near baseline at the bottom, far baseline at the top. The ball is
 * struck from behind the near baseline, clears the net, and lands deep.
 */
const NEAR = { y: 110, l: 22, r: 238 } as const;
const FAR = { y: 22, l: 78, r: 182 } as const;
/** A point across the court (u: 0 left to 1 right) at a depth (v: 0 near to 1 far). */
function court(u: number, v: number): [number, number] {
  const y = NEAR.y + (FAR.y - NEAR.y) * v;
  const l = NEAR.l + (FAR.l - NEAR.l) * v;
  const r = NEAR.r + (FAR.r - NEAR.r) * v;
  return [l + (r - l) * u, y];
}
/** Depth on screen is not linear: the far half looks shorter. */
const depth = (d: number) => (d * 1.45) / (1 + 0.45 * d);
const line = (a: [number, number], b: [number, number]) =>
  `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
const SINGLES = 0.125;
const SERVICE = 0.27;
const NET_V = depth(0.5);
const COURT_LINES = [
  `M${NEAR.l} ${NEAR.y}H${NEAR.r}L${FAR.r} ${FAR.y}H${FAR.l}Z`,
  line(court(SINGLES, 0), court(SINGLES, 1)),
  line(court(1 - SINGLES, 0), court(1 - SINGLES, 1)),
  line(court(SINGLES, depth(0.5 - SERVICE)), court(1 - SINGLES, depth(0.5 - SERVICE))),
  line(court(SINGLES, depth(0.5 + SERVICE)), court(1 - SINGLES, depth(0.5 + SERVICE))),
  line(court(0.5, depth(0.5 - SERVICE)), court(0.5, depth(0.5 + SERVICE))),
].join("");
const [netL, netY] = court(-0.03, NET_V);
const [netR] = court(1.03, NET_V);
const NET_H = 15;
const NET_BAND = `M${netL.toFixed(1)} ${netY.toFixed(1)}V${(netY - NET_H).toFixed(1)}H${netR.toFixed(1)}V${netY.toFixed(1)}Z`;
const NET_TOP = `M${netL.toFixed(1)} ${netY.toFixed(1)}V${(netY - NET_H).toFixed(1)}H${netR.toFixed(1)}V${netY.toFixed(1)}`;
const BALL_LANDS = court(0.62, depth(0.9)).map((n) => Math.round(n)) as [number, number];
const BALL_PATH = `M112 104Q138-28 ${BALL_LANDS[0]} ${BALL_LANDS[1]}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Nov 2024 to Feb 2025" to one label per month, with the year on the ends. */
function seasonMonths(job: ExperienceEntry): string[] {
  const match = job.period.match(/^(\w{3}) (\d{4}) to (\w{3}) (\d{4})$/);
  if (!match) return [job.period];
  const start = Number(match[2]) * 12 + MONTHS.indexOf(match[1]);
  const end = Number(match[4]) * 12 + MONTHS.indexOf(match[3]);
  const labels: string[] = [];
  for (let m = start; m <= end; m++) {
    const name = MONTHS[m % 12];
    labels.push(m === start || m === end ? `${name} ${Math.floor(m / 12)}` : name);
  }
  return labels;
}

/* ------------------------------------------------------------ the route */

const at = (code: AirportCode): LngLat => [greeceAirports[code].lng, greeceAirports[code].lat];

/** Equirectangular, true to scale along 45 degrees north (see off-the-field-land.ts). */
function project([lng, lat]: LngLat): [number, number] {
  return [(lng - ROUTE_MAP.lngMin) * ROUTE_MAP.kx, (ROUTE_MAP.latMax - lat) * ROUTE_MAP.ky];
}

function lengthOf(points: readonly [number, number][]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return total;
}

const minutesOfDay = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const dayNumber = (iso: string) => {
  const [y, mo, d] = iso.split("-").map(Number);
  return Date.UTC(y, mo - 1, d) / 86_400_000;
};
const hm = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
};
/** "May 16, 2026" to "May 16". */
const dayOnly = (flight: GreeceFlight) => flight.dateDisplay.replace(/, \d{4}$/, "");

/** The way there: Boston to Dublin, then on to Athens the next morning. */
const outbound = must(
  greeceFlights.find((f) => f.from === "BOS"),
  "the flight out of Boston",
);
const onward = must(
  greeceFlights.find((f) => f.from === outbound.to && f.order === outbound.order + 1),
  "the connecting flight",
);
const homebound = greeceFlights.filter((f) => f.to === "BOS");

/** Both times are local to the connecting airport, so the difference is the layover. */
const layover =
  (dayNumber(onward.dateIso) - dayNumber(outbound.arrivalDateIso)) * 1440 +
  minutesOfDay(onward.departure) -
  minutesOfDay(outbound.arrival);
const elapsed = outbound.durationMinutes + layover + onward.durationMinutes;
const inTheAir = outbound.durationMinutes + onward.durationMinutes;

const legOne = greatCircle(at(outbound.from), at(outbound.to), 56).map(project);
const legTwo = greatCircle(at(onward.from), at(onward.to), 28).map(project);
const routePoints = [...legOne, ...legTwo.slice(1)];
const routeD = routePoints
  .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
  .join("");
const connectShare = lengthOf(legOne) / (lengthOf(legOne) + lengthOf(legTwo));

/*
 * The plane keeps the itinerary's clock: the scroll range stands for the
 * whole trip, so it covers the first flight, holds in Dublin for the
 * layover, then covers the second. linear() maps clock progress to distance.
 */
const pct = (minutes: number) => ((minutes / elapsed) * 100).toFixed(2);
const landedAt = pct(outbound.durationMinutes);
const leftAgainAt = pct(outbound.durationMinutes + layover);
const routeEase = `linear(0, ${connectShare.toFixed(4)} ${landedAt}%, ${connectShare.toFixed(4)} ${leftAgainAt}%, 1)`;
const airShare = (outbound.durationMinutes / inTheAir).toFixed(4);
const airEase = `linear(0, ${airShare} ${landedAt}%, ${airShare} ${leftAgainAt}%, 1)`;

const [endX, endY] = routePoints[routePoints.length - 1];
const [preX, preY] = routePoints[routePoints.length - 2];
const endAngle = (Math.atan2(endY - preY, endX - preX) * 180) / Math.PI;

const W = Math.round(ROUTE_MAP.width);
const H = Math.round(ROUTE_MAP.height);
const pos = (code: AirportCode) => {
  const [x, y] = project(at(code));
  return { x, y, left: `${((x / W) * 100).toFixed(2)}%`, top: `${((y / H) * 100).toFixed(2)}%` };
};

const STOPS = [
  {
    code: outbound.from,
    city: greeceAirports[outbound.from].city,
    meta: `Left ${dayOnly(outbound)}, ${formatTime12h(outbound.departure)}`,
    place: "start",
  },
  {
    code: outbound.to,
    city: greeceAirports[outbound.to].city,
    meta: `${hm(layover)} layover`,
    place: "above",
  },
  {
    code: onward.to,
    city: greeceAirports[onward.to].city,
    meta: `Landed ${dayOnly(onward)}, ${formatTime12h(onward.arrival)}`,
    place: "end",
  },
] as const;

/** Material Design's "flight" glyph (Apache 2.0), nose up in a 24 unit box. */
const PLANE =
  "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z";

const mapLabel =
  `Map of the trip out: ${STOPS[0].city} to ${STOPS[1].city}, ${hm(outbound.durationMinutes)}; ` +
  `a ${hm(layover)} layover; then ${STOPS[1].city} to ${STOPS[2].city}, ${hm(onward.durationMinutes)}. ` +
  `${hm(inTheAir)} in the air.`;

/* ----------------------------------------------------------- the photos */

/** Back to front: two from the islands, the Parthenon on top. */
const STACK = ["santorini-caldera-sunset", "santorini-oia-night", "athens-acropolis-parthenon"] as const;
const EXTENSIONS = [".webp", ".jpg", ".jpeg", ".png", ".avif"];

/** The gallery's own rule: a photo shows only if its file exists, whatever the extension. */
function photoSrc(slug: string): string | null {
  for (const ext of EXTENSIONS) {
    if (fs.existsSync(path.join(process.cwd(), "public", GREECE_GALLERY_DIR, `${slug}${ext}`))) {
      return `${GREECE_GALLERY_DIR}/${slug}${ext}`;
    }
  }
  return null;
}

const stackPhotos = STACK.flatMap((slug) => {
  const entry = galleryEntries.find((e) => e.slug === slug);
  const src = photoSrc(slug);
  return entry && src ? [{ slug, src }] : [];
});

const weeks = greeceStats.find((s) => s.label === "Weeks abroad")?.value;
const airportCount = Object.keys(greeceAirports).length;
const lastHome = homebound[homebound.length - 1];

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const inWords = (value: string | undefined) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : value;
};

/* ------------------------------------------------------------- the scene */

export function OffTheField() {
  const months = seasonMonths(coach);

  return (
    <OffTheFieldScene>
      <div className="oft-top">
        <div className="oft-ref">
          <RefereeCard
            label="Show the back of the yellow card"
            back={
              <div className="oft-back">
                <div>
                  <h3 className="oft-back__title">USSF certified soccer referee</h3>
                  <p className="oft-back__org">
                    {referee.org}, {referee.location}
                  </p>
                </div>
                <div className="oft-back__stats">
                  <p className="oft-back__big">Six years</p>
                  <p className="oft-back__sub pnum">{referee.period}</p>
                  <p className="oft-back__mid">Several hundred matches</p>
                  <p className="oft-back__sub">usually as the only official on the field</p>
                </div>
                <p className="oft-back__note">{referee.points[1]}</p>
              </div>
            }
          />
          <p className="oft-ref__hint">Turn the card over for the record.</p>
        </div>

        <div className="oft-side">
          <p className="oft-lede">
            I refereed for six years before I{" "}
            <Link href={REFEREE.course} transitionTypes={["nav-forward"]}>
              tested whether Premier League referees favor the home team
            </Link>
            .
          </p>

          <div className="oft-entries">
            <section className="oft-entry oft-tennis" data-oft-scene="" aria-labelledby="oft-tennis-title">
              <h3 id="oft-tennis-title" className="oft-entry__title">
                Tennis
              </h3>
              <p className="oft-entry__text">{TENNIS}.</p>
              <svg
                className="oft-court"
                viewBox="0 0 260 120"
                aria-hidden="true"
                style={{ "--oft-ball-path": `path("${BALL_PATH}")` } as React.CSSProperties}
              >
                <defs>
                  <pattern id="oft-net-mesh" width="3.5" height="3.5" patternUnits="userSpaceOnUse">
                    <path className="oft-court__mesh" d="M0 0L3.5 3.5M3.5 0L0 3.5" />
                  </pattern>
                </defs>
                <path className="oft-court__lines" d={COURT_LINES} />
                <ellipse className="oft-court__mark" cx={BALL_LANDS[0]} cy={BALL_LANDS[1] + 2} rx="4.5" ry="1.3" />
                <path className="oft-court__net-band" d={NET_BAND} fill="url(#oft-net-mesh)" />
                <path className="oft-court__net" d={NET_TOP} />
                <path className="oft-court__trail" d={BALL_PATH} />
                <g className="oft-ball" transform={`translate(${BALL_LANDS[0]} ${BALL_LANDS[1]}) scale(0.62)`}>
                  <circle className="oft-ball__body" r="6" />
                  <path className="oft-ball__seam" d="M-4.2-4.2a6 6 0 0 1 0 8.4M4.2-4.2a6 6 0 0 0 0 8.4" />
                </g>
              </svg>
            </section>

            <section className="oft-entry oft-coach" data-oft-scene="" aria-labelledby="oft-coach-title">
              <h3 id="oft-coach-title" className="oft-entry__title">
                Youth basketball coach
              </h3>
              <p className="oft-entry__text">
                {coach.org}: a 7th and 8th grade team of roughly twelve, through one full season.
              </p>
              <div className="oft-season" role="img" aria-label={`One season, ${coach.period}`}>
                <div className="oft-season__bar">
                  <span className="oft-season__fill" />
                  {months.slice(1).map((m, i) => (
                    <span
                      key={m}
                      className="oft-season__tick"
                      style={{ left: `${(((i + 1) / months.length) * 100).toFixed(3)}%` }}
                    />
                  ))}
                </div>
                <div className="oft-season__months" aria-hidden="true">
                  {months.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      <article className="oft-greece" aria-labelledby="oft-greece-title">
        <div className="oft-greece__head">
          <h3 id="oft-greece-title" className="oft-greece__title">
            Greece 2026: {inWords(weeks)} weeks in Athens
          </h3>
          <p className="oft-greece__lede">
            Northeastern{"\u2019"}s summer program at {greeceAcademicsMeta.campus}, from {dayOnly(outbound)} to{" "}
            {lastHome ? lastHome.dateDisplay : onward.dateDisplay}, with trips to Santorini and Crete and one
            same-day run to Rome.
          </p>
          <ul className="oft-stats">
            <li>
              <span className="oft-stats__n pnum">{TOTAL_FLIGHTS}</span> flights
            </li>
            <li>
              <span className="oft-stats__n pnum">{airportCount}</span> airports
            </li>
            <li>
              <span className="oft-stats__n pnum">{computeTotalJourneyTime(greeceFlights)}</span> in the air
            </li>
          </ul>
          <Link href="/greece-2026" transitionTypes={["nav-forward"]} className="oft-cta">
            See the flight map and all {galleryEntries.length} photos
          </Link>
        </div>

        <figure className="oft-route" data-oft-route="">
          <p className="oft-route__title">
            The way there: {STOPS[0].city} to {STOPS[2].city} through {STOPS[1].city}
          </p>
          <div
            className="oft-map"
            style={
              {
                aspectRatio: `${W} / ${H}`,
                "--oft-route-path": `path("${routeD}")`,
                "--oft-route-ease": routeEase,
                "--oft-air-ease": airEase,
                "--oft-air-total": inTheAir,
              } as React.CSSProperties
            }
          >
            <svg className="oft-map__svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={mapLabel}>
              <defs>
                {(["x", "y"] as const).map((axis) => (
                  <linearGradient key={axis} id={`oft-fade-${axis}`} x1="0" y1="0" x2={axis === "x" ? 1 : 0} y2={axis === "y" ? 1 : 0}>
                    <stop offset="0" stopColor="#fff" stopOpacity="0" />
                    <stop offset={axis === "x" ? 0.05 : 0.1} stopColor="#fff" />
                    <stop offset={axis === "x" ? 0.95 : 0.9} stopColor="#fff" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                ))}
                {(["x", "y"] as const).map((axis) => (
                  <mask key={axis} id={`oft-land-${axis}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                    <rect width={W} height={H} fill={`url(#oft-fade-${axis})`} />
                  </mask>
                ))}
              </defs>
              {/* Land fades out at the edges so the crop does not cut rows of dots short. */}
              <g mask="url(#oft-land-y)">
                <path className="oft-map__land" d={LAND_DOTS} mask="url(#oft-land-x)" />
              </g>
              <path className="oft-map__ahead" d={routeD} />
              <path className="oft-map__flown" d={routeD} pathLength={1} />
              {STOPS.map((stop) => {
                const p = pos(stop.code);
                return <circle key={stop.code} className="oft-map__stop" cx={p.x} cy={p.y} r={4.5} />;
              })}
              <g
                className="oft-plane"
                transform={`translate(${endX.toFixed(1)} ${endY.toFixed(1)}) rotate(${endAngle.toFixed(1)})`}
              >
                <path className="oft-plane__glyph" d={PLANE} />
              </g>
            </svg>
            {STOPS.map((stop) => {
              const p = pos(stop.code);
              return (
                <p
                  key={stop.code}
                  className="oft-stop"
                  data-place={stop.place}
                  style={{ left: p.left, top: p.top }}
                  aria-hidden="true"
                >
                  <span className="oft-stop__city">{stop.city}</span>
                  <span className="oft-stop__meta pnum">{stop.meta}</span>
                </p>
              );
            })}
            <p className="oft-clock" aria-hidden="true">
              <span className="oft-clock__label">In the air</span>
              <span className="oft-clock__value pnum">
                <span className="oft-clock__static">{hm(inTheAir)}</span>
              </span>
            </p>
          </div>
          <figcaption className="oft-route__caption">
            Two {outbound.airline} flights: {hm(outbound.durationMinutes)} to {STOPS[1].city}, a {hm(layover)}{" "}
            layover, then {hm(onward.durationMinutes)} to {STOPS[2].city}, {hm(inTheAir)} in the air. The line
            draws at the pace of the real itinerary, stop included.
            {lastHome ? ` Home the same way on ${dayOnly(lastHome)}.` : null}
          </figcaption>
        </figure>

        {stackPhotos.length > 0 ? (
          <Link
            href="/greece-2026"
            transitionTypes={["nav-forward"]}
            className="oft-stack"
            aria-hidden="true"
            tabIndex={-1}
          >
            {stackPhotos.map((photo, i) => (
              <span key={photo.slug} className="oft-photo" style={{ "--i": i } as React.CSSProperties}>
                <Image
                  src={photo.src}
                  alt=""
                  width={788}
                  height={1400}
                  sizes="(max-width: 767px) 120px, 150px"
                  className="oft-photo__img"
                />
              </span>
            ))}
          </Link>
        ) : null}
      </article>
    </OffTheFieldScene>
  );
}

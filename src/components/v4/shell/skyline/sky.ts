/*
 * What stands in the sky over Boston at a given moment: the sun, the moon and the bright stars. Short formulas from the
 * Astronomical Almanac, good to a fraction of a degree, which is less than a pixel here.
 */

const BOSTON = { lat: 42.3555, lon: -71.0605 };
const R = Math.PI / 180;
const sin = (d: number) => Math.sin(d * R);
const cos = (d: number) => Math.cos(d * R);
const turn = (y: number, x: number) => Math.atan2(y, x) / R;

/** Days since noon on 1 January 2000 (UTC). */
const daysAt = (time: number) => time / 86_400_000 - 10957.5;

/** Where something in the sky is: degrees above the horizon, and degrees round it from north by east. */
export type Spot = { up: number; round: number };
/** The same thing's place among the stars, in degrees. */
type Fixed = { ra: number; dec: number };

/** The place among the stars of a point at ecliptic longitude `l` and latitude `b`. */
function fixed(l: number, b: number, days: number): Fixed {
  const tilt = 23.439 - 0.00000036 * days;
  return {
    ra: turn(sin(l) * cos(tilt) - (sin(b) / cos(b)) * sin(tilt), cos(l)),
    dec: Math.asin(sin(b) * cos(tilt) + cos(b) * sin(tilt) * sin(l)) / R,
  };
}

/** How far a place among the stars has turned past south, in degrees. */
const past = (at: Fixed, days: number) => 280.46062 + 360.98564737 * days + BOSTON.lon - at.ra;

/** Where that is over Boston. */
export function spot(at: Fixed, days: number): Spot {
  const h = past(at, days);
  const up = Math.asin(sin(BOSTON.lat) * sin(at.dec) + cos(BOSTON.lat) * cos(at.dec) * cos(h)) / R;
  const round = turn(sin(h), cos(h) * sin(BOSTON.lat) - (sin(at.dec) / cos(at.dec)) * cos(BOSTON.lat)) + 180;
  return { up, round: ((round % 360) + 360) % 360 };
}

function sunAmongStars(days: number) {
  const g = 357.529 + 0.98560028 * days;
  const l = 280.459 + 0.98564736 * days + 1.915 * sin(g) + 0.02 * sin(2 * g);
  return { l, g, ...fixed(l, 0, days) };
}

/** The sun, the hours from midnight by it, and the moon with how much is lit and which way that side points (degrees from up, to the left). */
export function skyAt(time: number) {
  const days = daysAt(time);
  const sun = sunAmongStars(days);
  const m = 134.963 + 13.064993 * days;
  const f = 93.272 + 13.22935 * days;
  const d = 297.85 + 12.190749 * days;
  const l = 218.316 + 13.176396 * days + 6.289 * sin(m) + 1.274 * sin(2 * d - m) + 0.658 * sin(2 * d) + 0.214 * sin(2 * m) - 0.186 * sin(sun.g) - 0.114 * sin(2 * f);
  const b = 5.128 * sin(f) + 0.281 * sin(m + f) + 0.278 * sin(m - f) + 0.173 * sin(2 * d - f);
  const moon = fixed(l, b, days);
  const at = spot(moon, days);
  const apart = sun.ra - moon.ra;
  const limb = turn(cos(sun.dec) * sin(apart), sin(sun.dec) * cos(moon.dec) - cos(sun.dec) * sin(moon.dec) * cos(apart));
  const h = past(moon, days);
  const lean = turn(sin(h), (sin(BOSTON.lat) / cos(BOSTON.lat)) * cos(moon.dec) - sin(moon.dec) * cos(h));
  return {
    days,
    sun: spot(sun, days),
    hour: turn(-sin(past(sun, days)), -cos(past(sun, days))) / 15,
    moon: {
      // It is near enough that standing in Boston instead of at the earth's middle lowers it by up to a degree.
      up: at.up - 0.95 * cos(at.up),
      round: at.round,
      lit: (1 - cos(b) * cos(l - sun.l)) / 2,
      side: limb - lean,
    },
  };
}

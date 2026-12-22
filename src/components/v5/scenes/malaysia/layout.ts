import { SERIES, YEARS } from "@/lib/v5/malaysia";
import M from "./model.json";

/*
 * The Malaysia poster as a model, in centimetres on the desk (Y up, the front is +Z). A birch-ply plinth carries a
 * steel rail, the zero line, from 2000 to 2026, a year every 2.2 cm. On the rail stand two plates a year: gross
 * national saving behind (laser-cut ply) and investment in front (white), both 6 mm a percentage point of GDP. A yellow
 * sleeve covers the saving that investment leaves over: the current account surplus, lent abroad. The government's
 * budget balance hangs under the rail in graphite. A plotter on a sloped ledge in front draws real GDP per capita on a
 * paper tape. Tracing-paper bands stand behind 2009 and 2020. Every height comes from src/lib/v5/malaysia.ts.
 *
 * The sizes live in model.json, which the Blender script (tools/blender/v5/build_malaysia.py) reads too.
 */

export const N = YEARS.length;
export const PITCH = M.pitch;
export const PCT = M.cmPerPct;
export const yearX = (i: number) => (i - (N - 1) / 2) * PITCH;

export const PLINTH = M.plinth;
export const RAIL = M.rail;
/** Where positive values start (the rail's top) and negative ones hang from (its underside). */
export const ZERO = RAIL.bottom + RAIL.t;
export const PLATE = { ...M.plate, sz: RAIL.z - M.plate.gap, iz: RAIL.z + M.plate.gap };
export const SLEEVE = M.sleeve;
export const TAB = M.tab;
export const BAND = { ...M.band, y: PLINTH.t };
export const END = M.end;
export const LEDGE = M.ledge;
export const TAPE = M.tape;
export const ROD = M.rod;
export const ARM = M.arm;

/** Heights on the model, cm. */
export const savingH = (i: number) => SERIES.saving[i] * PCT;
export const investH = (i: number) => SERIES.investment[i] * PCT;
export const gapH = (i: number) => Math.max(0, SERIES.saving[i] - SERIES.investment[i]) * PCT;
export const deficitH = (i: number) => Math.max(0, -SERIES.government[i]) * PCT;

/* ---------------------------------------------------------------- the ledge and its tape */

const rise = LEDGE.hBack - LEDGE.hFront;
const run = LEDGE.zFront - LEDGE.zBack;
/** The ledge's slope, radians. */
export const SLOPE = Math.atan2(rise, run);
/** Up the slope (toward the back) and out of it (the tape's normal). */
export const UP_SLOPE = [0, Math.sin(SLOPE), -Math.cos(SLOPE)] as const;
export const NORMAL = [0, Math.cos(SLOPE), Math.sin(SLOPE)] as const;

/** A point on the tape's printed face: x across, s up the slope from the ledge's front edge (cm). */
export function tapePoint(x: number, s: number, lift = 0): [number, number, number] {
  const y = PLINTH.t + LEDGE.hFront + s * UP_SLOPE[1] + (TAPE.t + lift) * NORMAL[1];
  const z = LEDGE.zFront + s * UP_SLOPE[2] + (TAPE.t + lift) * NORMAL[2];
  return [x, y, z];
}

export const TAPE_W = TAPE.x1 - TAPE.x0;
export const TAPE_H = TAPE.s1 - TAPE.s0;

/** GDP per capita (PPP dollars) to a distance up the tape from its front edge (cm), on the printed scale. */
export const gdpV = (gdp: number) => M.gdp.vLo + ((gdp - M.gdp.lo) / (M.gdp.hi - M.gdp.lo)) * (M.gdp.vHi - M.gdp.vLo);
export const GDP_SCALE = M.gdp;

/** GDP per capita at a fractional year index, straight between the yearly readings (as the poster's chart draws it). */
export function gdpAt(f: number) {
  const k = Math.min(N - 1, Math.max(0, f));
  const i = Math.min(N - 2, Math.floor(k));
  const a = SERIES.gdp[i];
  const b = SERIES.gdp[i + 1];
  return a + (b - a) * (k - i);
}

/** Where the pen's tip is when it has drawn up to fractional year index f. */
export function penPoint(f: number) {
  const x = yearX(Math.min(N - 1, Math.max(0, f)));
  return tapePoint(x, TAPE.s0 + gdpV(gdpAt(f)));
}

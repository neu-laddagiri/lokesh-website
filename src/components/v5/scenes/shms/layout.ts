import { SHMS, SHMS_PHASES, SHMS_RISKS, SHMS_TOTAL, INSTALLS } from "@/lib/v5/shms";
import M from "./model.json";

/*
 * The SHMS model's layout, in desk centimetres (x right, z toward the viewer, y up). Dimensions shared with the Blender
 * parts come from model.json; everything placed by data (task blocks, ticks, the string, pins) is laid out here from
 * the schedule in src/lib/v5/shms.ts. Positions on the board are board-local (the board's centre at its origin, its
 * face at y = BOARD.h); positions on the plan are plan-local. No three.js here: the stage reads this too.
 */

/* ---------------------------------------------------------------- working days */

const DAY_MS = 86_400_000;
const START = Date.parse(`${SHMS_TOTAL.start}T00:00:00Z`);

/** Whole weeks and the weekday (0 = the start's weekday, a Monday) of a date. */
function weekOf(iso: string) {
  const d = Math.round((Date.parse(`${iso}T00:00:00Z`) - START) / DAY_MS);
  const w = Math.floor(d / 7);
  return [w, d - w * 7] as const;
}

/**
 * Working days before a date (its index if it is one). The schedule's calendar is Monday to Friday with no holidays:
 * June 1, 2026 is a Monday, and 195 working days to February 28, 2027 are exactly 39 weeks.
 */
export function before(iso: string) {
  const [w, dow] = weekOf(iso);
  return w * 5 + Math.min(dow, 5);
}

/** Working days up to and including a date. */
export function through(iso: string) {
  const [w, dow] = weekOf(iso);
  return w * 5 + Math.min(dow + 1, 5);
}

/** The date (ISO) of working day `i` (0-based). */
export function dateOf(i: number) {
  const w = Math.floor(i / 5);
  return new Date(START + (w * 7 + (i - w * 5)) * DAY_MS).toISOString().slice(0, 10);
}

export const TOTAL_DAYS = SHMS_TOTAL.workingDays;

/** The phases' colours: one violet ramp (MG 4057's course colour), light to dark through the plan. */
export const PHASE_COLORS = ["#a88ae9", "#8b63de", "#7044cc", "#5530a6", "#3b1f78"] as const;
/** The critical path's red, as the schedule draws it. */
export const CRITICAL_RED = "#c81d17";

/** The five phases, as working-day spans [s, e). */
export const PHASES = SHMS_PHASES.map((p, k) => ({
  k,
  name: p.name,
  days: p.days,
  s: before(p.start),
  e: through(p.end),
  end: p.end,
  milestone: SHMS.milestones[k],
}));

export type Bar = { id: number; name: string; k: number; row: number; s: number; e: number; days: number; critical: boolean };

/** The 43 work tasks, one row each in the schedule's order, as working-day spans [s, e). */
export const BARS: readonly Bar[] = SHMS_PHASES.flatMap((p, k) => p.tasks.map((t) => ({ k, t }))).map(({ k, t }, row) => ({
  id: t.id,
  name: t.name,
  k,
  row,
  s: before(t.start),
  e: through(t.end),
  days: t.days,
  critical: t.critical,
}));

export const CRITICAL = BARS.filter((b) => b.critical);

/** The install blocks as working-day spans, with their two wards. */
export const INSTALL_SPANS = INSTALLS.map((i) => ({ wards: i.wards, s: before(i.task.start), e: through(i.task.end), task: i.task }));

/* ---------------------------------------------------------------- the board (board-local) */

export const BOARD = {
  w: M.board.w,
  d: M.board.d,
  h: M.board.h,
  day: M.board.day,
  x0: M.board.timeline.x0,
  x1: M.board.timeline.x1,
  rails: [M.board.rail.z[0], M.board.rail.z[1]] as const,
  railY: M.board.rail.y,
  /** The header: month names, the tick comb (its back edge), the phase bars; then one row per task. */
  monthZ: -8.2,
  tickZ: -7.72,
  phaseZ: -6.45,
  phaseD: 0.55,
  phaseH: 0.07,
  row0: -5.65,
  pitch: 0.32,
  blockD: 0.22,
  blockH: 0.16,
  gap: 0.05,
  stringY: 0.205,
  stringR: 0.045,
} as const;

export const xAt = (day: number) => BOARD.x0 + day * BOARD.day;
export const rowZ = (row: number) => BOARD.row0 + row * BOARD.pitch;

/** The first working day of each month, for the board's month names and guides. */
export const MONTHS = (() => {
  const out: { i: number; iso: string; label: string }[] = [];
  let last = "";
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const iso = dateOf(i);
    const ym = iso.slice(0, 7);
    if (ym === last) continue;
    last = ym;
    const d = new Date(`${iso}T12:00:00Z`);
    const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    // The year shows on the first month and on January.
    out.push({ i, iso, label: out.length === 0 || d.getUTCMonth() === 0 ? `${month} ${d.getUTCFullYear()}` : month });
  }
  return out;
})();

/**
 * The critical path as string on the board: critical tasks in date order, grouped where they run side by side (the
 * three training tasks share their dates). The string runs along each critical task and drops between rows at each
 * hand-over; pins hold every corner. `day` is where the string reaches that point, for drawing it in.
 */
export const STRING = (() => {
  const crit = [...CRITICAL].sort((a, b) => a.s - b.s || a.id - b.id);
  const groups: Bar[][] = [];
  for (const b of crit) {
    const g = groups[groups.length - 1];
    if (g && g[0].s === b.s && g[0].e === b.e) g.push(b);
    else groups.push([b]);
  }
  const runs: { x0: number; x1: number; z: number; d0: number; d1: number }[] = [];
  const drops: { x: number; z0: number; z1: number; day: number }[] = [];
  const pins: { x: number; z: number; day: number }[] = [];
  const handoffs: number[] = [];
  groups.forEach((g, i) => {
    for (const b of g) runs.push({ x0: xAt(b.s), x1: xAt(b.e), z: rowZ(b.row), d0: b.s, d1: b.e });
    const next = groups[i + 1];
    if (!next) return;
    // A hand-over: the next group starts the working day after this one ends.
    if (next[0].s !== g[0].e) handoffs.push(g[0].e);
    const rows = [...g, ...next].map((b) => b.row);
    const day = g[0].e;
    drops.push({ x: xAt(day), z0: rowZ(Math.min(...rows)), z1: rowZ(Math.max(...rows)), day });
    for (const r of new Set(rows)) pins.push({ x: xAt(day), z: rowZ(r), day });
  });
  const first = groups[0][0];
  const last = groups[groups.length - 1][0];
  pins.unshift({ x: xAt(first.s), z: rowZ(first.row), day: first.s });
  pins.push({ x: xAt(last.e), z: rowZ(last.row), day: last.e });
  return { runs, drops, pins, groups: groups.length, broken: handoffs };
})();

/* ---------------------------------------------------------------- the risk card (board-local) */

export const RISK_CARD = M.board.risk;
export const LEVELS = ["Low", "Medium", "High"] as const;
/** The card's 3 x 3 grid: probability across (low to high), impact up (high at the back). */
export const GRID = {
  x0: RISK_CARD.x0 + 1.95,
  z0: RISK_CARD.z0 + 1.35,
  cell: 2.7,
} as const;

/** Each risk's pin: in its probability x impact cell, side by side in the register's order. */
export const RISK_PINS = SHMS_RISKS.map((r, i) => {
  const col = LEVELS.indexOf(r.probability);
  const row = 2 - LEVELS.indexOf(r.impact);
  const mates = SHMS_RISKS.filter((o) => o.probability === r.probability && o.impact === r.impact);
  const k = mates.indexOf(r);
  const spread = mates.length === 1 ? [0] : mates.length === 2 ? [-0.6, 0.6] : [-0.82, 0, 0.82];
  return {
    ...r,
    order: i,
    x: GRID.x0 + (col + 0.5) * GRID.cell + spread[k],
    z: GRID.z0 + (row + 0.5) * GRID.cell + 0.35,
    high: r.level === "High",
  };
});

/* ---------------------------------------------------------------- the plan (plan-local) */

const P = M.plan;
const IX = (P.bays * P.bayW) / 2;
const OX = IX + P.extT;
const Z0 = P.backZ;
const ZN0 = Z0 + P.extT;
const ZN1 = ZN0 + P.wardD;
const ZC0 = ZN1 + P.intT;
const ZC1 = ZC0 + P.corridorW;
const ZS0 = ZC1 + P.intT;
const ZS1 = ZS0 + P.wardD;
const Z1 = ZS1 + P.extT;

export const PLAN = {
  base: P.base,
  floor: P.base.h + P.plate.h,
  wallTop: P.base.h + P.plate.h + P.wallH,
  /** The floor print's extent (the plate, inset by its bevel): the floor canvas covers exactly this. */
  print: { x0: -OX + 0.02, x1: OX - 0.02, z0: Z0 + 0.02, z1: Z1 - 0.02 },
  corridor: { z0: ZC0, z1: ZC1 },
  title: P.title,
  doorW: P.doorW,
  bayW: P.bayW,
  centres: Array.from({ length: P.bays }, (_, k) => -IX + P.bayW * (k + 0.5)),
} as const;

/**
 * The ten wards as rooms: bay k holds ward 2k + 1 at the back and ward 2k + 2 at the front, so the pairs the schedule
 * installs together face each other across the corridor. `door` is the edge on the corridor (z), where light enters.
 */
export const WARD_ROOMS = Array.from({ length: P.bays * 2 }, (_, i) => {
  const k = Math.floor(i / 2);
  const back = i % 2 === 0;
  const x0 = k === 0 ? -IX : -IX + P.bayW * k + P.intT / 2;
  const x1 = k === P.bays - 1 ? IX : -IX + P.bayW * (k + 1) - P.intT / 2;
  return {
    ward: i + 1,
    bay: k,
    x0,
    x1,
    z0: back ? ZN0 : ZS0,
    z1: back ? ZN1 : ZS1,
    door: back ? ZN1 : ZS0,
    cx: (x0 + x1) / 2,
    cz: back ? (ZN0 + ZN1) / 2 : (ZS0 + ZS1) / 2,
  };
});

/* ---------------------------------------------------------------- on the desk */

/** The plan sits behind the board; both are centred on x = 0. */
export const PLACE = { planZ: -16.5, boardZ: 8.6 } as const;

/** A board-local point on the desk. */
export const onBoard = (x: number, y: number, z: number) => [x, BOARD.h + y, PLACE.boardZ + z] as const;
/** A plan-local point on the desk. */
export const onPlan = (x: number, y: number, z: number) => [x, y, PLACE.planZ + z] as const;

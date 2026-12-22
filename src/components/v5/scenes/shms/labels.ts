import { WARDS, dateText } from "@/lib/v5/shms";
import {
  BARS,
  BOARD,
  CRITICAL,
  INSTALL_SPANS,
  PHASES,
  PLAN,
  RISK_CARD,
  RISK_PINS,
  TOTAL_DAYS,
  onBoard,
  onPlan,
  rowZ,
  xAt,
} from "./layout";
import { BUILD, GO_LIVE_DAY, STEP, whenDay } from "./steps";

/**
 * Words on the model, as HTML laid over the canvas (crisp at any size, and real text). The scene places each one
 * every frame at its anchor (desk cm); a label shows while the story is in [from, until). Counters and the playhead's
 * readout have their text written by the scene as they change.
 */
export type ModelLabel = {
  id: string;
  text: string;
  sub?: string;
  kind: "part" | "count" | "phase" | "ward" | "risk" | "high" | "head" | "crit";
  from: number;
  until: number;
  at: readonly [number, number, number];
  /** Which side of the anchor the label hangs: above it (default), to its right, or to its left. */
  side?: "above" | "right" | "left";
};

const corridorZ = (PLAN.corridor.z0 + PLAN.corridor.z1) / 2;

/** "Sep 15 to 28", or "Sep 29 to Oct 12" across a month. */
function span2(start: string, end: string) {
  const a = dateText(start, "short");
  const b = dateText(end, "short");
  return a.split(" ")[0] === b.split(" ")[0] ? `${a} to ${b.split(" ")[1]}` : `${a} to ${b}`;
}
const firstRow = (k: number) => BARS.find((b) => b.k === k)!.row;
const slack = BARS.filter((b) => !b.critical);
const installs = slack.filter((b) => b.name.startsWith("Install devices"));

/** When each risk pin lands (story time): the register's order, across the risks build. */
export const riskDrop = (order: number) => BUILD.risks[0] + (order / RISK_PINS.length) * (BUILD.risks[1] - BUILD.risks[0] - 0.08);

export const LABELS: readonly ModelLabel[] = [
  // The case.
  {
    id: "wards",
    text: `${WARDS.length} inpatient wards`,
    kind: "part",
    from: 0.16,
    until: STEP.schedule + 0.12,
    at: onPlan(0, PLAN.wallTop + 0.4, corridorZ),
  },
  // The schedule builds.
  {
    id: "ticks",
    text: `0 of ${TOTAL_DAYS} working days`,
    kind: "count",
    from: BUILD.ticks[0] - 0.04,
    until: BUILD.phases[1] + 0.06,
    at: onBoard(xAt(TOTAL_DAYS) + 0.3, 0.1, BOARD.tickZ + 0.2),
    side: "right",
  },
  ...PHASES.map(
    (p): ModelLabel => ({
      id: `phase${p.k}`,
      text: p.name,
      sub: `${p.days} working days`,
      kind: "phase",
      from: BUILD.phases[0] + 0.04 * p.k,
      until: STEP.critical + 0.24,
      // Beside the phase's own rows, where a Gantt chart leaves empty space: after the last task for the first three,
      // before the first task for the last two (after them is the board's edge), a few rows down, clear of the rows above.
      at: p.k < 3 ? onBoard(xAt(p.e) + 0.3, 0.1, rowZ(firstRow(p.k) + 0.5)) : onBoard(xAt(p.s) - 0.3, 0.1, rowZ(firstRow(p.k) + 2.2)),
      side: p.k < 3 ? "right" : "left",
    }),
  ),
  {
    id: "milestones",
    text: "A milestone ends each phase",
    kind: "part",
    from: BUILD.milestones[0] + 0.04,
    until: STEP.critical + 0.12,
    at: onBoard(xAt(PHASES[2].e), 0.5, BOARD.phaseZ),
  },
  {
    id: "tasks",
    text: `0 of ${BARS.length} work tasks`,
    kind: "count",
    from: BUILD.blocks[0] - 0.02,
    until: STEP.critical + 0.12,
    at: onBoard(xAt(118), 0.1, rowZ(6)),
  },
  // The critical path.
  {
    id: "crit",
    text: `${CRITICAL.length} of ${BARS.length} tasks on the critical path`,
    kind: "crit",
    from: BUILD.string[0] + 0.08,
    until: STEP.risks + 0.12,
    at: onBoard(xAt(118), 0.1, rowZ(6)),
  },
  {
    id: "slack",
    text: `${slack.length} tasks with slack`,
    sub: `among them the ${installs.length} install blocks`,
    kind: "part",
    from: BUILD.string[0] + 0.42,
    until: STEP.risks + 0.12,
    at: onBoard(xAt(installs.at(-1)!.e) + 0.3, 0.1, rowZ(installs[2].row)),
    side: "right",
  },
  // The risks.
  ...RISK_PINS.map(
    (r): ModelLabel => ({
      id: `risk${r.order}`,
      text: r.id,
      kind: r.high ? "high" : "risk",
      from: riskDrop(r.order) + 0.06,
      until: STEP.planning + 0.12,
      at: onBoard(r.x, RISK_CARD.h + 1.72, r.z),
    }),
  ),
  // The playhead runs: its readout (the date, the phase, and each milestone as it passes), and each pair of wards as
  // its devices go in.
  {
    id: "head",
    text: "",
    kind: "head",
    from: STEP.planning + 0.02,
    until: STEP.close + 1.2,
    at: onBoard(xAt(0), BOARD.railY + 0.8, BOARD.rails[0]),
  },
  ...INSTALL_SPANS.map(
    (w, j): ModelLabel => ({
      id: `install${j}`,
      text: `Wards ${w.wards[0]} and ${w.wards[1]}`,
      sub: span2(w.task.start, w.task.end),
      kind: "ward",
      // Each pair's label hands over to the next as its block ends (the last one lingers).
      from: whenDay(w.s) - 0.004,
      until: whenDay(w.e) + (j === INSTALL_SPANS.length - 1 ? 0.26 : 0.025),
      at: onPlan(PLAN.centres[(w.wards[0] - 1) / 2], PLAN.wallTop + 0.3, corridorZ),
    }),
  ),
  {
    id: "live",
    text: "Go-live",
    sub: "after pilot testing and approval",
    kind: "part",
    from: whenDay(GO_LIVE_DAY) - 0.03,
    until: STEP.close + 0.55,
    at: onPlan(0, PLAN.wallTop + 0.4, corridorZ),
  },
];

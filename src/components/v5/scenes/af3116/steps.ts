import { BREAK_EVEN, EX, TOPIC } from "@/lib/v5/af3116";

/** The AF 3116 story's steps, by index: every part of the balance schedules its motion against these. */
export const STEP = {
  course: 0,
  contribution: 1,
  breakEven: 2,
  profit: 3,
  relevant: 4,
  budget: 5,
  carried: 6,
} as const;

export const STEP_COUNT = 7;

/** The course: the balance comes together, each part landing over [at, at + span]. */
export const BUILD = { column: 0.04, beam: 0.16, panL: 0.27, panR: 0.31, front: 0.38, card: 0.44, span: 0.14 } as const;

/**
 * One unit sold: its five coins fall into the dish over [drop, land], wait, then fly (three to the tray, two to the
 * right pan) over [fly, done]. The first sale is slow (the contribution step); the rest stream.
 */
export type Sale = { drop: number; land: number; fly: number; done: number };

const DROP = 0.022;
const DWELL = 0.004;
const FLY = 0.046;

function stream(first: number, last: number, from: number, to: number): Sale[] {
  const n = last - first + 1;
  const each = (to - from - DROP - DWELL - FLY) / Math.max(1, n - 1);
  return Array.from({ length: n }, (_, k) => {
    const drop = from + k * each;
    return { drop, land: drop + DROP, fly: drop + DROP + DWELL, done: drop + DROP + DWELL + FLY };
  });
}

/** Every sale the story makes, in order: unit 0 alone, units 1 to 59 to break-even, 60 to 79 past it. */
export const SALES: readonly Sale[] = [
  { drop: STEP.contribution + 0.3, land: STEP.contribution + 0.4, fly: STEP.contribution + 0.5, done: STEP.contribution + 0.66 },
  ...stream(1, BREAK_EVEN - 1, STEP.breakEven + 0.06, STEP.breakEven + 0.76),
  ...stream(BREAK_EVEN, EX.sold - 1, STEP.profit + 0.06, STEP.profit + 0.5),
];

/** The fixed costs' block lowers onto the left pan. */
export const FIXED_IN = [STEP.contribution + 0.08, STEP.contribution + 0.24] as const;
/** The break-even flag comes up out of the base. */
export const FLAG_UP = [STEP.breakEven + 0.8, STEP.breakEven + 0.9] as const;

/**
 * The relevant-cost step: the sales' loads go; make (with the overhead on it) and buy come, landing together so the beam
 * makes one move; the second overhead; both overheads off.
 */
export const CVP_OUT = [STEP.relevant + 0.03, STEP.relevant + 0.15] as const;
export const MAKE_IN = [STEP.relevant + 0.15, STEP.relevant + 0.3] as const;
export const BUY_IN = [STEP.relevant + 0.17, STEP.relevant + 0.3] as const;
export const OVER_B_IN = [STEP.relevant + 0.46, STEP.relevant + 0.58] as const;
export const OVER_OUT = [STEP.relevant + 0.7, STEP.relevant + 0.82] as const;

/** The budget step: the choice's blocks go; the budget's ten slabs and the actual spending come; two slabs come off. */
export const REL_OUT = [STEP.budget + 0.03, STEP.budget + 0.14] as const;
export const BUDGET_IN = [STEP.budget + 0.15, STEP.budget + 0.3] as const;
export const ACTUAL_IN = [STEP.budget + 0.17, STEP.budget + 0.3] as const;
export const FLEX_OUT = [STEP.budget + 0.5, STEP.budget + 0.62] as const;

/** The last step: the budget goes and the sales come back, at 80 units; then the slider is the reader's. */
export const BUDGET_OUT = [STEP.carried + 0.03, STEP.carried + 0.14] as const;
export const CVP_BACK = [STEP.carried + 0.16, STEP.carried + 0.32] as const;
export const OPEN = STEP.carried + 0.36;

/** Which of the syllabus card's six topics each step works (-1: none), for the yellow tab on the card. */
export const TAB_ROW: readonly number[] = [-1, TOPIC.cvp, TOPIC.cvp, TOPIC.cvp, TOPIC.relevant, TOPIC.budget, TOPIC.cvp];

/** Units sold at story time t: a unit counts once its two coins are on the pan. */
export function unitsAt(t: number) {
  let lo = 0;
  let hi = SALES.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (SALES[mid].done <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

if (SALES.length !== EX.sold) throw new Error("AF 3116 story: the sales and the example disagree");

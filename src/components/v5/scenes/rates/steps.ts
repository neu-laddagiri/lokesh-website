/** The Rate Shifts story's steps, by index: every part of the board schedules its motion against these. */
export const STEP = { question: 0, data: 1, bond: 2, derisk: 3, hike: 4, part: 5 } as const;
export const STEP_COUNT = 6;

/** The question: the ten pieces drop onto their lanes one after another, then the fin rises at the hike. */
export const PIECES_IN = { from: STEP.question + 0.12, gap: 0.035, each: 0.14 } as const;
export const FIN_UP = { from: STEP.question + 0.5, to: STEP.question + 0.72 } as const;

/** The database: its stand, then a disc for each table, the cap, then the 40 filings, a quarter at a time. */
export const DB_IN = { base: [STEP.data + 0.05, STEP.data + 0.15] as const, disc: STEP.data + 0.16, gap: 0.03, each: 0.08, cap: [STEP.data + 0.5, STEP.data + 0.6] as const };
export const CARDS_IN = { from: STEP.data + 0.56, to: STEP.data + 0.9, each: 0.07 } as const;
export const cardAt = (i: number, n: number) => CARDS_IN.from + ((CARDS_IN.to - CARDS_IN.from - CARDS_IN.each) * i) / (n - 1);

/** The bond market: the flag is planted in Q2 2026, then a thread runs from it to the hike. */
export const FLAG_IN = { from: STEP.bond + 0.12, to: STEP.bond + 0.3 } as const;
export const THREAD = { from: STEP.bond + 0.42, to: STEP.bond + 0.66 } as const;

/** Before the hike: the film lands on December to June, the strips drop in, then a strip's pins at a time. */
export const FILM_IN = { from: STEP.derisk + 0.06, to: STEP.derisk + 0.2 } as const;
export const STRIPS_IN = { from: STEP.derisk + 0.14, gap: 0.05, each: 0.1 } as const;
export const PINS = { strips: [STEP.derisk + 0.3, STEP.derisk + 0.54] as const, gap: 0.02, each: 0.07 } as const;
export const pinAt = (strip: number, i: number) => PINS.strips[strip] + i * PINS.gap;

/** Around the hike: the trays drop in, then each piece leaves its lane, clears the fin and lands in its tray. */
export const TRAYS_IN = { from: STEP.hike + 0.05, gap: 0.04, each: 0.1 } as const;
export const FLY = { from: STEP.hike + 0.2, gap: 0.045, each: 0.16 } as const;
export const flyAt = (order: number) => FLY.from + order * FLY.gap;

/** My part: the discs spread up the spindle so the eleven tables can be counted. */
export const SPREAD = { from: STEP.part + 0.14, to: STEP.part + 0.46 } as const;

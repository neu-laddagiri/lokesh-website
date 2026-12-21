import { RIFFLECT } from "@/lib/lab/findings";

/**
 * Everything "The funnel" says, in one place.
 *
 * Real (LIVE on the site):
 * - 195 schools, 11 candidates, 6 launch campuses, 9 tests: src/lib/lab/findings.ts `RIFFLECT`
 *   (the /fbc page renders the same values).
 * - "the same six schools won in six, and five held in all nine": src/app/fbc/page.tsx:45 and :57,
 *   src/lib/projects.ts:70.
 * - one score out of 100 from eight factors weighted by the client's priorities: src/lib/projects.ts:69,
 *   src/app/fbc/page.tsx:53.
 * - a nine-person team; "I led the expansion strategy": src/lib/projects.ts:62 and :65,
 *   src/app/fbc/page.tsx:183-184, src/lib/site-facts.ts:233.
 *
 * Illustrative (and labeled so on the page): which token is which school, every position, the order of
 * the candidates, which row of the peg board is which school, and which three tests the sixth seat
 * changed hands in. School names, scores, factor names, weights, thresholds, launch timing, and costs
 * are the client's and appear nowhere here.
 */

export const SCHOOLS = RIFFLECT.schools;
export const CANDIDATES = RIFFLECT.shortlist;
export const LAUNCH = RIFFLECT.launch;
export const TESTS = RIFFLECT.tests;
/** Tests in which the same six came out on top (src/app/fbc/page.tsx:45). */
export const SAME_SIX_TESTS = 6;
/** Of the six, how many were in the top six in every test (src/app/fbc/page.tsx:45). */
export const HELD_ALL = 5;
/** Factors in the score, and its scale (src/lib/projects.ts:69). */
export const FACTORS = 8;
export const SCORE_MAX = 100;
/** People on the Rifflect team (src/lib/projects.ts:62). */
export const TEAM = 9;

export const SCREENED_OUT = SCHOOLS - CANDIDATES;
export const OTHERS = CANDIDATES - LAUNCH;

/** The desk grid: 15 columns by 13 rows holds exactly 195 (the same grid as the /fbc funnel). */
export const COLS = 15;
export const ROWS = 13;

/** Small seeded PRNG, so the server and every visit draw the same illustration. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Which 11 tokens stay, in illustrative rank order. The same seed and rules as the /fbc dot funnel
 * (src/components/scenes/dot-funnel-data.ts), so both figures pick the same cells: inside the outer
 * ring, never within two cells of another pick, then shuffled so rank has nothing to do with position.
 */
function pickCandidates(): number[] {
  const rand = mulberry32(0x195f8);
  const picks: number[] = [];
  for (let guard = 0; picks.length < CANDIDATES && guard < 20000; guard++) {
    const col = 1 + Math.floor(rand() * (COLS - 2));
    const row = 1 + Math.floor(rand() * (ROWS - 2));
    const far = picks.every((p) => {
      const pc = p % COLS;
      const pr = Math.floor(p / COLS);
      return Math.max(Math.abs(pc - col), Math.abs(pr - row)) >= 3;
    });
    if (far) picks.push(row * COLS + col);
  }
  for (let k = picks.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [picks[k], picks[j]] = [picks[j], picks[k]];
  }
  return picks;
}

/** Token indices of the 11 candidates, in illustrative rank order (the first six are the launch six). */
export const RANKED: readonly number[] = pickCandidates();

/** Rank of every token among the candidates, or -1 for the 184 screened out. */
export const RANK_OF: readonly number[] = Array.from({ length: SCHOOLS }, (_, i) => RANKED.indexOf(i));

/**
 * The stability board: a row per launch campus, a column per test. The public result fixes its shape:
 * five rows are held in all nine tests and the sixth in six, so another candidate takes that seat in
 * three. Which three is illustrative (the same columns as the /fbc funnel's grid).
 */
export const SIXTH_SEAT_LOST: readonly number[] = [2, 6, 7];

export function seatHeld(row: number, test: number): boolean {
  return row < HELD_ALL || !SIXTH_SEAT_LOST.includes(test);
}

/** Tests (0-based) in which all six seats were held: the "same six" columns. */
export const SAME_SIX_COLUMNS: readonly number[] = Array.from({ length: TESTS }, (_, t) => t).filter((t) =>
  Array.from({ length: LAUNCH }, (_, s) => s).every((s) => seatHeld(s, t)),
);

// The illustration has to say exactly what the case study says.
if (process.env.NODE_ENV !== "production") {
  const heldAll = Array.from({ length: LAUNCH }, (_, s) => s).filter((s) =>
    Array.from({ length: TESTS }, (_, t) => t).every((t) => seatHeld(s, t)),
  ).length;
  if (
    COLS * ROWS !== SCHOOLS ||
    RANKED.length !== CANDIDATES ||
    SAME_SIX_COLUMNS.length !== SAME_SIX_TESTS ||
    heldAll !== HELD_ALL
  ) {
    throw new Error("funnel-data: the illustration no longer matches the published result");
  }
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
/** Small counts read as words in sentences, the way the case study writes them. */
export const word = (n: number) => WORDS[n] ?? String(n);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);

export type FunnelStep = {
  /** Button label. */
  short: string;
  /** The big number and its label in the readout. */
  value: string;
  label: string;
  sub: string;
  /** What this state shows, in a sentence or two. */
  body: string;
};

/** The five states. Every claim traces to the sources listed at the top of this file. */
export const STEPS: readonly FunnelStep[] = [
  {
    short: `${SCHOOLS} schools`,
    value: String(SCHOOLS),
    label: "New England schools",
    sub: "One token each",
    body: `Rifflect, an early-stage startup in music and college dating, asked where to launch next. We started from ${SCHOOLS} New England schools. Each token is one school; positions are illustrative, not a map.`,
  },
  {
    short: "The screen",
    value: String(CANDIDATES),
    label: "candidates left",
    sub: `${SCREENED_OUT} screened out`,
    body: `Before anything was scored, a screen took ${SCREENED_OUT} schools off the table. ${Word(CANDIDATES)} candidates were left. Which tokens stay is illustrative.`,
  },
  {
    short: "The score",
    value: String(CANDIDATES),
    label: "candidates, one score each",
    sub: `Out of ${SCORE_MAX}, from ${word(FACTORS)} factors`,
    body: `Each candidate got one score out of ${SCORE_MAX}, built from ${word(FACTORS)} factors weighted by the client\u2019s own priorities. The order shown is illustrative; scores stay with the client.`,
  },
  {
    short: "Six",
    value: String(LAUNCH),
    label: "launch campuses",
    sub: `From ${CANDIDATES} candidates`,
    body: `${Word(LAUNCH)} came out on top under the client\u2019s priorities and became the launch campuses. The other ${word(OTHERS)} stepped back.`,
  },
  {
    short: "Stability",
    value: `${SAME_SIX_TESTS} of ${TESTS}`,
    label: "tests, same six on top",
    sub: `${HELD_ALL} held in all ${TESTS}`,
    body: `We ran ${word(TESTS)} sensitivity tests on the weights. The same ${word(LAUNCH)} won in ${word(SAME_SIX_TESTS)} of ${word(TESTS)} tests; ${word(HELD_ALL)} held in all ${word(TESTS)}. Rows and test order are illustrative.`,
  },
];

export const HEADLINE = `We narrowed ${SCHOOLS} New England schools to ${LAUNCH} launch campuses for Rifflect`;

export const ROLE = `I led the expansion strategy on a ${word(TEAM)}-person team. School names, scores, and weights stay with the client.`;

export const CASE_STUDY = RIFFLECT.caseStudy;

/** Everything the figure shows, as one sentence for assistive tech and no-WebGL readers. */
export const SUMMARY = `${SCHOOLS} New England schools were screened down to ${CANDIDATES} candidates; ${SCREENED_OUT} were screened out. Each candidate got one score out of ${SCORE_MAX} from ${word(FACTORS)} factors, and ${word(LAUNCH)} became launch campuses. In ${word(TESTS)} sensitivity tests the same ${word(LAUNCH)} won in ${word(SAME_SIX_TESTS)}, and ${word(HELD_ALL)} of them held in all ${word(TESTS)}.`;

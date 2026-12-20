import { RIFFLECT } from "@/lib/lab/findings";

/**
 * Everything the Rifflect dot funnel draws, computed once and shared by the
 * server-rendered fallback and the canvas.
 *
 * Real (from src/lib/lab/findings.ts RIFFLECT, src/lib/projects.ts
 * "rifflect", and the /fbc case study): 195 New England schools were
 * screened down to 11 candidates; each candidate got one score out of 100
 * from eight factors weighted by the client's own priorities; nine
 * sensitivity tests on the weights followed, in which the same six schools
 * came out on top in six, and five of the six held in all nine; six became
 * launch campuses.
 *
 * Illustrative (and labeled so on the page): which dot is which, every
 * position, every score position, and which three tests the sixth seat
 * changed hands in. School names, scores, rankings, criteria, and weights are
 * the client's and are not here in any form.
 */

export const TOTAL = RIFFLECT.schools;
export const SHORTLIST = RIFFLECT.shortlist;
export const LAUNCH = RIFFLECT.launch;
export const TESTS = RIFFLECT.tests;

/** Tests in which the same six came out on top (the /fbc case study). */
export const SAME_SIX_TESTS = 6;
/** Of the six, how many were in the top six in every test. */
export const HELD_ALL = 5;

export const SCREENED_OUT = TOTAL - SHORTLIST;
export const OTHER_CANDIDATES = SHORTLIST - LAUNCH;

/** A calm grid: 15 columns by 13 rows holds exactly 195. */
export const COLS = 15;
export const ROWS = Math.ceil(TOTAL / COLS);

export type Role = "out" | "short" | "six";

export type Dot = {
  i: number;
  col: number;
  row: number;
  role: Role;
  /** Place in the illustrative ranking of the 11 candidates (0 is first), or -1. */
  rank: number;
  /** 0 at the top-left corner of the grid, 1 at the bottom-right: drives staggers. */
  diag: number;
};

/** Small, fast, seeded PRNG so the server and the browser draw the same dots. */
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

function pickCandidates(): number[] {
  const rand = mulberry32(0x195f8);
  const picks: number[] = [];
  // Spread the 11 out: inside the outer ring, never within two cells of another.
  for (let guard = 0; picks.length < SHORTLIST && guard < 20000; guard++) {
    const col = 1 + Math.floor(rand() * (COLS - 2));
    const row = 1 + Math.floor(rand() * (ROWS - 2));
    const far = picks.every((p) => {
      const pc = p % COLS;
      const pr = Math.floor(p / COLS);
      return Math.max(Math.abs(pc - col), Math.abs(pr - row)) >= 3;
    });
    if (far) picks.push(row * COLS + col);
  }
  // Shuffle so the illustrative ranking has nothing to do with grid position.
  for (let k = picks.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [picks[k], picks[j]] = [picks[j], picks[k]];
  }
  return picks;
}

const CANDIDATES = pickCandidates();

export const DOTS: readonly Dot[] = Array.from({ length: TOTAL }, (_, i) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const rank = CANDIDATES.indexOf(i);
  const role: Role = rank < 0 ? "out" : rank < LAUNCH ? "six" : "short";
  return { i, col, row, role, rank, diag: (col + row) / (COLS - 1 + ROWS - 1) };
});

/** Candidate dot indices in illustrative rank order. */
export const RANKED: readonly number[] = CANDIDATES;

/**
 * Illustrative score positions (0 to 1 along a 0 to 100 axis) for ranks 1 to
 * 11. Not the client's scores: no tick values are drawn, and the caption says
 * the positions are illustrative.
 */
export const SCORE_POS: readonly number[] = [0.93, 0.89, 0.86, 0.82, 0.79, 0.74, 0.7, 0.63, 0.57, 0.51, 0.44];

/**
 * The stability grid: one row per launch seat, one column per test. The
 * public result fixes its shape: five seats are held in all nine tests, and
 * the sixth is held in six, so another candidate takes it in three. Which
 * three tests is illustrative.
 */
export const SIXTH_SEAT_LOST: readonly number[] = [2, 6, 7];

export function seatHeld(seat: number, test: number): boolean {
  return seat < HELD_ALL || !SIXTH_SEAT_LOST.includes(test);
}

// The shape above has to say exactly what the case study says.
if (process.env.NODE_ENV !== "production") {
  const sameSix = Array.from({ length: TESTS }, (_, t) => t).filter((t) =>
    Array.from({ length: LAUNCH }, (_, s) => s).every((s) => seatHeld(s, t)),
  ).length;
  if (COLS * ROWS !== TOTAL || CANDIDATES.length !== SHORTLIST || sameSix !== SAME_SIX_TESTS) {
    throw new Error("dot-funnel-data: the illustration no longer matches the published result");
  }
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Small counts read as words in sentences, as on the case study page. */
export const word = (n: number) => WORDS[n] ?? String(n);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);

export type FunnelStep = { title: string; home: string; full: string };

/** Step copy. Every claim traces to the /fbc case study or src/lib/projects.ts. */
export const STEPS: readonly FunnelStep[] = [
  {
    title: `${TOTAL} New England schools to start`,
    home: "The question was where Rifflect, a college startup, should launch next. Each dot is one school.",
    full: `Rifflect, an early-stage startup in music and college dating, wanted to grow beyond its first campuses. I led the expansion strategy on a nine-person team, starting from these ${TOTAL} schools.`,
  },
  {
    title: `A screen leaves ${SHORTLIST} candidates`,
    home: `Before scoring anything, I screened the ${TOTAL} down to ${SHORTLIST} candidates.`,
    full: `Before scoring anything, I screened the ${TOTAL} schools down to ${SHORTLIST} candidates. Each dot that drops away is one of the ${SCREENED_OUT} schools the screen removed.`,
  },
  {
    title: "One score out of 100 for each",
    home: "Each candidate got one score out of 100, built from eight factors weighted by the client\u2019s own priorities.",
    full: "I scored each candidate out of 100 on eight factors, weighted by the client\u2019s own stated priorities, so the client could audit the ranking.",
  },
  {
    title: `${TESTS} sensitivity tests on the weights`,
    home: `The same ${word(LAUNCH)} came out on top in ${word(SAME_SIX_TESTS)} of the ${word(TESTS)} tests, and ${word(HELD_ALL)} of the ${word(LAUNCH)} held in all ${word(TESTS)}.`,
    full: `A ranking rests on its weights, so I ran ${word(TESTS)} sensitivity tests on them. The same ${word(LAUNCH)} schools came out on top in ${word(SAME_SIX_TESTS)} of the ${word(TESTS)}, and ${word(HELD_ALL)} of the ${word(LAUNCH)} held in all ${word(TESTS)}.`,
  },
  {
    title: `${LAUNCH} launch campuses`,
    home: `${Word(LAUNCH)} came out on top under the client\u2019s own priorities. Their names and scores stay with the client.`,
    full: `${Word(LAUNCH)} came out as launch campuses under the client\u2019s own priorities. The launch plan put them in two waves, with a spring calendar, co-hosts, ways to cut costs, and a cost estimate.`,
  },
];

export const CAPTION = `${Word(LAUNCH)} of ${TOTAL} came out as launch campuses. Dots, positions, and the order of the tests are illustrative; school names and scores stay with the client.`;

export const ARIA_LABEL = `Illustration of the Rifflect campus funnel: ${TOTAL} New England schools, screened down to ${SHORTLIST} candidates, each scored out of 100. In ${word(TESTS)} sensitivity tests, the same ${word(LAUNCH)} came out on top in ${word(SAME_SIX_TESTS)}, and ${word(HELD_ALL)} of them held in all ${word(TESTS)}. ${Word(LAUNCH)} came out as launch campuses.`;

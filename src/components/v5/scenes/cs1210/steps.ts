import { OFFER, SEARCH } from "@/lib/v5/cs1210";

/** The CS 1210 story's steps, by index: every part of the model schedules its motion against these. */
export const STEP = { course: 0, resume: 1, letter: 2, search: 3, invites: 4, verisk: 5, offer: 6 } as const;
export const STEP_COUNT = 7;

type W = readonly [number, number];

/** The course: its guide card drops in at the front of the file, then its lines are typed. */
export const COURSE = { drop: [0.05, 0.2] as W, type: [0.26, 0.86] as W };

/** The resume: the draft falls onto the desk and prints section by section; the revision falls on top. */
export const RESUME = { fall: [1.04, 1.18] as W, print: [1.2, 1.72] as W, revise: [1.74, 1.9] as W };

/**
 * The cover letter falls with its words on it, two pages; the cuts are marked, lifted off, the words close up onto
 * the first page, and the second page goes.
 */
export const LETTER = {
  fall: [2.03, 2.16] as W,
  mark: [2.2, 2.38] as W,
  lift: [2.4, 2.56] as W,
  flow: [2.54, 2.84] as W,
  away: [2.82, 2.95] as W,
};

/* ---------------------------------------------------------------- the search: guides and cards file in */

/** One thing dropped into the file: a month's guide card or an application's card, falling over [at, at + each]. */
export type Filing = { kind: "guide" | "card"; month: number; index: number; at: number; each: number };

/** A month of a few applications files them one by one, this far apart; a busy month streams them. */
const FEW = 5;
const ONE_BY_ONE = 0.035;
const GUIDE_FALL = 0.05;
const fewLen = (n: number) => GUIDE_FALL + n * ONE_BY_ONE + 0.04;

/**
 * The search's filing order: each month's guide, then its applications, a card each. A month of a few cards gives each
 * its own moment; the busy months share what is left of the step, by their counts.
 */
export const FILINGS: readonly Filing[] = (() => {
  const out: Filing[] = [];
  const span = [STEP.search + 0.06, STEP.search + 0.92];
  const fixed = SEARCH.months.reduce((s, m) => s + (m.n <= FEW ? fewLen(m.n) : 0), 0);
  const busy = SEARCH.months.reduce((s, m) => s + (m.n > FEW ? m.n : 0), 0);
  let at = span[0];
  let card = 0;
  SEARCH.months.forEach((m, k) => {
    const len = m.n <= FEW ? fewLen(m.n) : ((span[1] - span[0] - fixed) * m.n) / busy;
    out.push({ kind: "guide", month: k, index: k, at, each: GUIDE_FALL });
    const from = at + GUIDE_FALL * 0.8;
    const each = m.n <= FEW ? 0.045 : 0.03;
    const gap = m.n <= FEW ? ONE_BY_ONE : (len - GUIDE_FALL * 0.8 - each - 0.03) / Math.max(1, m.n - 1);
    for (let i = 0; i < m.n; i++) out.push({ kind: "card", month: k, index: card++, at: from + i * gap, each });
    at += len;
  });
  return out;
})();

/** The cards' own filings, by card index. */
export const CARD_FILINGS = FILINGS.filter((f) => f.kind === "card");
export const GUIDE_FILINGS = FILINGS.filter((f) => f.kind === "guide");

/** How many cards have landed by story time t. */
export function landed(t: number) {
  let lo = 0;
  let hi = CARD_FILINGS.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CARD_FILINGS[mid].at + CARD_FILINGS[mid].each <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/* ---------------------------------------------------------------- interview invites */

/** The month guides lift out (the last month first) and stand at the back; the cards close up behind the course card. */
export const GUIDES_OUT: readonly W[] = SEARCH.months.map((_, k, all) => {
  const order = all.length - 1 - k;
  const a = STEP.invites + 0.04 + order * 0.05;
  return [a, a + 0.24] as W;
});
export const CLOSE_UP: W = [STEP.invites + 0.12, STEP.invites + 0.36];

/** The clips, one an invite, each falling onto its card's top edge. */
export const CLIPS = { from: STEP.invites + 0.42, to: STEP.invites + 0.86, each: 0.06 } as const;
export const clipAt = (c: number) => CLIPS.from + ((CLIPS.to - CLIPS.from - CLIPS.each) * c) / Math.max(1, SEARCH.invites - 1);

/** How many clips are on by story time t. */
export function clipsOn(t: number) {
  let n = 0;
  while (n < SEARCH.invites && clipAt(n) + CLIPS.each <= t) n++;
  return n;
}

/* ---------------------------------------------------------------- Verisk */

/** The Verisk card rises out of the file, comes forward to be read, and its five steps are typed. */
export const VERISK = { lift: [5.04, 5.2] as W, show: [5.2, 5.36] as W, type: [5.38, 5.88] as W };
/** The stand drops onto the desk; the card goes into it; the cards close the gap it left. */
export const OFFER_STEP = { standIn: [6.02, 6.12] as W, stand: [6.08, 6.34] as W, close: [6.12, 6.36] as W };

if (CARD_FILINGS.length !== SEARCH.applications) throw new Error("CS 1210 story: the filings and the applications disagree");
if (OFFER.timeline.length !== 5) throw new Error("CS 1210 story: the Verisk card types five steps");

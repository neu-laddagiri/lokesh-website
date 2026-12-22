import { MC_BREAK_EVEN, MC_EXACT, MC_SPOT } from "@/lib/project-figures";

/**
 * CardEdge (/projects/cardedge): the facts the v5 card-table model and its story are built from.
 *
 * Not CardEdge data. A demo of the method on a fixed, textbook spot, exactly as the page's data file frames it
 * (src/lib/project-figures.ts, MC_SPOT: "Not CardEdge data. A demo of the method on a fixed spot") and as the page's
 * live exhibit tells it (src/components/projects/monte-carlo.tsx: "a demo of CardEdge's method (not its code)").
 *
 * Sources:
 * - The spot: a flush draw on the flop, 9 outs among 47 unseen cards with two cards to come; calling $10 to win $30
 *   breaks even at 10 / (10 + 30) = 25%; the exact chance of making the flush by the river is 1 - (38/47)(37/46),
 *   about 35.0%; 2,000 deals in the full demo. MC_SPOT, MC_BREAK_EVEN and MC_EXACT in src/lib/project-figures.ts.
 * - The cards: the 5 and 4 of hearts in the hand, the king of hearts, 7 of hearts and 2 of clubs on the flop, which
 *   is the demo's own spot as the live app shows it (src/components/projects/app-shots.tsx, header and alt text).
 *   The nine outs are the hearts not already showing; the 38 other cards are the rest of the deck.
 * - The method's words: "Call: the whole interval is above break-even" and the others in MOVE, and "a 95% interval
 *   does [miss the exact answer] about one run in 20" (src/components/projects/monte-carlo.tsx).
 * - The run: the exhibit's own generator, seed (20261220) and 95% Wilson interval, so the story's 2,000 deals are
 *   the exhibit's first run, deal for deal. Every number the story quotes about the run is computed from it here.
 * - The chips: the $30 pot is six $5 chips and the $10 call two $5 chips (only the dollar amounts are facts).
 */

export { MC_BREAK_EVEN, MC_EXACT, MC_SPOT };

export const SUITS = ["spades", "hearts", "diamonds", "clubs"] as const;
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
export type Card = { rank: Rank; suit: Suit };

const card = (rank: Rank, suit: Suit): Card => ({ rank, suit });

/** The hand and the flop (app-shots.tsx). */
export const HOLE: readonly Card[] = [card("5", "hearts"), card("4", "hearts")];
export const FLOP: readonly Card[] = [card("K", "hearts"), card("7", "hearts"), card("2", "clubs")];

const same = (a: Card, b: Card) => a.rank === b.rank && a.suit === b.suit;
const seen = [...HOLE, ...FLOP];

/**
 * The 47 unseen cards, outs first: index 0 to 8 are the hearts still in the deck, so a deal whose turn or river
 * index is below 9 makes the flush (the exhibit's `a < outs || b < outs`).
 */
export const UNSEEN: readonly Card[] = (() => {
  const all = SUITS.flatMap((s) => RANKS.map((r) => card(r, s))).filter((c) => !seen.some((x) => same(x, c)));
  const outs = all.filter((c) => c.suit === "hearts");
  return [...outs, ...all.filter((c) => c.suit !== "hearts")];
})();

if (UNSEEN.length !== MC_SPOT.unseen || UNSEEN.filter((c) => c.suit === "hearts").length !== MC_SPOT.outs) {
  throw new Error("CardEdge spot: the cards and MC_SPOT disagree");
}

/** A card's slot in the face atlas: suit by suit in SUITS order, ace to king. 52 is the back. */
export const faceIndex = (c: Card) => SUITS.indexOf(c.suit) * 13 + RANKS.indexOf(c.rank);
export const BACK = 52;

const RANK_WORD: Record<Rank, string> = {
  A: "ace",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  J: "jack",
  Q: "queen",
  K: "king",
};
export const cardName = (c: Card) => `${RANK_WORD[c.rank]} of ${c.suit}`;

/* ---------------------------------------------------------------- the seeded run (monte-carlo.tsx's maths) */

export const SEED = 20261220;
/** The story deals the demo's 2,000; the reader can deal on, 1,000 at a time, up to this many. */
export const MAX_DEALS = 10_000;
export const DEAL_MORE = 1_000;
const Z = 1.96;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Run = {
  /** Flushes made after each deal (index 0 is zero deals). */
  cum: Uint32Array;
  /** Deal k's turn and river, as indexes into UNSEEN (k from 1; index 0 unused). */
  turn: Uint8Array;
  river: Uint8Array;
};

/** The exhibit's simulate(), keeping each deal's two cards as well as the running count. */
function simulate(seed: number, deals: number): Run {
  const rand = rng(seed);
  const { outs, unseen } = MC_SPOT;
  const cum = new Uint32Array(deals + 1);
  const turn = new Uint8Array(deals + 1);
  const river = new Uint8Array(deals + 1);
  for (let i = 1; i <= deals; i += 1) {
    const a = Math.floor(rand() * unseen);
    let b = Math.floor(rand() * (unseen - 1));
    if (b >= a) b += 1;
    turn[i] = a;
    river[i] = b;
    cum[i] = cum[i - 1] + (a < outs || b < outs ? 1 : 0);
  }
  return { cum, turn, river };
}

let run: Run | null = null;
/** The story's run, computed once (about a millisecond). */
export function theRun(): Run {
  return (run ??= simulate(SEED, MAX_DEALS));
}

/** 95% Wilson score interval for a proportion (the exhibit's). */
export function wilson(hits: number, n: number): [number, number] {
  if (n <= 0) return [0, 1];
  const p = hits / n;
  const z2 = Z * Z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export type Verdict = "call" | "fold" | "wait";

export function verdict(lo: number, hi: number): Verdict {
  if (lo > MC_BREAK_EVEN) return "call";
  if (hi < MC_BREAK_EVEN) return "fold";
  return "wait";
}

/** The exhibit's words for the move. */
export const MOVE: Record<Verdict, string> = {
  call: "Call: the whole interval is above break-even",
  fold: "Fold: the whole interval is below break-even",
  wait: "Keep dealing: the interval still straddles break-even",
};

export type Reading = { n: number; hits: number; p: number; lo: number; hi: number; verdict: Verdict };

/** The run after n deals. */
export function reading(n: number): Reading {
  const r = theRun();
  const k = Math.max(0, Math.min(MAX_DEALS, Math.floor(n)));
  const hits = r.cum[k];
  const [lo, hi] = wilson(hits, k);
  return { n: k, hits, p: k ? hits / k : 0, lo, hi, verdict: k ? verdict(lo, hi) : "wait" };
}

/** The first deal from which the whole interval stays above break-even, up to `upto` deals. */
export function callsFrom(upto: number = MC_SPOT.deals): number {
  let first = -1;
  for (let n = 1; n <= upto; n += 1) {
    const r = reading(n);
    if (r.lo > MC_BREAK_EVEN) {
      if (first < 0) first = n;
    } else first = -1;
  }
  return first;
}

export const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
export const count = (n: number) => n.toLocaleString("en-US");

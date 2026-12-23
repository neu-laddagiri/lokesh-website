/*
 * The cover letter as bars, one for each word, laid out the way a word processor would: ragged right, inch margins,
 * a heading, four paragraphs and a sign-off. The draft has CS1210.letter.draft words and runs past one page onto a
 * second; the cuts take it to CS1210.letter.final, which fills one page to its bottom margin. Which words were cut is
 * not recorded: the cuts here are runs of a few words, drawn at random, and the story claims only the counts.
 *
 * Positions are in the first page's own frame: centimetres, x across from its centre, z down the page from its centre.
 */

import { CS1210 } from "@/lib/v5/cs1210";
import { PAGE2, SHEET } from "./layout";
import { LETTER } from "./steps";

const MARGIN = 2.54;
const TEXT_W = SHEET.w - 2 * MARGIN;
const TEXT_H = SHEET.d - 2 * MARGIN;
const SPACE = 0.17;
/** How tall a bar is across its line, and how wide a letter is. */
export const BAR = { h: 0.15, char: 0.165 } as const;

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Word lengths in letters, about as often as English uses them (1 to 12 letters). */
const LENGTHS = [0.03, 0.17, 0.21, 0.16, 0.11, 0.09, 0.08, 0.06, 0.04, 0.03, 0.01, 0.01];
function wordLength(r: () => number) {
  let x = r();
  for (let n = 0; n < LENGTHS.length; n++) {
    x -= LENGTHS[n];
    if (x <= 0) return n + 1;
  }
  return 5;
}

/** The letter's blocks, each starting a new line: [words, blank lines after]. The body's four come between. */
const HEAD: readonly (readonly [number, number])[] = [
  [2, 0], // name
  [4, 1], // contact
  [3, 1], // date
  [3, 1], // salutation
];
const FOOT: readonly (readonly [number, number])[] = [
  [1, 1], // closing
  [2, 0], // signature
];
/** The body's share of its words, paragraph by paragraph. */
const SHARES = [0.226, 0.301, 0.28, 0.193];

/** n split by shares into whole parts that add up to n. */
function split(n: number, shares: readonly number[]) {
  const raw = shares.map((s) => s * n);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

export type Word = {
  /** Bar width (cm). */
  w: number;
  /** Draft position: x, z, the page (0 or 1) and the bar's turn (the second page lies askew); final position (kept words only). */
  x0: number;
  z0: number;
  page: number;
  r0: number;
  x1: number;
  z1: number;
  cut: boolean;
  /** Order among the kept words (reading order), or among the cut ones. */
  order: number;
};

const fixed = [...HEAD, ...FOOT].reduce((n, [w]) => n + w, 0);
const bodyDraft = CS1210.letter.draft - fixed;
const bodyFinal = CS1210.letter.final - fixed;
const paras = split(bodyDraft, SHARES);
const cutsPer = split(bodyDraft - bodyFinal, paras.map((p) => p / bodyDraft));

/** Every word with its block, and whether it goes. */
const words = (() => {
  const r = rand(480);
  const out: { w: number; block: number; cut: boolean }[] = [];
  const blocks: (readonly [number, number])[] = [...HEAD, ...paras.map((n) => [n, 1] as const), ...FOOT];
  blocks.forEach(([n], b) => {
    for (let i = 0; i < n; i++) out.push({ w: wordLength(r) * BAR.char + 0.04, block: b, cut: false });
  });
  // Cuts: runs of two to six words inside each paragraph, never its first word.
  let start = HEAD.reduce((s, [n]) => s + n, 0);
  paras.forEach((n, k) => {
    let need = cutsPer[k];
    let guard = 0;
    while (need > 0 && guard++ < 1000) {
      const len = Math.min(need, 2 + Math.floor(r() * 5));
      const at = 1 + Math.floor(r() * (n - len - 1));
      const run = out.slice(start + at - 1, start + at + len + 1);
      if (run.some((w) => w.cut)) continue;
      for (let i = 0; i < len; i++) out[start + at + i].cut = true;
      need -= len;
    }
    start += n;
  });
  return { list: out, blocks };
})();

/** Lays out the words that `keep` lets through: the line each lands on and its x from the left margin. */
function flow(keep: (i: number) => boolean) {
  const at: { line: number; x: number }[] = [];
  let line = 0;
  let x = 0;
  let block = -1;
  let used = false;
  words.list.forEach((wd, i) => {
    if (wd.block !== block) {
      if (block >= 0) line += 1 + words.blocks[block][1];
      block = wd.block;
      x = 0;
      used = false;
    }
    if (!keep(i)) return;
    if (used && x + SPACE + wd.w > TEXT_W) {
      line++;
      x = 0;
      used = false;
    }
    const left = used ? x + SPACE : 0;
    at[i] = { line, x: left };
    x = left + wd.w;
    used = true;
  });
  return { at, lines: line + 1 };
}

const draft = flow(() => true);
const final = flow((i) => !words.list[i].cut);
/** Line pitch: the final letter's lines fill the page between its margins. */
export const LINE = TEXT_H / final.lines;
/** Lines that fit on a page. */
const PER_PAGE = Math.floor(TEXT_H / LINE + 1e-6);

const lineZ = (line: number) => -SHEET.d / 2 + MARGIN + (line + 0.5) * LINE;
const barX = (x: number, w: number) => -SHEET.w / 2 + MARGIN + x + w / 2;

export const WORDS: readonly Word[] = (() => {
  let kept = 0;
  let cut = 0;
  return words.list.map((wd, i) => {
    const d = draft.at[i];
    const page = d.line >= PER_PAGE ? 1 : 0;
    const dl = d.line - page * PER_PAGE;
    const f = final.at[i];
    // On the second page: its own frame, turned by its yaw, then moved to where it lies under the first.
    const lx = barX(d.x, wd.w);
    const lz = lineZ(dl);
    const c = page ? Math.cos(PAGE2.yaw) : 1;
    const sn = page ? Math.sin(PAGE2.yaw) : 0;
    return {
      w: wd.w,
      x0: lx * c + lz * sn + (page ? PAGE2.dx : 0),
      z0: -lx * sn + lz * c + (page ? PAGE2.dz : 0),
      page,
      r0: page ? PAGE2.yaw : 0,
      x1: f ? barX(f.x, wd.w) : 0,
      z1: f ? lineZ(f.line) : 0,
      cut: wd.cut,
      order: wd.cut ? cut++ : kept++,
    };
  });
})();

export const COUNTS = { draft: WORDS.length, kept: WORDS.filter((w) => !w.cut).length, cut: WORDS.filter((w) => w.cut).length };
/** The draft's lines on the second page. */
export const OVERFLOW = draft.lines - PER_PAGE;

if (COUNTS.draft !== CS1210.letter.draft || COUNTS.kept !== CS1210.letter.final) throw new Error("CS 1210 letter: the word counts drifted");
if (final.lines > PER_PAGE) throw new Error("CS 1210 letter: the final letter does not fit one page");
// The second page shows only its top above the first: its lines must stay there.
if (OVERFLOW < 1 || lineZ(OVERFLOW - 1) + PAGE2.dz > -SHEET.d / 2 - 0.4) throw new Error("CS 1210 letter: the overflow does not show");

/* ---------------------------------------------------------------- the words over the step */

/** A cut word's highlight: how far it is drawn (0 to 1) and how far the word has lifted off (0 to 1). */
export function cutState(order: number, t: number) {
  const n = COUNTS.cut;
  const mark = LETTER.mark[0] + ((LETTER.mark[1] - LETTER.mark[0] - 0.035) * order) / Math.max(1, n - 1);
  const lift = LETTER.lift[0] + ((LETTER.lift[1] - LETTER.lift[0] - 0.05) * order) / Math.max(1, n - 1);
  const m = Math.min(1, Math.max(0, (t - mark) / 0.035));
  const l = Math.min(1, Math.max(0, (t - lift) / 0.05));
  return { mark: m * m * (3 - 2 * m), lift: l };
}

/** A kept word's move to its place on the one page: 0 to 1, in reading order. */
export function flowState(order: number, t: number) {
  const n = COUNTS.kept;
  const each = 0.07;
  const a = LETTER.flow[0] + ((LETTER.flow[1] - LETTER.flow[0] - each) * order) / Math.max(1, n - 1);
  const s = Math.min(1, Math.max(0, (t - a) / each));
  return s * s * (3 - 2 * s);
}

/** The words still on the letter at t: the draft's, less the cuts that have lifted off. */
export function wordsLeft(t: number) {
  let gone = 0;
  for (const w of WORDS) if (w.cut && cutState(w.order, t).lift >= 0.5) gone++;
  return COUNTS.draft - gone;
}

import { KRILLION_TIERS, roundPoints } from "@/lib/now/krillion";
import { drawCreature } from "./krillion-art";
import { KR, TIER_COLOR } from "./krillion-colors";
import { typist, wordmark, wordmarkAt, type Typist } from "./krillion-type";
import { KRILLION_HANDLE, KRILLION_MAX, n, share, shortDate, type Empty, type NowKrillion } from "./now-data";
import { NOW_LAYOUT, krillionLayout, logX, logY, type KrillionLayout, type KrillionShows } from "./now-layout";

/*
 * Krillion's half of the laptop's screen: my dive of the day on Krillion's own results page, laid out as the site lays
 * it out (its wordmark, the score and the depth, the day's curve, the dive log, the buttons). Only the page is painted
 * here, clear where nothing is printed; the sky and the sea behind it are the shader's (now-shader).
 */

type Pen = CanvasRenderingContext2D;

const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const alpha = (hex: string, a: number) => `rgba(${parts(hex).join(",")},${a})`;
/** Pixels of the canvas to a unit, for shadows (a canvas does not scale those). */
const scaleOf = (g: Pen) => g.getTransform().a;

function dashes(g: Pen, x0: number, x1: number, y: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.setLineDash([7, 6]);
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();
  g.restore();
}

/* ---------------------------------------------------------------- the score */

const TIER_NAME = new Map<string, string>(KRILLION_TIERS.map((tier) => [tier.id, tier.name]));

function paintHeader(g: Pen, t: Typist, l: KrillionLayout, k: NowKrillion) {
  wordmark(t, l.left, l.header, 44, 2.8);
  t.right(k.isToday ? `DIVE #${k.dive} COMPLETE` : `DIVE #${k.dive} / ${shortDate(k.date).toUpperCase()}`, l.left + l.wide, l.header - 4, 23, KR.drift);
}

function paintScore(t: Typist, l: KrillionLayout, points: number, last?: string) {
  const end = t.write(String(points), l.left - 4, l.score, 118, KR.foam, 0.02);
  const depth = Math.min(KRILLION_MAX.depth, points * 10);
  t.write(`${depth ? "-" : ""}${n(depth)}m`, end + 20, l.score, 32, KR.cyan, 0.04);
  // The round that has just landed, while the dive plays.
  if (last) t.write(`+${roundPoints(last as Parameters<typeof roundPoints>[0])} ${TIER_NAME.get(last)?.toUpperCase() ?? "MISS"}`, end + 20, l.score - 44, 26, TIER_COLOR[last] ?? KR.drift, 0.08);
}

/* ---------------------------------------------------------------- the day's curve */

/** Krillion draws the curve on a 320 x 96 grid: its foot at 78, its top at 10. */
const FOOT = 78;
const PEAK = 68;

function paintCurve(g: Pen, t: Typist, l: KrillionLayout, curve: readonly number[], points: number) {
  const X = (v: number) => l.left + v * l.curve.sx;
  const Y = (v: number) => l.curve.top + v * l.curve.sy;
  const last = curve.length - 1;
  const at = (i: number) => curve[Math.min(last, Math.max(0, i))];
  const x = (i: number) => X((i / last) * 320);
  const y = (v: number) => Y(FOOT - (v / 100) * PEAK);
  // A smooth line through every reading, as Krillion joins them.
  const line = new Path2D();
  line.moveTo(x(0), y(at(0)));
  const third = (x(1) - x(0)) / 3;
  for (let i = 0; i < last; i++) {
    line.bezierCurveTo(x(i) + third, y(at(i) + (at(i + 1) - at(i - 1)) / 6), x(i + 1) - third, y(at(i + 1) - (at(i + 2) - at(i)) / 6), x(i + 1), y(at(i + 1)));
  }
  const area = new Path2D(line);
  area.lineTo(X(320), Y(FOOT));
  area.lineTo(X(0), Y(FOOT));
  area.closePath();
  const fill = g.createLinearGradient(0, Y(FOOT - PEAK), 0, Y(FOOT));
  fill.addColorStop(0, alpha(KR.cyan, 0.55));
  fill.addColorStop(1, alpha(KR.cyan, 0.04));

  // Every dive of the day, faintly; the ones mine went deeper than, in full.
  const across = Math.min(1, Math.max(0, points / KRILLION_MAX.points));
  const you = X(across * 320);
  g.save();
  g.fillStyle = fill;
  g.globalAlpha = 0.28;
  g.fill(area);
  g.globalAlpha = 1;
  g.beginPath();
  g.rect(X(0), Y(0), you - X(0), Y(FOOT) - Y(0));
  g.clip();
  g.fill(area);
  g.restore();

  g.strokeStyle = alpha(KR.drift, 0.4);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(X(0), Y(FOOT));
  g.lineTo(X(320), Y(FOOT));
  for (let p = 100; p < 700; p += 100) {
    g.moveTo(X((p / 700) * 320), Y(FOOT));
    g.lineTo(X((p / 700) * 320), Y(FOOT) + 6);
  }
  g.stroke();
  g.strokeStyle = alpha(KR.cyan, 0.85);
  g.lineWidth = 2.8;
  g.stroke(line);

  // Where I landed on it.
  const f = across * last;
  const i = Math.min(last - 1, Math.floor(f));
  const u = f - i;
  const [m0, m1] = [(at(i + 1) - at(i - 1)) / 2, (at(i + 2) - at(i)) / 2];
  const v = (2 * u ** 3 - 3 * u ** 2 + 1) * at(i) + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * at(i + 1) + (u ** 3 - u ** 2) * m1;
  g.strokeStyle = KR.pink;
  g.fillStyle = KR.pink;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(you, y(v));
  g.lineTo(you, Y(FOOT));
  g.stroke();
  g.beginPath();
  g.arc(you, y(v), 5.4, 0, Math.PI * 2);
  g.fill();

  const under = Y(FOOT) + 21;
  for (let p = 0; p <= 700; p += 100) {
    if (Math.abs(p - points) < 45) continue;
    const at = X((p / 700) * 320);
    const label = String(p);
    const ink = alpha(KR.drift, 0.7);
    if (p === 0) t.write(label, at, under, 17, ink, 0.04);
    else if (p === 700) t.right(label, at, under, 17, ink, 0.04);
    else t.middle(label, at, under, 17, ink, 0.04);
  }
  t.middle("YOU", Math.max(X(0) + 16, Math.min(X(320) - 16, you)), under, 19, KR.pink, 0.1);
}

function paintPercent(g: Pen, t: Typist, l: KrillionLayout, k: NowKrillion) {
  g.save();
  g.shadowColor = KR.abyss;
  g.shadowBlur = 5 * scaleOf(g);
  t.write(`BETTER THAN ${share(k.betterThan!)} OF ${k.isToday ? "TODAY'S" : "THAT DAY'S"} PLAYERS`, l.left, l.percent, 23.5, KR.cyan, 0.12);
  g.restore();
}

/* ---------------------------------------------------------------- the dive log */

/** A tier's creature with its glow, drawn once at the size the canvas needs. */
const stamps = new Map<string, HTMLCanvasElement>();
function stamp(tier: string, px: number) {
  const key = `${tier} ${px}`;
  let c = stamps.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = px + 2 * Math.ceil(px * 0.6);
    drawCreature(c.getContext("2d")!, tier, c.width / 2, c.height / 2, px, px * 0.3);
    stamps.set(key, c);
  }
  return c;
}

function creature(g: Pen, tier: string, x: number, y: number, size: number) {
  const k = scaleOf(g);
  const c = stamp(tier, Math.round(size * k));
  g.drawImage(c, x - c.width / 2 / k, y - c.height / 2 / k, c.width / k, c.height / k);
}

/** How large a creature is in the log and in the bearing. */
const CATCH = 42;

function paintLog(g: Pen, t: Typist, l: KrillionLayout, rounds: readonly string[], landed: number) {
  const { top, bottom, plotLeft, right } = l.log;
  const end = t.write("DIVE LOG", l.left, l.heading, 23, KR.drift);
  const said = t.write("DEEPER = RARER", end + 18, l.heading, 23, alpha(KR.drift, 0.6), 0.1);
  dashes(g, said + 16, right, l.heading - 7, alpha(KR.drift, 0.35));
  for (let i = 0; i <= 4; i++) {
    const y = top + ((bottom - top) * i) / 4;
    dashes(g, plotLeft - 4, right, y, alpha(KR.drift, 0.3));
    t.write(i ? `-${i * 25}` : "0m", l.left, y + 6, 17, alpha(KR.drift, 0.75), 0.02);
  }
  rounds.forEach((r, i) => {
    const x = logX(l, i);
    t.middle(String(i + 1), x, bottom + 35, 21, KR.drift, 0);
    if (i >= landed) return;
    const y = logY(l, r);
    const color = TIER_COLOR[r] ?? TIER_COLOR.miss;
    const foot = y - CATCH / 2 - 4;
    if (foot > top + 4) {
      const line = g.createLinearGradient(0, top, 0, foot);
      line.addColorStop(0, alpha(color, 0.1));
      line.addColorStop(1, alpha(color, 0.7));
      g.fillStyle = line;
      g.fillRect(x - 1.3, top, 2.6, foot - top);
    }
    creature(g, r, x, y, CATCH);
  });
}

/** What a score means, in Krillion's words; shown when a day was logged without its rounds. */
const BEARING = [
  { tier: "plankton", from: 0, range: "0-150", words: "Plankton. Plenty of ocean left down there." },
  { tier: "schooler", from: 151, range: "151-250", words: "Schooler. Swimming with the school." },
  { tier: "rare", from: 251, range: "251-350", words: "Rare. Below the thermocline. Nice." },
  { tier: "deepcut", from: 351, range: "351-449", words: "Deep cut. Seriously deep dive." },
  { tier: "krillion", from: 450, range: "450+", words: "One in a krillion. Trench dweller. Absurd." },
] as const;

function paintBearing(g: Pen, t: Typist, l: KrillionLayout, points: number) {
  const right = l.log.right;
  const end = t.write("THE BEARING", l.left, l.heading, 23, KR.drift);
  dashes(g, end + 16, right, l.heading - 7, alpha(KR.drift, 0.35));
  const top = l.heading + 12;
  const row = Math.min(76, (l.button - 26 - top) / BEARING.length);
  const mine = BEARING.findLast((b) => points >= b.from);
  BEARING.forEach((b, i) => {
    const y = top + row * (i + 0.5);
    const on = b === mine;
    creature(g, b.tier, l.left + 20, y, 34);
    t.write(b.range, l.left + 50, y + 7, 21, TIER_COLOR[b.tier], 0.02);
    t.write(b.words, l.left + 128, y + 7, 20.5, on ? KR.foam : alpha(KR.drift, 0.8), 0);
    if (i < BEARING.length - 1) dashes(g, l.left, right, y + row / 2, alpha(KR.drift, 0.18));
  });
}

/* ---------------------------------------------------------------- the buttons */

/** An arrow up and to the right, in Krillion's square steps. */
const ARROW = ["..######", "......##", ".....#.#", "....#..#", "...#...#", "..#.....", ".#......", "#......."] as const;
function arrow(g: Pen, x: number, y: number, cell: number, color: string) {
  g.fillStyle = color;
  ARROW.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === "#") g.fillRect(x + i * cell, y + j * cell, cell, cell);
  });
}

const BUTTON = 52;
/** What a click does: it opens my friend invite. Krillion's own pair: the pink one, and a dark one beside it. */
function paintButtons(g: Pen, t: Typist, l: KrillionLayout, hover: boolean) {
  const y = l.button;
  const side = 132;
  const w = l.wide - side - 20;
  g.save();
  g.shadowColor = alpha(KR.pink, hover ? 0.75 : 0.45);
  g.shadowBlur = 22 * scaleOf(g);
  g.fillStyle = KR.pinkDeep;
  g.fillRect(l.left - 3, y + 2, w + 6, BUTTON + 6);
  g.restore();
  g.fillStyle = KR.abyss;
  g.fillRect(l.left - 3, y - 3, w + 6, BUTTON + 6);
  g.fillStyle = hover ? "#ff83a9" : KR.pink;
  g.fillRect(l.left, y, w, BUTTON);
  const label = "ADD ME ON KRILLION";
  const lw = t.width(label, 25);
  const from = l.left + (w - lw - 38) / 2;
  t.write(label, from, y + 35, 25, KR.abyss);
  arrow(g, from + lw + 18, y + 18, 2.4, KR.abyss);

  const x = l.left + w + 20;
  g.fillStyle = KR.ring;
  g.fillRect(x - 5, y - 5, side + 10, BUTTON + 10);
  g.fillStyle = KR.abyss;
  g.fillRect(x - 3, y - 3, side + 6, BUTTON + 6);
  g.fillStyle = KR.shallow;
  g.fillRect(x, y, side, BUTTON);
  t.middle(`@${KRILLION_HANDLE.toUpperCase()}`, x + side / 2, y + 33, 22, KR.foam, 0.08);
}

/* ---------------------------------------------------------------- the page */

const K = NOW_LAYOUT.krillion;

/** The depth marks down the side of the sea. */
function paintRuler(g: Pen, t: Typist, strength: number) {
  const x = K.x + K.w - 16;
  const top = NOW_LAYOUT.water;
  g.fillStyle = alpha(KR.drift, strength);
  g.fillRect(x, top, 2, K.y + K.h - top);
  for (let y = top, i = 0; y < K.y + K.h - 8; y += 23, i++) g.fillRect(x - (i % 5 ? 6 : 14), y, i % 5 ? 6 : 14, 2);
  t.right("0m", x - 20, top + 6, 17, alpha(KR.drift, strength * 1.6), 0.02);
}

const NO_DIVE: Record<Empty, string> = {
  asking: "CHECKING TODAY'S DIVE",
  down: "TODAY'S DIVE DIDN'T LOAD",
  nothing: "TODAY'S DIVE ISN'T IN YET",
};

/** No dive to show: Krillion's front page, and in place of its button, why. */
function paintFront(g: Pen, t: Typist, l: KrillionLayout, why: Empty) {
  const mid = K.x + K.w / 2;
  wordmarkAt(t, mid, K.y + 226, 116, 5);
  g.save();
  g.shadowColor = alpha(KR.abyss, 0.55);
  g.shadowOffsetX = g.shadowOffsetY = 2 * scaleOf(g);
  t.middle("THE DAILY DIVE", mid, K.y + 286, 36, "#19b4d8", 0.36);
  g.restore();
  t.middle("7 prompts \u00b7 25 seconds each \u00b7 rarer answers sink deeper", mid, K.y + 334, 22, "#5c7299", 0);
  paintRuler(g, t, 0.3);
  const y = NOW_LAYOUT.water + 56;
  g.save();
  g.shadowColor = alpha(KR.cyan, 0.5);
  g.shadowBlur = 20 * scaleOf(g);
  g.fillStyle = KR.cyan;
  g.fillRect(l.left - 4, y - 4, l.wide + 8, 84);
  g.restore();
  g.fillStyle = KR.abyss;
  g.fillRect(l.left, y, l.wide, 76);
  g.fillStyle = KR.shallow;
  g.fillRect(l.left + 4, y + 4, l.wide - 8, 68);
  t.middle(NO_DIVE[why], mid, y + 49, 31, KR.foam, 0.1);
  t.middle("I dive every day. My result shows up here.", mid, y + 112, 22, KR.drift, 0);
}

/** What a day's page has to show. */
export const krillionShows = (k: NowKrillion | null): KrillionShows => ({
  curve: !!k?.curve && k.curve.length > 3,
  percent: k !== null && k.betterThan !== null && k.betterThan !== undefined,
  rounds: !!k?.rounds?.length,
});

/**
 * Paints Krillion's half over whatever was there. `landed`: while the dive plays, how many of its rounds have landed
 * (left out: all of them, and the page is whole).
 */
export function paintKrillion(g: Pen, font: string, k: NowKrillion | null, why: Empty, hover: boolean, landed?: number) {
  g.save();
  g.beginPath();
  g.roundRect(K.x, K.y, K.w, K.h, 26);
  g.clip();
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  g.fillRect(K.x - 2, K.y - 2, K.w + 4, K.h + 4);
  g.globalCompositeOperation = "source-over";
  const t = typist(g, font);
  const shows = krillionShows(k);
  const l = krillionLayout(shows);
  if (!k) paintFront(g, t, l, why);
  else {
    const rounds = k.rounds ?? [];
    const down = landed === undefined ? rounds.length : Math.min(rounds.length, landed);
    paintRuler(g, t, 0.17);
    paintHeader(g, t, l, k);
    const playing = landed !== undefined && down < rounds.length;
    paintScore(t, l, playing ? rounds.slice(0, down).reduce((sum, r) => sum + roundPoints(r), 0) : k.points, landed !== undefined && down > 0 ? rounds[down - 1] : undefined);
    if (shows.curve) paintCurve(g, t, l, k.curve!, k.points);
    if (shows.percent) paintPercent(g, t, l, k);
    if (shows.rounds) paintLog(g, t, l, rounds, down);
    else paintBearing(g, t, l, k.points);
  }
  paintButtons(g, t, l, hover);
  g.restore();
}

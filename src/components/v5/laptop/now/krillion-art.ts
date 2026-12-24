/*
 * Krillion's pixel art, drawn again for the laptop's screen: what each round's answer landed as, the boat, the clouds
 * and the krill. Every picture is a grid of cells; a letter is a colour, a dot is nothing.
 */

import { TIER_COLOR } from "./krillion-colors";
import { typist, wordmarkAt } from "./krillion-type";

export type Art = { rows: readonly string[]; ink: Readonly<Record<string, string>> };

const FISH: Art = {
  ink: { a: "#4fe0fb", b: "#1fb4e0", c: "#1289b8", w: "#b9f6ff", k: "#06243a" },
  rows: [
    "..........aa..........",
    ".........aaab.......a.",
    ".......wwaaaab.....aa.",
    "....wwwwaaaaaaab..aab.",
    "..wwwwaaaaaaaaaaabab..",
    ".wwkkaabaaaaaaaaabbb..",
    "aawkkaabaaaaaaaaabb...",
    "aaaaaaabaaaaaaaabbb...",
    ".bbaaaabaaaaaaabbabb..",
    "..bbbbbbaaaabbbb..abb.",
    "....cbbbbbbbbc.....bb.",
    "......cbbcc.........c.",
    ".......bbb............",
    "........bb............",
  ],
};

const SQUID: Art = {
  ink: { a: "#ff3f48", b: "#d91f33", c: "#ff8d6b", k: "#5b0a18" },
  rows: [
    ".......a.........",
    "..a....a....a....",
    "..aa...aa..aa....",
    "a..a....a..a...a.",
    "a..aa...a..a...a.",
    "aa..a..aa..aa..a.",
    ".a..aa.a....a.aa.",
    ".aa..a.aa..aa.a..",
    "..a..a..a..a.aa..",
    "..aa.aa.a.aa.a...",
    "...aa.a.a.a.aa...",
    "....aaababaaa....",
    ".....aababaa.....",
    "......aacaa......",
    ".....abacaba.....",
    ".....akacaka.....",
    ".....abacaba.....",
    "......aacaa......",
    "...a..abaab..a...",
    "...aa.abaab.aa...",
    "...baaabaabaab...",
    "....bb.aba.bb....",
    ".......aba.......",
    ".......bab.......",
    "........b........",
  ],
};

const ANGLER: Art = {
  ink: { a: "#4a5f7e", b: "#33455f", c: "#22304a", w: "#f4f6ff", s: "#6c86a6", t: "#dfe6f0", k: "#070d18" },
  rows: [
    "...sssss..............",
    "..s.....ss............",
    ".s........s....b......",
    ".ww.......s...bbb.....",
    "wwww......s..abbb..b..",
    "wwww....aaaaaaaab.bbb.",
    ".ww...aaaaaaaaaabbabb.",
    ".....aaakkaaaaaaababb.",
    "....aaaakkaaaabaaabb..",
    "...tatataaaaaaabaabb..",
    "...tktktkaaaabaaabab..",
    "...kkkkkkkaaaabaab.bb.",
    "...ktktktkaaabaabb.bb.",
    "...tbtbtbtaaaabbb...b.",
    "....bbbbbbaaabbb......",
    ".....ccbbbbbbbcc......",
    "........ccccccbb......",
    "..........cc..c.......",
  ],
};

const BUBBLES: Art = {
  ink: { a: "#a9d6de", b: "#5f7f98", c: "#7d9fb4", w: "#eafcff" },
  rows: [
    ".....aaaaa..........",
    "...aabbbbbaa........",
    "..abwwbbbbbba.......",
    ".abwwbbbbbbbba......",
    ".abwbbbbbbbbba......",
    "abbbbbbbbbbbbba.....",
    "abbbbbbbbbbbbba.....",
    "abbbbbbbbbbbbca.....",
    "abbbbbbbbbbbcca.....",
    ".abbbbbbbbbcca......",
    ".abbbbbbbbccca......",
    "..abbbbbcccca...aaa.",
    "...aabcccaa...aawbba",
    ".....aaaaa....awbbba",
    "..............abbbba",
    "........aaa...aabbaa",
    ".......awbba....aaa.",
    ".......abbba........",
    ".......abbca........",
    "........aaa.........",
  ],
};

const HOOK: Art = {
  ink: { a: "#c9641a", b: "#ff9f43", c: "#ffbf70", d: "#8f3f0c" },
  rows: [
    ".......aaa......",
    "......a...a.....",
    "......a...a.....",
    ".......aaa......",
    "........a.......",
    "........a.......",
    "........a.bb....",
    "........a.cbb...",
    "........a..cbb..",
    "........a...cb..",
    "a.......a...cb..",
    "aa......a..cbb..",
    "a.a.....a..bbd..",
    "a....bbbabbbd...",
    "a...bccbbbbd....",
    "aa..bb.dadd.....",
    ".a..bb.aa.......",
    ".aaadbbaa.......",
    "...aaaabb.......",
    ".......ccb......",
    "........cb......",
    ".......cbb......",
    "......bbd.......",
  ],
};

const KRILL_ROWS = [
  "........aaaaaaa...........",
  "......aa.......a..........",
  ".....a....................",
  "....a.....aaaaaaaa........",
  "....a...aa........a.......",
  "....a..a..................",
  "....a.a.....bbbbb.........",
  ".....aa..bbbbbbbbbbb......",
  "......abbcbbbbbbbbbbb.....",
  "aa..bbbkkcbbbbbbabbbbb....",
  ".abbbbkkkkbbbbbabbbbbbb...",
  "...bbbkkkkbbbbbabbccbbbb..",
  "....bbbkkbbbbbabbbcbbbbb..",
  ".....aabbbbbbaabbbbbbbab..",
  ".......aaaaaaa.bbbbbbabb..",
  ".......a..a..a.abbbbabbb..",
  "......a..a..a...aabbbbbb..",
  ".....a..a..a.....abbbbab..",
  "...bb............bbbbabb..",
  "..bccb..........abbbabbb..",
  "..bbcbb.........bbbabbb...",
  "...bbbb.......aabbabbb....",
  "....bbbbbb.aabbbabbbb.....",
  ".....aabbbbbbbabbbba......",
  ".......aabbbabbbaa........",
  "..........aaaaa...........",
] as const;
const KRILL_INK = { a: "#c9163f", b: "#ff3f63", c: "#ff96a4", k: "#1c0610" } as const;
const KRILL: Art = { ink: KRILL_INK, rows: KRILL_ROWS };

/** The krill's Santa hat, worn through December as it is on Krillion; its first row sits HAT.up cells above the krill. */
const HAT = { up: 1, left: 9 } as const;
const HAT_ART: Art = {
  ink: { r: "#e8322c", d: "#a81a1c", w: "#fbf6ee", s: "#cfc4b8" },
  rows: [
    "...........rrr...",
    ".......rrrrrrrr..",
    ".....rrrrrrddrr..",
    "...rrrrrrrdd.rrr.",
    "..rrrrrrrrdd..rr.",
    "wwwrrrrrrrrd.www.",
    "wwwwwrrrrrrrwwwww",
    "swwwwwwrrrrrwwwws",
    ".sswwwwwwwwr.sws.",
    "...sswwwwwwww....",
    ".....ssswwwww....",
    "........ssss.....",
  ],
};

const BOAT: Art = {
  ink: { h: "#12283a", d: "#0c1d2c", p: "#ff5d8f", q: "#e04a79", g: "#6f9bab" },
  rows: [
    "..........qqh...........",
    ".......ppppqh...........",
    ".....ppppppqh...........",
    "......ppppqqh...........",
    "............h...........",
    "............h...........",
    "............h...........",
    "............h...........",
    "........hhhhhhhhhh......",
    ".........hhhgghh.h......",
    ".........hhhgghh.h..hhhh",
    ".hh......hhhhhhhhhhhhhh.",
    "hhhhhhhhhhhhhhhhhhhhhh..",
    "hhhhhhhhhhhhhhhhhhhhh...",
    ".ddddddddddddddddddd....",
  ],
};

const CLOUD_INK = { a: "#ffffff", b: "#e7eef6", c: "#cddbe9" } as const;
const CLOUD_A: Art = {
  ink: CLOUD_INK,
  rows: [
    ".............aaaaa....................",
    "..........aaaaaaaaaa..................",
    ".........aaaaaaaaaaaaa................",
    ".......aaaaaaaaaaaaaaaa...aaa.........",
    "....aaaaaaaaaaaaaaaaaaaaaaaaaaa.......",
    "..aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.....",
    "aaaaaaabbaaaaaaaaabbbaaaaaaaaaaaaaaa..",
    "aabbbbbbbbbbaaabbbbbbbbbbaaaabbbbbaaaa",
    "..cccccccbbbbbbbbcccccccbbbbbbbbccccc.",
    "......ccccccccccccccc..cccccccccc.....",
  ],
};
const CLOUD_B: Art = {
  ink: CLOUD_INK,
  rows: [
    "........aaaa............",
    "......aaaaaaaa..........",
    "....aaaaaaaaaaaaaa......",
    "..aaaaaaaaaaaaaaaaaa....",
    "aaaaabbaaaaaaabbaaaaaaa.",
    ".bbbbbbbbbaabbbbbbbbaaaa",
    "...ccccccbbbbcccccccccc.",
  ],
};
const CLOUD_C: Art = {
  ink: CLOUD_INK,
  rows: [
    ".....aaaa.......",
    "...aaaaaaaa.....",
    "aaaaaaaaaaaaaa..",
    ".bbbbbaaabbbbaaa",
    "...cccccccccccc.",
  ],
};

/** The fish low in Krillion's sea: shapes in the dark. */
const SHOAL: Art = {
  ink: { a: "#04080f" },
  rows: [
    "aa.......aaaa...",
    ".aaa..aaaaaaaaa.",
    "..aaaaaaaaaaaaaa",
    ".aaa..aaaaaaaaa.",
    "aa......aaaaa...",
  ],
};

/** What each tier landed as. */
export const CREATURES: Readonly<Record<string, Art>> = {
  plankton: BUBBLES,
  tooclever: HOOK,
  schooler: FISH,
  rare: SQUID,
  deepcut: ANGLER,
  krillion: KRILL,
};

const widthOf = (a: Art) => Math.max(...a.rows.map((r) => r.length));

const printed = new WeakMap<Art, HTMLCanvasElement>();
/** A picture at one pixel a cell, kept: drawing it larger with smoothing off keeps its cells square and joined. */
function print(a: Art) {
  let c = printed.get(a);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = widthOf(a);
  c.height = a.rows.length;
  const g = c.getContext("2d")!;
  a.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = a.ink[row[x]];
      if (!ink) continue;
      g.fillStyle = ink;
      g.fillRect(x, y, 1, 1);
    }
  });
  printed.set(a, c);
  return c;
}

/** Draws a picture with its middle at (x, y), `cell` units a cell; `glow` is a colour and its blur in canvas pixels. */
export function drawArt(g: CanvasRenderingContext2D, a: Art, x: number, y: number, cell: number, glow?: { color: string; blur: number }) {
  const c = print(a);
  const w = c.width * cell;
  const h = c.height * cell;
  g.save();
  g.imageSmoothingEnabled = false;
  if (glow) {
    g.shadowColor = glow.color;
    g.shadowBlur = glow.blur;
  }
  g.drawImage(c, x - w / 2, y - h / 2, w, h);
  g.restore();
}

/** Draws a tier's creature inside a square of `size` with its middle at (x, y), lit in its tier's colour. */
export function drawCreature(g: CanvasRenderingContext2D, tier: string, x: number, y: number, size: number, glowBlur = 0) {
  const a = CREATURES[tier];
  const color = TIER_COLOR[tier] ?? TIER_COLOR.miss;
  if (!a) {
    // A miss: Krillion's dashed ring.
    g.save();
    g.strokeStyle = color;
    g.lineWidth = size * 0.085;
    g.lineCap = "round";
    g.setLineDash([size * 0.12, size * 0.17]);
    g.beginPath();
    g.arc(x, y, size * 0.32, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    return;
  }
  const cell = size / Math.max(widthOf(a), a.rows.length);
  if (glowBlur > 0) drawArt(g, a, x, y, cell, { color, blur: glowBlur });
  drawArt(g, a, x, y, cell, glowBlur > 0 ? { color, blur: glowBlur * 0.6 } : undefined);
}

/* ---------------------------------------------------------------- the scene behind the page */

/** A sprite's place on the sheet and how large it is, in the screen's units. */
export type Sprite = { x: number; y: number; w: number; h: number };

/** The sheet of things that move in front of the sky: drawn once, sampled by the screen's shader. */
export const SHEET = { w: 512, h: 272 } as const;
const CLOUD_CELL = 4;
const BOAT_CELL = 4.2;
const KRILL_CELL = 3.3;
const SHOAL_CELL = 1.8;
/** The sun: its radius, its cell, and the room its light takes around it. */
const SUN = { r: 30, cell: 5, glow: 64 } as const;
const at = (x: number, y: number, a: Art, cell: number, pad = 0): Sprite => ({ x, y, w: widthOf(a) * cell + pad * 2, h: a.rows.length * cell + pad * 2 });

const KRILL_PAD = 26;
export const SPRITES = {
  cloudA: at(4, 4, CLOUD_A, CLOUD_CELL),
  cloudB: at(164, 4, CLOUD_B, CLOUD_CELL),
  cloudC: at(268, 4, CLOUD_C, CLOUD_CELL),
  boat: at(4, 60, BOAT, BOAT_CELL),
  krill: { ...at(116, 60, KRILL, KRILL_CELL, KRILL_PAD), h: (KRILL_ROWS.length + HAT.up) * KRILL_CELL + KRILL_PAD * 2 },
  sun: { x: 268, y: 60, w: SUN.glow * 2, h: SUN.glow * 2 },
  shoal: at(410, 60, SHOAL, SHOAL_CELL),
  /** Krillion's name across its sky, at four fifths of the size it is shown. */
  name: { x: 4, y: 206, w: 316, h: 62 },
} satisfies Record<string, Sprite>;

/** Krillion dresses its krill for the season: a Santa hat from December 1 to January 1. */
export const wearsHat = (day: Date) => day.getMonth() === 11 || (day.getMonth() === 0 && day.getDate() === 1);

function paintSun(g: CanvasRenderingContext2D, s: Sprite) {
  const x = s.x + s.w / 2;
  const y = s.y + s.h / 2;
  const light = g.createRadialGradient(x, y, SUN.r * 0.8, x, y, SUN.glow);
  light.addColorStop(0, "rgba(255,226,150,0.6)");
  light.addColorStop(1, "rgba(255,226,150,0)");
  g.fillStyle = light;
  g.fillRect(s.x, s.y, s.w, s.h);
  g.fillStyle = "#ffd87a";
  const { r, cell } = SUN;
  for (let j = -r; j < r; j += cell) {
    // A disc in square steps, like everything else in Krillion's sky.
    const half = Math.round(Math.sqrt(Math.max(0, r * r - (j + cell / 2) ** 2)) / cell) * cell;
    g.fillRect(x - half, y + j, half * 2, cell);
  }
}

/** Paints the sheet; the canvas may be any size with its shape. `font` is Krillion's typeface. */
export function paintSheet(g: CanvasRenderingContext2D, day: Date, font: string) {
  const k = g.canvas.width / SHEET.w;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.setTransform(k, 0, 0, k, 0, 0);
  const put = (a: Art, s: Sprite, cell: number) => drawArt(g, a, s.x + s.w / 2, s.y + s.h / 2, cell);
  put(CLOUD_A, SPRITES.cloudA, CLOUD_CELL);
  put(CLOUD_B, SPRITES.cloudB, CLOUD_CELL);
  put(CLOUD_C, SPRITES.cloudC, CLOUD_CELL);
  put(BOAT, SPRITES.boat, BOAT_CELL);
  put(SHOAL, SPRITES.shoal, SHOAL_CELL);
  paintSun(g, SPRITES.sun);
  const { name } = SPRITES;
  wordmarkAt(typist(g, font), name.x + name.w / 2, name.y + 54, 83, 3.6);
  const s = SPRITES.krill;
  const left = s.x + KRILL_PAD;
  const top = s.y + KRILL_PAD + HAT.up * KRILL_CELL;
  const kw = widthOf(KRILL) * KRILL_CELL;
  const kh = KRILL_ROWS.length * KRILL_CELL;
  for (const blur of [22, 12]) drawArt(g, KRILL, left + kw / 2, top + kh / 2, KRILL_CELL, { color: "rgba(255,60,100,0.75)", blur: blur * k });
  if (wearsHat(day)) {
    const hw = widthOf(HAT_ART) * KRILL_CELL;
    const hh = HAT_ART.rows.length * KRILL_CELL;
    drawArt(g, HAT_ART, left + HAT.left * KRILL_CELL + hw / 2, top - HAT.up * KRILL_CELL + hh / 2, KRILL_CELL);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}

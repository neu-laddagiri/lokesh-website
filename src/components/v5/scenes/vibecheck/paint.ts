import { VIBE } from "@/lib/v5/vibecheck";
import { BASE, CAB, CARD, RANGES, TESTS, type PageId } from "./layout";
import { pen } from "@/components/v4/desk/kit/pen";

export type Fonts = { display: string; mono: string };

/*
 * The model's prints. Every word on them is the course page's: the app's name and its pages, the stack's names, the
 * error codes, the repo's name. The screens show each page's layout, never data: Vibe Check prints no audio values,
 * so the Popularity Explorer's chart is its ten ranges, empty.
 */

const INK = "#18181a";
const MUTED = "rgba(24, 24, 26, 0.52)";
const RULE = "rgba(24, 24, 26, 0.16)";
const YELLOW = "#ffd21f";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Text squeezed to fit a width, if it must. */
function fitText(g: CanvasRenderingContext2D, s: string, x: number, y: number, max: number) {
  const m = g.measureText(s).width;
  if (m <= max) {
    g.fillText(s, x, y);
    return;
  }
  g.save();
  g.translate(x, y);
  g.scale(max / m, 1);
  g.fillText(s, 0, 0);
  g.restore();
}

/* ---------------------------------------------------------------- the screens */

/** Pixels per centimetre of a screen's print. */
export const cardPpc = (narrow: boolean) => (narrow ? 50 : 84);

/** The Popularity Explorer's chart on its screen, in cm from the card's bottom left corner: ten equal columns. */
export const CHART = { x0: 2.78, x1: 7.42, y0: 1.32, y1: 3.98 } as const;
export const chartColumnX = (k: number) => CHART.x0 + ((CHART.x1 - CHART.x0) * (k + 0.5)) / RANGES;

/** A canvas at a screen print's final size (its texture's storage is allocated once, at that size). */
export function cardCanvas(narrow: boolean) {
  const ppc = cardPpc(narrow);
  const c = document.createElement("canvas");
  c.width = Math.round(CARD.w * ppc);
  c.height = Math.round(CARD.h * ppc);
  return c;
}

const NAV: readonly { id: PageId; name: string }[] = [
  { id: "home", name: "Home" },
  { id: "mood", name: VIBE.pages[0] },
  { id: "profile", name: VIBE.pages[1] },
  { id: "explorer", name: VIBE.pages[2] },
];

/**
 * A page of the app as a printed screen: a dark bezel, the sidebar with the app's pages (this one marked), the page's
 * title and its layout. Drawn in centimetres, y down from the card's top.
 */
export function paintCard(c: HTMLCanvasElement, id: PageId, f: Fonts) {
  const ppc = c.width / CARD.w;
  const g = pen(c);
  const W = CARD.w;
  const H = CARD.h;
  g.setTransform(ppc, 0, 0, ppc, 0, 0);
  g.clearRect(0, 0, W, H);
  // The bezel, then the screen.
  g.fillStyle = "#1b1c1f";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#fbfaf6";
  rounded(g, 0.2, 0.2, W - 0.4, H - 0.4, 0.12);
  g.fill();
  // The sidebar: the app's name and its pages.
  g.fillStyle = "#efebe2";
  rounded(g, 0.2, 0.2, 2.1, H - 0.4, 0.12);
  g.fill();
  g.fillRect(1.6, 0.2, 0.7, H - 0.4);
  g.textBaseline = "alphabetic";
  g.fillStyle = INK;
  g.font = `800 0.24px ${f.display}`;
  fitText(g, VIBE.title, 0.42, 0.72, 1.7);
  NAV.forEach((item, i) => {
    const y = 1.32 + i * 0.44;
    const on = item.id === id;
    if (on) {
      g.fillStyle = "rgba(255, 210, 31, 0.32)";
      rounded(g, 0.32, y - 0.27, 1.86, 0.38, 0.08);
      g.fill();
      g.fillStyle = YELLOW;
      g.fillRect(0.32, y - 0.27, 0.07, 0.38);
    }
    g.fillStyle = on ? INK : MUTED;
    g.font = `${on ? 700 : 500} 0.17px ${f.display}`;
    fitText(g, item.name, 0.5, y, 1.62);
  });
  // The page.
  const x0 = 2.6;
  const x1 = W - 0.45;
  g.fillStyle = INK;
  if (id === "home") {
    g.font = `850 0.66px ${f.display}`;
    fitText(g, VIBE.title, x0, 1.22, x1 - x0);
    g.fillStyle = MUTED;
    g.font = `500 0.16px ${f.mono}`;
    g.fillText("HOME", x0, 1.6);
    // Placeholder lines of text, then a tile for each page.
    g.fillStyle = "rgba(24, 24, 26, 0.1)";
    for (const [k, len] of [[0, 4.4], [1, 4.0], [2, 2.6]] as const) {
      rounded(g, x0, 1.92 + k * 0.28, len, 0.12, 0.06);
      g.fill();
    }
    const tw = (x1 - x0 - 0.3) / 3;
    NAV.slice(1).forEach((item, i) => {
      const tx = x0 + i * (tw + 0.15);
      g.fillStyle = "#f1ede4";
      rounded(g, tx, 2.95, tw, 1.85, 0.12);
      g.fill();
      g.strokeStyle = RULE;
      g.lineWidth = 0.02;
      g.stroke();
      g.fillStyle = YELLOW;
      rounded(g, tx + 0.16, 3.14, 0.34, 0.34, 0.08);
      g.fill();
      g.fillStyle = INK;
      g.font = `700 0.17px ${f.display}`;
      const words = item.name.split(" ");
      words.forEach((w, k) => fitText(g, w, tx + 0.16, 3.86 + k * 0.24, tw - 0.3));
    });
    return;
  }
  const name = NAV.find((p) => p.id === id)!.name;
  g.font = `850 0.42px ${f.display}`;
  fitText(g, name, x0, 0.86, x1 - x0);
  // A control (an unlabelled select), the same on every page.
  g.fillStyle = "#f1ede4";
  rounded(g, x0, 1.08, 2.3, 0.36, 0.08);
  g.fill();
  g.strokeStyle = RULE;
  g.lineWidth = 0.02;
  g.stroke();
  g.fillStyle = MUTED;
  g.beginPath();
  g.moveTo(x0 + 2.0, 1.21);
  g.lineTo(x0 + 2.16, 1.21);
  g.lineTo(x0 + 2.08, 1.31);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(24, 24, 26, 0.12)";
  rounded(g, x0 + 0.14, 1.21, 1.2, 0.1, 0.05);
  g.fill();
  if (id !== "explorer") {
    // A chart's frame, hatched: where the page draws its chart.
    const fx0 = x0;
    const fy0 = 1.66;
    const fw = x1 - x0;
    const fh = H - 0.5 - fy0;
    g.save();
    rounded(g, fx0, fy0, fw, fh, 0.1);
    g.clip();
    g.fillStyle = "#f5f2ea";
    g.fillRect(fx0, fy0, fw, fh);
    g.strokeStyle = "rgba(24, 24, 26, 0.07)";
    g.lineWidth = 0.025;
    for (let d = -fh; d < fw; d += 0.2) {
      g.beginPath();
      g.moveTo(fx0 + d, fy0 + fh);
      g.lineTo(fx0 + d + fh, fy0);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = RULE;
    g.lineWidth = 0.025;
    rounded(g, fx0, fy0, fw, fh, 0.1);
    g.stroke();
    return;
  }
  // The Popularity Explorer: ten ranges of one audio trait, average popularity over each, with song counts.
  const cy0 = H - CHART.y1;
  const cy1 = H - CHART.y0;
  g.fillStyle = "#f5f2ea";
  g.fillRect(CHART.x0, cy0, CHART.x1 - CHART.x0, cy1 - cy0);
  g.strokeStyle = RULE;
  g.lineWidth = 0.02;
  const colW = (CHART.x1 - CHART.x0) / RANGES;
  for (let k = 1; k < RANGES; k++) {
    g.beginPath();
    g.moveTo(CHART.x0 + k * colW, cy0);
    g.lineTo(CHART.x0 + k * colW, cy1);
    g.stroke();
  }
  g.strokeStyle = "rgba(24, 24, 26, 0.55)";
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(CHART.x0, cy0);
  g.lineTo(CHART.x0, cy1);
  g.lineTo(CHART.x1, cy1);
  g.stroke();
  g.fillStyle = INK;
  g.textAlign = "center";
  g.font = `600 0.15px ${f.mono}`;
  for (let k = 0; k < RANGES; k++) g.fillText(String(k + 1), CHART.x0 + (k + 0.5) * colW, cy1 + 0.22);
  // Song counts, a box under each range (values are the app's, not printed here).
  g.strokeStyle = RULE;
  for (let k = 0; k < RANGES; k++) {
    rounded(g, CHART.x0 + k * colW + 0.06, cy1 + 0.32, colW - 0.12, 0.2, 0.04);
    g.stroke();
  }
  g.fillStyle = MUTED;
  g.font = `600 0.13px ${f.mono}`;
  g.fillText("10 RANGES OF ONE AUDIO TRAIT", (CHART.x0 + CHART.x1) / 2, cy1 + 0.74);
  g.save();
  g.translate(CHART.x0 - 0.16, (cy0 + cy1) / 2);
  g.rotate(-Math.PI / 2);
  g.fillText("AVG. POPULARITY", 0, 0);
  g.restore();
  g.textAlign = "left";
  g.fillText("SONGS", 2.18, cy1 + 0.47);
}

/* ---------------------------------------------------------------- the small prints, in one atlas */

export const ATLAS = 1024;
export type Cell = readonly [number, number, number, number];
/** Each print's place in the atlas (pixels) and its size on the model (cm). */
export const CELLS = {
  api: { at: [0, 0, 396, 225] as Cell, w: 4.4, h: 2.5 },
  loader: { at: [400, 0, 504, 153] as Cell, w: 5.6, h: 1.7 },
  cartridge: { at: [0, 230, 270, 162] as Cell, w: 3.0, h: 1.8 },
  cache: { at: [280, 230, 216, 81] as Cell, w: 2.4, h: 0.9 },
  s503: { at: [500, 230, 216, 117] as Cell, w: 2.4, h: 1.3 },
  s422: { at: [720, 230, 216, 117] as Cell, w: 2.4, h: 1.3 },
  s404: { at: [0, 400, 216, 117] as Cell, w: 2.4, h: 1.3 },
  readme: { at: [230, 400, 360, 504] as Cell, w: 6.0, h: 8.4 },
  repo: { at: [0, 920, 1020, 63] as Cell, w: 16.6, h: 1.02 },
} as const;
export type CellId = keyof typeof CELLS;

export function atlasCanvas() {
  const c = document.createElement("canvas");
  c.width = c.height = ATLAS;
  return c;
}

/** Brushed steel, for the plates. */
function steel(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  g.fillStyle = "#d9dcdf";
  g.fillRect(0, 0, w, h);
  const rnd = seeded(seed);
  for (let y = 0; y < h; y += 0.02) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? "255,255,255" : "90,96,104"}, ${0.03 + rnd() * 0.05})`;
    g.fillRect(0, y, w, 0.012);
  }
}

/** Paints one cell: sets a transform so the cell is drawn in its own centimetres. */
function cell(g: CanvasRenderingContext2D, id: CellId, draw: (w: number, h: number) => void) {
  const { at, w, h } = CELLS[id];
  g.save();
  g.beginPath();
  g.rect(at[0], at[1], at[2], at[3]);
  g.clip();
  g.setTransform(at[2] / w, 0, 0, at[3] / h, at[0], at[1]);
  draw(w, h);
  g.restore();
}

export function paintAtlas(c: HTMLCanvasElement, f: Fonts) {
  const g = pen(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ATLAS, ATLAS);
  g.textBaseline = "alphabetic";
  // The back end's plate: its name, engraved.
  cell(g, "api", (w, h) => {
    steel(g, w, h, 3500);
    g.fillStyle = "#202226";
    g.font = `850 0.78px ${f.display}`;
    fitText(g, VIBE.stack.back, 0.34, 1.32, w - 0.68);
    g.font = `600 0.27px ${f.mono}`;
    g.fillText("BACK END", 0.36, 1.86);
  });
  cell(g, "loader", (w, h) => {
    steel(g, w, h, 3501);
    g.fillStyle = "#202226";
    g.font = `800 0.62px ${f.display}`;
    fitText(g, "Load script", 0.3, 1.13, w - 0.6);
  });
  // The cleaning cartridge's sticker.
  cell(g, "cartridge", (w, h) => {
    g.fillStyle = "#f6f2e6";
    rounded(g, 0, 0, w, h, 0.12);
    g.fill();
    g.fillStyle = INK;
    g.font = `850 0.5px ${f.display}`;
    fitText(g, "Cleaning", 0.2, 0.78, w - 0.4);
    g.font = `600 0.21px ${f.mono}`;
    fitText(g, "FROM PROTOTYPE 1", 0.22, 1.18, w - 0.44);
    g.fillStyle = INK;
    g.fillRect(0.22, 1.36, w - 0.44, 0.06);
  });
  cell(g, "cache", (w, h) => {
    g.fillStyle = "#1c1d20";
    rounded(g, 0, 0, w, h, 0.1);
    g.fill();
    g.fillStyle = "#f4f1ea";
    g.font = `800 0.5px ${f.display}`;
    g.textAlign = "center";
    g.fillText("Cache", w / 2, 0.64);
    g.textAlign = "left";
  });
  // The lift's signs: the error codes.
  for (const [id, code] of [["s503", 503], ["s422", 422], ["s404", 404]] as const) {
    cell(g, id, (w, h) => {
      g.fillStyle = "#fbfaf6";
      g.fillRect(0, 0, w, h);
      g.fillStyle = YELLOW;
      g.fillRect(0, 0, w, 0.16);
      g.fillStyle = INK;
      g.font = `900 0.86px ${f.display}`;
      g.textAlign = "center";
      g.fillText(String(code), w / 2, 1.06);
      g.textAlign = "left";
    });
  }
  // The README's cover.
  cell(g, "readme", (w, h) => {
    g.fillStyle = "#f8f6f0";
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    g.font = `850 0.92px ${f.display}`;
    fitText(g, "README", 0.55, 1.6, w - 1.1);
    g.fillStyle = INK;
    g.fillRect(0.56, 1.95, w - 1.12, 0.05);
    g.fillStyle = "rgba(24, 24, 26, 0.13)";
    const lines = [4.1, 4.6, 3.2, 4.4, 2.6, 4.7, 3.9];
    lines.forEach((len, k) => {
      rounded(g, 0.56, 2.4 + k * 0.52 + (k > 3 ? 0.4 : 0), len, 0.16, 0.08);
      g.fill();
    });
    g.fillStyle = YELLOW;
    g.fillRect(0.56, h - 1.0, 0.9, 0.12);
  });
  // The repo's nameplate.
  cell(g, "repo", (w, h) => {
    steel(g, w, h, 3502);
    g.fillStyle = "#202226";
    g.font = `600 0.5px ${f.mono}`;
    const max = w - 1.4;
    const m = Math.min(max, g.measureText(VIBE.repo).width);
    fitText(g, VIBE.repo, (w - m) / 2, h / 2 + 0.17, max);
  });
}

/* ---------------------------------------------------------------- the base: etched birch */

export const basePpc = (narrow: boolean) => (narrow ? 15 : 24);

export function baseCanvas(narrow: boolean) {
  const ppc = basePpc(narrow);
  const c = document.createElement("canvas");
  c.width = Math.round((BASE.x1 - BASE.x0) * ppc);
  c.height = Math.round((BASE.z1 - BASE.z0) * ppc);
  return c;
}

const BIRCH = "#e4d6b8";
const ETCH = "rgba(78, 46, 20, 0.82)";

/**
 * The base's top as laser-etched birch seen from above (the canvas's top edge is the base's back), in desk cm: a
 * faint grain, registration marks, and a few etched words: what the cabinet is, where the tests stand, and the
 * model's title along the front. Without fonts yet, the wood and the marks.
 */
export function paintBase(c: HTMLCanvasElement, f: Fonts | null) {
  const g = pen(c);
  const ppc = c.width / (BASE.x1 - BASE.x0);
  g.setTransform(ppc, 0, 0, ppc, -BASE.x0 * ppc, -BASE.z0 * ppc);
  g.fillStyle = BIRCH;
  g.fillRect(BASE.x0, BASE.z0, BASE.x1 - BASE.x0, BASE.z1 - BASE.z0);
  const rnd = seeded(3500);
  for (let k = 0; k < 170; k++) {
    const z = BASE.z0 + rnd() * (BASE.z1 - BASE.z0);
    const dark = rnd() < 0.5;
    g.strokeStyle = dark ? `rgba(150, 110, 60, ${0.04 + rnd() * 0.06})` : `rgba(255, 246, 225, ${0.05 + rnd() * 0.08})`;
    g.lineWidth = 0.03 + rnd() * 0.12;
    g.beginPath();
    const amp = 0.05 + rnd() * 0.25;
    const ph = rnd() * 6.28;
    const wl = 9 + rnd() * 20;
    for (let x = BASE.x0; x <= BASE.x1; x += 1.5) {
      const y = z + Math.sin(x / wl + ph) * amp;
      if (x === BASE.x0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let k = 0; k < 46; k++) {
    g.fillStyle = `rgba(140, 96, 50, ${0.08 + rnd() * 0.1})`;
    g.beginPath();
    g.ellipse(BASE.x0 + rnd() * (BASE.x1 - BASE.x0), BASE.z0 + rnd() * (BASE.z1 - BASE.z0), 0.25 + rnd() * 0.5, 0.04 + rnd() * 0.05, 0, 0, Math.PI * 2);
    g.fill();
  }
  const rule = (x0: number, z0: number, x1: number, z1: number, wdt = 0.05) => {
    g.strokeStyle = ETCH;
    g.lineWidth = wdt;
    g.beginPath();
    g.moveTo(x0, z0);
    g.lineTo(x1, z1);
    g.stroke();
  };
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * ((BASE.x1 - BASE.x0) / 2 - 1.7);
      const z = (BASE.z0 + BASE.z1) / 2 + sz * ((BASE.z1 - BASE.z0) / 2 - 1.7);
      rule(x - 0.5, z, x + 0.5, z, 0.04);
      rule(x, z - 0.5, x, z + 0.5, 0.04);
    }
  }
  if (!f) return;
  g.fillStyle = ETCH;
  g.textBaseline = "alphabetic";
  // The cabinet's name, on the base in front of it.
  g.font = `800 1.05px ${f.display}`;
  g.fillText(VIBE.stack.db, CAB.x0 + 6.4, CAB.z1 + 1.95);
  const dbw = g.measureText(VIBE.stack.db).width;
  g.font = `600 0.42px ${f.mono}`;
  g.fillText(`${VIBE.genres} GENRES, A DRAWER EACH`, CAB.x0 + 6.5 + dbw + 0.5, CAB.z1 + 1.9);
  // The tests' block.
  g.font = `600 0.48px ${f.mono}`;
  g.fillText("TESTS", TESTS.x0 - 0.5, TESTS.z0 - 1.15);
  // The title along the front.
  const tz = BASE.z1 - 1.25;
  rule(BASE.x0 + 2.2, tz - 0.62, BASE.x1 - 2.2, tz - 0.62, 0.035);
  g.font = `800 0.6px ${f.display}`;
  g.fillText(VIBE.title, BASE.x0 + 2.2, tz + 0.1);
  const tw = g.measureText(VIBE.title).width;
  g.font = `600 0.38px ${f.mono}`;
  g.fillText(`${VIBE.code}  ${VIBE.course.toUpperCase()}  ${VIBE.term.toUpperCase()}`, BASE.x0 + 2.2 + tw + 0.7, tz + 0.06);
}

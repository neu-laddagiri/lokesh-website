/*
 * Where everything on the home page laptop's screen goes, in its 1280 x 800 units (y down): what the painter draws
 * (paint-now, paint-krillion) and what the shader moves in front of it or behind it (now-shader) share these numbers.
 */

const W = 1280;
const H = 800;
/** The split: Spotify's half ends here, Krillion's starts at SPLIT + GAP. */
export const SPLIT = 0.545;
const PAD = 36;
export const GAP = 22;

export const NOW_LAYOUT = (() => {
  const spotify = { x: PAD, y: PAD, w: W * SPLIT - PAD - GAP / 2, h: H - 2 * PAD };
  // The cover, untouched as Spotify asks, stands as the record's sleeve; the record is ours, and turns behind it.
  const sleeve = { x: spotify.x + 34, y: spotify.y + 92, s: 276 };
  const r = sleeve.s * 0.47;
  const kx = W * SPLIT + GAP / 2;
  const krillion = { x: kx, y: PAD, w: W - PAD - kx, h: H - 2 * PAD };
  return {
    size: { w: W, h: H },
    spotify,
    sleeve,
    /** The record: its radius, its centre's height, where it sits tucked in, and how far it slides out. */
    record: { r, cy: sleeve.y + sleeve.s / 2, tucked: sleeve.x + sleeve.s - r + 4, travel: r * 1.08 },
    krillion,
    /** The sea's surface behind Krillion's page. */
    water: krillion.y + 452,
  } as const;
})();

/** Which half a point of the screen is on (u from the left, 0 to 1). */
export const halfAt = (u: number): 0 | 1 => (u < SPLIT ? 0 : 1);

/** How deep each tier sits in Krillion's dive log, from its surface (0) to its floor (1). */
const LOG_DEPTH: Readonly<Record<string, number>> = { plankton: 0.08, tooclever: 0.18, schooler: 0.36, rare: 0.6, deepcut: 0.82, krillion: 0.97, miss: 0.03 };
export const logDepth = (round: string) => LOG_DEPTH[round] ?? LOG_DEPTH.miss;

/** What a day's results have to show; the page closes up around what is missing, as Krillion's own does. */
export type KrillionShows = { curve: boolean; percent: boolean; rounds: boolean };

/** Krillion's results page on its half of the screen. */
export function krillionLayout({ curve, percent }: KrillionShows) {
  const { x, y, w, h } = NOW_LAYOUT.krillion;
  const left = x + 28;
  const wide = w - 56;
  const score = y + 154;
  const curveTop = score + 18;
  const curveH = 130;
  // Without the day's curve the page closes up, to under the wordmark that shows through it.
  const curveEnd = curve ? curveTop + curveH : score + 56;
  const percentY = curveEnd + (curve ? 20 : 30);
  const heading = (percent ? percentY : curveEnd) + (curve || percent ? 40 : 30);
  const button = y + h - 84;
  // The dive log's own box: its surface under the heading, its floor above the round numbers.
  const top = heading + 22;
  const bottom = button - 50;
  const plotLeft = left + 44;
  return {
    left,
    wide,
    header: y + 53,
    score,
    /** The day's curve: Krillion draws it on a 320 x 96 grid with its foot at 78. */
    curve: { top: curveTop, h: curveH, sx: wide / 320, sy: curveH / 96 },
    percent: percentY,
    heading,
    log: { top, bottom, plotLeft, right: left + wide, column: (left + wide - plotLeft) / 7 },
    button,
  };
}
export type KrillionLayout = ReturnType<typeof krillionLayout>;

/** The middle of a round's column in the dive log (0 to 6), and the height of what it landed as. */
export const logX = (l: KrillionLayout, i: number) => l.log.plotLeft + l.log.column * (i + 0.5);
export const logY = (l: KrillionLayout, round: string) => l.log.top + (l.log.bottom - l.log.top) * logDepth(round);

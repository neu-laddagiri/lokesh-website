/*
 * IG Wrapped as a model, in centimetres on the desk (Y up, the far side is -Z). A clear box stands for the browser:
 * the phone, the export's files and the views built from them all sit inside it. Only a printed card of the parsed
 * analysis can leave, through a slot in the right wall, and only once its switch is on. No three.js here.
 */

/** The export the app was tested on (project-cases.ts): file counts only, never its contents. */
export const EXPORT = { files: 1028, json: 232, mb: 246 } as const;

/** The box: inside footprint and height. Walls are acrylic, 0.5 cm. */
export const BOX = { x0: -29, x1: 29, z0: -17, z1: 17, h: 9.5, wall: 0.5 } as const;

/** The phone lies at the left, screen up (same size as the one on the home desk). */
export const PHONE = { x: -21, z: 2, w: 7.15, d: 14.7, t: 0.78 } as const;

/** The files, one tile each, in a grid at the front: 36 to a row. */
export const TILE = { w: 0.54, d: 0.4, t: 0.035, pitchX: 0.62, pitchZ: 0.5, cols: 36 } as const;
const GRID_X0 = -12.2;
const GRID_Z0 = 1.2;

export type FileTile = { i: number; x: number; z: number; json: boolean; view: number };

/**
 * Which files are JSON is illustrative (232 of the 1,028; the export's own order is not shown). Each JSON file feeds
 * one of the three analysis views.
 */
export const TILES: readonly FileTile[] = (() => {
  let s = 20260611;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const json = new Set<number>();
  while (json.size < EXPORT.json) json.add(Math.floor(rnd() * EXPORT.files));
  const out: FileTile[] = [];
  let v = 0;
  for (let i = 0; i < EXPORT.files; i++) {
    const c = i % TILE.cols;
    const r = Math.floor(i / TILE.cols);
    const isJson = json.has(i);
    out.push({ i, x: GRID_X0 + c * TILE.pitchX, z: GRID_Z0 + r * TILE.pitchZ, json: isJson, view: isJson ? v++ % 3 : -1 });
  }
  return out;
})();

/** The grid's middle, for labels. */
export const GRID_MID = {
  x: GRID_X0 + ((TILE.cols - 1) * TILE.pitchX) / 2,
  z: GRID_Z0 + ((Math.ceil(EXPORT.files / TILE.cols) - 1) * TILE.pitchZ) / 2,
} as const;

/** Six views at the back: three the analysis builds, three the presentation mode blocks. */
export const SHEET = { w: 9, d: 6.4, t: 0.03 } as const;
export const VIEWS = [
  { id: "graph", title: "SOCIAL GRAPH", x: -7.5, z: -11.6, privateView: false },
  { id: "heat", title: "ACTIVITY BY DAY AND HOUR", x: 2.5, z: -11.6, privateView: false },
  { id: "time", title: "MONTHLY TIMELINE", x: 12.5, z: -11.6, privateView: false },
  { id: "identity", title: "IDENTITY", x: -7.5, z: -4.4, privateView: true },
  { id: "dms", title: "DIRECT MESSAGES", x: 2.5, z: -4.4, privateView: true },
  { id: "search", title: "SEARCH", x: 12.5, z: -4.4, privateView: true },
] as const;

/** The slot in the right wall, and the tray outside it where the opted-in card lands. */
export const SLOT = { z: -8, y: 1.2, w: 7.2 } as const;
export const TRAY = { x: 38.5, z: -8, w: 11, d: 9 } as const;
/** The card of the parsed analysis: printed inside, carried out through the slot. */
export const CARD = { w: 6.2, d: 4.4, t: 0.04 } as const;

/** Three switches on a plate in front of the box, off by default. */
export const SWITCHES = [
  { id: "cloud", label: "CLOUD SAVE" },
  { id: "chat", label: "ANALYST CHAT" },
  { id: "summaries", label: "WRITTEN SUMMARIES" },
] as const;
export const PLATE = { x: 16, z: 22.5, w: 22, d: 5.2, t: 0.6 } as const;
export const switchX = (k: number) => PLATE.x - PLATE.w / 2 + 3.6 + k * 7.4;

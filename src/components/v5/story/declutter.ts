import { writeStyle } from "@/components/v4/desk/kit/hooks";

/**
 * Words on the model, kept on the stage and off each other. A scene works out each label's anchor (stage px) and how
 * much it shows; `declutter` then places the labels in rank order. Each stays where its CSS puts it by its anchor while
 * that is clear of the labels placed before it; else it takes the clearest of its other places (keeping a place while
 * that stays clear, and leaving room where it can for the ones still to come). It slides back onto the stage where its
 * words would run off an edge, and gives way (fades out) while no place is clear. A label whose anchor has left the
 * stage goes too.
 */

/**
 * Places a box can take by its anchor: where its CSS puts it (home), above it (centred, or reaching left or right),
 * below it, or beside it (level with it, or a little above or below).
 */
export const Place = {
  Home: 0,
  Above: 1,
  AboveLeft: 2,
  AboveRight: 3,
  Below: 4,
  Right: 5,
  Left: 6,
  RightUp: 7,
  RightDown: 8,
  LeftUp: 9,
  LeftDown: 10,
} as const;
export type Place = (typeof Place)[keyof typeof Place];

/** The other places for a label centred above its anchor, and for one beside it. */
export const ABOVE: readonly Place[] = [Place.AboveLeft, Place.AboveRight];
export const AROUND: readonly Place[] = [Place.AboveLeft, Place.AboveRight, Place.Below];
export const RIGHT: readonly Place[] = [Place.RightUp, Place.RightDown];
export const LEFT: readonly Place[] = [Place.LeftUp, Place.LeftDown];

export type TagSpec = {
  /** Higher ranks keep their place; lower ones move or give way. */
  rank: number;
  /** Space kept between the anchor and the box in the other places (px). */
  gap?: number;
  /** The places it may take besides home. */
  places?: readonly Place[];
};

export type Tag = {
  el: HTMLElement;
  rank: number;
  gap: number;
  places: readonly Place[];
  /** This frame: where the anchor is on the stage (px), and how much the label shows (0 to 1). */
  x: number;
  y: number;
  o: number;
  /** The box's size, and where its CSS puts it relative to the point it is given (measured). */
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** Kept between frames: its place, how far it has moved from home toward that, and how far it has given way. */
  place: Place;
  dx: number;
  dy: number;
  gone: number;
};

/** A tag for each label element, measured now, in the order they are placed (highest rank first, then page order). */
export function makeTags(els: readonly HTMLElement[], spec: (el: HTMLElement) => TagSpec) {
  const tags = els.map((el): Tag => {
    const s = spec(el);
    return { el, rank: s.rank, gap: s.gap ?? 6, places: s.places ?? [], x: 0, y: 0, o: 0, w: 0, h: 0, ox: 0, oy: 0, place: Place.Home, dx: 0, dy: 0, gone: 0 };
  });
  measureTags(tags);
  // Again once the labels' face is in, if it was not yet (a scene mounted on a fresh load).
  if (typeof document !== "undefined" && document.fonts?.status !== "loaded") document.fonts?.ready.then(() => measureTags(tags));
  return tags
    .map((t, i) => [t, i] as const)
    .sort((a, b) => b[0].rank - a[0].rank || a[1] - b[1])
    .map(([t]) => t);
}

/**
 * Each label's box as its CSS lays it out by the point (0, 0) of its layer: on mount, when the stage changes width, and
 * when a label's words change. One layout for the lot.
 */
export function measureTags(tags: readonly Tag[]) {
  const kept = tags.map((t) => t.el.style.transform);
  for (const t of tags) t.el.style.transform = "none";
  for (const t of tags) {
    const r = t.el.getBoundingClientRect();
    const c = t.el.parentElement?.getBoundingClientRect() ?? r;
    t.w = r.width;
    t.h = r.height;
    t.ox = r.left - c.left;
    t.oy = r.top - c.top;
  }
  tags.forEach((t, i) => {
    t.el.style.transform = kept[i];
  });
}

export function measureTag(t: Tag) {
  measureTags([t]);
}

/**
 * Writes a label's words (into `into`, the label itself by default) if they changed. A running count's figures are
 * tabular, so its box changes only with the number of characters: only then is it measured again.
 */
export function retext(t: Tag, text: string, into: HTMLElement | null = t.el) {
  if (!into || into.textContent === text) return;
  const grew = (into.textContent ?? "").length !== text.length;
  into.textContent = text;
  if (grew) measureTag(t);
}

/** Margin kept from the stage's edges, and room kept between boxes (px). */
const M = 6;
const PAD = 3;

/** With reduced motion a label changes place, and gives way, at once rather than sliding or fading. */
const still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const ease = (from: number, to: number, close: number) => (still?.matches || Math.abs(to - from) < close ? to : from + (to - from) * 0.3);

/** Per tag this frame: how much it shows once its anchor is checked, and its box at home (l, t, r, b). */
const shown: number[] = [];
const home: number[] = [];
/** The boxes placed so far this frame. */
const placed: number[] = [];
/** One box: left, top, right, bottom. */
const box = [0, 0, 0, 0];

/** The left and top of the box in place p by its anchor. */
function left(t: Tag, p: Place) {
  switch (p) {
    case Place.Home:
      return t.x + t.ox;
    case Place.AboveLeft:
      return t.x - t.w + 14;
    case Place.AboveRight:
      return t.x - 14;
    case Place.Right:
    case Place.RightUp:
    case Place.RightDown:
      return t.x + t.gap;
    case Place.Left:
    case Place.LeftUp:
    case Place.LeftDown:
      return t.x - t.gap - t.w;
    default:
      return t.x - t.w / 2;
  }
}

function top(t: Tag, p: Place) {
  switch (p) {
    case Place.Home:
      return t.y + t.oy;
    case Place.Below:
      return t.y + t.gap + 4;
    case Place.Right:
    case Place.Left:
      return t.y - t.h / 2;
    case Place.RightUp:
    case Place.LeftUp:
      return t.y - t.h - 2;
    case Place.RightDown:
    case Place.LeftDown:
      return t.y + 2;
    default:
      return t.y - t.gap - t.h;
  }
}

/** The box at (l, tp), slid back onto the stage (w x h) where it would run off; returns how far it slid. */
function onStage(t: Tag, l: number, tp: number, w: number, h: number) {
  const sx = Math.max(M - l, Math.min(0, w - M - (l + t.w)));
  const sy = Math.max(M - tp, Math.min(0, h - M - (tp + t.h)));
  box[0] = l + sx;
  box[1] = tp + sy;
  box[2] = box[0] + t.w;
  box[3] = box[1] + t.h;
  return Math.abs(sx) + 2 * Math.abs(sy);
}

function coverPlaced() {
  let area = 0;
  for (let i = 0; i < placed.length; i += 4) {
    const ox = Math.min(box[2], placed[i + 2]) - Math.max(box[0], placed[i]) + PAD;
    const oy = Math.min(box[3], placed[i + 3]) - Math.max(box[1], placed[i + 1]) + PAD;
    if (ox > 0 && oy > 0) area += ox * oy;
  }
  return area;
}

/**
 * How much the box covers of where the labels still to come would sit (px²): half for a label of the same rank, so
 * that two of a kind side by side each take a side; a tenth for lower ranks, which make room for themselves.
 */
function coverToCome(tags: readonly Tag[], from: number) {
  let area = 0;
  const rank = tags[from - 1].rank;
  for (let i = from * 4; i < home.length; i += 4) {
    if (!(shown[i / 4] > 0.01)) continue;
    const ox = Math.min(box[2], home[i + 2]) - Math.max(box[0], home[i]) + PAD;
    const oy = Math.min(box[3], home[i + 3]) - Math.max(box[1], home[i + 1]) + PAD;
    if (ox > 0 && oy > 0) area += ox * oy * (tags[i / 4].rank === rank ? 0.5 : 0.1);
  }
  return area;
}

/** The deepest overlap (px) of the box with a box placed so far. */
function depthPlaced() {
  let d = 0;
  for (let i = 0; i < placed.length; i += 4) {
    const ox = Math.min(box[2], placed[i + 2]) - Math.max(box[0], placed[i]);
    const oy = Math.min(box[3], placed[i + 3]) - Math.max(box[1], placed[i + 1]);
    if (ox > 0 && oy > 0) d = Math.max(d, Math.min(ox, oy));
  }
  return d;
}

/**
 * Shows a label or hides it. How far in it is (0 to 1) follows the scroll, and a reader who stopped half way was left with
 * a half-faded label: so from half on it is shown, before that hidden, and the CSS fades between the two (.mdl-label).
 */
export function showLabel(el: HTMLElement, o: number) {
  writeStyle(el, "opacity", o >= 0.5 ? "1" : "0", "0");
}

/**
 * Place every label for this frame on a stage w x h px, and write its transform and opacity. Returns true while a
 * label is still moving to a new place or fading as it gives way (the scene draws another frame).
 */
export function declutter(tags: readonly Tag[], w: number, h: number) {
  shown.length = 0;
  home.length = 0;
  placed.length = 0;
  for (const t of tags) {
    // An anchor off the stage takes its label with it, fading over the last few px.
    const out = Math.max(-t.x, t.x - w, -t.y, t.y - h, 0);
    shown.push(t.w && t.o * (1 - Math.min(1, out / 16)) >= 0.5 ? 1 : 0);
    onStage(t, left(t, Place.Home), top(t, Place.Home), w, h);
    home.push(box[0], box[1], box[2], box[3]);
  }
  let busy = false;
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    let o = shown[i];
    if (!o) {
      showLabel(t.el, 0);
      t.gone = 0;
      // Marked when it is in its window but its anchor is off the stage (for the label checks).
      const off = t.o > 0.5 && t.w ? "off" : "";
      if ((t.el.dataset.gave ?? "") !== off) t.el.dataset.gave = off;
      continue;
    }
    // Its present place while that stays clear; else the place that crowds least (home wins ties).
    let best = t.place;
    if (t.places.length) {
      let least = Infinity;
      for (let k = -1; k < t.places.length; k++) {
        const p = k < 0 ? Place.Home : t.places[k];
        const slid = onStage(t, left(t, p), top(t, p), w, h);
        const cost = coverPlaced() + coverToCome(tags, i + 1) + slid + (p === Place.Home ? 0 : 1) + (p === t.place ? 0 : 40);
        if (cost < least) {
          least = cost;
          best = p;
        }
      }
    }
    t.place = best;
    // Move toward the place rather than jump.
    const l0 = left(t, Place.Home);
    const t0 = top(t, Place.Home);
    const wantX = left(t, best) - l0;
    const wantY = top(t, best) - t0;
    t.dx = ease(t.dx, wantX, 0.5);
    t.dy = ease(t.dy, wantY, 0.5);
    if (t.dx !== wantX || t.dy !== wantY) busy = true;
    onStage(t, l0 + t.dx, t0 + t.dy, w, h);
    // No place clear: it fades out until one is, and never sits half faded over another (marked, for the label checks).
    const depth = depthPlaced();
    const goal = depth > 1 ? 1 : 0;
    t.gone = ease(t.gone, goal, 0.04);
    if (t.gone !== goal) busy = true;
    o *= 1 - Math.max(t.gone, Math.min(1, depth / 6));
    const gave = goal ? "1" : "";
    if ((t.el.dataset.gave ?? "") !== gave) t.el.dataset.gave = gave;
    if (o >= 0.5) placed.push(box[0], box[1], box[2], box[3]);
    // The CSS puts the box at (ox, oy) from the point it is given: give it the point that puts the box where it was placed.
    writeStyle(t.el, "transform", `translate3d(${(box[0] - t.ox).toFixed(1)}px, ${(box[1] - t.oy).toFixed(1)}px, 0)`);
    showLabel(t.el, o);
  }
  return busy;
}

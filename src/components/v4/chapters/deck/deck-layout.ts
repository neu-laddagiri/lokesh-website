/**
 * Where the cards go, in centimetres. Pure geometry (no three.js, no DOM
 * writes), shared by the page (scroll gating, the no-WebGL cards) and the
 * scene (world targets).
 *
 * CSS owns the arrangement: deck.css sets the --dck-* numbers per breakpoint
 * (columns, gaps, the spread box, the deck spot), so the server-rendered page
 * already has the right size and nothing shifts when the scene arrives.
 */

/** A poker-size card, the hero's project cards: 6.3 x 8.8 cm, 0.04 cm thick. */
export const CARD = { w: 6.3, d: 8.8, t: 0.04, r: 0.35 } as const;

/** Height of one card in a stack, with a hair of air. */
export const STACK_STEP = 0.045;

export type Spec = {
  /** CSS pixels per centimetre. */
  scale: number;
  cols: number;
  gapX: number;
  gapY: number;
  /** The spread box inside the region, cm from the region's top left. */
  spread: { x: number; y: number; w: number; h: number };
  /** Centre of the deck spot, cm from the region's top left. */
  deck: { x: number; y: number };
  /** Fan offset per card in the deck, cm. */
  fan: number;
  /** Rows sit in the middle of the spread box (true) or at its top (false). */
  center: boolean;
};

export type DeckGeometry = Spec & {
  /** Region's top left inside the canvas, CSS px. */
  ox: number;
  oy: number;
  /** Canvas size, CSS px. */
  width: number;
  height: number;
};

const num = (cs: CSSStyleDeclaration, name: string, fallback: number) => {
  const v = parseFloat(cs.getPropertyValue(name));
  return Number.isFinite(v) ? v : fallback;
};

/** Reads the arrangement from the region's CSS. */
export function readSpec(region: HTMLElement): Spec {
  const cs = getComputedStyle(region);
  const w = num(cs, "--dck-spread-w", 37.5);
  const rect = region.getBoundingClientRect();
  return {
    scale: rect.width / num(cs, "--dck-w", w),
    cols: Math.max(1, Math.round(num(cs, "--dck-cols", 5))),
    gapX: num(cs, "--dck-gx", 1.5),
    gapY: num(cs, "--dck-gy", 1.6),
    spread: { x: num(cs, "--dck-spread-x", 0), y: num(cs, "--dck-spread-y", 0), w, h: num(cs, "--dck-spread-h", 19.2) },
    deck: { x: num(cs, "--dck-deck-x", w / 2), y: num(cs, "--dck-deck-y", 27) },
    fan: num(cs, "--dck-fan", 0.42),
    center: num(cs, "--dck-center", 1) > 0.5,
  };
}

/** Centre of spread slot j when the spread holds n cards, cm in region space. */
export function slotCenter(s: Spec, j: number, n: number) {
  const perRow = Math.min(s.cols, n);
  const rows = Math.ceil(n / perRow);
  const row = Math.floor(j / perRow);
  const col = j % perRow;
  // A short last row is centred under the others.
  const inRow = row === rows - 1 ? n - row * perRow : perRow;
  const rowW = inRow * CARD.w + (inRow - 1) * s.gapX;
  const blockH = rows * CARD.d + (rows - 1) * s.gapY;
  const x0 = s.spread.x + (s.spread.w - rowW) / 2;
  const y0 = s.center ? s.spread.y + (s.spread.h - blockH) / 2 : s.spread.y;
  return { x: x0 + col * (CARD.w + s.gapX) + CARD.w / 2, y: y0 + row * (CARD.d + s.gapY) + CARD.d / 2 };
}

/** Small fixed irregularities so the deck looks handled, not rendered. */
function jitter(i: number) {
  const a = Math.sin((i + 1) * 12.9898) * 43758.5453;
  const b = Math.sin((i + 1) * 78.233) * 12345.6789;
  const fa = a - Math.floor(a) - 0.5;
  const fb = b - Math.floor(b) - 0.5;
  return { dx: fa * 0.1, dy: fb * 0.16, yaw: (fa + fb) * 0.018 };
}

/**
 * Card i's place in the deck: fanned by its index (card 0 to the right, as on
 * the hero's deck), lifted by its position k in the stack.
 */
export function deckPose(s: Spec, i: number, k: number, n: number) {
  const j = jitter(i);
  return {
    x: s.deck.x + ((n - 1) / 2 - i) * s.fan + j.dx,
    y: s.deck.y + j.dy,
    h: k * STACK_STEP,
    yaw: j.yaw,
  };
}

/** Footprint of the full deck, cm (for the printed outline). */
export function deckFootprint(s: Pick<Spec, "fan">, n: number) {
  return { w: CARD.w + (n - 1) * s.fan, d: CARD.d };
}

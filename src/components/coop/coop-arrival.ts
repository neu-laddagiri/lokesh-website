/**
 * The cut from the film to the card. The film's last frame is the badge lying on the desk; the card's own badge
 * starts exactly over it, in the same perspective, lifts off, and flies to its lanyard.
 */

/** Four corners in px, clockwise from the top left. */
export type Quad = readonly (readonly [number, number])[];

/** The film's last frame fades for 0.45 s; the badge leaves as it goes. */
const DELAY = 300;
const FLIGHT = 1000;
const FRAMES = 32;
/** How much nearer it comes on the way, as a share of its size. */
const LIFT = 0.07;

/** When the badge hangs on its strap, in ms after the card appears. */
export const LANDS_AT = DELAY + FLIGHT;

const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

type Box = { x: number; y: number; w: number; h: number };

/** The CSS matrix that puts a box of the element's own px onto four corners, in perspective. */
function matrixOnto({ x, y, w, h }: Box, [p0, p1, p2, p3]: Quad): string {
  const [dx1, dy1] = [p1[0] - p2[0], p1[1] - p2[1]];
  const [dx2, dy2] = [p3[0] - p2[0], p3[1] - p2[1]];
  const [sx, sy] = [p0[0] - p1[0] + p2[0] - p3[0], p0[1] - p1[1] + p2[1] - p3[1]];
  const den = dx1 * dy2 - dx2 * dy1;
  // From the unit square to the corners, then from the box to the unit square.
  const g = (sx * dy2 - dx2 * sy) / den / w;
  const k = (dx1 * sy - sx * dy1) / den / h;
  const a = (p1[0] - p0[0]) / w + g * p1[0];
  const b = (p3[0] - p0[0]) / h + k * p3[0];
  const d = (p1[1] - p0[1]) / w + g * p1[1];
  const e = (p3[1] - p0[1]) / h + k * p3[1];
  const cells = [a, d, 0, g, b, e, 0, k, 0, 0, 1, 0, p0[0] - a * x - b * y, p0[1] - d * x - e * y, 0, 1 - g * x - k * y];
  return `matrix3d(${cells.map((n) => +n.toFixed(8)).join(",")})`;
}

/**
 * Flies `el` in from the film. `from` is where the badge lay on the page; `badge` is the part of `el` those corners
 * belong to. It ends where the layout has it.
 */
export function flyFrom(el: HTMLElement, badge: HTMLElement, from: Quad): Animation {
  const frame = el.getBoundingClientRect();
  const box: Box = { x: 0, y: 0, w: badge.offsetWidth, h: badge.offsetHeight };
  for (let at: Element | null = badge; at instanceof HTMLElement && at !== el; at = at.offsetParent) {
    box.x += at.offsetLeft;
    box.y += at.offsetTop;
  }
  const rest: Quad = [
    [box.x, box.y],
    [box.x + box.w, box.y],
    [box.x + box.w, box.y + box.h],
    [box.x, box.y + box.h],
  ];
  const start = from.map(([x, y]) => [x - frame.left, y - frame.top] as const);
  const keyframes: Keyframe[] = Array.from({ length: FRAMES + 1 }, (_, i) => {
    const u = i / FRAMES;
    const t = easeInOut(u);
    const near = 1 + LIFT * Math.sin(Math.PI * u);
    const at = start.map(([x, y], n) => [x + (rest[n][0] - x) * t, y + (rest[n][1] - y) * t]);
    const cx = at.reduce((sum, p) => sum + p[0], 0) / 4;
    const cy = at.reduce((sum, p) => sum + p[1], 0) / 4;
    return { transform: matrixOnto(box, at.map(([x, y]) => [cx + (x - cx) * near, cy + (y - cy) * near] as const)) };
  });
  return el.animate(keyframes, { delay: DELAY, duration: FLIGHT, fill: "backwards" });
}

/** The board's own measure: 520 by 400 units, whatever its size on screen. y runs down. */
export const BOARD = { width: 520, height: 400 };

export type Thing = {
  id: string;
  name: string;
  /** Its outline: middle and size. */
  x: number;
  y: number;
  w: number;
  h: number;
  round?: true;
};

type State = "hung" | "held" | "loose" | "homing" | "resting";
type Body = Thing & {
  el: HTMLElement;
  shade: HTMLElement | null;
  state: State;
  /** Middle, turn (clockwise) and how fast each changes, a second. */
  px: number;
  py: number;
  turn: number;
  vx: number;
  vy: number;
  spin: number;
  /** Where it is held, from its middle, before turning; and the hand, which follows the pointer a little softly. */
  gx: number;
  gy: number;
  hand: { x: number; y: number; vx: number; vy: number };
  aim: { x: number; y: number };
  lift: number;
  still: number;
  from: { x: number; y: number; turn: number; at: number };
};

const GRAVITY = 2600;
const BOUNCE = 0.28;
const GRIP = 0.45;
const STEP = 1 / 240;
/** Hung things sit a touch off their outlines. */
const ASKEW = -0.02;
/** How near its own outline a thing has to be let go of to be hung again. */
const REACH = 22;
const HOME_MS = 320;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A corner (or the ball's edge) against the floor or a wall: the push back, and the rub along it. */
function contact(b: Body, rx: number, ry: number, nx: number, ny: number) {
  const inertia = b.round ? (b.w * b.w) / 8 : (b.w * b.w + b.h * b.h) / 12;
  const into = (b.vx - b.spin * ry) * nx + (b.vy + b.spin * rx) * ny;
  if (into >= 0) return;
  const arm = rx * ny - ry * nx;
  const push = (-(1 + (into < -90 ? BOUNCE : 0)) * into) / (1 + (arm * arm) / inertia);
  b.vx += push * nx;
  b.vy += push * ny;
  b.spin += (arm * push) / inertia;
  const tx = -ny, ty = nx;
  const along = (b.vx - b.spin * ry) * tx + (b.vy + b.spin * rx) * ty;
  const lever = rx * ty - ry * tx;
  const rub = clamp(-along / (1 + (lever * lever) / inertia), -GRIP * push, GRIP * push);
  b.vx += rub * tx;
  b.vy += rub * ty;
  b.spin += (lever * rub) / inertia;
}

function fall(b: Body) {
  b.vy += GRAVITY * STEP;
  b.px += b.vx * STEP;
  b.py += b.vy * STEP;
  b.turn += b.spin * STEP;
  b.spin *= 1 - 0.5 * STEP;
  const c = Math.cos(b.turn), s = Math.sin(b.turn);
  const points = b.round
    ? [[0, b.h / 2], [-b.w / 2, 0], [b.w / 2, 0]]
    : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [(i * b.w * c - j * b.h * s) / 2, (i * b.w * s + j * b.h * c) / 2]);
  let deep = 0, left = 0, right = 0;
  for (const [rx, ry] of points) {
    if (b.py + ry > BOARD.height) {
      deep = Math.max(deep, b.py + ry - BOARD.height);
      contact(b, rx, ry, 0, -1);
    }
    if (b.px + rx < 0) {
      left = Math.max(left, -b.px - rx);
      contact(b, rx, ry, 1, 0);
    }
    if (b.px + rx > BOARD.width) {
      right = Math.max(right, b.px + rx - BOARD.width);
      contact(b, rx, ry, -1, 0);
    }
  }
  b.py -= deep * 0.5;
  b.px += (left - right) * 0.5;
  if (deep && b.round) {
    b.vx *= 1 - 0.9 * STEP;
    b.spin *= 1 - 0.9 * STEP;
  }
  const slow = deep > 0 && Math.abs(b.vx) < 6 && Math.abs(b.vy) < 24 && Math.abs(b.spin) < 0.08;
  b.still = slow ? b.still + 1 : 0;
  if (b.still > 40) {
    b.state = "resting";
    b.vx = b.vy = b.spin = 0;
  }
}

/** Held at one point, it hangs from it: the hand's own start and stop swing it. */
function hang(b: Body, calm: boolean) {
  const { hand, aim } = b;
  const ax = (aim.x - hand.x) * 1400 - hand.vx * 74;
  const ay = (aim.y - hand.y) * 1400 - hand.vy * 74;
  hand.vx += ax * STEP;
  hand.vy += ay * STEP;
  hand.x += hand.vx * STEP;
  hand.y += hand.vy * STEP;
  const c = Math.cos(b.turn), s = Math.sin(b.turn);
  const ox = -(b.gx * c - b.gy * s), oy = -(b.gx * s + b.gy * c);
  const far = Math.hypot(ox, oy);
  if (calm) b.spin = 0;
  else {
    const inertia = (b.w * b.w + b.h * b.h) / 12;
    // Weight and the hand's jerk pull its middle under the hand.
    const pullX = -clamp(ax, -9000, 9000), pullY = GRAVITY - clamp(ay, -9000, 9000);
    b.spin += ((ox * pullY - oy * pullX) / (inertia + far * far)) * STEP;
    b.spin *= 1 - 5.5 * STEP;
  }
  b.turn += b.spin * STEP;
  b.px = hand.x + ox;
  b.py = hand.y + oy;
  b.vx = hand.vx - b.spin * oy;
  b.vy = hand.vy + b.spin * ox;
}

/** Makes the things on a board ones to pick up, drop and hang back. Returns what lets go of them. */
export function mountBoard(board: HTMLElement, things: readonly Thing[], told: (id: string, hung: boolean) => void) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const bodies = new Map<HTMLElement, Body>();
  let frame = 0, last = 0, owed = 0, top = 1, scale = 1;

  for (const t of things) {
    const el = board.querySelector<HTMLElement>(`[data-thing="${t.id}"]`);
    if (!el) continue;
    bodies.set(el, {
      ...t, el, shade: el.querySelector<HTMLElement>("[data-shade]"), state: "hung",
      px: t.x, py: t.y, turn: ASKEW, vx: 0, vy: 0, spin: 0, gx: 0, gy: 0, hand: { x: 0, y: 0, vx: 0, vy: 0 },
      aim: { x: 0, y: 0 }, lift: 0, still: 0, from: { x: 0, y: 0, turn: 0, at: 0 },
    });
  }

  const draw = (b: Body) => {
    b.el.style.transform = `translate3d(${((b.px - b.x) * scale).toFixed(2)}px, ${((b.py - b.y) * scale).toFixed(2)}px, 0) rotate(${b.turn.toFixed(4)}rad)`;
    // The light stays where it is while the thing turns; held, it is further off the board.
    const c = Math.cos(b.turn), s = Math.sin(b.turn);
    const x = (4 + 7 * b.lift) * scale, y = (6 + 13 * b.lift) * scale;
    if (b.shade) b.shade.style.transform = `translate(${(x * c + y * s).toFixed(2)}px, ${(y * c - x * s).toFixed(2)}px)`;
  };

  const hung = (b: Body) => {
    b.state = "hung";
    [b.px, b.py, b.turn, b.vx, b.vy, b.spin, b.lift] = [b.x, b.y, ASKEW, 0, 0, 0, 0];
    b.el.style.zIndex = "";
    told(b.id, true);
  };

  const goHome = (b: Body) => {
    // The short way round, right side up.
    b.turn -= Math.round((b.turn - ASKEW) / (2 * Math.PI)) * 2 * Math.PI;
    b.from = { x: b.px, y: b.py, turn: b.turn, at: performance.now() };
    b.state = "homing";
    if (!calm.matches) return;
    hung(b);
    draw(b);
  };

  const drop = (b: Body) => {
    b.state = "loose";
    b.still = 0;
    told(b.id, false);
    if (!calm.matches) return;
    b.turn = b.h > 2 * b.w ? Math.PI / 2 : 0;
    b.py = BOARD.height - (b.h > 2 * b.w ? b.w : b.h) / 2;
    b.px = clamp(b.px, Math.max(b.w, b.h) / 2, BOARD.width - Math.max(b.w, b.h) / 2);
    b.state = "resting";
  };

  const tick = (now: number) => {
    const dt = last ? Math.min(1 / 30, (now - last) / 1000) : 1 / 60;
    last = now;
    // Whole steps only; what is left over is owed to the next frame.
    owed += dt;
    const steps = Math.floor(owed / STEP);
    owed -= steps * STEP;
    let busy = false;
    for (const b of bodies.values()) {
      if (b.state === "hung" || (b.state === "resting" && b.lift < 0.01)) continue;
      busy = true;
      b.lift += ((b.state === "held" ? 1 : 0) - b.lift) * Math.min(1, dt * 14);
      if (b.state === "homing") {
        const p = clamp((now - b.from.at) / HOME_MS, 0, 1);
        // A little past, and back: it clicks into place.
        const q = 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
        b.px = b.from.x + (b.x - b.from.x) * q;
        b.py = b.from.y + (b.y - b.from.y) * q;
        b.turn = b.from.turn + (ASKEW - b.from.turn) * q;
        if (p === 1) hung(b);
      } else if (b.state !== "resting") {
        for (let n = steps; n > 0 && (b.state === "held" || b.state === "loose"); n--) {
          if (b.state === "held") hang(b, calm.matches);
          else fall(b);
        }
      }
      draw(b);
    }
    frame = busy ? requestAnimationFrame(tick) : 0;
    if (!busy) last = 0;
  };
  const go = () => {
    frame ||= requestAnimationFrame(tick);
  };

  /** The pointer, in the board's units, kept on the board. */
  const at = (e: PointerEvent) => {
    const r = board.getBoundingClientRect();
    scale = r.width / BOARD.width;
    return { x: clamp((e.clientX - r.left) / scale, 4, BOARD.width - 4), y: clamp((e.clientY - r.top) / scale, 0, BOARD.height - 4) };
  };
  const overOutline = (b: Body, p: { x: number; y: number }) =>
    (Math.abs(p.x - b.x) < b.w / 2 + REACH && Math.abs(p.y - b.y) < b.h / 2 + REACH) || Math.hypot(b.px - b.x, b.py - b.y) < 2 * REACH;

  let held: Body | null = null;
  let was: State = "hung";
  let start = { x: 0, y: 0 };
  let moved = false;

  const down = (e: PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>("[data-thing]");
    const b = el && bodies.get(el);
    if (!b || held || e.button) return;
    const p = at(e);
    el.setPointerCapture(e.pointerId);
    held = b;
    was = b.state === "homing" ? "hung" : b.state;
    start = { x: e.clientX, y: e.clientY };
    moved = false;
    const c = Math.cos(b.turn), s = Math.sin(b.turn);
    const dx = p.x - b.px, dy = p.y - b.py;
    [b.gx, b.gy] = [dx * c + dy * s, dy * c - dx * s];
    b.hand = { ...p, vx: 0, vy: 0 };
    b.aim = p;
  };
  const move = (e: PointerEvent) => {
    if (!held) return;
    const b = held;
    if (!moved) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
      moved = true;
      b.state = "held";
      b.el.style.zIndex = String(++top);
      b.el.dataset.held = "";
      if (was === "hung") told(b.id, false);
      go();
    }
    b.aim = at(e);
    board.toggleAttribute("data-over", overOutline(b, b.aim));
    board.dataset.for = b.id;
  };
  const up = (e: PointerEvent) => {
    if (!held) return;
    const b = held;
    held = null;
    delete b.el.dataset.held;
    delete board.dataset.for;
    board.removeAttribute("data-over");
    if (!moved) return;
    if (e.type === "pointerup" && overOutline(b, at(e))) goHome(b);
    else drop(b);
    go();
  };
  /** A tap, or Enter: knocks it off, or hangs it back. */
  const click = (e: MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>("[data-thing]");
    const b = el && bodies.get(el);
    if (!b) return;
    if (moved) {
      moved = false;
      return;
    }
    scale = board.getBoundingClientRect().width / BOARD.width;
    if (b.state === "hung") {
      b.vx = (Math.random() - 0.5) * 220;
      b.vy = -260;
      b.spin = (Math.random() - 0.5) * 5;
      b.el.style.zIndex = String(++top);
      drop(b);
    } else goHome(b);
    draw(b);
    go();
  };
  const resize = new ResizeObserver(() => {
    scale = board.getBoundingClientRect().width / BOARD.width;
    for (const b of bodies.values()) if (b.state !== "hung") draw(b);
  });
  resize.observe(board);

  board.addEventListener("pointerdown", down);
  board.addEventListener("pointermove", move);
  board.addEventListener("pointerup", up);
  board.addEventListener("pointercancel", up);
  board.addEventListener("click", click);
  return () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
    board.removeEventListener("pointerdown", down);
    board.removeEventListener("pointermove", move);
    board.removeEventListener("pointerup", up);
    board.removeEventListener("pointercancel", up);
    board.removeEventListener("click", click);
  };
}

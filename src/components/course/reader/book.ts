/**
 * The open document as a book on the desk. Its pages lie as plain canvases; while one turns, that sheet is drawn in
 * WebGL (curl.ts) over them. It can be pulled by hand anywhere, tapped, or turned from the keys and buttons.
 */
import { createCurl, foldTo, type Curl, type Fold, type Point } from "./curl";
import type { Doc } from "./pages";

export type View = { pages: number[]; first: boolean; last: boolean; zoomed: boolean };
export type Parts = Record<"stage" | "gap" | "room" | "book" | "left" | "right", HTMLElement> & { curl: HTMLCanvasElement };
export type Setup = { count: number; ratio: number; start: number; picture: (n: number) => string | undefined; told: (view: View) => void };
export type Book = {
  /** The PDF has arrived: from here on the pages are drawn from it. */
  give(doc: Doc): void;
  turn(by: 1 | -1, keyed?: boolean): void;
  go(page: number): void;
  zoom(on: boolean, at?: Point): void;
  /** Moves over a zoomed page, in screens. */
  pan(x: number, y: number): void;
  /** Where page n lies on the screen now, or null when it is not one of the open ones. */
  place(n: number): DOMRect | null;
  dispose(): void;
};

/** One sheet on its way over: held at `from`, carried to `at`. `run` is the way it goes by itself. */
type Turn = {
  sheet: number;
  from: Point;
  at: Point;
  aim: Point;
  peel: boolean;
  frames: number;
  run: { e0: number; e1: number; dy: number; t0: number; ms: number; ease: (s: number) => number } | null;
};
type Held = { id: number; x: number; y: number; at: Point; time: number; way: 0 | 1 | -1; end: boolean; free: boolean; touch: boolean; trail: { x: number; t: number }[] };

const FLAT: Fold = { dirX: 1, dirY: 0, edge: 1e6, radius: 0 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const over = (s: number) => mix(s, s * s * (3 - 2 * s), 0.6);
const land = (s: number) => 1 - (1 - s) ** 2.4;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
let shown = false;

export function mountBook(parts: Parts, { count, ratio, start, picture, told }: Setup): Book {
  const { stage, gap, room, book, left, right } = parts;
  const dim = document.documentElement.classList.contains("dark") ? 0.9 : 1;
  let doc: Doc | null = null;
  let curl: Curl | null = null;
  let spread = false;
  let zoomed = false;
  let w = 0, h = 0, sharp = 1;
  let middle = { x: 0, y: 0 };
  /** How many sheets lie on the left. */
  let turned = 0;
  let turn: Turn | null = null;
  let held: Held | null = null;
  let frame = 0, before = 0;
  let dead = false;

  const rightOf = (t: number) => (spread ? 2 * t + 1 : t + 1);
  const leftOf = (t: number) => (spread ? 2 * t : 0);
  const most = () => (spread ? count >> 1 : count - 1);
  const real = (n: number) => n >= 1 && n <= count;
  const open = () => [leftOf(turned), rightOf(turned)].filter(real);

  /* The pages. A page is its picture or its number until it is drawn from the PDF. */
  const leaves = new Map<number, HTMLElement>();
  const drawings = new Map<number, HTMLCanvasElement>();
  const spoiled = new Set<number>();
  let job: { stop: () => void; stopped: boolean } | null = null;

  const leafOf = (n: number) => {
    let leaf = leaves.get(n);
    if (!leaf) {
      leaf = document.createElement("div");
      leaf.className = "rdr-leaf";
      leaf.dataset.n = String(n);
      const src = picture(n);
      if (src) {
        const image = new Image();
        image.alt = "";
        image.src = src;
        leaf.append(image);
      }
      leaves.set(n, leaf);
    }
    return leaf;
  };
  const lay = (holder: HTMLElement, n: number) => {
    holder.style.visibility = real(n) ? "" : "hidden";
    if (!real(n)) return holder.replaceChildren();
    const leaf = leafOf(n);
    if (leaf.parentNode !== holder) holder.replaceChildren(leaf);
  };
  const wanted = () => {
    const near = zoomed ? [] : [rightOf(turned + 1), leftOf(turned + 1), rightOf(turned - 1), leftOf(turned - 1)];
    return [leftOf(turned), rightOf(turned), ...near].filter((n, i, all) => real(n) && all.indexOf(n) === i);
  };
  const work = async (): Promise<void> => {
    if (job || !doc || dead || !w) return;
    const width = Math.round(w * sharp), height = Math.round(h * sharp);
    const list = wanted();
    const n = list.find((k) => !spoiled.has(k) && drawings.get(k)?.width !== width);
    if (!n) return stock();
    const { done, stop } = doc.draw(n, width, height);
    const mine = (job = { stop, stopped: false });
    try {
      const canvas = await done;
      if (dead) return;
      drawings.set(n, canvas);
      leafOf(n).replaceChildren(canvas);
      forget(n);
      for (const k of drawings.keys()) {
        if (drawings.size <= 8) break;
        if (list.includes(k) || leaves.get(k)?.isConnected) continue;
        drawings.get(k)!.width = 0;
        drawings.delete(k);
        leaves.delete(k);
        forget(k);
      }
    } catch {
      if (!mine.stopped) spoiled.add(n);
    }
    job = null;
    return work();
  };
  const redraw = () => {
    if (job) {
      job.stopped = true;
      job.stop();
    } else void work();
  };

  /* The same pages on the graphics card, for the sheets that can turn next. */
  const textures = new Map<number, WebGLTexture>();
  let blank: HTMLCanvasElement | null = null;
  const forget = (n: number) => {
    const texture = textures.get(n);
    if (texture) curl?.drop(texture);
    textures.delete(n);
  };
  const textureOf = (n: number) => {
    let texture = textures.get(n);
    if (!texture) {
      const image = leafOf(n).querySelector("img");
      if (!blank) {
        blank = document.createElement("canvas");
        blank.width = blank.height = 8;
        const pen = blank.getContext("2d")!;
        pen.fillStyle = "#fff";
        pen.fillRect(0, 0, 8, 8);
      }
      texture = curl!.keep(drawings.get(n) ?? (image?.complete && image.naturalWidth ? image : blank))!;
      textures.set(n, texture);
    }
    return texture;
  };
  const idle = (then: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(then, { timeout: 600 }) : setTimeout(then, 60));
  const stock = () => {
    if (!curl || zoomed || dead || turn) return;
    const next = [rightOf(turned), leftOf(turned + 1), rightOf(turned - 1), leftOf(turned)].filter(real);
    for (const n of [...textures.keys()]) if (!next.includes(n)) forget(n);
    const missing = next.find((n) => !textures.has(n) && drawings.has(n));
    if (missing) {
      idle(() => {
        if (!dead && curl && !turn && !textures.has(missing) && drawings.has(missing)) textureOf(missing);
        stock();
      });
    }
  };

  /* Where the book lies. A cover, or a last page on its own, sits in the middle. */
  const shiftOf = (t: number) => (!spread || !real(leftOf(t)) ? -w / 2 : real(rightOf(t)) ? 0 : w / 2);
  const put = (shift: number) => {
    book.style.transform = `translate(${turn ? middle.x + shift : Math.round(middle.x + shift)}px, ${middle.y}px)`;
  };
  const stack = (sheets: number, side: 1 | -1) =>
    Array.from({ length: Math.min(6, sheets) }, (_, i) => `${side * (i + 1) * 1.25}px ${(i + 1) * 0.9}px 0 ${i % 2 ? "#f4f2ec" : "#bdb9af"}`).join(", ") || "0 0 #0000";
  /** Two pages side by side dip at the spine. */
  const pair = (t: number) => book.toggleAttribute("data-pair", real(leftOf(t)) && real(rightOf(t)));
  const view = (): View => ({ pages: open(), first: turned === 0, last: turned === most(), zoomed });
  const settle = () => {
    lay(left, leftOf(turned));
    lay(right, rightOf(turned));
    left.style.setProperty("--stack", stack(turned - 1, -1));
    right.style.setProperty("--stack", stack(most() - turned - (spread && !real(rightOf(most())) ? 1 : 0), 1));
    put(shiftOf(turned));
    pair(turned);
    told(view());
    redraw();
  };
  const fit = () => {
    const s = stage.getBoundingClientRect(), g = gap.getBoundingClientRect();
    if (!g.width || !g.height) return;
    if (turn) finish(turn.run?.e1 === 1);
    const narrow = g.width < 700;
    const bw = g.width - (narrow ? 24 : 112), bh = g.height - (narrow ? 16 : 36);
    const one = Math.min(bw, bh / ratio), two = Math.min(bw / 2, bh / ratio);
    const both = ratio > 1 && count > 1 && two >= 300 && two > one * 0.7;
    const lead = open()[0] ?? start;
    spread = both;
    turned = spread ? lead >> 1 : lead - 1;
    const small = Math.floor(both ? two : one);
    w = !zoomed ? small : Math.round(ratio > 1 ? clamp(small * 1.7, 820, 1100) : small * 1.9);
    h = Math.round(w * ratio);
    sharp = Math.min(devicePixelRatio || 1, Math.sqrt(5.5e6 / (w * h)));
    const top = g.top - s.top, below = s.bottom - g.bottom;
    const wide = zoomed ? Math.max(s.width, (spread ? 2 * w : w) + 48) : s.width;
    // Always a little taller than the stage: a layer lets the wheel and a finger through only where it can scroll down.
    const tall = zoomed ? Math.max(s.height + 2, h + top + below + 32) : s.height;
    room.style.cssText = `width:${wide}px;height:${tall}px`;
    middle = zoomed ? { x: wide / 2, y: Math.round(Math.max(top + 16, (tall - h) / 2)) } : { x: g.left - s.left + g.width / 2, y: Math.round(top + (g.height - h) / 2) };
    book.style.setProperty("--w", `${w}px`);
    book.style.setProperty("--h", `${h}px`);
    stage.toggleAttribute("data-zoom", zoomed);
    if (curl && !zoomed) sizeCurl();
    settle();
  };
  const sizeCurl = () => {
    const space = Math.round(w * 0.3);
    const area = ((spread ? 2 : 1) * w + 2 * space) * (h + 2 * space);
    curl!.size({ w, h }, spread, space, Math.min(devicePixelRatio || 1, Math.sqrt(5e6 / area)));
  };

  /* Turning. */
  const kick = () => {
    if (!frame) {
      before = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  const lift = (y: number) => (y > h / 2 ? 0.13 : -0.13) * h;
  const path = (from: Point, e: number): Point => ({ x: from.x * Math.cos(Math.PI * e), y: from.y - lift(from.y) * Math.sin(Math.PI * e) });
  const along = (t: Turn) => Math.acos(clamp(t.at.x / t.from.x, -1, 1)) / Math.PI;
  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(48, now - before);
    before = now;
    const t = turn;
    if (!t || dead) return;
    if (t.run) {
      const { e0, e1, dy, t0, ms, ease } = t.run;
      const s = clamp((now - t0) / ms, 0, 1);
      const p = path(t.from, mix(e0, e1, ease(s)));
      t.at = { x: p.x, y: p.y + dy * (1 - ease(s)) };
      if (s === 1) return finish(e1 === 1);
    } else {
      const k = 1 - Math.exp(-dt / 36);
      t.at = { x: mix(t.at.x, t.aim.x, k), y: mix(t.at.y, t.aim.y, k) };
    }
    paint(t);
    if (t.run || t.frames < 3 || Math.hypot(t.aim.x - t.at.x, t.aim.y - t.at.y) > 0.3) frame = requestAnimationFrame(tick);
  };
  const paint = (t: Turn) => {
    const far = clamp((t.from.x - t.at.x) / (2 * t.from.x), 0, 1);
    const back = spread ? leftOf(t.sheet + 1) : 0;
    curl!.draw(foldTo(h, t.from, t.at, w * 0.15) ?? FLAT, textureOf(rightOf(t.sheet)), real(back) ? textureOf(back) : null, {
      dim,
      fade: spread ? 1 : 1 - smooth(0.6, 0.96, far),
      gutter: [real(leftOf(t.sheet)) ? 1 : 0, real(rightOf(t.sheet + 1)) && real(back) ? 1 : 0],
    });
    put(mix(shiftOf(t.sheet), shiftOf(t.sheet + 1), smooth(0, 1, far)));
    // The sheet is on the screen from its first frame; what lies under it is laid in the next.
    if (++t.frames === 2) {
      lay(left, leftOf(t.sheet));
      lay(right, rightOf(t.sheet + 1));
      pair(t.sheet + 1);
    }
  };
  const finish = (gone: boolean) => {
    if (!turn) return;
    turned = turn.sheet + (gone ? 1 : 0);
    turn = null;
    settle();
    requestAnimationFrame(() => requestAnimationFrame(() => !turn && !dead && curl?.clear()));
  };
  const begin = (sheet: number, from: Point, at: Point): Turn => {
    turn = { sheet, from, at, aim: at, peel: false, frames: 0, run: null };
    kick();
    return turn;
  };
  const run = (t: Turn, e1: 0 | 1, ms: number, ease: (s: number) => number) => {
    const e0 = along(t);
    t.peel = false;
    t.run = { e0, e1, dy: t.at.y - path(t.from, e0).y, t0: performance.now(), ms, ease };
    kick();
  };
  const curls = () => curl && !curl.gone() && !calm() && !zoomed;
  const swap = () => {
    settle();
    for (const page of [left, right]) page.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 170, easing: "ease-out" });
    if (zoomed) stage.scrollTo({ top: 0, left: spread ? middle.x - w - 24 : stage.scrollLeft, behavior: "instant" });
  };
  /* Before the first page and after the last there is nothing to turn: the book itself gives a little, and comes back. */
  let giving: Animation | null = null;
  const ends = (by: 1 | -1) => (by > 0 ? turned >= most() : turned <= 0);
  const give = (x: number) => Math.sign(x) * w * 0.5 * (1 - 1 / ((Math.abs(x) * 1.1) / w + 1));
  const comeBack = () => {
    const from = book.style.translate;
    if (!from) return;
    book.style.translate = "";
    giving = book.animate([{ translate: from }, { translate: "0px" }], { duration: 360, easing: OUT });
  };
  const nudge = (by: 1 | -1) => {
    if (calm() || zoomed || giving?.playState === "running") return;
    giving = book.animate([{ translate: "0px", easing: "ease-out" }, { translate: `${-by * 12}px`, offset: 0.35, easing: "ease-in-out" }, { translate: "0px" }], 260);
  };

  /** `keyed`: a key is pressed again and again, so the page is over at once. */
  const turnBy = (by: 1 | -1, keyed = false) => {
    let quick = 1;
    if (turn && !turn.peel) {
      finish(turn.run?.e1 === 1);
      quick = 0.6;
    }
    if (ends(by)) return nudge(by);
    const sheet = by > 0 ? turned : turned - 1;
    if (!curls()) {
      if (turn) finish(false);
      turned += by;
      return swap();
    }
    if (turn && turn.sheet !== sheet) finish(false);
    const from = { x: w, y: h * 0.88 };
    const t = turn ?? begin(sheet, from, by > 0 ? from : { x: -w, y: from.y });
    run(t, by > 0 ? 1 : 0, keyed ? 240 : (w < 420 ? 620 : 780) * quick, over);
  };

  /* By hand. */
  const spot = (e: { clientX: number; clientY: number }): Point => {
    const r = book.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const cornerAt = (p: Point): { sheet: number; from: Point } | null => {
    const x = Math.abs(p.x);
    const near = p.y > h / 2 ? h - p.y : p.y;
    if ((p.x < 0 && !spread) || x > w + 6 || x < w * 0.84 || near > h * 0.16 || near < -6) return null;
    const sheet = p.x > 0 ? turned : turned - 1;
    return sheet < 0 || sheet >= most() ? null : { sheet, from: { x: w, y: p.y > h / 2 ? h : 0 } };
  };
  const hover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !curls() || (turn && !turn.peel)) return;
    const p = spot(e);
    const corner = cornerAt(p);
    if (turn && (!corner || corner.sheet !== turn.sheet || corner.from.y !== turn.from.y)) {
      const t = turn;
      return run(t, t.at.x > 0 ? 0 : 1, 260, land);
    }
    if (!corner) return;
    const t = turn ?? begin(corner.sheet, corner.from, { x: p.x > 0 ? w : -w, y: corner.from.y });
    t.peel = true;
    t.aim = { x: mix(p.x > 0 ? w : -w, p.x, 0.9), y: mix(corner.from.y, p.y, 0.9) };
    kick();
  };
  const grab = (hand: Held, by: 1 | -1) => {
    const sheet = by > 0 ? turned : turned - 1;
    const y = clamp(hand.at.y, 0, h);
    const x = Math.abs(hand.at.x);
    // The paper sticks to the finger where it was touched; near the spine, or from off the sheet, its edge is taken.
    const direct = x > w * 0.35 && x <= w && (by > 0 ? hand.at.x > 0 : spread && hand.at.x < 0);
    hand.free = !direct && (by > 0 || spread);
    const from = { x: direct ? x : w, y };
    begin(sheet, from, { x: by > 0 ? from.x : -from.x, y });
  };
  const fingers = new Map<number, Point>();
  let pinch = 0;
  let tap = { t: 0, x: 0, y: 0 };
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const letGo = (e1?: 0 | 1) => {
    if (turn && !turn.run && !turn.peel) run(turn, e1 ?? (along(turn) > 0.5 ? 1 : 0), 160 + 420 * Math.abs((e1 ?? (along(turn) > 0.5 ? 1 : 0)) - along(turn)), land);
    comeBack();
    held = null;
    stage.removeAttribute("data-held");
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {
        pinch = apart();
        return letGo();
      }
    }
    if (e.button !== 0 || fingers.size > 1) return;
    if (turn && !turn.peel && turn.run) finish(turn.run.e1 === 1);
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: spot(e), time: e.timeStamp, way: 0, end: false, free: false, touch: e.pointerType !== "mouse", trail: [] };
  };
  const onMove = (e: PointerEvent) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && pinch) {
      const [a, b] = [...fingers.values()];
      const grown = apart() / pinch;
      if (zoomed ? grown < 0.86 : grown > 1.16) {
        pinch = 0;
        zoom(!zoomed, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
      return;
    }
    if (!held) return hover(e);
    if (e.pointerId !== held.id || zoomed) return;
    // The button came up where the page couldn't hear it.
    if (!held.touch && !e.buttons) return letGo();
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (!held.way) {
      const by = dx < 0 ? 1 : -1;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * 0.8 || calm()) return;
      const peeled = turn?.peel ? turn : null;
      if (peeled) {
        peeled.peel = false;
        held.way = peeled.at.x > 0 ? 1 : -1;
      } else {
        held.end = ends(by);
        if (!held.end) {
          if (!curls()) return;
          grab(held, by);
        }
        held.way = by;
      }
      giving?.cancel();
      stage.setAttribute("data-held", "");
      stage.setPointerCapture(e.pointerId);
    }
    if (held.end) {
      if (dx * held.way < 0) book.style.translate = `${give(dx)}px`;
      else {
        // Back past where it began: from here it may be a page after all.
        book.style.translate = "";
        Object.assign(held, { way: 0, end: false, x: e.clientX, y: e.clientY, at: spot(e) });
      }
      return;
    }
    if (!turn) return;
    const p = spot(e);
    turn.aim = held.free ? { x: held.way * w + dx * 1.7, y: clamp(held.at.y, 0, h) + dy } : p;
    held.trail.push({ x: e.clientX, t: e.timeStamp });
    while (held.trail.length > 2 && e.timeStamp - held.trail[0].t > 80) held.trail.shift();
    kick();
  };
  const onUp = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch = 0;
    if (!held || held.id !== e.pointerId) return;
    const hand = held;
    if (hand.way) {
      const a = hand.trail[0], b = hand.trail[hand.trail.length - 1];
      const speed = a && b && b.t > a.t && e.timeStamp - b.t < 90 ? (b.x - a.x) / (b.t - a.t) : 0;
      return letGo(e.type === "pointercancel" ? undefined : speed < -0.35 ? 1 : speed > 0.35 ? 0 : undefined);
    }
    held = null;
    if (e.type === "pointercancel" || e.timeStamp - hand.time > 600 || Math.hypot(e.clientX - hand.x, e.clientY - hand.y) > 9) return;
    if (hand.touch) {
      const twice = e.timeStamp - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 34;
      tap = { t: twice ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
      if (twice) return zoom(!zoomed, { x: e.clientX, y: e.clientY });
      const across = e.clientX / innerWidth;
      if (!zoomed && (across > 0.76 || across < 0.24)) turnBy(across > 0.5 ? 1 : -1);
      return;
    }
    const inside = hand.at.y >= 0 && hand.at.y <= h && hand.at.x <= w && hand.at.x >= (spread ? -w : 0);
    if (!zoomed && inside) turnBy(hand.at.x > (spread ? 0 : w * 0.35) ? 1 : -1);
  };
  const onLeave = () => {
    if (turn?.peel && !held) run(turn, turn.at.x > 0 ? 0 : 1, 260, land);
  };
  // One flick of the wheel turns one page; the rest of the flick is let pass.
  let rolled = 0, lastRoll = 0;
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 1 && e.deltaY < 0 !== zoomed) zoom(e.deltaY < 0, { x: e.clientX, y: e.clientY });
      return;
    }
    if (zoomed) return;
    if (e.timeStamp - lastRoll > 160) rolled = 0;
    lastRoll = e.timeStamp;
    if (rolled === Infinity) return;
    rolled += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(rolled) > 40) {
      turnBy(rolled > 0 ? 1 : -1);
      rolled = Infinity;
    }
  };

  const zoom = (on: boolean, at?: Point) => {
    if (on === zoomed || dead) return;
    if (turn) finish(turn.run?.e1 === 1);
    const was = { r: book.getBoundingClientRect(), w };
    const s = stage.getBoundingClientRect();
    const p = at ?? { x: s.left + s.width / 2, y: s.top + s.height * 0.4 };
    const fx = (p.x - was.r.left) / w, fy = (p.y - was.r.top) / h;
    zoomed = on;
    fit();
    let r = book.getBoundingClientRect();
    if (on && !at) stage.scrollTo({ top: 0, left: middle.x + shiftOf(turned) - (real(leftOf(turned)) ? w : 0) - 24, behavior: "instant" });
    else if (on) {
      stage.scrollBy({ left: r.left + fx * w - p.x, top: r.top + fy * h - p.y, behavior: "instant" });
      r = book.getBoundingClientRect();
    } else stage.scrollTo({ top: 0, left: 0, behavior: "instant" });
    r = book.getBoundingClientRect();
    if (!calm()) {
      const to = book.style.transform;
      book.animate([{ transform: `translate(${was.r.left - r.left}px, ${was.r.top - r.top}px) ${to} scale(${was.w / w})` }, { transform: `translate(0px, 0px) ${to} scale(1)` }], { duration: 280, easing: OUT });
    }
  };

  // The first book opened shows, once, that its pages lift.
  const hint = () => {
    if (shown || dead || turn || held || turned >= most() || !curls()) return;
    shown = true;
    const from = { x: w, y: h };
    const t = begin(turned, from, from);
    t.aim = { x: w * 0.72, y: h * 0.9 };
    setTimeout(() => turn === t && !t.run && !held && run(t, 0, 420, land), 420);
  };
  const ready = async () => {
    const made = await createCurl(parts.curl);
    if (dead) return made?.dispose();
    curl = made;
    if (!curl) return;
    if (!zoomed) sizeCurl();
    stock();
    setTimeout(hint, 500);
  };

  turned = start - 1;
  const watch = new ResizeObserver(() => fit());
  fit();
  watch.observe(gap);
  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("wheel", onWheel, { passive: false });

  return {
    give(next) {
      doc = next;
      void work();
      if (!calm()) idle(() => void ready());
    },
    turn: turnBy,
    go(page) {
      if (turn) finish(turn.run?.e1 === 1);
      const to = spread ? page >> 1 : page - 1;
      if (to === turned) return;
      turned = to;
      swap();
    },
    zoom,
    pan: (x, y) => stage.scrollBy({ left: x * stage.clientWidth, top: y * stage.clientHeight, behavior: calm() ? "instant" : "smooth" }),
    place(n) {
      const holder = n === leftOf(turned) ? left : n === rightOf(turned) ? right : null;
      return holder?.getBoundingClientRect() ?? null;
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      job?.stop();
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("wheel", onWheel);
      curl?.dispose();
      for (const canvas of drawings.values()) canvas.width = 0;
      doc?.close();
    },
  };
}

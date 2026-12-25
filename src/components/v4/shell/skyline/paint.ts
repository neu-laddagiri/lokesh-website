import { skyAt, spot } from "./sky";
import data from "./skyline.json";
import { STARS } from "./stars";

/*
 * Boston from across the Charles in pen and ink, on two canvases: the city in front, and behind it whatever changes
 * with the hour (the sun, the moon, the stars and the lit windows). The pen goes over the city once, from left to
 * right. Each frame only adds the ink laid since the last one, so the drawing costs next to nothing and then stands.
 */

const [LEFT, RIGHT] = data.x;
/** Metres from the street to the top edge of the drawing. */
const TOP = 330;
/** What the narrowest frame shows, in metres, and where that ends: the Berkeley Building to One Dalton. */
const NARROW = 1000;
const NARROW_END = 1440;
/** The half of the sky in front of someone looking south-east goes across the frame, from this bearing on. */
const FIRST = 35;
/** How high on the drawing, in metres, a thing this many degrees above the horizon stands: steeper low down, where the winter sun is. */
const rise = (up: number) => TOP * 0.97 * (1 - (1 - up / 90) ** 1.6);
/** Seconds the pen takes to cross the frame. */
const SWEEP = 2;

type Frame = { w: number; h: number; dpr: number; k: number; left: number; wide: number };
/** One stroke of the pen: its points in pixels, when it starts, how long it takes and how far it has got. */
type Stroke = { at: number[]; from: number; lasts: number; done: number };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The same hand every time: a small seeded random number generator. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** All of the city where there is room for it, less and less of its far end where there is not. */
function frameOf(w: number, h: number): Frame {
  const k = h / TOP;
  const wide = Math.min(w / k, RIGHT - LEFT);
  const end = NARROW_END + ((RIGHT - NARROW_END) * (wide - NARROW)) / (RIGHT - LEFT - NARROW);
  return { w, h, dpr: Math.min(window.devicePixelRatio || 1, 3), k, left: end - wide, wide };
}

/** Low roofs as one line of steps. */
function roofline() {
  const r = data.roofs;
  const line: number[] = [];
  for (let i = 0; i + 2 < r.length; i += 2) line.push(r[i], r[i + 1], r[i + 2], r[i + 1]);
  return line;
}

/** The pen strokes and the hatching a frame needs, each with its moment. */
function inkFor(f: Frame) {
  const random = seeded(7);
  const X = (x: number) => (x - f.left) * f.k;
  const Y = (y: number) => f.h - 1 - y * f.k;
  const when = (x: number) => SWEEP * clamp((x - f.left) / f.wide, 0, 1);
  const strokes: Stroke[] = [];

  /** A line through these points, corner by corner: a little past each one, and never quite straight. */
  const pen = (line: readonly number[], quick: number, own: boolean) => {
    let whole = 0;
    let first = Infinity;
    for (let i = 0; i < line.length; i += 2) {
      first = Math.min(first, line[i]);
      if (i) whole += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    }
    const lasts = clamp((whole * f.k) / quick, 0.14, 0.7);
    let gone = 0;
    for (let i = 2; i < line.length; i += 2) {
      const [ax, ay, bx, by] = [X(line[i - 2]), Y(line[i - 1]), X(line[i]), Y(line[i + 1])];
      const long = Math.hypot(bx - ax, by - ay);
      const share = long / f.k / (whole || 1);
      const from = own ? when(Math.min(line[i - 2], line[i])) : when(first) + lasts * gone;
      gone += share;
      if (long < 0.2 || Math.max(ax, bx) < -4 || Math.min(ax, bx) > f.w + 4) continue;
      const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
      const past = () => (long < 5 ? 0 : Math.min(3.2, 0.5 + long * 0.03) * (0.35 + random()));
      const [a, b] = [past(), past()];
      const bow = (random() - 0.5) * Math.min(1.5, long * 0.022);
      const steps = Math.max(1, Math.round(long / 6));
      const at: number[] = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const d = -a + (long + a + b) * t;
        const off = bow * 4 * t * (1 - t);
        at.push(ax + ux * d - uy * off, ay + uy * d + ux * off);
      }
      strokes.push({ at, from, lasts: Math.max(0.05, lasts * share), done: 0 });
    }
  };
  pen(roofline(), 1, true);
  for (const line of data.lines) pen(line, 620, false);

  const s = data.shade;
  const shade: Stroke[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const [ax, bx] = [X(s[i]), X(s[i + 2])];
    if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > f.w) continue;
    const at = [ax, Y(s[i + 1]), bx + (random() - 0.5) * 0.7, Y(s[i + 3]) + random() * 2.5];
    shade.push({ at, from: when(s[i]) + 0.42 + random() * 0.2, lasts: 0, done: 0 });
  }
  return { strokes, shade };
}

/** Adds the ink that is due by `t` seconds. True once all of it is there. */
function lay(g: CanvasRenderingContext2D, list: Stroke[], t: number) {
  let all = true;
  g.beginPath();
  for (const s of list) {
    const last = s.at.length / 2 - 1;
    if (s.done >= last) continue;
    const to = s.lasts ? Math.floor(clamp((t - s.from) / s.lasts, 0, 1) * last) : t >= s.from ? last : 0;
    if (to < last) all = false;
    if (to <= s.done) continue;
    g.moveTo(s.at[s.done * 2], s.at[s.done * 2 + 1]);
    for (let i = s.done + 1; i <= to; i++) g.lineTo(s.at[i * 2], s.at[i * 2 + 1]);
    s.done = to;
  }
  g.stroke();
  return all;
}

/** How many of the windows are lit: most of an evening, few in the small hours (hours from midnight by the sun). */
const LIT = [-9, 0.9, -1.5, 0.8, 1, 0.35, 4, 0.2, 7, 0.5, 9, 0.5];
function litAt(hour: number) {
  let i = 0;
  while (i + 4 < LIT.length && hour > LIT[i + 2]) i += 2;
  return LIT[i + 1] + (LIT[i + 3] - LIT[i + 1]) * clamp((hour - LIT[i]) / (LIT[i + 2] - LIT[i]), 0, 1);
}

/** The moon as it is lit tonight: the bright half, and the shadow's edge across it. */
function moon(g: CanvasRenderingContext2D, x: number, y: number, r: number, lit: number, side: number) {
  g.save();
  g.translate(x, y);
  g.rotate((-side * Math.PI) / 180);
  g.beginPath();
  g.arc(0, 0, r, Math.PI, 0);
  g.ellipse(0, 0, r, r * Math.abs(2 * lit - 1), 0, 0, Math.PI, lit < 0.5);
  g.fill();
  g.restore();
}

/** Every window of the tower that is pointed at, lit from the street up to `share` of its height. */
function lightUp(g: CanvasRenderingContext2D, f: Frame, blocks: readonly number[], share: number) {
  const [w, h] = [Math.max(1.3, f.k * 4), Math.max(1.6, f.k * 5)];
  const reach = share * Math.max(...blocks.filter((_, i) => i % 4 === 3));
  for (let b = 0; b < blocks.length; b += 4) {
    const [from, to, low, high] = blocks.slice(b, b + 4);
    const n = Math.max(1, Math.floor((to - from - 3) / 8));
    const gap = (to - from) / n;
    for (let y = low + 5; y < Math.min(high - 4, reach); y += 9.5) {
      for (let i = 0; i < n; i++) g.fillRect((from + gap * (i + 0.5) - f.left) * f.k - w / 2, f.h - 1 - y * f.k - h / 2, w, h);
    }
  }
}

/** The sun, the moon and the stars behind the city, and the lights in it, at this moment. */
function paintSky(g: CanvasRenderingContext2D, f: Frame, ink: string, yellow: string, time: number) {
  const now = skyAt(time);
  const X = (x: number) => (x - f.left) * f.k;
  const Y = (y: number) => f.h - 1 - y * f.k;
  const across = (round: number) => ((round - FIRST) / 180) * f.w;
  const night = clamp((-now.sun.up - 3) / 9, 0, 1);
  g.clearRect(0, 0, f.w, f.h);
  g.save();
  g.beginPath();
  g.moveTo(0, 0);
  const { hide } = data;
  for (let i = 0; i < hide.length; i += 2) {
    g.lineTo(X(hide[i]), Y(hide[i + 1]));
    g.lineTo(i + 2 < hide.length ? X(hide[i + 2]) : f.w, Y(hide[i + 1]));
  }
  g.lineTo(f.w, 0);
  g.clip();
  g.fillStyle = ink;
  if (night > 0) {
    for (let i = 0; i < STARS.length; i += 3) {
      const at = spot({ ra: STARS[i], dec: STARS[i + 1] }, now.days);
      const bright = clamp((night * 4.4 - STARS[i + 2]) / 2, 0, 1);
      if (at.up < 1 || at.round < FIRST || at.round > FIRST + 180 || !bright) continue;
      g.globalAlpha = 0.35 + 0.65 * bright;
      g.beginPath();
      g.arc(across(at.round), Y(rise(at.up)), clamp(1.55 - STARS[i + 2] * 0.26, 0.7, 1.9), 0, 7);
      g.fill();
    }
  }
  const size = clamp(f.k * 20, 7.5, 12);
  if (now.moon.up > -2) {
    g.globalAlpha = 0.6 + 0.4 * night;
    moon(g, across(now.moon.round), Y(rise(now.moon.up)), size * 0.8, now.moon.lit, now.moon.side);
  }
  g.globalAlpha = 1;
  g.fillStyle = yellow;
  if (now.sun.up > -2) {
    g.beginPath();
    g.arc(across(now.sun.round), Y(rise(now.sun.up)), size, 0, 7);
    g.fill();
  }
  g.restore();
  if (now.sun.up > -1) return;
  const { lit } = data;
  const n = Math.round((lit.length / 2) * litAt(now.hour) * clamp((-now.sun.up - 1) / 4, 0.3, 1));
  const [w, h] = [Math.max(1.2, f.k * 3.4), Math.max(1.5, f.k * 4.2)];
  g.fillStyle = yellow;
  for (let i = 0; i < n * 2; i += 2) g.fillRect(X(lit[i]) - w / 2, Y(lit[i + 1]) - h / 2, w, h);
}

/** A tower that has been pointed at: what it is called, how tall it is, and where its top is in a frame this wide, in pixels. */
export type Tower = { name: string; feet: number; x: number; y: number; wide: number };
export type Painter = {
  sky: () => void;
  /** Lights the tower at this place in the frame and tells about it; anywhere else the lights go out again. */
  point: (x: number, y: number) => Tower | null;
  stop: () => void;
};

/** Draws into `box`, whose canvases are the sky's and the city's. The pen starts once a third of it is in view. */
export function mount(box: HTMLElement, skyAbove: HTMLCanvasElement, city: HTMLCanvasElement): Painter {
  const [behind, front] = [skyAbove.getContext("2d"), city.getContext("2d")];
  if (!behind || !front) return { sky: () => {}, point: () => null, stop: () => {} };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let f: Frame | null = null;
  let ink: ReturnType<typeof inkFor> | null = null;
  let began = calm;
  let frame = 0;
  /** The tower that is lit, and how far up its lights have come. */
  let lit = -1;
  let share = 1;
  let lights = 0;

  const colours = () => {
    const style = getComputedStyle(box);
    return { ink: style.color, yellow: style.getPropertyValue("--yellow").trim() || "#ffd21f" };
  };
  const sky = () => {
    const c = colours();
    if (!f) return;
    paintSky(behind, f, c.ink, c.yellow, Date.now());
    behind.fillStyle = c.yellow;
    if (lit >= 0) lightUp(behind, f, data.towers[lit][2] as number[], share);
  };
  const towerAt = (x: number, y: number) => {
    if (!f || !box.hasAttribute("data-drawn")) return -1;
    const [mx, my] = [x / f.k + f.left, (f.h - 1 - y) / f.k];
    /** The first tower with this place in it, or no more than `slack` metres from it. */
    const within = (slack: number) =>
      data.towers.findIndex(([, , blocks]) => {
        const b = blocks as number[];
        for (let i = 0; i < b.length; i += 4) {
          if (mx >= b[i] - slack && mx <= b[i + 1] + slack && my >= b[i + 2] - slack && my <= b[i + 3] + slack) return true;
        }
        return false;
      });
    const exact = within(0);
    return exact < 0 ? within(7) : exact;
  };
  const point = (x: number, y: number): Tower | null => {
    const i = towerAt(x, y);
    if (i !== lit) {
      cancelAnimationFrame(lights);
      lit = i;
      share = i < 0 || calm ? 1 : 0;
      const start = performance.now();
      const step = (now: number) => {
        share = calm ? 1 : clamp((now - start) / 260, 0, 1);
        sky();
        if (share < 1) lights = requestAnimationFrame(step);
      };
      if (i < 0) sky();
      else step(start);
    }
    if (i < 0 || !f) return null;
    const [name, feet, blocks] = data.towers[i] as [string, number, number[]];
    // The label stands over the highest part of it.
    let top = 0;
    for (let b = 4; b < blocks.length; b += 4) if (blocks[b + 3] > blocks[top + 3]) top = b;
    return { name, feet, x: ((blocks[top] + blocks[top + 1]) / 2 - f.left) * f.k, y: f.h - 1 - blocks[top + 3] * f.k, wide: f.w };
  };
  /** Lays the ink due by `t`: the hatching thinner and fainter than the outlines. */
  const draw = (t: number) => {
    if (!f || !ink) return true;
    front.strokeStyle = colours().ink;
    front.lineCap = front.lineJoin = "round";
    front.globalAlpha = 0.4;
    front.lineWidth = clamp(f.k * 1.8, 0.7, 1.2);
    const shaded = lay(front, ink.shade, t);
    front.globalAlpha = 1;
    front.lineWidth = clamp(f.k * 2.9, 1.1, 2);
    return lay(front, ink.strokes, t) && shaded;
  };
  const done = () => box.setAttribute("data-drawn", "");
  const begin = () => {
    began = true;
    const start = performance.now();
    const step = (now: number) => {
      const all = draw((now - start) / 1000);
      frame = all ? 0 : requestAnimationFrame(step);
      if (all) done();
    };
    frame = requestAnimationFrame(step);
  };

  const fit = () => {
    const [w, h] = [box.clientWidth, box.clientHeight];
    if (!w || !h || (f && f.w === w && f.h === h && f.dpr === frameOf(w, h).dpr)) return;
    cancelAnimationFrame(frame);
    f = frameOf(w, h);
    ink = inkFor(f);
    for (const [c, g] of [[skyAbove, behind], [city, front]] as const) {
      c.width = Math.round(w * f.dpr);
      c.height = Math.round(h * f.dpr);
      g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    }
    sky();
    // A drawing that has begun is simply there at its new size.
    if (began) {
      draw(Infinity);
      done();
    }
  };

  const sized = new ResizeObserver(fit);
  sized.observe(box);
  fit();
  const seen = new IntersectionObserver(
    (all) => {
      if (!all.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      if (!began) begin();
    },
    { threshold: 0.35 },
  );
  seen.observe(box);

  return {
    sky,
    point,
    stop: () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(lights);
      sized.disconnect();
      seen.disconnect();
    },
  };
}

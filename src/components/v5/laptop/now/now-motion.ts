import { TIER_COLOR } from "./krillion-colors";
import type { Now, NowKrillion } from "./now-data";
import { NOW_LAYOUT, krillionLayout, logX, logY, type KrillionLayout } from "./now-layout";
import { krillionShows } from "./paint-krillion";
import type { NowUniforms } from "./now-shader";

/*
 * What moves on the laptop's split screen, frame by frame, into the shader's uniforms (now-shader): the record, and
 * Krillion's dive. The dive plays the way the game answers: a hook drops down each round's column in its tier's colour
 * and lands as deep as the answer was rare, the score counts up, and then the day's curve draws itself to where I am.
 */

/** Seconds a round takes, how much of that its hook falls for, and how long the curve takes to draw. */
const ROUND = 0.62;
const FALL = 0.5;
const DRAW = 1.0;
/** The record turns at 33 1/3 rpm. */
const RECORD_SPEED = (33.333 / 60) * Math.PI * 2;
/** Everything stands as it is at this moment when motion is off. */
const STILL = 40;

/** The record's and the dive's state between frames. The functions below change it, never a render. */
export type NowFx = {
  /** How far the record has slid out of its sleeve (0 to 1), how fast it turns (0 to 1), and its angle. */
  out: number;
  spin: number;
  angle: number;
  /** The dive playing: when it started, its rounds, and the page it plays on. */
  dive: { start: number; rounds: readonly string[]; page: KrillionLayout; curve: boolean; draws: boolean } | null;
  /** Rounds landed while the dive plays; undefined before it and once it is done (the page then shows all of them). */
  landed: number | undefined;
  /** Which dive was last played, so a new day's dive plays when it arrives. */
  shownKey: string;
  lastStart: number;
  /** The last round's landing. */
  burst: { at: number; x: number; y: number; color: string };
  /** How far the day behind the page is dimmed, eased; null before the first frame. */
  dim: number | null;
  /** Where the equaliser goes, from the last painting. */
  eq: { x: number; y: number };
  /** Something on the screen is on its way (a dive, a landing, the record sliding), not just turning or bobbing. */
  busy: boolean;
};

export function createNowFx(): NowFx {
  return {
    out: 0,
    spin: 0,
    angle: 0,
    dive: null,
    landed: undefined,
    shownKey: "",
    lastStart: -99,
    burst: { at: -99, x: 0, y: 0, color: "#ffffff" },
    dim: null,
    eq: { x: 0, y: 0 },
    busy: false,
  };
}

const diveKey = (k: NowKrillion | null) => (k ? `${k.dive}:${k.points}` : "");
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Slow, fast, slow: how Krillion's answers fall. */
const fall = (x: number) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2);

/** A colour as the shader takes it here: sRGB, 0 to 1, untouched. */
function setInk(v: { set(x: number, y: number, z: number): unknown }, hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  v.set(c[0], c[1], c[2]);
}

function startDive(fx: NowFx, k: NowKrillion, t: number) {
  const shows = krillionShows(k);
  const rounds = k.rounds ?? [];
  fx.dive = { start: t, rounds, page: krillionLayout(shows), curve: shows.curve, draws: shows.curve || shows.percent };
  fx.landed = rounds.length ? 0 : undefined;
  fx.shownKey = diveKey(k);
  fx.lastStart = t;
}

/** Moves the dive on. Returns whether a round has just landed, or the dive has ended: the painting must catch up. */
function stepDive(fx: NowFx, u: NowUniforms, t: number): boolean {
  u.uHook.value.w = 0;
  u.uWipe.value.x = 1e4;
  const d = fx.dive;
  if (!d) return false;
  const l = d.page;
  const n = d.rounds.length;
  const gone = t - d.start;
  // The curve and what it says cover the page from under the score to over the log.
  const hide = (x: number, edge: number) => u.uWipe.value.set(x, l.score + 8, l.heading - 24, edge);
  const i = Math.min(n, Math.floor(gone / ROUND));
  const falling = i < n ? clamp01((gone - i * ROUND) / FALL) : 0;
  const landed = i + (falling >= 1 ? 1 : 0);
  let repaint = false;
  if (n && fx.landed !== undefined && landed > fx.landed) {
    const r = d.rounds[landed - 1];
    fx.burst = { at: t, x: logX(l, landed - 1), y: logY(l, r), color: TIER_COLOR[r] ?? TIER_COLOR.miss };
    fx.landed = landed;
    repaint = true;
  }
  if (i < n) {
    if (d.draws) hide(-1e4, 0);
    if (falling < 1) {
      const r = d.rounds[i];
      const x = logX(l, i);
      const y = l.log.top + (logY(l, r) - l.log.top) * fall(falling);
      // It swings as it falls, and hangs still by the time it lands.
      u.uHook.value.set(x + Math.sin(falling * 16) * (1 - falling) * 11, y, l.log.top, 1);
      u.uLineX.value = x;
      setInk(u.uHookColor.value, TIER_COLOR[r] ?? TIER_COLOR.miss);
    }
    return repaint;
  }
  const drawn = d.draws ? clamp01((gone - n * ROUND) / DRAW) : 1;
  if (drawn < 1) {
    hide(l.left - 8 + (l.wide + 16) * fall(drawn), Math.min(1, 6 * drawn * (1 - drawn)));
    return repaint;
  }
  fx.dive = null;
  // The last round's name beside the score goes with the dive.
  repaint ||= fx.landed !== undefined;
  fx.landed = undefined;
  return repaint;
}

export type NowView = {
  /** The screen is lit and in view, with nothing flying across it: the dive may play. */
  on: boolean;
  /** It is dark again: the dive plays afresh next time it lights. */
  dark: boolean;
  reduced: boolean;
  /** The half the pointer is on: -1 none, 0 Spotify, 1 Krillion. */
  hover: -1 | 0 | 1;
};

/** One frame of the moving parts. Returns whether Krillion's half must be painted again (a round landed). */
export function driveNow(fx: NowFx, u: NowUniforms, now: Now | null, t: number, dt: number, view: NowView): boolean {
  const L = NOW_LAYOUT;
  const { reduced } = view;
  u.uNowOn.value = 1;
  u.uNowT.value = reduced ? STILL : t + STILL;

  // The record: out and turning while a song plays, half out when paused, nearly tucked in otherwise.
  const sp = now?.spotify ?? null;
  const playing = sp?.status === "playing";
  const out = !sp ? 0.12 : playing ? 1 : sp.status === "paused" ? 0.6 : 0.35;
  fx.out = reduced ? out : fx.out + (out - fx.out) * Math.min(1, dt * 2.2);
  fx.spin = reduced ? 0 : fx.spin + ((playing ? 1 : 0) - fx.spin) * Math.min(1, dt * (playing ? 1.2 : 0.8));
  fx.angle = (fx.angle + dt * RECORD_SPEED * fx.spin) % (Math.PI * 2);
  u.uRec.value.set(L.record.tucked + fx.out * L.record.travel, L.record.cy, L.record.r, 1);
  u.uRecAngle.value = fx.angle;
  u.uEq.value.set(fx.eq.x, fx.eq.y, playing && !reduced ? 1 : 0, 0);

  // Krillion: the dive plays when the screen lights, and again on a pointer's visit.
  const k = now?.krillion ?? null;
  let repaint = false;
  if (view.dark && fx.shownKey) {
    fx.shownKey = "";
    fx.dive = null;
    repaint = fx.landed !== undefined;
    fx.landed = undefined;
  }
  if (k && view.on && !reduced && (fx.shownKey !== diveKey(k) || (view.hover === 1 && !fx.dive && t - fx.lastStart > 9))) {
    startDive(fx, k, t);
    repaint = true;
  }
  if (stepDive(fx, u, t)) repaint = true;

  u.uFront.value = k ? 0 : 1;
  const dim = k ? (view.hover === 1 ? 0.66 : 0.75) : 0;
  fx.dim = reduced || fx.dim === null ? dim : fx.dim + (dim - fx.dim) * Math.min(1, dt * 6);
  u.uDim.value = fx.dim;
  const at = u.uNowT.value;
  u.uKrill.value.set(L.krillion.x + L.krillion.w - 74, L.krillion.y + 122 + 5 * Math.sin(at * 1.3), k ? 1 : 0);

  const age = (t - fx.burst.at) / 0.6;
  const bursting = !reduced && age >= 0 && age < 1;
  u.uBurst.value.set(fx.burst.x, fx.burst.y, clamp01(age), bursting ? 1 : 0);
  if (bursting) setInk(u.uBurstColor.value, fx.burst.color);
  fx.busy = !!fx.dive || bursting || Math.abs(out - fx.out) > 0.004;
  return repaint;
}

/**
 * The funnel's physics and choreography. Pure math, no three.js and no DOM, so it can be tested
 * headless. Units are centimetres and seconds; x right, z down the screen, y up.
 *
 * Counters are circles on the table that slide with friction and push each other (a spatial hash
 * keeps that cheap). The steel rule is a kinematic box that sweeps them over the tray's lip. Every
 * state of the chapter is a set of resting poses, and every change between states is a short timed
 * script; the director chains scripts when the reader jumps several states at once.
 *
 * Counts never depend on the physics: which counters stay, which go in the tray, and where each
 * state puts them come from funnel-data.ts. The physics only decides how they travel.
 */

import { CANDIDATES, LAUNCH, RANKED, RANK_OF, SCHOOLS, TESTS, seatHeld } from "./funnel-data";
import {
  BACK_Z,
  BOARD_CENTER,
  BOARD_D,
  BOARD_W,
  DIMS,
  FIVE_Z,
  PLATE_TOP,
  REST_Y,
  RULE_HOME,
  RULE_PUSH_END,
  RULE_REST,
  STRIP_CENTER,
  TRAY_CENTER,
  TRAY_INNER,
  TRAY_LIP,
  holeLocal,
  home,
  pileOf,
  pocketSlot,
  rowSlot,
  type P2,
} from "./funnel-layout";

const G = 980;
const R = DIMS.token.r;
const PICK_LIFT = 3.2;
/** How high the counters that pass are held while the rule goes under them. */
const HOLD_LIFT = 2.6;
const HOVER_LIFT = 1.2;

export type World = {
  /** Where the region's top-left corner is on the table (cm). */
  ox: number;
  oz: number;
  /** The visible table (cm). */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

export type Place = "desk" | "tray" | "strip" | "pocket";
export type TokMode = "rest" | "tidy" | "free" | "drag" | "hover" | "drop" | "wait" | "gone";

export type Tok = {
  i: number;
  /** Illustrative rank among the 11 candidates, or -1. */
  rank: number;
  mode: TokMode;
  after: TokMode;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  tx: number;
  tz: number;
  ty: number;
  place: Place;
  /** Height above ty while hovering (held up). */
  hy: number;
  yaw: number;
  vyaw: number;
  tiltX: number;
  tiltZ: number;
  lift: number;
  liftNow: number;
  delay: number;
  settle: number;
  hopMax: number;
  bounce: number;
  /** Visual ride-up when squeezed in a pile, and its target. */
  ride: number;
  press: number;
  /** Deepest overlap with a neighbour last step: a jammed counter keeps sliding apart before it rests. */
  jam: number;
  /** Drag: pointer target and grab offset. */
  px: number;
  pz: number;
  visible: boolean;
};

export type PropMode = "off" | "rest" | "move" | "sweep" | "drop" | "wait";

export type Prop = {
  mode: PropMode;
  after: PropMode;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  tx: number;
  tz: number;
  /** Spring stiffness while moving, and the hop it makes over things on the way. */
  k: number;
  hopMax: number;
  /** Rotation about x (the rule leaning on the tray lip), radians. */
  tilt: number;
  delay: number;
  visible: boolean;
  /** Bump: vertical hop over its resting height. */
  jump: number;
  vjump: number;
  /** Sliding off the desk: it turns off when it arrives. */
  leaving: boolean;
};

export type Sticker = {
  mode: "off" | "wait" | "drop" | "on" | "peel";
  y: number;
  vy: number;
  yaw: number;
  vyaw: number;
  delay: number;
  /** World position while peeling off (otherwise it rides its counter). */
  x: number;
  z: number;
  py: number;
  vx: number;
  vz: number;
};

export type Peg = {
  row: number;
  test: number;
  hollow: boolean;
  mode: "off" | "wait" | "drop" | "in";
  y: number;
  vy: number;
  delay: number;
};

type Event = { at: number; fn: () => void; done: boolean };
type Timeline = {
  from: number;
  to: number;
  t: number;
  speed: number;
  events: Event[];
  minT: number;
  /** Runs every substep while the transition plays. */
  tick?: (h: number) => void;
  /** Extra completion condition. */
  until?: () => boolean;
  /** Runs once when it completes. */
  end?: () => void;
};

/* ---------- helpers ---------- */

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function makeTok(i: number): Tok {
  return {
    i,
    rank: RANK_OF[i],
    mode: "rest",
    after: "rest",
    x: 0,
    z: 0,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    tx: 0,
    tz: 0,
    ty: 0,
    place: "desk",
    hy: 0,
    yaw: 0,
    vyaw: 0,
    tiltX: 0,
    tiltZ: 0,
    lift: 0,
    liftNow: 0,
    delay: 0,
    settle: 0,
    hopMax: 3,
    bounce: 0.3,
    ride: 0,
    press: 0,
    jam: 0,
    px: 0,
    pz: 0,
    visible: true,
  };
}

function makeProp(): Prop {
  return {
    mode: "rest",
    after: "rest",
    x: 0,
    z: 0,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    tx: 0,
    tz: 0,
    k: 60,
    hopMax: 0,
    tilt: 0,
    delay: 0,
    visible: true,
    jump: 0,
    vjump: 0,
    leaving: false,
  };
}

/* ---------- the simulation ---------- */

export class FunnelSim {
  toks: Tok[] = Array.from({ length: SCHOOLS }, (_, i) => makeTok(i));
  rule = makeProp();
  strip = makeProp();
  board = makeProp();
  tray = makeProp();
  /** Tray shake offset in x, its velocity, and time left. */
  shake = { dx: 0, vdx: 0, t: 0 };
  stickers: Sticker[] = Array.from({ length: LAUNCH }, () => ({
    mode: "off" as const,
    y: 0,
    vy: 0,
    yaw: 0,
    vyaw: 0,
    delay: 0,
    x: 0,
    z: 0,
    py: 0,
    vx: 0,
    vz: 0,
  }));
  pegs: Peg[] = [];
  world: World;
  state = 0;
  target = 0;
  tl: Timeline | null = null;
  dragging: Tok | null = null;
  hovered = -1;
  /** Counters on the desk (not in the tray), reported while it changes. */
  onDesk: number = SCHOOLS;
  onSettle: ((state: number) => void) | null = null;
  onCount: ((onDesk: number) => void) | null = null;
  /** Time left before displaced counters go home after a toy. */
  private restore = -1;
  private rand = mulberry(0xf00d);
  private hash = new Map<number, number[]>();

  constructor(world: World) {
    this.world = world;
    for (let t = 0; t < TESTS; t++) {
      for (let s = 0; s < LAUNCH; s++) {
        this.pegs.push({ row: s, test: t, hollow: !seatHeld(s, t), mode: "off", y: 0, vy: 0, delay: 0 });
      }
    }
    this.snap(0);
  }

  /* ----- coordinates ----- */

  private w(p: P2): [number, number] {
    return [p[0] + this.world.ox, p[1] + this.world.oz];
  }
  get lip() {
    return TRAY_LIP + this.world.oz;
  }
  private get inner() {
    const { ox, oz } = this.world;
    return {
      minX: TRAY_INNER.minX + ox + this.shake.dx,
      maxX: TRAY_INNER.maxX + ox + this.shake.dx,
      maxZ: TRAY_INNER.maxZ + oz,
    };
  }
  private offRight(halfW: number) {
    return this.world.maxX + halfW + 2;
  }

  /** The layout moved (resize): shift everything by the same amount. */
  setWorld(next: World) {
    const dx = next.ox - this.world.ox;
    const dz = next.oz - this.world.oz;
    this.world = next;
    if (dx === 0 && dz === 0) return;
    for (const b of this.toks) {
      b.x += dx;
      b.z += dz;
      b.tx += dx;
      b.tz += dz;
      b.px += dx;
      b.pz += dz;
    }
    for (const p of [this.rule, this.strip, this.board, this.tray]) {
      p.x += dx;
      p.z += dz;
      p.tx += dx;
      p.tz += dz;
    }
    for (const s of this.stickers) {
      s.x += dx;
      s.z += dz;
    }
    // Props parked off the right edge stay off it.
    if (this.strip.mode === "off") this.strip.x = this.strip.tx = this.offRight(DIMS.strip.length / 2);
    if (this.board.mode === "off") this.board.x = this.board.tx = this.offRight(BOARD_W / 2);
    if (this.tray.mode === "off") this.tray.z = this.tray.tz = this.trayOff();
  }

  /* ----- poses ----- */

  /** Resting pose of counter i in state k. */
  pose(b: Tok, k: number): { x: number; z: number; y: number; place: Place } {
    const r = b.rank;
    if (r < 0) {
      if (k === 0) return this.at(home(b.i), REST_Y.desk, "desk");
      return this.at(pileOf(b.i), REST_Y.tray, "tray");
    }
    if (k <= 1) return this.at(home(b.i), REST_Y.desk, "desk");
    if (k === 2) return this.at(rowSlot(r), REST_Y.strip, "strip");
    if (r < LAUNCH) {
      if (k === 3) return this.at(rowSlot(r), REST_Y.strip, "strip");
      return this.at(pocketSlot(r), REST_Y.pocket, "pocket");
    }
    const x = rowSlot(r)[0];
    return this.at([x, k === 3 ? BACK_Z : FIVE_Z], REST_Y.desk, "desk");
  }
  private at(p: P2, y: number, place: Place) {
    const [x, z] = this.w(p);
    return { x, z, y, place };
  }

  private aim(b: Tok, k: number) {
    const p = this.pose(b, k);
    b.tx = p.x;
    b.tz = p.z;
    b.ty = p.y;
    b.place = p.place;
  }

  /** Put every object exactly where state k keeps it, with no motion. */
  snap(k: number) {
    this.tl = null;
    this.state = this.target = k;
    this.dragging = null;
    this.restore = -1;
    const rand = mulberry(0xbeef);
    for (const b of this.toks) {
      this.aim(b, k);
      b.x = b.tx;
      b.z = b.tz;
      b.y = b.ty;
      b.vx = b.vz = b.vy = b.vyaw = 0;
      b.tiltX = b.tiltZ = 0;
      b.ride = b.press = b.jam = 0;
      b.mode = "rest";
      b.visible = true;
      b.yaw = rand() * Math.PI * 2;
      // Counters in the tray lie a little crooked, as a sweep leaves them.
      if (b.place === "tray") {
        b.tiltX = (rand() - 0.5) * 0.05;
        b.tiltZ = (rand() - 0.5) * 0.05;
      }
    }
    this.placeRule(k);
    this.placeStrip(k >= 2 && k <= 3);
    this.placeBoard(k === 4);
    this.shake.dx = this.shake.vdx = this.shake.t = 0;
    this.placeTray(k >= 1);
    this.stickers.forEach((s) => {
      s.mode = k >= 3 ? "on" : "off";
      s.y = s.vy = s.vyaw = 0;
    });
    for (const p of this.pegs) {
      p.mode = k === 4 ? "in" : "off";
      p.y = p.vy = 0;
    }
    this.countDesk();
  }

  private placeRule(k: number) {
    const r = this.rule;
    [r.x, r.z] = this.w(k === 0 ? RULE_HOME : RULE_REST);
    r.tx = r.x;
    r.tz = r.z;
    r.y = r.vx = r.vz = r.vy = r.jump = r.vjump = 0;
    r.tilt = k === 0 ? 0 : this.ruleTilt(r.z);
    r.mode = "rest";
    r.visible = true;
  }
  private placeStrip(on: boolean) {
    const p = this.strip;
    if (on) [p.x, p.z] = this.w(STRIP_CENTER);
    else {
      p.x = this.offRight(DIMS.strip.length / 2);
      p.z = STRIP_CENTER[1] + this.world.oz;
    }
    p.tx = p.x;
    p.tz = p.z;
    p.vx = p.vz = p.jump = p.vjump = 0;
    p.mode = on ? "rest" : "off";
    p.visible = on;
  }
  private placeBoard(on: boolean) {
    const p = this.board;
    if (on) [p.x, p.z] = this.w(BOARD_CENTER);
    else {
      p.x = this.offRight(BOARD_W / 2);
      p.z = BOARD_CENTER[1] + this.world.oz;
    }
    p.tx = p.x;
    p.tz = p.z;
    p.vx = p.vz = p.jump = p.vjump = 0;
    p.mode = on ? "rest" : "off";
    p.visible = on;
  }

  /** The tray waits below the bottom edge until the sweep needs it. */
  private trayOff() {
    return this.world.maxZ + DIMS.tray.d / 2 + 1.5;
  }
  private placeTray(on: boolean) {
    const p = this.tray;
    p.x = p.tx = TRAY_CENTER[0] + this.world.ox;
    p.z = p.tz = on ? TRAY_CENTER[1] + this.world.oz : this.trayOff();
    p.vx = p.vz = p.jump = p.vjump = 0;
    p.mode = on ? "rest" : "off";
    p.visible = on;
    p.leaving = false;
  }

  /** The rule leans on the tray lip once its front edge is over it. */
  private ruleTilt(z: number) {
    const front = z + DIMS.rule.width / 2;
    const back = front - DIMS.rule.width;
    const lipOuter = this.lip - DIMS.tray.lipT;
    const over = front - lipOuter;
    if (over <= 0) return 0;
    const span = Math.max(0.6, lipOuter - back);
    return -Math.atan(DIMS.tray.lipH / span) * smooth(0, 0.6, over);
  }

  private countDesk() {
    let n = 0;
    for (const b of this.toks) if (b.place !== "tray") n++;
    if (n !== this.onDesk) {
      this.onDesk = n;
      this.onCount?.(n);
    }
  }

  /* ----- the director ----- */

  get busy() {
    return this.tl !== null;
  }

  /** Go to state k, through the states between, faster when the jump is long. */
  go(k: number) {
    this.target = k;
    if (this.tl) {
      // Finish what is playing quickly, then head for the new target.
      if (k !== this.tl.to) this.tl.speed = Math.max(this.tl.speed, 3);
      return;
    }
    if (k !== this.state) this.next();
  }

  private next() {
    const from = this.state;
    const dist = Math.abs(this.target - from);
    if (dist === 0) return;
    const to = from + Math.sign(this.target - from);
    const speed = dist > 1 ? 1.7 + 0.45 * (dist - 2) : 1;
    this.endToy();
    this.tl = this.build(from, to, speed);
  }

  /** Counters drop onto the desk into their grid, the rule last (the first time the chapter shows). */
  intro() {
    if (this.state !== 0 || this.tl) return;
    const rand = mulberry(0x195);
    const events: Event[] = [];
    for (const b of this.toks) {
      this.aim(b, 0);
      const [hx, hz] = home(b.i);
      const diag = (hx / 34.5) * 0.55 + (hz / 29.9) * 0.45;
      b.x = b.tx;
      b.z = b.tz;
      b.y = 9 + rand() * 6;
      b.vy = 0;
      b.tiltX = (rand() - 0.5) * 0.9;
      b.tiltZ = (rand() - 0.5) * 0.9;
      b.vyaw = (rand() - 0.5) * 8;
      b.bounce = 0.34;
      b.mode = "wait";
      b.after = "drop";
      b.delay = 0.05 + diag * 0.85 + rand() * 0.1;
      b.visible = false;
    }
    const r = this.rule;
    r.y = 16;
    r.vy = 0;
    r.mode = "wait";
    r.after = "drop";
    r.delay = 1.05;
    r.visible = false;
    this.tl = { from: 0, to: 0, t: 0, speed: 1, events, minT: 1.2 };
  }

  /** Before the drop-in: nothing on the desk yet (the tray is already there). */
  hideForIntro() {
    for (const b of this.toks) b.visible = false;
    this.rule.visible = false;
  }

  /** The drop-in is skipped: show the state as it is. */
  showAll() {
    if (this.tl) return;
    for (const b of this.toks) b.visible = true;
    this.rule.visible = true;
  }

  /** A toy: bump the desk (state 0) or shake the tray (later states). Never changes a count. */
  bump() {
    if (this.tl || this.dragging) return;
    const rand = this.rand;
    if (this.state === 0) {
      for (const b of this.toks) {
        if (b.mode === "gone") continue;
        b.mode = "free";
        b.vy = 55 + rand() * 50;
        b.vx = (rand() - 0.5) * 26;
        b.vz = (rand() - 0.5) * 26;
        b.vyaw = (rand() - 0.5) * 10;
      }
      this.rule.vjump = 38;
      this.restore = 1.25;
      return;
    }
    // Shake the tray: it slides side to side; what is inside rattles and settles where it lands.
    this.shake.t = 1.5;
    this.shake.vdx = 0;
    for (const b of this.toks) {
      if (b.place !== "tray") continue;
      b.mode = "free";
      b.vy = rand() * 34;
      b.vyaw = (rand() - 0.5) * 6;
    }
  }

  private endToy() {
    this.restore = -1;
    this.shake.t = 0;
  }

  /** Pointer helpers, in table centimetres. */
  pick(x: number, z: number): number {
    let best = -1;
    let bestD = R * 1.05;
    for (const b of this.toks) {
      if (!b.visible || b.mode === "gone" || b.mode === "wait") continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestD) {
        bestD = d;
        best = b.i;
      }
    }
    return best;
  }
  hover(i: number) {
    if (this.hovered === i) return;
    if (this.hovered >= 0) this.toks[this.hovered].lift = 0;
    this.hovered = i;
    if (i >= 0) this.toks[i].lift = HOVER_LIFT;
  }
  /** Counters on the desk can be picked up; the ones in the tray stay put. */
  canGrab(i: number) {
    const b = this.toks[i];
    return !this.tl && !this.dragging && b.place !== "tray" && (b.mode === "rest" || b.mode === "free" || b.mode === "tidy");
  }
  grab(i: number, x: number, z: number) {
    if (!this.canGrab(i)) return false;
    const b = this.toks[i];
    b.mode = "drag";
    b.px = x;
    b.pz = z;
    this.dragging = b;
    this.restore = -1;
    return true;
  }
  dragTo(x: number, z: number) {
    const b = this.dragging;
    if (!b) return;
    const { minX, maxX, minZ, maxZ } = this.world;
    b.px = Math.min(maxX - R, Math.max(minX + R, x));
    b.pz = Math.min(Math.min(maxZ, this.lip) - R, Math.max(minZ + R, z));
  }
  release() {
    const b = this.dragging;
    if (!b) return;
    this.dragging = null;
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 140) {
      b.vx *= 140 / sp;
      b.vz *= 140 / sp;
    }
    b.mode = "free";
    this.restore = 0.55;
  }

  /* ----- transitions ----- */

  private ev(at: number, fn: () => void): Event {
    return { at, fn, done: false };
  }

  private build(from: number, to: number, speed: number): Timeline {
    const forward = to > from;
    const key = forward ? to : -from;
    switch (key) {
      case 1:
        return this.sweep(speed);
      case -1:
        return this.unsweep(speed);
      case 2:
        return this.toRow(speed);
      case -2:
        return this.toGrid(speed);
      case 3:
        return this.toSix(speed);
      case -3:
        return this.fromSix(speed);
      case 4:
        return this.toBoard(speed);
      default:
        return this.fromBoard(speed);
    }
  }

  /** 0 to 1: the eleven are held up, the rule sweeps the rest over the lip into the tray. */
  private sweep(speed: number): Timeline {
    const cands = this.toks.filter((b) => b.rank >= 0).sort((a, b) => a.z - b.z);
    const others = this.toks.filter((b) => b.rank < 0);
    const r = this.rule;
    const endZ = RULE_PUSH_END + this.world.oz - DIMS.rule.width / 2;
    let sweepT = 0;
    let started = false;
    const vmax = 44;
    const decel = 150;
    const tick = (h: number) => {
      if (!started) return;
      sweepT += h;
      if (r.mode !== "sweep") return;
      let v: number;
      if (sweepT < 0.13) v = -7;
      else v = vmax * smooth(0.13, 0.42, sweepT);
      const remaining = endZ - r.z;
      v = Math.min(v, Math.sqrt(2 * decel * Math.max(0, remaining)) + 1.5);
      if (remaining <= 0.002) {
        r.z = endZ;
        r.vz = 0;
        r.mode = "rest";
      } else {
        r.vz = v;
        r.z = Math.min(endZ, r.z + v * h);
      }
      r.tilt = this.ruleTilt(r.z);
      // Each held counter is set down once the rule has passed under it.
      const back = r.z - DIMS.rule.width / 2;
      for (const c of cands) {
        if (c.mode === "hover" && back > c.z + R + 0.35) {
          c.mode = "drop";
          c.vy = 0;
          c.bounce = 0.3;
          c.settle = 0;
        }
      }
    };
    const events: Event[] = [
      this.ev(0, () => {
        // The rest stay "on the desk" until they cross the lip.
        for (const b of others) {
          b.tx = b.x;
          b.tz = b.z;
          b.ty = REST_Y.desk;
          b.place = "desk";
        }
        cands.forEach((c, k) => {
          this.aim(c, 1);
          c.hy = HOLD_LIFT;
          c.mode = "wait";
          c.after = "hover";
          c.delay = k * 0.03;
        });
      }),
      this.ev(0, () => {
        // The tray slides up to the edge of the desk to catch what the rule pushes off.
        const t = this.tray;
        if (t.mode === "off" || t.leaving) {
          t.z = t.mode === "off" ? this.trayOff() : t.z;
          [t.tx, t.tz] = this.w(TRAY_CENTER);
          t.k = 70;
          t.hopMax = 0;
          t.mode = "move";
          t.visible = true;
          t.leaving = false;
        }
      }),
      this.ev(0.55, () => {
        started = true;
        r.mode = "sweep";
        r.tx = r.x;
        r.tz = endZ;
      }),
    ];
    return {
      from: 0,
      to: 1,
      t: 0,
      speed,
      events,
      minT: 1.4,
      tick,
      until: () => {
        if (r.mode !== "rest") return false;
        // Anything the sweep left on the desk (it should be nothing) hops into the tray.
        let clear = true;
        for (const b of others) {
          if (b.place === "tray") continue;
          clear = false;
          if (b.mode === "rest" || b.mode === "free") {
            [b.tx, b.tz] = this.w(pileOf(b.i));
            b.ty = REST_Y.tray;
            b.place = "tray";
            b.hopMax = 4;
            b.mode = "tidy";
          }
        }
        return clear;
      },
      end: () => {
        for (const b of others) {
          b.tx = b.x;
          b.tz = b.z;
          b.ty = REST_Y.tray;
        }
      },
    };
  }

  /** 1 to 0: the rule is carried back up, and the counters hop out of the tray to their places. */
  private unsweep(speed: number): Timeline {
    const r = this.rule;
    const others = this.toks.filter((b) => b.rank < 0);
    const events: Event[] = [
      this.ev(0, () => {
        [r.tx, r.tz] = this.w(RULE_HOME);
        r.mode = "move";
        r.k = 80;
        r.hopMax = 5;
      }),
      this.ev(0.32, () => {
        for (const b of others) {
          this.aim(b, 0);
          const row = Math.floor(b.i / 15);
          b.mode = "wait";
          b.after = "tidy";
          b.hopMax = 3.6;
          b.delay = (12 - row) * 0.045 + this.rand() * 0.08;
        }
      }),
    ];
    events.push(
      this.ev(1.25, () => {
        const t = this.tray;
        t.tz = this.trayOff();
        t.k = 60;
        t.hopMax = 0;
        t.mode = "move";
        t.leaving = true;
      }),
    );
    return { from: 1, to: 0, t: 0, speed, events, minT: 1.3 };
  }

  /** 1 to 2: the eleven hop into a row in illustrative order; the score strip slides in under them. */
  private toRow(speed: number): Timeline {
    const cands = this.toks.filter((b) => b.rank >= 0);
    const events: Event[] = [
      this.ev(0, () => {
        for (const c of cands) {
          this.aim(c, 2);
          c.ty = REST_Y.desk;
          c.mode = "wait";
          c.after = "tidy";
          c.hopMax = 3.2;
          c.delay = c.rank * 0.055;
        }
      }),
      this.ev(1.05, () => this.slideIn(this.strip, STRIP_CENTER, 30)),
    ];
    return { from: 1, to: 2, t: 0, speed, events, minT: 1.2, tick: () => this.stripRide(true) };
  }

  /** 2 to 1: the strip slides out, the eleven hop back to where they stood. */
  private toGrid(speed: number): Timeline {
    const cands = this.toks.filter((b) => b.rank >= 0);
    const events: Event[] = [
      this.ev(0, () => this.slideOut(this.strip, DIMS.strip.length / 2, 36)),
      this.ev(0.55, () => {
        for (const c of cands) {
          this.aim(c, 1);
          c.mode = "wait";
          c.after = "tidy";
          c.hopMax = 3.2;
          c.delay = (CANDIDATES - 1 - c.rank) * 0.045;
        }
      }),
    ];
    return { from: 2, to: 1, t: 0, speed, events, minT: 0.9, tick: () => this.stripRide(false) };
  }

  /** 2 to 3: yellow stickers land on the first six; the other five step back. */
  private toSix(speed: number): Timeline {
    const five = this.toks.filter((b) => b.rank >= LAUNCH);
    const events: Event[] = [
      this.ev(0, () => {
        for (const b of five) {
          this.aim(b, 3);
          b.mode = "wait";
          b.after = "tidy";
          b.hopMax = 1.1;
          b.delay = 0.05 + (b.rank - LAUNCH) * 0.06;
        }
      }),
      this.ev(0.25, () => {
        this.stickers.forEach((s, k) => {
          s.mode = "wait";
          s.delay = k * 0.12;
          s.y = 8 + k * 0.2;
          s.vy = 0;
          s.yaw = (this.rand() - 0.5) * 1.6;
          s.vyaw = (this.rand() - 0.5) * 9;
        });
      }),
    ];
    return { from: 2, to: 3, t: 0, speed, events, minT: 1.1 };
  }

  /** 3 to 2: the stickers come off, the five step back into line. */
  private fromSix(speed: number): Timeline {
    const five = this.toks.filter((b) => b.rank >= LAUNCH);
    const events: Event[] = [
      this.ev(0, () => {
        this.stickers.forEach((s, k) => {
          const b = this.toks[RANKED[k]];
          s.mode = "peel";
          s.delay = k * 0.05;
          s.x = b.x;
          s.z = b.z;
          s.py = b.y + DIMS.token.dishY;
          s.vx = 40 + this.rand() * 30;
          s.vz = -(30 + this.rand() * 20);
          s.vy = 55;
          s.vyaw = (this.rand() - 0.5) * 14;
        });
      }),
      this.ev(0.25, () => {
        for (const b of five) {
          this.aim(b, 2);
          b.mode = "wait";
          b.after = "tidy";
          b.hopMax = 1.1;
          b.delay = (b.rank - LAUNCH) * 0.05;
        }
      }),
    ];
    return { from: 3, to: 2, t: 0, speed, events, minT: 0.9 };
  }

  /** 3 to 4: the six are lifted, the strip goes, the peg board slides in under them, pegs fill it. */
  private toBoard(speed: number): Timeline {
    const six = this.toks.filter((b) => b.rank >= 0 && b.rank < LAUNCH);
    const five = this.toks.filter((b) => b.rank >= LAUNCH);
    const events: Event[] = [
      this.ev(0, () => {
        for (const b of five) {
          this.aim(b, 4);
          b.mode = "wait";
          b.after = "tidy";
          b.hopMax = 1.6;
          b.delay = (b.rank - LAUNCH) * 0.05;
        }
        for (const b of six) {
          b.tx = b.x;
          b.tz = b.z;
          b.ty = REST_Y.strip;
          b.hy = HOLD_LIFT;
          b.mode = "wait";
          b.after = "hover";
          b.delay = b.rank * 0.04;
        }
      }),
      this.ev(0.45, () => this.slideOut(this.strip, DIMS.strip.length / 2, 38)),
      this.ev(0.7, () => this.slideIn(this.board, BOARD_CENTER, 24)),
      this.ev(1.95, () => {
        for (const b of six) {
          const p = this.pose(b, 4);
          b.tx = p.x;
          b.tz = p.z;
          b.ty = p.y;
          b.place = p.place;
          b.hy = 2.2;
        }
      }),
      this.ev(2.45, () => {
        for (const b of six) {
          b.mode = "wait";
          b.after = "drop";
          b.bounce = 0.16;
          b.delay = b.rank * 0.06;
        }
      }),
      this.ev(2.95, () => {
        for (const p of this.pegs) {
          p.mode = "wait";
          p.delay = p.test * 0.13 + p.row * 0.028;
          p.y = 7 + p.row * 0.15;
          p.vy = 0;
        }
      }),
    ];
    return {
      from: 3,
      to: 4,
      t: 0,
      speed,
      events,
      minT: 3.2,
      until: () => this.pegs.every((p) => p.mode === "in"),
    };
  }

  /** 4 to 3: the six are lifted out, the board slides away, the strip comes back under them. */
  private fromBoard(speed: number): Timeline {
    const six = this.toks.filter((b) => b.rank >= 0 && b.rank < LAUNCH);
    const five = this.toks.filter((b) => b.rank >= LAUNCH);
    const events: Event[] = [
      this.ev(0, () => {
        for (const b of six) {
          b.tx = b.x;
          b.tz = b.z;
          b.hy = HOLD_LIFT;
          b.mode = "wait";
          b.after = "hover";
          b.delay = b.rank * 0.035;
        }
      }),
      this.ev(0.4, () => this.slideOut(this.board, BOARD_W / 2, 24)),
      this.ev(0.4, () => {
        for (const b of five) {
          this.aim(b, 3);
          b.mode = "wait";
          b.after = "tidy";
          b.hopMax = 1.6;
          b.delay = (b.rank - LAUNCH) * 0.05;
        }
      }),
      this.ev(0.85, () => this.slideIn(this.strip, STRIP_CENTER, 30)),
      this.ev(1.25, () => {
        for (const b of six) {
          const p = this.pose(b, 3);
          b.tx = p.x;
          b.tz = p.z;
          b.ty = p.y;
          b.place = p.place;
          b.hy = 2.4;
        }
      }),
      this.ev(1.95, () => {
        for (const b of six) {
          b.mode = "wait";
          b.after = "drop";
          b.bounce = 0.2;
          b.delay = b.rank * 0.05;
        }
      }),
    ];
    return { from: 4, to: 3, t: 0, speed, events, minT: 2.2 };
  }

  private slideIn(p: Prop, to: P2, k: number) {
    p.x = this.offRight(p === this.board ? BOARD_W / 2 : DIMS.strip.length / 2);
    p.z = to[1] + this.world.oz;
    [p.tx, p.tz] = this.w(to);
    p.vx = p.vz = 0;
    p.k = k;
    p.hopMax = 0;
    p.mode = "move";
    p.visible = true;
    p.leaving = false;
  }
  private slideOut(p: Prop, halfW: number, k: number) {
    p.tx = this.offRight(halfW);
    p.tz = p.z;
    p.k = k;
    p.hopMax = 0;
    p.mode = "move";
    p.leaving = true;
  }

  /** Counters on the row sit on the strip while it is under them, with a small tip as it arrives. */
  private stripRide(arriving: boolean) {
    const s = this.strip;
    const half = DIMS.strip.length / 2;
    for (const b of this.toks) {
      if (b.rank < 0 || b.mode === "hover" || b.mode === "drag") continue;
      const under = s.visible && b.x > s.x - half - R * 0.2 && b.x < s.x + half + R * 0.2 && Math.abs(b.z - s.z) < 1.6;
      const want = under ? REST_Y.strip : REST_Y.desk;
      if (want !== b.ty && b.mode === "rest") {
        b.ty = want;
        b.y = want;
        b.tiltZ += arriving ? -0.12 : 0.08;
        b.mode = "tidy";
      }
    }
  }

  /* ----- stepping ----- */

  /** Advance the world. Returns true while anything moves, so frames stop when it all rests. */
  step(dtIn: number): boolean {
    const dt = Math.min(dtIn, 1 / 20);
    const tl = this.tl;
    const scale = tl ? tl.speed : 1;
    const simDt = dt * scale;
    const n = Math.max(1, Math.ceil(simDt / (1 / 240)));
    const h = simDt / n;
    let moving = tl !== null;
    for (let s = 0; s < n; s++) {
      if (tl) {
        tl.t += h;
        for (const e of tl.events) {
          if (!e.done && tl.t >= e.at) {
            e.done = true;
            e.fn();
          }
        }
        tl.tick?.(h);
      }
      if (this.substep(h)) moving = true;
    }
    this.countDesk();

    if (this.restore > 0) {
      this.restore -= dt;
      const anyFree = this.toks.some((b) => b.mode === "free" && (b.vy !== 0 || Math.hypot(b.vx, b.vz) > 3));
      if (this.restore <= 0 && !anyFree && !this.dragging) {
        this.restore = -1;
        for (const b of this.toks) {
          if (b.place === "tray" || b.mode === "gone") continue;
          if (b.mode === "free" || b.mode === "rest") {
            b.mode = "tidy";
            b.hopMax = 1.4;
          }
        }
      } else if (this.restore <= 0) this.restore = 0.05;
      moving = true;
    }

    if (tl) {
      const fired = tl.events.every((e) => e.done);
      if (fired && tl.t >= tl.minT && (!tl.until || tl.until()) && this.settled()) {
        tl.end?.();
        this.tl = null;
        this.state = tl.to;
        this.finish(tl.to);
        this.onSettle?.(tl.to);
        if (this.target !== this.state) this.next();
        moving = true;
      }
    }
    return moving;
  }

  /** Everything at rest (lift easing aside). */
  private settled() {
    for (const b of this.toks) if (b.mode !== "rest" && b.mode !== "gone") return false;
    for (const p of [this.rule, this.strip, this.board, this.tray]) if (p.mode !== "rest" && p.mode !== "off") return false;
    for (const s of this.stickers) if (s.mode !== "on" && s.mode !== "off") return false;
    for (const p of this.pegs) if (p.mode !== "in" && p.mode !== "off") return false;
    return true;
  }

  /** After a transition: make the resting state exact (it is already within a hair of it). */
  private finish(k: number) {
    for (const b of this.toks) {
      if (b.place === "tray" && k > 0) {
        b.tx = b.x;
        b.tz = b.z;
        continue;
      }
      this.aim(b, k);
      b.x = b.tx;
      b.z = b.tz;
      b.y = b.ty;
    }
  }

  private substep(h: number): boolean {
    let moving = false;
    const lip = this.lip;

    // Tray shake: a damped side-to-side slide.
    const sh = this.shake;
    if (sh.t > 0) {
      sh.t -= h;
      const age = 1.5 - sh.t;
      const amp = 1.25 * Math.exp(-age * 2.6) * (sh.t > 0 ? 1 : 0);
      const next = amp * Math.sin(age * Math.PI * 2 * 5.2);
      sh.vdx = (next - sh.dx) / h;
      sh.dx = next;
      moving = true;
    } else if (sh.dx !== 0) {
      sh.dx = 0;
      sh.vdx = 0;
    }

    for (const b of this.toks) {
      switch (b.mode) {
        case "rest":
        case "gone":
          break;
        case "wait":
          b.delay -= h;
          if (b.delay <= 0) {
            b.mode = b.after;
            b.visible = true;
            b.settle = 0;
          }
          moving = true;
          break;
        case "drop": {
          b.vy -= G * h;
          b.y += b.vy * h;
          b.yaw += b.vyaw * h;
          b.vyaw *= Math.exp(-h * 3);
          b.x += (b.tx - b.x) * (1 - Math.exp(-h * 18));
          b.z += (b.tz - b.z) * (1 - Math.exp(-h * 18));
          if (b.y <= b.ty) {
            b.y = b.ty;
            b.vy = -b.vy * b.bounce;
            if (Math.abs(b.vy) < 22) b.vy = 0;
          }
          b.tiltX *= Math.exp(-h * 7);
          b.tiltZ *= Math.exp(-h * 7);
          if (b.y === b.ty && b.vy === 0) {
            b.settle += h;
            if (b.settle > 0.12) b.mode = "tidy";
          }
          moving = true;
          break;
        }
        case "hover": {
          const want = b.ty + b.hy;
          const k = 260;
          b.vy += (k * (want - b.y) - 2 * Math.sqrt(k) * b.vy) * h;
          b.y += b.vy * h;
          const kx = 70;
          const c = 2 * Math.sqrt(kx);
          b.vx += (kx * (b.tx - b.x) - c * b.vx) * h;
          b.vz += (kx * (b.tz - b.z) - c * b.vz) * h;
          b.x += b.vx * h;
          b.z += b.vz * h;
          moving = true;
          break;
        }
        case "tidy": {
          const k = 95;
          const c = 2 * Math.sqrt(k) * 1.02;
          b.vx += (k * (b.tx - b.x) - c * b.vx) * h;
          b.vz += (k * (b.tz - b.z) - c * b.vz) * h;
          b.x += b.vx * h;
          b.z += b.vz * h;
          const dist = Math.hypot(b.tx - b.x, b.tz - b.z);
          const hop = Math.min(b.hopMax, dist * 0.22);
          b.y += (b.ty + hop - b.y) * (1 - Math.exp(-h * 14));
          b.vy = 0;
          b.vyaw *= Math.exp(-h * 4);
          b.yaw += b.vyaw * h;
          if (dist < 0.015 && Math.hypot(b.vx, b.vz) < 0.4 && Math.abs(b.y - b.ty) < 0.004) {
            b.x = b.tx;
            b.z = b.tz;
            b.y = b.ty;
            b.vx = b.vz = b.vyaw = 0;
            b.mode = "rest";
          }
          moving = true;
          break;
        }
        case "drag": {
          const k = 420;
          const c = 2 * Math.sqrt(k) * 0.9;
          b.vx += (k * (b.px - b.x) - c * b.vx) * h;
          b.vz += (k * (b.pz - b.z) - c * b.vz) * h;
          b.x += b.vx * h;
          b.z += b.vz * h;
          b.y += (b.ty - b.y) * (1 - Math.exp(-h * 14));
          moving = true;
          break;
        }
        case "free": {
          const ground = this.ground(b);
          if (b.vy !== 0 || b.y > ground + 0.002) {
            b.vy -= G * h;
            b.y += b.vy * h;
            if (b.y <= ground) {
              b.y = ground;
              b.vy = -b.vy * 0.28;
              if (Math.abs(b.vy) < 20) b.vy = 0;
            }
          } else b.y = ground;
          const air = b.y > ground + 0.01;
          // The tray floor drags what is on it while it shakes.
          if (b.place === "tray" && sh.t > 0 && !air) b.vx += (sh.vdx - b.vx) * Math.min(1, h * 9);
          // Dry friction: plastic on a cutting mat stops in a couple of centimetres.
          const sp = Math.hypot(b.vx, b.vz);
          if (sp > 0) {
            const mu = air ? 0 : b.z > lip ? 260 : 320;
            const ns = Math.max(0, sp - mu * h) * Math.exp(-h * (air ? 0.4 : 0.8));
            b.vx *= ns / sp;
            b.vz *= ns / sp;
          }
          // Counters shoved along by the rule drag on the mat: they spread sideways only a little.
          if (this.rule.mode === "sweep" && !air) b.vx *= Math.exp(-h * 7);
          b.vyaw *= Math.exp(-h * (air ? 0.6 : 4));
          b.x += b.vx * h;
          b.z += b.vz * h;
          b.yaw += b.vyaw * h;
          const slow = Math.hypot(b.vx, b.vz) < 0.5 && Math.abs(b.vyaw) < 0.05 && b.vy === 0 && !air && sh.t <= 0;
          b.settle = slow ? b.settle + h : 0;
          if (slow && (b.jam < 0.04 || b.settle > 0.6)) {
            b.vx = b.vz = b.vyaw = 0;
            b.mode = "rest";
            if (b.place === "tray" || (b.rank < 0 && b.z > lip)) {
              b.tx = b.x;
              b.tz = b.z;
              b.ty = REST_Y.tray;
            }
          } else moving = true;
          break;
        }
      }

      // Pointer lift eases in and out.
      const liftTarget = b.mode === "drag" ? PICK_LIFT : b.lift;
      const dl = liftTarget - b.liftNow;
      if (Math.abs(dl) > 0.004) {
        b.liftNow += dl * (1 - Math.exp(-h * 16));
        moving = true;
      } else b.liftNow = liftTarget;

      // Tilt leans into motion, plus the tip over the tray lip, then settles.
      if (b.mode !== "wait" && b.mode !== "drop" && b.mode !== "rest") {
        let tx = Math.max(-0.2, Math.min(0.2, b.vz * 0.0032));
        const tz = Math.max(-0.2, Math.min(0.2, -b.vx * 0.0032));
        const dz = b.z - lip;
        if (b.mode === "free" && Math.abs(dz) < R) tx += -0.16 * (1 - Math.abs(dz) / R) * Math.sign(b.vz || 1);
        b.tiltX += (tx - b.tiltX) * (1 - Math.exp(-h * 12));
        b.tiltZ += (tz - b.tiltZ) * (1 - Math.exp(-h * 12));
      } else if (b.mode === "rest" && (Math.abs(b.tiltX) > 0.0006 || Math.abs(b.tiltZ) > 0.0006) && b.place !== "tray") {
        b.tiltX *= Math.exp(-h * 10);
        b.tiltZ *= Math.exp(-h * 10);
        moving = true;
      }

      // Squeezed counters ride up on their neighbours a little.
      const rideT = Math.min(0.32, Math.max(0, (b.press - 0.06) * 1.4));
      if (Math.abs(rideT - b.ride) > 0.002) {
        b.ride += (rideT - b.ride) * (1 - Math.exp(-h * 18));
        moving = true;
      } else b.ride = rideT;
      b.press = 0;
      b.jam = 0;
    }

    this.collide();
    moving = this.stepProps(h) || moving;
    moving = this.stepStickers(h) || moving;
    moving = this.stepPegs(h) || moving;
    return moving;
  }

  /** The surface under a free counter. */
  private ground(b: Tok) {
    const lip = this.lip;
    if (b.place === "pocket") {
      // In its pocket it sits on the base; anywhere else over the board, on the plate.
      const [px, pz] = this.w(pocketSlot(b.rank));
      if (Math.hypot(b.x - px, b.z - pz) < DIMS.board.pocketR - R + 0.05) return REST_Y.pocket;
      const bd = this.board;
      const over = bd.visible && Math.abs(b.x - bd.x) < BOARD_W / 2 && Math.abs(b.z - bd.z) < BOARD_D / 2;
      return over ? PLATE_TOP : REST_Y.desk;
    }
    const dz = b.z - lip;
    let g: number = dz > 0 ? REST_Y.tray : REST_Y.desk;
    // The lip: a counter crossing it rides over its top edge.
    if (Math.abs(dz) < R) g = Math.max(g, DIMS.tray.lipH * (1 - Math.abs(dz) / R));
    if (b.place === "strip" && this.strip.visible) g = Math.max(g, REST_Y.strip);
    return g;
  }

  /** A resting counter that gets hit starts to slide, knocked a little sideways (no two hits are square). */
  private wake(b: Tok) {
    b.mode = "free";
    b.settle = 0;
    b.vx += (this.rand() - 0.5) * 3;
    b.vz += (this.rand() - 0.5) * 1;
  }

  /** Counter-to-counter contacts, the sweeping rule, the tray walls, and the edges of the desk. */
  private collide() {
    const toks = this.toks;
    const rule = this.rule;
    const sweeping = rule.mode === "sweep";
    const collider = (b: Tok) => b.mode === "free" || b.mode === "rest" || b.mode === "drag";
    const active = (b: Tok) => b.mode === "free" || b.mode === "drag" || (sweeping && b.mode === "rest");
    let anyActive = false;
    for (const b of toks) if (active(b)) anyActive = true;
    if (!anyActive) return;

    const hash = this.hash;
    hash.clear();
    const cell = 2.3;
    const key = (cx: number, cz: number) => (cx + 2048) * 4096 + (cz + 2048);
    for (const b of toks) {
      if (!collider(b)) continue;
      const k = key(Math.floor(b.x / cell), Math.floor(b.z / cell));
      const list = hash.get(k);
      if (list) list.push(b.i);
      else hash.set(k, [b.i]);
    }

    // Candidate pairs once per substep (at least one side moving), resolved a few times.
    const pairs: number[] = [];
    for (const a of toks) {
      if (!active(a)) continue;
      const cx = Math.floor(a.x / cell);
      const cz = Math.floor(a.z / cell);
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const list = hash.get(key(cx + ix, cz + iz));
          if (!list) continue;
          for (const j of list) {
            if (j === a.i) continue;
            const b = toks[j];
            if (active(b) && j < a.i) continue;
            if (Math.abs(b.x - a.x) > 2.3 || Math.abs(b.z - a.z) > 2.3) continue;
            // A counter carried by hand passes over the ones in the tray.
            if ((a.mode === "drag" && b.place === "tray") || (b.mode === "drag" && a.place === "tray")) continue;
            pairs.push(a.i, j);
          }
        }
      }
    }

    const lip = this.lip;
    const min = 2 * R;
    const e = sweeping ? 0.05 : 0.18;
    const wallV = this.shake.vdx;
    const { minX, maxX, minZ, maxZ } = this.world;
    const iters = sweeping ? 6 : 3;
    const nPairs = pairs.length / 2;
    for (let it = 0; it < iters; it++) {
      // Alternate the order, so contacts do not drift one way.
      for (let q = 0; q < nPairs; q++) {
        const p = (it % 2 === 0 ? q : nPairs - 1 - q) * 2;
        const a = toks[pairs[p]];
        const b = toks[pairs[p + 1]];
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let d = Math.hypot(dx, dz);
        if (d >= min - 0.002) continue;
        if (d < 1e-6) {
          dx = Math.cos(a.i);
          dz = Math.sin(a.i);
          d = 1e-6;
        }
        const nx = dx / d;
        const nz = dz / d;
        const pen = min - d;
        const ia = a.mode === "drag" ? 0 : 1;
        const ib = b.mode === "drag" ? 0 : 1;
        const sum = ia + ib || 1;
        a.x -= nx * pen * (ia / sum);
        a.z -= nz * pen * (ia / sum);
        b.x += nx * pen * (ib / sum);
        b.z += nz * pen * (ib / sum);
        // The one pushed from behind (nearer the rule) rides up onto the other.
        if (a.z < b.z) a.press = Math.max(a.press, pen);
        else b.press = Math.max(b.press, pen);
        a.jam = Math.max(a.jam, pen);
        b.jam = Math.max(b.jam, pen);
        const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (rv < 0) {
          const j = (-(1 + e) * rv) / sum;
          a.vx -= j * ia * nx;
          a.vz -= j * ia * nz;
          b.vx += j * ib * nx;
          b.vz += j * ib * nz;
          const tang = (b.vx - a.vx) * -nz + (b.vz - a.vz) * nx;
          a.vyaw += tang * 0.02 * ia;
          b.vyaw -= tang * 0.02 * ib;
        }
        // Only a real shove wakes a resting counter, so a settled pile stays settled.
        if (pen > 0.03 || rv < -2) {
          if (a.mode === "rest") this.wake(a);
          if (b.mode === "rest") this.wake(b);
        }
      }

      // The rule: a box moving down the desk that nothing passes through.
      if (sweeping) {
        const hx = DIMS.rule.length / 2;
        const front = rule.z + DIMS.rule.width / 2;
        const back = rule.z - DIMS.rule.width / 2;
        const x0 = rule.x - hx;
        const x1 = rule.x + hx;
        for (const b of toks) {
          if (!collider(b)) continue;
          // Everything ahead of the rule, up to the lip, stays within its length.
          if (b.z > rule.z && b.z < lip + R && b.place !== "tray") {
            const lo = x0 + R;
            const hi = x1 - R;
            if (b.x < lo || b.x > hi) {
              b.x = Math.max(lo, Math.min(hi, b.x));
              b.vx = 0;
            }
          }
          if (b.z - R > front || b.z + R < back - R) continue;
          if (b.x + R < x0 || b.x - R > x1) continue;
          if (b.x >= x0 && b.x <= x1) {
            if (b.z < front + R) {
              b.z = front + R;
              if (b.vz < rule.vz) b.vz = rule.vz;
              if (b.mode === "rest") this.wake(b);
            }
          } else if (b.z > rule.z) {
            // What the rule carries stays within its length (counters bunch at its ends).
            b.x = Math.max(x0 + R, Math.min(x1 - R, b.x));
            if (b.z < front + R) b.z = front + R;
            if (b.vz < rule.vz) b.vz = rule.vz;
            b.vx *= 0.5;
            if (b.mode === "rest") this.wake(b);
          } else {
            // Past an end of the rule: slide round its corner.
            const cx = b.x < x0 ? x0 : x1;
            const cz = Math.max(back, Math.min(front, b.z));
            const ex = b.x - cx;
            const ez = b.z - cz;
            const ed = Math.hypot(ex, ez);
            if (ed < R && ed > 1e-6) {
              b.x = cx + (ex / ed) * R;
              b.z = cz + (ez / ed) * R;
              if (b.mode === "rest") this.wake(b);
            }
          }
        }
      }

      // Tray walls (they move when it shakes) and the edges of the desk.
      const inner = this.inner;
      for (const b of toks) {
        if (!active(b)) continue;
        if (b.z > lip) {
          if (b.x < inner.minX + R) {
            b.x = inner.minX + R;
            if (b.vx < wallV) b.vx = wallV + (wallV - b.vx) * 0.35;
          }
          if (b.x > inner.maxX - R) {
            b.x = inner.maxX - R;
            if (b.vx > wallV) b.vx = wallV - (b.vx - wallV) * 0.35;
          }
          if (b.z > inner.maxZ - R) {
            b.z = inner.maxZ - R;
            if (b.vz > 0) b.vz = -b.vz * 0.3;
          }
          // Once in, the lip keeps a counter in.
          if (b.place === "tray" && b.z < lip + R) {
            b.z = lip + R;
            if (b.vz < 0) b.vz = 0;
          }
        } else if (b.mode !== "drag") {
          if (b.x < minX + R) {
            b.x = minX + R;
            if (b.vx < 0) b.vx = -b.vx * 0.4;
          }
          if (b.x > maxX - R) {
            b.x = maxX - R;
            if (b.vx > 0) b.vx = -b.vx * 0.4;
          }
          if (b.z < minZ + R) {
            b.z = minZ + R;
            if (b.vz < 0) b.vz = -b.vz * 0.4;
          }
          // Toys stop short of the lip and the bottom of the screen; only the rule pushes over it.
          if (!sweeping) {
            const stop = Math.min(lip, maxZ) - R;
            if (b.z > stop) {
              b.z = stop;
              if (b.vz > 0) b.vz = -b.vz * 0.3;
            }
          }
        }
      }
    }
    // Once a swept counter is over the lip, it belongs to the tray.
    if (sweeping) for (const b of toks) if (b.rank < 0 && b.place !== "tray" && b.z > lip + R * 0.6) b.place = "tray";
  }

  private stepProps(h: number): boolean {
    let moving = false;
    for (const p of [this.rule, this.strip, this.board, this.tray]) {
      switch (p.mode) {
        case "off":
        case "rest":
          break;
        case "wait":
          p.delay -= h;
          if (p.delay <= 0) {
            p.mode = p.after;
            p.visible = true;
          }
          moving = true;
          break;
        case "drop": {
          p.vy -= G * h;
          p.y += p.vy * h;
          if (p.y <= 0) {
            p.y = 0;
            p.vy = -p.vy * 0.18;
            if (Math.abs(p.vy) < 25) {
              p.vy = 0;
              p.mode = "rest";
            }
          }
          moving = true;
          break;
        }
        case "move": {
          const c = 2 * Math.sqrt(p.k);
          p.vx += (p.k * (p.tx - p.x) - c * p.vx) * h;
          p.vz += (p.k * (p.tz - p.z) - c * p.vz) * h;
          p.x += p.vx * h;
          p.z += p.vz * h;
          const dist = Math.hypot(p.tx - p.x, p.tz - p.z);
          const hop = Math.min(p.hopMax, dist * 0.3);
          p.y += (hop - p.y) * (1 - Math.exp(-h * 12));
          if (p === this.rule) p.tilt += (this.ruleTilt(p.z) * (p.y < 0.05 ? 1 : 0) - p.tilt) * (1 - Math.exp(-h * 10));
          if (dist < 0.02 && Math.hypot(p.vx, p.vz) < 0.5 && p.y < 0.004) {
            p.x = p.tx;
            p.z = p.tz;
            p.y = 0;
            p.vx = p.vz = 0;
            const gone = p.leaving;
            p.leaving = false;
            p.mode = gone ? "off" : "rest";
            if (gone) p.visible = false;
            if (p === this.rule) p.tilt = this.ruleTilt(p.z);
          }
          moving = true;
          break;
        }
        case "sweep":
          moving = true;
          break;
      }
      // Bump: a small hop over wherever it rests.
      if (p.vjump !== 0 || p.jump > 0) {
        p.vjump -= G * h;
        p.jump += p.vjump * h;
        if (p.jump <= 0) {
          p.jump = 0;
          p.vjump = -p.vjump * 0.25;
          if (Math.abs(p.vjump) < 20) p.vjump = 0;
        }
        moving = true;
      }
    }
    return moving;
  }

  private stepStickers(h: number): boolean {
    let moving = false;
    for (const s of this.stickers) {
      switch (s.mode) {
        case "off":
        case "on":
          break;
        case "wait":
          s.delay -= h;
          if (s.delay <= 0) s.mode = "drop";
          moving = true;
          break;
        case "drop":
          // Paper falls fast, lands flat, and does not bounce.
          s.vy -= G * 0.8 * h;
          s.y += s.vy * h;
          s.yaw += s.vyaw * h;
          s.vyaw *= Math.exp(-h * 5);
          if (s.y <= 0) {
            s.y = 0;
            s.vy = 0;
            s.mode = "on";
          }
          moving = true;
          break;
        case "peel":
          if (s.delay > 0) {
            s.delay -= h;
            moving = true;
            break;
          }
          s.x += s.vx * h;
          s.z += s.vz * h;
          s.py += s.vy * h;
          s.yaw += s.vyaw * h;
          if (s.py > 26) s.mode = "off";
          moving = true;
          break;
      }
    }
    return moving;
  }

  private stepPegs(h: number): boolean {
    let moving = false;
    for (const p of this.pegs) {
      switch (p.mode) {
        case "off":
          break;
        case "in":
          if (this.board.mode === "off") p.mode = "off";
          break;
        case "wait":
          p.delay -= h;
          if (p.delay <= 0) p.mode = "drop";
          moving = true;
          break;
        case "drop":
          p.vy -= G * h;
          p.y += p.vy * h;
          if (p.y <= 0) {
            p.y = 0;
            p.vy = -p.vy * 0.22;
            if (Math.abs(p.vy) < 18) {
              p.vy = 0;
              p.mode = "in";
            }
          }
          moving = true;
          break;
      }
    }
    return moving;
  }

  /* ----- read-outs for the renderer ----- */

  /** World position of peg hole (row, test) on the board as it is now. */
  pegAt(p: Peg): [number, number, number] {
    const [lx, lz] = holeLocal(p.row, p.test);
    const b = this.board;
    return [b.x + lx, b.y + b.jump + PLATE_TOP + p.y, b.z + lz];
  }

  /** Where the lamp should rest when the pointer is away: the middle of what is on show. */
  focus(): [number, number] {
    const [x, z] = this.w([17.25, this.state === 0 ? 14 : 16]);
    return [x, z];
  }
}


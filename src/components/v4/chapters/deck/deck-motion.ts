import { CARD, deckPose, slotCenter, type Spec } from "./deck-layout";

/**
 * How the cards move. Plain TypeScript in region centimetres (x across the
 * screen, z down it, y up off the mat), advanced by the scene's frame loop.
 *
 * - A deal is a thrown card: it leaves the deck (sliding out from under any
 *   cards above it first), flies on a low arc with one full turn and a bank,
 *   touches down, skids the last few centimetres, and stops square.
 * - Filters move the same cards: leavers slide back onto the deck, stayers
 *   slide to their new slots on springs, returners are dealt again.
 * - A card at rest lifts when hovered or focused and tilts toward the
 *   pointer; the scene turns its tilt into a sheen across the coating.
 */

export type Mode = "stack" | "flight" | "slide" | "rest";

type Flight = {
  t: number;
  /** Seconds spent sliding out from under the cards above (0 when on top). */
  pluck: number;
  out: boolean;
  sx: number;
  sz: number;
  sh: number;
  syaw: number;
  /** Pluck travel, cm. */
  px: number;
  pz: number;
  /** The throw: from (x0, z0) to the slot (x1, z1). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  T: number;
  spin: number;
  bow: number;
  peak: number;
  bounce: number;
};

export type Card = {
  i: number;
  place: "deck" | "spread";
  mode: Mode;
  x: number;
  z: number;
  y: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
  vx: number;
  vz: number;
  vyaw: number;
  delay: number;
  flight: Flight | null;
  liftNow: number;
  /** Pointer over the card, -1..1 across and down it. */
  aimX: number;
  aimZ: number;
  sheen: number;
};

/** Seconds between cards in a deal: a dealer's rhythm, not a stagger. */
const SPACING = 0.1;
/** Hover lift, cm, and tilt at the card's edge, radians. */
const LIFT = 1.6;
const TILT = 0.13;
/** Share of a throw spent in the air; the rest is the skid. */
const AIR = 0.74;
/** One turn per card, clockwise seen from above (yaw is counterclockwise). */
const TURN = -Math.PI * 2;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** A fixed number in -1..1 per card and purpose, so every throw differs a little, the same way each time. */
const vary = (i: number, k: number) => {
  const a = Math.sin((i + 1) * (12.9898 + k * 7.13)) * 43758.5453;
  return (a - Math.floor(a)) * 2 - 1;
};
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class DeckMotion {
  readonly n: number;
  readonly cards: Card[];
  /** Cards in the deck, bottom to top. */
  stack: number[];
  /** Cards waiting to be dealt, first out first. */
  queue: number[] = [];
  gap = 0;
  spec: Spec | null = null;
  match: boolean[];
  slotOf: number[];
  count: number;
  started = false;
  reduced = false;
  /** The first deal waits for the page: the deck on screen, then slots as they scroll in. */
  gated = true;
  deckSeen = false;
  revealed = 0;
  hovered = -1;
  focused = -1;

  constructor(n: number) {
    this.n = n;
    this.cards = Array.from({ length: n }, (_, i) => ({
      i,
      place: "deck" as const,
      mode: "stack" as const,
      x: 0,
      z: 0,
      y: 0,
      yaw: 0,
      tiltX: 0,
      tiltZ: 0,
      vx: 0,
      vz: 0,
      vyaw: 0,
      delay: 0,
      flight: null,
      liftNow: 0,
      aimX: 0,
      aimZ: 0,
      sheen: 0,
    }));
    // Card 0 on top, as the hero's deck has its first card on top.
    this.stack = Array.from({ length: n }, (_, k) => n - 1 - k);
    this.match = new Array<boolean>(n).fill(true);
    this.slotOf = Array.from({ length: n }, (_, i) => i);
    this.count = n;
  }

  private setMatch(match: readonly boolean[]) {
    this.match = match.slice();
    let j = 0;
    this.slotOf = this.match.map((m) => (m ? j++ : -1));
    this.count = j;
  }

  /** Where a card belongs now: its place in the stack, or its slot in the spread. */
  target(c: Card) {
    const s = this.spec!;
    if (c.place === "deck") {
      const p = deckPose(s, c.i, Math.max(0, this.stack.indexOf(c.i)), this.n);
      return { x: p.x, z: p.y, h: p.h, yaw: p.yaw };
    }
    const p = slotCenter(s, Math.max(0, this.slotOf[c.i]), Math.max(1, this.count));
    return { x: p.x, z: p.y, h: 0, yaw: 0 };
  }

  setSpec(spec: Spec) {
    const first = this.spec === null;
    this.spec = spec;
    for (const c of this.cards) {
      if (first || c.mode === "rest" || c.mode === "stack") this.snap(c);
      else if (c.mode === "flight") this.toSlide(c, 0);
    }
  }

  private snap(c: Card) {
    const t = this.target(c);
    c.x = t.x;
    c.z = t.z;
    c.y = t.h;
    c.yaw = t.yaw;
    c.vx = c.vz = c.vyaw = 0;
    c.tiltX = c.tiltZ = 0;
    c.flight = null;
    c.delay = 0;
    c.mode = c.place === "deck" ? "stack" : "rest";
  }

  /** The filter's final state with no motion: reduced motion, or a deck that was already dealt. */
  placeAll(match: readonly boolean[]) {
    this.setMatch(match);
    this.queue = [];
    this.gap = 0;
    this.started = true;
    this.stack = this.cards.filter((c) => !this.match[c.i]).map((c) => c.i).sort((a, b) => b - a);
    for (const c of this.cards) c.place = this.match[c.i] ? "spread" : "deck";
    if (this.spec) for (const c of this.cards) this.snap(c);
  }

  /** Records the filter before the first deal, without dealing. */
  prime(match: readonly boolean[]) {
    this.setMatch(match);
  }

  /** The first deal: matching cards leave the top of the deck, in order. */
  deal() {
    if (this.started) return;
    if (this.reduced) return this.placeAll(this.match);
    this.started = true;
    this.queue = this.stack.slice().reverse().filter((i) => this.match[i]);
    this.gap = 0.12;
  }

  /** Stop waiting for the scroll: a click on the deck, a filter, or Deal again. */
  ungate() {
    this.gated = false;
    if (!this.started) this.deal();
  }

  setFilter(match: readonly boolean[]) {
    if (this.reduced) return this.placeAll(match);
    this.gated = false;
    if (!this.started) {
      this.setMatch(match);
      this.deal();
      return;
    }
    this.setMatch(match);

    // Leavers go back on top of the deck, highest index first, so the lowest ends on top.
    const leaving = this.cards.filter((c) => c.place === "spread" && !this.match[c.i]).sort((a, b) => b.i - a.i);
    leaving.forEach((c, j) => {
      c.place = "deck";
      this.stack.push(c.i);
      this.toSlide(c, j * 0.045);
    });

    // Stayers slide to their new slots, a beat after the leavers start.
    for (const c of this.cards) {
      if (c.place !== "spread" || !this.match[c.i]) continue;
      if (c.mode === "flight" && c.flight) {
        const t = this.target(c);
        if (Math.hypot(t.x - c.flight.x1, t.z - c.flight.z1) > 0.01) this.toSlide(c, 0);
      } else this.toSlide(c, 0.05 + this.slotOf[c.i] * 0.022);
    }

    // Returners: on their way to the deck they turn around; in the deck they are dealt again.
    for (const c of this.cards) {
      if (c.place !== "deck" || !this.match[c.i]) continue;
      if (c.mode === "slide") {
        this.stack.splice(this.stack.indexOf(c.i), 1);
        c.place = "spread";
        this.toSlide(c, 0);
      } else if (!this.queue.includes(c.i)) this.queue.push(c.i);
    }
    this.queue = this.queue.filter((i) => this.match[i] && this.cards[i].place === "deck");
    this.queue.sort((a, b) => this.stack.indexOf(b) - this.stack.indexOf(a));
    if (this.queue.length) this.gap = Math.max(this.gap, 0.14);
  }

  /** Gather every dealt card back onto the deck, then deal again. */
  dealAgain() {
    if (this.reduced) return;
    this.started = true;
    this.gated = false;
    const out = this.cards.filter((c) => c.place === "spread").sort((a, b) => b.i - a.i);
    out.forEach((c, j) => {
      c.place = "deck";
      this.stack.push(c.i);
      this.toSlide(c, j * 0.04);
    });
    this.queue = this.stack.slice().reverse().filter((i) => this.match[i]);
    this.gap = out.length * 0.04 + 0.6;
  }

  hover(i: number) {
    this.hovered = i;
  }

  aim(i: number, ax: number, az: number) {
    const c = this.cards[i];
    if (!c) return;
    c.aimX = clamp(ax, -1, 1);
    c.aimZ = clamp(az, -1, 1);
  }

  focus(i: number) {
    this.focused = i;
  }

  /** Cards you can point at: dealt and not in the air. */
  hoverable(i: number) {
    const c = this.cards[i];
    return !!c && c.place === "spread" && (c.mode === "rest" || c.mode === "slide");
  }

  private toSlide(c: Card, delay: number) {
    // A card in the air keeps the velocity it had; anything else starts from rest.
    if (c.mode !== "flight" && c.mode !== "slide") c.vx = c.vz = c.vyaw = 0;
    c.flight = null;
    c.mode = "slide";
    c.delay = delay;
  }

  private launch(c: Card) {
    const k = this.stack.indexOf(c.i);
    // Under other cards, a card slides out sideways before it lifts.
    const pluck = c.mode === "stack" && k >= 0 && k < this.stack.length - 1;
    if (!pluck && k >= 0) this.stack.splice(k, 1);
    c.place = "spread";
    const t = this.target(c);
    const dx0 = t.x - c.x;
    const dz0 = t.z - c.z;
    const D0 = Math.hypot(dx0, dz0) || 1;
    const ux = dx0 / D0;
    const uz = dz0 / D0;
    const L = pluck ? Math.min(D0 * 0.45, Math.abs(ux) * (CARD.w + 0.6) + Math.abs(uz) * (CARD.d + 0.6)) : 0;
    const x0 = c.x + ux * L;
    const z0 = c.z + uz * L;
    const D = Math.max(0.01, D0 - L);
    c.flight = {
      t: 0,
      pluck: pluck ? 0.15 : 0,
      out: !pluck,
      sx: c.x,
      sz: c.z,
      sh: c.y,
      syaw: c.yaw,
      px: ux * L,
      pz: uz * L,
      x0,
      z0,
      x1: t.x,
      z1: t.z,
      // A dealer's hand is consistent, not identical.
      T: clamp(0.42 + D * 0.0062, 0.46, 0.76) * (1 + 0.07 * vary(c.i, 1)),
      spin: t.yaw - c.yaw + TURN,
      bow: D * 0.055 * (0.75 + 0.35 * vary(c.i, 3)),
      peak: (2.2 + D * 0.11) * (1 + 0.14 * vary(c.i, 2)),
      bounce: Math.min(1, D / 25),
    };
    c.mode = "flight";
    c.delay = 0;
  }

  private fly(c: Card, dt: number) {
    const f = c.flight!;
    f.t += dt;
    if (f.t < f.pluck) {
      const k = (f.t / f.pluck) ** 2;
      c.x = f.sx + f.px * k;
      c.z = f.sz + f.pz * k;
      c.y = f.sh;
      c.yaw = f.syaw;
      c.tiltX = c.tiltZ = 0;
      return;
    }
    if (!f.out) {
      // Clear of the deck: the cards above it settle down a step.
      f.out = true;
      const k = this.stack.indexOf(c.i);
      if (k >= 0) this.stack.splice(k, 1);
    }
    const u = Math.min(1, (f.t - f.pluck) / f.T);
    const s = 1 - (1 - u) ** 1.9;
    const dx = f.x1 - f.x0;
    const dz = f.z1 - f.z0;
    const D = Math.hypot(dx, dz) || 1;
    const ux = dx / D;
    const uz = dz / D;
    // The spin curves the path a little to one side, and the card banks into it.
    const nx = -uz;
    const nz = ux;
    const bow = Math.sin(Math.PI * s) * f.bow;
    c.x = f.x0 + dx * s + nx * bow;
    c.z = f.z0 + dz * s + nz * bow;
    let bank = 0;
    let pitch: number;
    if (u < AIR) {
      const v = u / AIR;
      c.y = f.sh * (1 - v) + f.peak * Math.sin(Math.PI * v ** 0.85);
      bank = -0.15 * Math.sin(Math.PI * v);
      pitch = 0.075 * Math.cos(Math.PI * v);
    } else {
      // Touchdown: a small hop, then the skid, and the card rocks flat.
      const w = (u - AIR) / (1 - AIR);
      c.y = w < 0.3 ? 0.22 * f.bounce * Math.sin((Math.PI * w) / 0.3) : 0;
      pitch = -0.075 * Math.exp(-7 * w) * Math.cos(17 * w);
    }
    c.tiltX = bank * ux + pitch * nx;
    c.tiltZ = bank * uz + pitch * nz;
    c.yaw = f.syaw + f.spin * (1 - (1 - u) ** 2.2);
    if (u >= 1) {
      // Square and still.
      c.x = f.x1;
      c.z = f.z1;
      c.y = 0;
      c.yaw = 0;
      c.tiltX = c.tiltZ = 0;
      c.flight = null;
      c.mode = "rest";
    }
  }

  private slide(c: Card, dt: number) {
    if (c.delay > 0) {
      c.delay -= dt;
      return;
    }
    const t = this.target(c);
    // Never unwind a spin: aim for the nearest turn of the target.
    const tyaw = t.yaw + Math.PI * 2 * Math.round((c.yaw - t.yaw) / (Math.PI * 2));
    const k = 120;
    const kd = 2 * Math.sqrt(k);
    c.vx += (k * (t.x - c.x) - kd * c.vx) * dt;
    c.vz += (k * (t.z - c.z) - kd * c.vz) * dt;
    const kr = 150;
    c.vyaw += (kr * (tyaw - c.yaw) - 2 * Math.sqrt(kr) * c.vyaw) * dt;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.yaw += c.vyaw * dt;
    // Hop over the neighbours while travelling, settle as it arrives.
    const dist = Math.hypot(t.x - c.x, t.z - c.z);
    const hop = Math.min(3.2, dist * 0.24);
    c.y += (t.h + hop - c.y) * ease(14, dt);
    const lx = clamp(c.vz * 0.0032, -0.2, 0.2);
    const lz = clamp(-c.vx * 0.0032, -0.2, 0.2);
    c.tiltX += (lx - c.tiltX) * ease(10, dt);
    c.tiltZ += (lz - c.tiltZ) * ease(10, dt);
    if (
      dist < 0.015 &&
      Math.hypot(c.vx, c.vz) < 0.3 &&
      Math.abs(tyaw - c.yaw) < 0.002 &&
      Math.abs(c.y - t.h) < 0.01
    ) {
      this.snap(c);
    }
  }

  /** Advance by dt seconds. Returns true while anything still moves. */
  tick(dt: number): boolean {
    if (!this.spec) return false;
    let moving = false;

    // Launch the next card when the rhythm (and, on the first deal, the page) allows.
    this.gap = Math.max(0, this.gap - dt);
    while (this.queue.length && this.gap <= 0) {
      const i = this.queue[0];
      if (this.gated && (!this.deckSeen || this.slotOf[i] >= this.revealed)) break;
      this.queue.shift();
      this.launch(this.cards[i]);
      this.gap = SPACING;
    }
    if (this.queue.length && (!this.gated || (this.deckSeen && this.slotOf[this.queue[0]] < this.revealed))) {
      moving = true;
    }

    for (const c of this.cards) {
      const px = c.x;
      const pz = c.z;
      const pyaw = c.yaw;
      switch (c.mode) {
        case "flight":
          this.fly(c, dt);
          moving = true;
          break;
        case "slide":
          this.slide(c, dt);
          moving = true;
          break;
        case "stack": {
          // Squaring up after a card leaves from under others.
          const h = this.target(c).h;
          if (Math.abs(h - c.y) > 0.0005) {
            c.y += (h - c.y) * (this.reduced ? 1 : ease(18, dt));
            moving = true;
          } else c.y = h;
          break;
        }
        case "rest":
          break;
      }
      // A flight's velocity, so a filter mid-air hands it to the springs without a jolt.
      if (c.mode === "flight" && dt > 0) {
        c.vx = (c.x - px) / dt;
        c.vz = (c.z - pz) / dt;
        c.vyaw = (c.yaw - pyaw) / dt;
      }

      // Hover and focus: lift, tilt toward the pointer, sheen.
      const resting = c.mode === "rest";
      const hov = resting && this.hovered === c.i;
      const foc = resting && this.focused === c.i;
      const liftT = hov || foc ? LIFT : 0;
      const dl = liftT - c.liftNow;
      if (Math.abs(dl) > 0.002) {
        c.liftNow += dl * (this.reduced ? 1 : ease(15, dt));
        moving = true;
      } else c.liftNow = liftT;

      let sheenT: number;
      if (resting) {
        const tx = hov && !this.reduced ? c.aimZ * TILT : 0;
        const tz = hov && !this.reduced ? -c.aimX * TILT : 0;
        const ex = tx - c.tiltX;
        const ez = tz - c.tiltZ;
        if (Math.abs(ex) > 0.0004 || Math.abs(ez) > 0.0004) {
          c.tiltX += ex * ease(12, dt);
          c.tiltZ += ez * ease(12, dt);
          moving = true;
        } else {
          c.tiltX = tx;
          c.tiltZ = tz;
        }
        sheenT = hov ? 1 : foc ? 0.75 : 0;
      } else if (c.mode === "stack") {
        sheenT = 0;
      } else {
        // In motion the coating catches the light as the card banks.
        sheenT = Math.min(1, (Math.abs(c.tiltX) + Math.abs(c.tiltZ)) * 5) * (c.mode === "flight" ? 0.7 : 0.45);
      }
      const ds = sheenT - c.sheen;
      if (Math.abs(ds) > 0.003) {
        c.sheen += ds * (this.reduced || !resting ? 1 : ease(9, dt));
        moving = true;
      } else c.sheen = sheenT;
    }
    return moving;
  }
}

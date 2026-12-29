"use client";

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { FOIL_AT, followLight } from "../../desk/kit/foil";
import { DeskCanvas, DeskLights, toNdc, useTopDownCamera, type PointerState } from "../../desk/kit/stage";
import { CARD, SLIP_T, STAMP, TRAY, useBadgeKit, type BadgeKit } from "./badge-models";
import { INVITES, MAX_OUTCOME, OUTCOMES, ROLES, TOTAL } from "./badge-data";
import * as M from "./badge-motion";
import { SLIP_H, SLIP_W, type Fonts } from "./badge-paint";

/*
 * The 3D desk for "The badge". One sticky canvas covers the whole section;
 * three groups are glued to DOM anchors every frame:
 *   search: the pinned stage (pile, trays, invite row, stamp)
 *   yes:    the "one yes" block (lanyard)
 *   work:   the work block (steel rule, role cards)
 * Slots are plain HTML boxes laid out by CSS; the scene reads them in
 * centimetres relative to their anchor, so text and objects never drift.
 * The one yes travels between anchors as you scroll: a ticket out of its
 * tray that flips into the Verisk badge, which later joins the rule.
 */

export type BadgeSceneProps = {
  section: RefObject<HTMLElement | null>;
  pin: RefObject<HTMLElement | null>;
  stage: RefObject<HTMLElement | null>;
  yes: RefObject<HTMLElement | null>;
  work: RefObject<HTMLElement | null>;
  fonts: Fonts;
  dark: boolean;
  reduced: boolean;
  /** Reduced motion only: the search state the buttons chose (0 pile, 1 sorted, 2 invites). */
  manual: number;
  activeRole: string | null;
  onTally(counts: readonly number[]): void;
  onHoverRole(id: string | null): void;
  onPickRole(id: string): void;
};

type Layout = {
  S: number;
  stageW: number;
  trays: { outer: M.Rect; inner: M.Rect }[];
  step: number;
  pile: M.Rect;
  invites: M.Rect;
  stamp: M.Rect;
  badge: M.Rect;
  lanyard: M.Rect;
  lanyardVertical: boolean;
  rule: M.Rect;
  ruleVertical: boolean;
  cards: M.Rect[];
};

const ZERO: M.Rect = { x: 0, z: 0, w: 1, d: 1 };

function readLayout(root: HTMLElement, stage: HTMLElement, yes: HTMLElement, work: HTMLElement): Layout {
  const probe = root.querySelector<HTMLElement>("[data-bdg-probe]");
  const S = Math.max(4, probe ? probe.getBoundingClientRect().width / 10 : 19);
  const slot = (name: string) => root.querySelector<HTMLElement>(`[data-bdg-slot="${name}"]`);
  const rel = (name: string, anchor: DOMRect): M.Rect => {
    const el = slot(name);
    if (!el) return ZERO;
    const r = el.getBoundingClientRect();
    return { x: (r.left - anchor.left) / S, z: (r.top - anchor.top) / S, w: r.width / S, d: r.height / S };
  };
  const sr = stage.getBoundingClientRect();
  const yr = yes.getBoundingClientRect();
  const wr = work.getBoundingClientRect();
  const trays = OUTCOMES.map((o) => {
    const outer = rel(`tray-${o.id}`, sr);
    const t = TRAY.wall;
    return { outer, inner: { x: outer.x + t, z: outer.z + t, w: outer.w - 2 * t, d: outer.d - 2 * t } };
  });
  const lanyard = rel("lanyard", yr);
  const rule = rel("rule", wr);
  return {
    S,
    stageW: sr.width / S,
    trays,
    step: M.trayStep(trays[0].inner.w, SLIP_W, MAX_OUTCOME),
    pile: rel("pile", sr),
    invites: rel("invites", sr),
    stamp: rel("stamp", sr),
    badge: rel("badge", yr),
    lanyard,
    lanyardVertical: lanyard.d > lanyard.w,
    rule,
    ruleVertical: rule.d > rule.w,
    cards: ROLES.map((r) => rel(`card-${r.id}`, wr)),
  };
}

/* ---------- simulation state (lives in refs, outside React) ---------- */

type Slip = {
  tray: number;
  slot: number;
  pile: M.Pose;
  home: M.Pose;
  cur: M.Pose;
  flight: M.Flight | null;
  toTray: boolean;
  landed: boolean;
  brush: number;
};

type Invite = { spawn: M.Pose; row: M.Pose; cur: M.Pose; flight: M.Flight | null; out: boolean; landed: boolean; stamped: boolean };

type Stamp = {
  phase: "rest" | "go" | "press" | "hold" | "lift" | "home";
  t0: number;
  from: M.Pose;
  cur: M.Pose;
  target: number;
};

/** Release order: top of the pile first. Which tray each one goes to is a seeded shuffle (illustrative). */
function makeSort() {
  const outcomes: number[] = [];
  OUTCOMES.forEach((o, i) => {
    for (let n = 0; n < o.count; n++) outcomes.push(i);
  });
  const r = M.seeded(20261104);
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
  }
  const filled = OUTCOMES.map(() => 0);
  // order[j] is the slip released j-th; slip k sits k-th from the bottom of the pile.
  const order = Array.from({ length: TOTAL }, (_, j) => TOTAL - 1 - j);
  const tray = new Array<number>(TOTAL);
  const slotIn = new Array<number>(TOTAL);
  order.forEach((k, j) => {
    tray[k] = outcomes[j];
    slotIn[k] = filled[outcomes[j]]++;
  });
  return { order, tray, slotIn };
}

const SORT = makeSort();
const YES_TRAY = OUTCOMES.findIndex((o) => o.id === "yes");
const YES_SLIP = SORT.tray.findIndex((t) => t === YES_TRAY);
const COOP_INDEX = ROLES.findIndex((r) => r.isCoop);
const G = 980;

/** Height of a card dropped from h0, with two small bounces. */
export function dropY(t: number, h0: number) {
  const tFall = Math.sqrt((2 * h0) / G);
  if (t < tFall) return h0 - 0.5 * G * t * t;
  let v = G * tFall * 0.28;
  let s = t - tFall;
  for (let i = 0; i < 2; i++) {
    const tb = (2 * v) / G;
    if (s < tb) return v * s - 0.5 * G * s * s;
    s -= tb;
    v *= 0.3;
  }
  return 0;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();
const _ndc = new THREE.Vector2();

function compose(p: M.Pose, scale = 1) {
  _e.set(p.rx, p.yaw, p.rz, "YXZ");
  _q.setFromEuler(_e);
  _p.set(p.x, p.y, p.z);
  _s.set(scale, scale, scale);
  return _m.compose(_p, _q, _s);
}

function setCursor(el: HTMLElement | null, c: string) {
  if (el) el.style.cursor = c;
}

function makeSim() {
  const slips: Slip[] = Array.from({ length: TOTAL }, (_, k) => ({
    tray: SORT.tray[k],
    slot: SORT.slotIn[k],
    pile: M.pose(),
    home: M.pose(),
    cur: M.pose(),
    flight: null,
    toTray: false,
    landed: true,
    brush: 0,
  }));
  const invites: Invite[] = Array.from({ length: INVITES }, () => ({
    spawn: M.pose(),
    row: M.pose(),
    cur: M.pose(),
    flight: null,
    out: false,
    landed: true,
    stamped: false,
  }));
  const stamp: Stamp = { phase: "rest", t0: 0, from: M.pose(), cur: M.pose(), target: -1 };
  return {
    slips,
    invites,
    stamp,
    n1: 0,
    n2: 0,
    init: false,
    layoutStamp: null as Layout | null,
    tally: OUTCOMES.map(() => -1),
    cardLift: ROLES.map(() => 0),
    hovered: -1,
    dropT0: -1,
    workSeen: false,
    g1Land: -1,
    g2Land: -1,
    lastG1: 0,
    lastG2: 0,
    lastT: 0,
    rand: M.seeded(4242),
  };
}

type Sim = ReturnType<typeof makeSim>;

/** Recompute every target pose for a new layout; things at rest jump there, things in flight re-aim. */
function applyLayout(sim: Sim, Lt: Layout, now: number) {
  const jitter = M.seeded(777);
  const pile = M.pileLayout(TOTAL, Lt.pile, SLIP_W, SLIP_H, SLIP_T);
  sim.slips.forEach((s, k) => {
    s.pile = pile[k];
    s.home = M.trayPose(Lt.trays[s.tray].inner, s.slot, Lt.step, SLIP_W, TRAY.floor, jitter);
    const target = s.toTray ? s.home : s.pile;
    if (!s.flight || s.landed) {
      M.copyPose(s.cur, target);
      s.flight = null;
      s.landed = true;
    } else s.flight = M.makeFlight(s.cur, target, now, 0, sim.rand);
  });
  const ij = M.seeded(31);
  sim.invites.forEach((inv, i) => {
    inv.row = M.invitePose(Lt.invites, i, INVITES, SLIP_W, ij);
    inv.spawn = M.pose(Lt.stageW + 5 + ij() * 3, 6 + ij() * 3, Lt.invites.z + Lt.invites.d / 2 + (ij() - 0.5) * 8, (ij() - 0.5) * 1.4);
    const target = inv.out ? inv.row : inv.spawn;
    if (!inv.flight || inv.landed) {
      M.copyPose(inv.cur, target);
      inv.flight = null;
      inv.landed = true;
    } else inv.flight = M.makeFlight(inv.cur, target, now, 0, sim.rand);
  });
  if (sim.stamp.phase === "rest") M.copyPose(sim.stamp.cur, stampRest(Lt));
  sim.layoutStamp = Lt;
}

/* ---------- the world ---------- */

function World(props: BadgeSceneProps) {
  const { section, pin, stage, yes, work, fonts, dark, reduced, manual, activeRole } = props;
  const kit = useBadgeKit(fonts);
  const { size, invalidate, camera, get, setEvents } = useThree();
  const [layout, setLayout] = useState<Layout | null>(null);
  const lay = useRef<Layout | null>(null);
  const S = layout?.S ?? 19;
  useTopDownCamera(S);

  const cb = useRef(props);
  useEffect(() => {
    cb.current = props;
  });

  // The canvas is sticky inside a tall section, so pointer rays use the canvas's own box.
  useEffect(() => {
    setEvents({
      compute(event, state) {
        const r = state.gl.domElement.getBoundingClientRect();
        state.pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
      },
    });
  }, [setEvents]);

  // Layout: slots from CSS, re-read whenever the section changes size.
  useEffect(() => {
    const root = section.current;
    if (!root) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      if (!stage.current || !yes.current || !work.current) return;
      const next = readLayout(root, stage.current, yes.current, work.current);
      lay.current = next;
      setLayout(next);
      invalidate();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    const ro = new ResizeObserver(queue);
    ro.observe(root);
    addEventListener("resize", queue);
    return () => {
      ro.disconnect();
      removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, [section, stage, yes, work, invalidate]);

  // Scroll moves anchors: draw a frame, and re-check what the pointer is over.
  const pointer = useRef<PointerState & { cx: number; cy: number }>({ x: 0, y: 0, active: false, cx: -1, cy: -1 });
  useEffect(() => {
    const root = section.current;
    const place = () => toNdc(pointer.current, pointer.current.cx, pointer.current.cy, get().gl.domElement.getBoundingClientRect());
    const onScroll = () => {
      // The canvas itself moves while the section enters or leaves, so the pointer's place on it does too.
      if (pointer.current.active) place();
      invalidate();
      get().events.update?.();
    };
    const move = (e: PointerEvent) => {
      const p = pointer.current;
      p.cx = e.clientX;
      p.cy = e.clientY;
      p.active = e.pointerType === "mouse" || e.pointerType === "pen";
      place();
      invalidate();
    };
    const leave = () => {
      pointer.current.active = false;
      invalidate();
    };
    addEventListener("scroll", onScroll, { passive: true });
    root?.addEventListener("pointermove", move);
    root?.addEventListener("pointerleave", leave);
    return () => {
      removeEventListener("scroll", onScroll);
      root?.removeEventListener("pointermove", move);
      root?.removeEventListener("pointerleave", leave);
    };
  }, [section, invalidate, get]);

  /* refs to objects */
  const searchG = useRef<THREE.Group>(null);
  const yesG = useRef<THREE.Group>(null);
  const workG = useRef<THREE.Group>(null);
  const slipsMesh = useRef<THREE.InstancedMesh>(null);
  const inviteMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const stampG = useRef<THREE.Group>(null);
  const traveler = useRef<THREE.Group>(null);
  const travelerSlip = useRef<THREE.Mesh>(null);
  const travelerBadge = useRef<THREE.Group>(null);
  const twin = useRef<THREE.Group>(null);
  const cardGs = useRef<(THREE.Group | null)[]>([]);

  /* simulation state lives in a ref: it changes every frame, outside React */
  const simRef = useRef<Sim | null>(null);

  // Per-instance paper tint: tickets are never quite the same white.
  useEffect(() => {
    const mesh = slipsMesh.current;
    if (!mesh) return;
    const r = M.seeded(91);
    const c = new THREE.Color();
    for (let i = 0; i < TOTAL; i++) {
      const v = 0.93 + r() * 0.07;
      c.setRGB(v, v * (0.985 + r() * 0.015), v * (0.96 + r() * 0.03));
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [kit]);

  const plainMats = useMemo(() => [kit.m.slipFace, kit.m.slipEdge], [kit]);
  const stampedMats = useMemo(() => kit.m.stamped.map((f) => [f, kit.m.slipEdge]), [kit]);


  useFrame(() => {
    const Lt = lay.current;
    const sg = searchG.current;
    const yg = yesG.current;
    const wg = workG.current;
    const st = stage.current;
    const pn = pin.current;
    const ye = yes.current;
    const wk = work.current;
    if (!Lt || !sg || !yg || !wg || !st || !pn || !ye || !wk) return;
    const sim = (simRef.current ??= makeSim());
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, sim.lastT ? now - sim.lastT : 1 / 60);
    sim.lastT = now;
    let moving = false;

    if (sim.layoutStamp !== Lt) applyLayout(sim, Lt, now);
    if (kit.settleMaps()) moving = true;

    /* anchors */
    const cr = get().gl.domElement.getBoundingClientRect();
    const S = Lt.S;
    const toWorld = (r: DOMRect) => [(r.left - cr.left - cr.width / 2) / S, (r.top - cr.top - cr.height / 2) / S] as const;
    const sr = st.getBoundingClientRect();
    const yr = ye.getBoundingClientRect();
    const wr = wk.getBoundingClientRect();
    const near = (r: DOMRect) => r.bottom > cr.top - cr.height * 0.6 && r.top < cr.bottom + cr.height * 0.6;
    const [sx, sz] = toWorld(sr);
    const [yx, yz] = toWorld(yr);
    const [wx, wz] = toWorld(wr);
    sg.position.set(sx, 0, sz);
    yg.position.set(yx, 0, yz);
    wg.position.set(wx, 0, wz);
    sg.visible = near(sr);
    yg.visible = near(yr);
    const workNear = near(wr);
    wg.visible = workNear;

    /* where the story is */
    const vh = cr.height || innerHeight;
    let n1: number;
    let n2: number;
    let g1 = 0;
    let g2 = 0;
    let u = -1;
    if (!reduced) {
      const pr = pn.getBoundingClientRect();
      u = M.clamp01(-pr.top / Math.max(1, pr.height - sr.height));
      n1 = Math.ceil(TOTAL * M.clamp01((u - M.SCROLL.sortFrom) / (M.SCROLL.sortTo - M.SCROLL.sortFrom)));
      n2 = M.DEAL_INVITES ? Math.ceil(INVITES * M.clamp01((u - M.SCROLL.invitesFrom) / (M.SCROLL.invitesTo - M.SCROLL.invitesFrom))) : 0;
      g1 = M.clamp01((vh - yr.top) / (vh * 0.82));
      const coop = Lt.cards[COOP_INDEX] ?? ZERO;
      const slotTop = wr.top + coop.z * S;
      g2 = M.clamp01((vh * 0.95 - slotTop) / (vh * 0.42));
    } else {
      n1 = manual >= 1 ? TOTAL : 0;
      n2 = manual >= 2 ? INVITES : 0;
    }

    /* first frame: everything simply is where it belongs */
    if (!sim.init) {
      sim.init = true;
      sim.n1 = n1;
      sim.n2 = n2;
      for (let j = 0; j < TOTAL; j++) {
        const s = sim.slips[SORT.order[j]];
        s.toTray = j < n1;
        M.copyPose(s.cur, s.toTray ? s.home : s.pile);
      }
      sim.invites.forEach((inv, i) => {
        inv.out = i < n2;
        inv.stamped = inv.out;
        M.copyPose(inv.cur, inv.out ? inv.row : inv.spawn);
      });
      M.copyPose(sim.stamp.cur, stampRest(Lt));
      sim.workSeen = workNear || reduced;
      sim.lastG1 = g1;
      sim.lastG2 = g2;
    }

    /* sorting: scroll deals tickets out of the pile, and back */
    if (n1 !== sim.n1) {
      const up = n1 > sim.n1;
      const count = Math.abs(n1 - sim.n1);
      const stagger = count > 3 ? Math.min(0.022, 1.4 / count) : 0.035;
      for (let c = 0; c < count; c++) {
        const j = up ? sim.n1 + c : sim.n1 - 1 - c;
        const s = sim.slips[SORT.order[j]];
        s.toTray = up;
        const target = up ? s.home : s.pile;
        if (reduced) {
          M.copyPose(s.cur, target);
          s.flight = null;
          s.landed = true;
        } else {
          s.flight = M.makeFlight(s.cur, target, now, c * stagger, sim.rand);
          s.landed = false;
        }
      }
      sim.n1 = n1;
    }

    /* invites: dealt into their own row, then stamped one by one */
    if (n2 !== sim.n2) {
      const up = n2 > sim.n2;
      const count = Math.abs(n2 - sim.n2);
      for (let c = 0; c < count; c++) {
        const i = up ? sim.n2 + c : sim.n2 - 1 - c;
        const inv = sim.invites[i];
        inv.out = up;
        if (!up) inv.stamped = false;
        const target = up ? inv.row : inv.spawn;
        if (reduced) {
          M.copyPose(inv.cur, target);
          inv.flight = null;
          inv.landed = true;
          inv.stamped = up;
        } else {
          inv.flight = M.makeFlight(inv.cur, target, now, c * 0.06, sim.rand, 1.1);
          inv.landed = false;
        }
      }
      sim.n2 = n2;
    }

    /* off-screen: whatever is mid-air simply lands, so no frames go to a desk nobody can see */
    if (!sg.visible) {
      for (const s of sim.slips) {
        if (!s.flight) continue;
        M.copyPose(s.cur, s.flight.to);
        s.cur.yaw = s.flight.to.yaw + s.flight.spin;
        s.flight = null;
        s.landed = true;
      }
      sim.invites.forEach((inv) => {
        if (inv.flight) {
          M.copyPose(inv.cur, inv.flight.to);
          inv.flight = null;
          inv.landed = true;
        }
        if (inv.out) inv.stamped = true;
      });
      const st = sim.stamp;
      if (st.phase !== "rest") {
        st.phase = "rest";
        M.copyPose(st.cur, stampRest(Lt));
      }
    }

    /* the pointer over the desk, for brushing tickets */
    let bx = 1e9;
    let bz = 1e9;
    const p = pointer.current;
    if (p.active && sg.visible && !reduced) {
      _ndc.set(p.x, p.y);
      _ray.setFromCamera(_ndc, camera);
      if (_ray.ray.intersectPlane(_plane, _hit)) {
        bx = _hit.x - sx;
        bz = _hit.z - sz;
      }
    }

    /* tickets */
    const mesh = slipsMesh.current;
    const tally = OUTCOMES.map(() => 0);
    const hideYes = !reduced && (g1 > 0 || g2 > 0);
    if (mesh) {
      for (let k = 0; k < TOTAL; k++) {
        const s = sim.slips[k];
        if (s.flight) {
          const state = M.flightAt(s.flight, now, s.cur);
          if (state >= 2) s.landed = true;
          if (state === 3) s.flight = null;
          else moving = true;
        }
        if (s.toTray && s.landed) tally[s.tray]++;
        // Brushing: tickets near the pointer lift and lean away from it.
        const d = Math.hypot(s.cur.x - bx, s.cur.z - bz);
        const want = d < 3.4 && !s.flight ? (1 - d / 3.4) ** 2 : 0;
        if (Math.abs(want - s.brush) > 0.002) {
          s.brush += (want - s.brush) * (1 - Math.exp(-dt * 12));
          moving = true;
        } else s.brush = want;
        let out = s.cur;
        if (s.brush > 0.001) {
          out = { ...s.cur };
          const ang = Math.atan2(s.cur.z - bz, s.cur.x - bx);
          out.y += s.brush * 0.55;
          out.rx += Math.sin(ang) * s.brush * 0.3;
          out.rz += -Math.cos(ang) * s.brush * 0.3;
        }
        const hidden = hideYes && k === YES_SLIP;
        mesh.setMatrixAt(k, compose(out, hidden ? 0 : 1));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < tally.length; i++) {
      if (tally[i] !== sim.tally[i]) {
        sim.tally = tally;
        cb.current.onTally(tally);
        break;
      }
    }

    /* invite tickets and the stamp */
    sim.invites.forEach((inv, i) => {
      const m = inviteMeshes.current[i];
      if (inv.flight) {
        const state = M.flightAt(inv.flight, now, inv.cur);
        if (state >= 2) inv.landed = true;
        if (state === 3) inv.flight = null;
        else moving = true;
      }
      if (m) {
        m.position.set(inv.cur.x, inv.cur.y, inv.cur.z);
        m.rotation.set(inv.cur.rx, inv.cur.yaw, inv.cur.rz, "YXZ");
        m.visible = inv.out || !!inv.flight;
        const mats = inv.stamped ? stampedMats[i % stampedMats.length] : plainMats;
        if (m.material !== mats) m.material = mats;
      }
    });
    if (!reduced && stepStamp(sim.stamp, sim.invites, now, Lt)) moving = true;
    const sp = stampG.current;
    if (sp) {
      const c = sim.stamp.cur;
      sp.position.set(c.x, c.y, c.z);
      sp.rotation.set(c.rx, c.yaw, c.rz, "YXZ");
    }

    /* the one yes: ticket, flip, badge; later the badge joins the rule */
    const tv = traveler.current;
    const tSlip = travelerSlip.current;
    const tBadge = travelerBadge.current;
    const yesSlip = sim.slips[YES_SLIP];
    const badgeAt = { x: yx + Lt.badge.x + Lt.badge.w / 2, z: yz + Lt.badge.z + Lt.badge.d / 2 };
    const coop = Lt.cards[COOP_INDEX] ?? ZERO;
    const ruleAt = { x: wx + coop.x + coop.w / 2, z: wz + coop.z + coop.d / 2 };
    const coopLift = sim.cardLift[COOP_INDEX] ?? 0;
    if (tv && tSlip && tBadge) {
      if (reduced) {
        tv.visible = yg.visible;
        tSlip.visible = false;
        tBadge.visible = true;
        tv.position.set(badgeAt.x, 0, badgeAt.z);
        tv.rotation.set(0, 0, 0);
        tBadge.rotation.set(0, 0, 0);
        tv.scale.setScalar(1);
      } else if (g2 > 0) {
        tv.visible = true;
        tSlip.visible = false;
        tBadge.visible = true;
        const k = M.easeInOutCubic(g2);
        tv.position.set(M.lerp(badgeAt.x, ruleAt.x, k), 4.5 * Math.sin(Math.PI * k) + coopLift * (g2 >= 1 ? 1 : 0), M.lerp(badgeAt.z, ruleAt.z, k));
        tv.rotation.set(0.12 * Math.sin(Math.PI * k), 0, -0.1 * Math.sin(Math.PI * k));
        tBadge.rotation.set(0, 0, 0);
        tv.scale.setScalar(1);
        if (g2 >= 1 && sim.lastG2 < 1) sim.g2Land = now;
      } else if (g1 > 0) {
        tv.visible = true;
        const k = M.easeInOutCubic(g1);
        const from = { x: sx + yesSlip.home.x, z: sz + yesSlip.home.z, y: yesSlip.home.y };
        tv.position.set(M.lerp(from.x, badgeAt.x, k), M.lerp(from.y, 0, k) + 13 * Math.sin(Math.PI * k), M.lerp(from.z, badgeAt.z, k));
        tv.rotation.set(0, M.lerp(yesSlip.home.yaw, 0, k), 0);
        const flip = Math.PI * M.smoothstep(0.32, 0.68, g1);
        if (flip < Math.PI / 2) {
          tSlip.visible = true;
          tBadge.visible = false;
          tSlip.rotation.set(flip, 0, 0);
          const grow = M.smoothstep(0.08, 0.5, g1);
          tSlip.scale.set(M.lerp(1, CARD.w / SLIP_W, grow), 1, M.lerp(1, CARD.d / SLIP_H, grow));
        } else {
          tSlip.visible = false;
          tBadge.visible = true;
          tBadge.rotation.set(flip - Math.PI, 0, 0);
        }
        if (g1 >= 1 && sim.lastG1 < 1) sim.g1Land = now;
      } else {
        tv.visible = false;
      }
      // A small thump when it lands.
      const landT = Math.max(sim.g1Land, sim.g2Land);
      const since = now - landT;
      if (landT > 0 && since < 0.45 && tv.visible && (g1 >= 1 || g2 >= 1)) {
        const decay = Math.exp(-since / 0.09);
        tv.position.y += 0.35 * decay * Math.abs(Math.sin(since * 30));
        tv.rotation.x += 0.04 * decay * Math.sin(since * 38);
        moving = true;
      }
    }
    sim.lastG1 = g1;
    sim.lastG2 = g2;
    const tw = twin.current;
    if (tw) {
      tw.visible = reduced && workNear;
      tw.position.set(ruleAt.x, coopLift, ruleAt.z);
    }

    /* work cards: they drop onto the rule the first time it comes into view */
    if (!sim.workSeen && workNear && wr.top < vh * 0.85) {
      sim.workSeen = true;
      sim.dropT0 = now;
    }
    const active = cb.current.activeRole;
    ROLES.forEach((role, i) => {
      const want = sim.hovered === i || active === role.id ? 1.3 : 0;
      const dl = want - sim.cardLift[i];
      if (Math.abs(dl) > 0.004) {
        sim.cardLift[i] += dl * (1 - Math.exp(-dt * 14));
        moving = true;
      } else sim.cardLift[i] = want;
      const g = cardGs.current[i];
      if (!g || role.isCoop) return;
      const slotR = Lt.cards[i];
      let y = sim.cardLift[i];
      let vis = sim.workSeen;
      if (sim.dropT0 > 0) {
        const t = now - sim.dropT0 - i * 0.09;
        vis = t >= 0;
        if (t < 1.4) moving = true;
        if (t >= 0) y += dropY(t, 26);
      }
      g.visible = vis;
      g.position.set(slotR.x + slotR.w / 2, y, slotR.z + slotR.d / 2);
    });

    // Dev only: the story's progress and a frame count, for tests.
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __bdg?: Record<string, number> };
      w.__bdg = { u, g1, g2, n1, n2, frames: (w.__bdg?.frames ?? 0) + 1 };
    }
    if (moving) invalidate();
  });

  const hover = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    (simRef.current ??= makeSim()).hovered = i;
    setCursor(section.current, "pointer");
    cb.current.onHoverRole(ROLES[i].id);
    invalidate();
  };
  const unhover = (i: number) => () => {
    const sim = (simRef.current ??= makeSim());
    if (sim.hovered === i) sim.hovered = -1;
    setCursor(section.current, "");
    cb.current.onHoverRole(null);
    invalidate();
  };
  const pick = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    cb.current.onPickRole(ROLES[i].id);
  };

  // A lamp at night rests over the middle of the view.
  const lampRest = useCallback(() => [0, 0] as const, []);

  // Keep the active role's lift fresh when it changes from the HTML side.
  useEffect(() => {
    invalidate();
  }, [activeRole, manual, reduced, dark, invalidate]);

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={size.width / S} areaH={size.height / S} lampRest={lampRest} />

      <group ref={searchG}>
        {layout?.trays.map((t, i) => (
          <Tray key={OUTCOMES[i].id} kit={kit} rect={t.outer} />
        ))}
        <instancedMesh
          ref={slipsMesh}
          args={[kit.g.slip, plainMats, TOTAL]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
        {Array.from({ length: INVITES }, (_, i) => (
          <mesh
            key={i}
            ref={(m) => {
              inviteMeshes.current[i] = m;
            }}
            geometry={kit.g.slip}
            material={plainMats}
            visible={false}
            castShadow
            receiveShadow
          />
        ))}
        <group ref={stampG}>
          <StampModel kit={kit} />
        </group>
      </group>

      <group ref={yesG}>{layout && <Lanyard kit={kit} layout={layout} />}</group>

      <group ref={workG}>
        {layout && <Rule kit={kit} rect={layout.rule} vertical={layout.ruleVertical} />}
        {ROLES.map((role, i) =>
          role.isCoop ? null : (
            <group
              key={role.id}
              ref={(g) => {
                cardGs.current[i] = g;
              }}
              visible={false}
              onPointerOver={hover(i)}
              onPointerOut={unhover(i)}
              onClick={pick(i)}
            >
              <mesh geometry={kit.g.card} material={[kit.m.cardFaces[i]!, kit.m.cardEdge]} castShadow receiveShadow />
              <mesh geometry={kit.g.clip} material={kit.m.clip} position={[0, 0.16, -4.15]} castShadow />
            </group>
          ),
        )}
      </group>

      <group
        ref={traveler}
        visible={false}
        onPointerOver={COOP_INDEX >= 0 ? hover(COOP_INDEX) : undefined}
        onPointerOut={COOP_INDEX >= 0 ? unhover(COOP_INDEX) : undefined}
        onClick={COOP_INDEX >= 0 ? pick(COOP_INDEX) : undefined}
      >
        <mesh ref={travelerSlip} geometry={kit.g.slip} material={plainMats} castShadow receiveShadow />
        <group ref={travelerBadge}>
          <BadgeModel kit={kit} />
        </group>
      </group>
      <group ref={twin} visible={false}>
        <BadgeModel kit={kit} />
      </group>
    </>
  );
}

/* ---------- pieces ---------- */

function stampRest(Lt: Layout): M.Pose {
  return M.pose(Lt.stamp.x + Lt.stamp.w / 2, 0, Lt.stamp.z + Lt.stamp.d / 2, 0.08);
}

const HOVER_Y = 2.7;
const PRESS_Y = 0.002 + SLIP_T;

/**
 * Advance the stamp. It works the row left to right, the way a hand would:
 * the next ticket is always the leftmost one dealt and not yet stamped, and
 * the stamp hovers until that ticket has landed. Home when none are left.
 * Returns true while it moves.
 */
function stepStamp(st: Stamp, invites: Invite[], now: number, Lt: Layout): boolean {
  const t = now - st.t0;
  const next = invites.findIndex((inv) => inv.out && !inv.stamped);
  const ready = next >= 0 && invites[next].landed;
  const above = (i: number) => {
    const c = invites[i].cur;
    return M.pose(c.x, HOVER_Y, c.z, c.yaw);
  };
  const begin = (phase: Stamp["phase"]) => {
    st.phase = phase;
    st.t0 = now;
    st.from = { ...st.cur };
  };
  const goNext = () => {
    if (ready) {
      st.target = next;
      begin("go");
    } else if (next >= 0) {
      // Wait over the desk for the ticket to land.
      st.target = -1;
      begin("go");
    } else begin("home");
  };
  switch (st.phase) {
    case "rest": {
      if (next >= 0) {
        goNext();
        return true;
      }
      return false;
    }
    case "go": {
      if (st.target < 0) {
        // Hovering, waiting: move toward the next ticket's spot and hold there.
        if (ready) {
          st.target = next;
          begin("go");
          return true;
        }
        if (next < 0) {
          begin("home");
          return true;
        }
        const to = above(next);
        const k = M.clamp01(t / 0.3);
        const e = M.easeInOutCubic(k);
        st.cur.x = M.lerp(st.from.x, to.x, e);
        st.cur.z = M.lerp(st.from.z, to.z, e);
        st.cur.y = M.lerp(st.from.y, HOVER_Y, e);
        st.cur.rz = 0;
        return true;
      }
      const to = above(st.target);
      const k = M.clamp01(t / 0.2);
      const e = M.easeInOutCubic(k);
      st.cur.x = M.lerp(st.from.x, to.x, e);
      st.cur.z = M.lerp(st.from.z, to.z, e);
      st.cur.y = M.lerp(st.from.y, to.y, e) + 1.2 * Math.sin(Math.PI * k);
      st.cur.yaw = M.lerp(st.from.yaw, to.yaw, e);
      st.cur.rz = -0.18 * Math.sin(Math.PI * k) * Math.sign(to.x - st.from.x || 1);
      st.cur.rx = 0;
      if (k >= 1) begin("press");
      return true;
    }
    case "press": {
      const k = M.clamp01(t / 0.075);
      st.cur.y = M.lerp(HOVER_Y, PRESS_Y, k * k);
      st.cur.rz = 0;
      if (k >= 1) {
        const inv = invites[st.target];
        if (inv && inv.out) inv.stamped = true;
        begin("hold");
      }
      return true;
    }
    case "hold": {
      st.cur.y = PRESS_Y;
      if (t >= 0.06) begin("lift");
      return true;
    }
    case "lift": {
      const k = M.clamp01(t / 0.12);
      st.cur.y = M.lerp(PRESS_Y, HOVER_Y, 1 - (1 - k) * (1 - k));
      if (k >= 1) goNext();
      return true;
    }
    case "home": {
      if (next >= 0 && t > 0.1) {
        goNext();
        return true;
      }
      const to = stampRest(Lt);
      const k = M.clamp01(t / 0.36);
      const e = M.easeInOutCubic(k);
      st.cur.x = M.lerp(st.from.x, to.x, e);
      st.cur.z = M.lerp(st.from.z, to.z, e);
      st.cur.y = M.lerp(st.from.y, 0, e);
      st.cur.yaw = M.lerp(st.from.yaw, to.yaw, e);
      st.cur.rz = 0;
      if (k >= 1) {
        M.copyPose(st.cur, to);
        st.phase = "rest";
      }
      return true;
    }
  }
}

function Tray({ kit, rect }: { kit: BadgeKit; rect: M.Rect }) {
  const t = kit.tray(rect.w, rect.d);
  return (
    <group position={[rect.x + rect.w / 2, 0, rect.z + rect.d / 2]}>
      <mesh geometry={t.walls} material={kit.m.trayWall} castShadow receiveShadow />
      <mesh geometry={t.floor} material={t.lining} receiveShadow />
    </group>
  );
}

function StampModel({ kit }: { kit: BadgeKit }) {
  const { g, m } = kit;
  return (
    <group>
      <mesh geometry={g.stampPad} material={[m.stampRubber, m.stampRubber]} castShadow receiveShadow />
      <mesh geometry={g.stampBlock} material={[m.stampWood, m.stampWoodSide]} position={[0, STAMP.padT, 0]} castShadow receiveShadow />
      <mesh geometry={g.stampHandle} material={m.stampKnob} position={[0, STAMP.padT + STAMP.blockT, 0]} castShadow receiveShadow />
      <mesh geometry={g.stampDot} material={m.stampDot} position={[0, STAMP.padT + STAMP.blockT + 2.68, 0]} />
    </group>
  );
}

export function BadgeModel({ kit }: { kit: BadgeKit }) {
  return (
    <group>
      <mesh geometry={kit.g.card} material={[kit.m.badgeFace, kit.m.cardEdge]} castShadow receiveShadow />
      <mesh geometry={kit.g.foil} material={kit.m.foil} position={[FOIL_AT[0], CARD.t + 0.004, FOIL_AT[1]]} onBeforeRender={followLight} />
      <mesh geometry={kit.g.clip} material={kit.m.clip} position={[0, 0.16, -4.15]} castShadow />
    </group>
  );
}

/** The lanyard strap, laid along its slot, with a ring and snap hook down to the badge's clip. */
function Lanyard({ kit, layout }: { kit: BadgeKit; layout: Layout }) {
  const r = layout.lanyard;
  const vertical = layout.lanyardVertical;
  const L = vertical ? r.d : r.w;
  const strap = kit.lanyard(L);
  const cx = r.x + r.w / 2;
  const cz = r.z + r.d / 2;
  // The strap's clip end: right on desktop, bottom on phones.
  const end = vertical ? { x: cx, z: r.z + r.d } : { x: r.x + r.w, z: cz };
  const clipTop = { x: layout.badge.x + layout.badge.w / 2, z: layout.badge.z - 0.25 };
  const ring = vertical ? { x: end.x, z: end.z + 0.3 } : { x: end.x + 0.3, z: end.z };
  const snapLen = Math.max(0.3, Math.hypot(clipTop.x - ring.x, clipTop.z - ring.z) - 0.2);
  const snapAng = Math.atan2(clipTop.x - ring.x, clipTop.z - ring.z);
  return (
    <group>
      <mesh
        geometry={strap.geometry}
        material={[strap.face, kit.m.lanyardEdge]}
        position={[cx, 0, cz]}
        rotation={[0, vertical ? -Math.PI / 2 : 0, 0]}
        castShadow
        receiveShadow
      />
      <mesh geometry={kit.g.ring} material={kit.m.hardware} position={[ring.x, 0.1, ring.z]} castShadow />
      <mesh
        geometry={kit.g.snap}
        material={kit.m.hardware}
        position={[(ring.x + clipTop.x) / 2, 0.14, (ring.z + clipTop.z) / 2]}
        rotation={[0, snapAng, 0]}
        scale={[1, 1, snapLen / 1.05]}
        castShadow
      />
    </group>
  );
}

export function Rule({ kit, rect, vertical }: { kit: BadgeKit; rect: M.Rect; vertical: boolean }) {
  const L = vertical ? rect.d : rect.w;
  const r = kit.rule(L, vertical);
  return (
    <mesh
      geometry={r.geometry}
      material={[r.face, kit.m.steelEdge]}
      position={[rect.x + rect.w / 2, 0, rect.z + rect.d / 2]}
      rotation={[0, vertical ? -Math.PI / 2 : 0, 0]}
      castShadow
      receiveShadow
    />
  );
}

export default function BadgeScene(props: BadgeSceneProps) {
  return (
    <DeskCanvas stage={props.section} className="bdg-gl">
      {/* The kit builds a print per task; nothing shows until it is done. */}
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}


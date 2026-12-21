"use client";

/**
 * The 3D half of "The call". Logic only: what to draw comes from
 * call-objects.tsx, how things move from call-sim.ts. Frames render on
 * demand and stop when the rain, the toys, the gauge, and the camera rest.
 */

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import { DeskCanvas, cssToDesk, usePointer } from "../../desk/kit/stage";
import type { DeskFonts } from "../../desk/paint";
import { CARD, FACTS, GAUGE, PILES, PILE_GAP, STEP_EDGES, axisX } from "./call-data";
import {
  CallLights,
  GaugeModel,
  MatSurface,
  PileHitArea,
  THREAD,
  ZeroThread,
  useCardKit,
  type GaugeHandles,
  type MatUniforms,
  type ThreadHandles,
} from "./call-objects";
import {
  landedCounts,
  makeRain,
  makeToy,
  placeToy,
  rainEnd,
  rainPose,
  restPose,
  stepToys,
  throwToy,
  type PileSpot,
  type Pose,
} from "./call-sim";

export type CallLayout = {
  /** Stage size in CSS px. */
  width: number;
  height: number;
  /** CSS px per centimetre (the page's --cm). */
  scale: number;
  /** Centre of the scene's region, CSS px inside the stage. */
  cx: number;
  cy: number;
  mobile: boolean;
};

export type CallApi = { throwCard(pile?: 0 | 1): void; replay(): void };

/** HTML elements the scene positions over its objects (the facts stay in HTML). */
export type CallLabels = Record<
  "piles" | "away" | "home" | "awayN" | "homeN" | "gauge" | "est" | "zero" | "lo" | "hi",
  RefObject<HTMLElement | null>
>;

export type CallSceneProps = {
  /** Element that receives pointer events for the scene (sits under the copy). */
  events: RefObject<HTMLElement | null>;
  /** The tall section, for scroll progress. */
  section: RefObject<HTMLElement | null>;
  readLayout: (width: number, height: number) => CallLayout | null;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  step: 0 | 1 | 2;
  /** The stage is in view: the rain may start. */
  armed: boolean;
  apiRef: MutableRefObject<CallApi | null>;
  labels: CallLabels;
  onPileHover(pile: 0 | 1 | null): void;
  onReady(): void;
};

const COUNTS = [PILES[0].count, PILES[1].count] as const;
const TOTAL = COUNTS[0] + COUNTS[1];
const TOY_CAP = 40;
const FOV = 20;
const SLIDE = 64;

/** Camera pose: orbit target, polar angle from straight down, azimuth, zoom, and where the target sits on screen. */
type CamPose = [tx: number, ty: number, tz: number, polar: number, azim: number, zoom: number, sx: number, sy: number];
const CAM_EPS = [0.004, 0.004, 0.004, 0.0004, 0.0004, 0.0005, 0.1, 0.1];

type World = {
  W: number;
  H: number;
  scale: number;
  cx: number;
  cy: number;
  mobile: boolean;
  piles: readonly [{ x: number; z: number }, { x: number; z: number }];
  gauge: { x: number; z: number };
};

/**
 * The gauge sits this far in front of the piles, so the camera travels across
 * the desk to it and the piles (and their long shadows) leave the frame. A
 * phone sees more desk top to bottom, so it goes further.
 */
const GAUGE_AHEAD = { desk: 64, phone: 110 };

/** Azimuth of the three-quarter view of the piles. */
const PILE_AZIM = -0.24;

function makeWorld(l: CallLayout): World {
  const [rx, rz] = cssToDesk(l.cx, l.cy, l.width, l.height, l.scale);
  const gaugeZ = rz + (l.mobile ? GAUGE_AHEAD.phone : GAUGE_AHEAD.desk);
  // The piles stand on a line square to the three-quarter camera, so both sit
  // at the same depth and their heights compare fairly (no perspective bonus).
  const ux = Math.cos(PILE_AZIM);
  const uz = -Math.sin(PILE_AZIM);
  return {
    W: l.width,
    H: l.height,
    scale: l.scale,
    cx: l.cx,
    cy: l.cy,
    mobile: l.mobile,
    piles: [
      { x: rx - PILE_GAP * ux, z: rz - PILE_GAP * uz },
      { x: rx + PILE_GAP * ux, z: rz + PILE_GAP * uz },
    ],
    gauge: { x: rx, z: gaugeZ },
  };
}

/**
 * The four poses: rain start (top-down, real scale), piles done (low
 * three-quarter, nearly square on so both piles sit at the same depth and
 * their heights compare fairly), held equal (the gauge, nearly top-down so
 * the scale reads), verdict (lower and closer, the whole gauge still in frame
 * and clear of the copy, with the zero thread across it).
 */
function posesFor(w: World): [CamPose, CamPose, CamPose, CamPose] {
  const px = (w.piles[0].x + w.piles[1].x) / 2;
  const pz = (w.piles[0].z + w.piles[1].z) / 2;
  const { cx, cy, W, H, mobile } = w;
  const gx = w.gauge.x;
  const gz = w.gauge.z;
  return [
    [px, 0, pz, 0, 0, 1, cx, cy],
    [px, 6.6, pz, 1.0, PILE_AZIM, mobile ? 1.08 : 1.22, cx, cy + H * 0.03],
    [gx, 0.4, gz, 0.5, 0, mobile ? 1.04 : 1.24, cx, cy],
    [gx, 0.6, gz, 0.7, 0.1, mobile ? 1.04 : 1.3, mobile ? cx : cx + W * 0.015, cy + H * 0.04],
  ];
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - x) * (1 - x) * (1 - x);

/** How high above the desk the verdict's pins start, cm. */
const PIN_DROP = 9;

/**
 * The verdict's pins and thread. Entering the verdict, pin A drops, pin B a
 * beat later, then the thread pulls taut between them. Leaving, the thread
 * slips off and the pins lift away. Returns true while anything moves.
 */
function stepThread(
  s: { step: number; reduced: boolean; threadT: number; pinY: number[]; pinV: number[]; threadU: number },
  dt: number,
): boolean {
  const want = s.step === 2;
  if (s.reduced) {
    s.pinY[0] = s.pinY[1] = want ? 0 : PIN_DROP;
    s.pinV[0] = s.pinV[1] = 0;
    s.threadU = want ? 1 : 0;
    return false;
  }
  let moving = false;
  if (want) {
    s.threadT += dt;
    for (let i = 0; i < 2; i++) {
      if (s.threadT < 0.35 + i * 0.12) {
        moving = true;
        continue;
      }
      if (s.pinY[i] > 0 || s.pinV[i] !== 0) {
        s.pinV[i] -= 980 * dt;
        s.pinY[i] += s.pinV[i] * dt;
        if (s.pinY[i] <= 0) {
          s.pinY[i] = 0;
          s.pinV[i] = -s.pinV[i] * 0.18;
          if (s.pinV[i] < 12) s.pinV[i] = 0;
        }
        moving = true;
      }
    }
    const pinned = s.pinY[0] === 0 && s.pinY[1] === 0 && s.pinV[0] === 0 && s.pinV[1] === 0;
    if (pinned && s.threadU < 1) {
      s.threadU = Math.min(1, s.threadU + dt / 0.42);
      moving = true;
    }
  } else {
    s.threadT = 0;
    if (s.threadU > 0) {
      s.threadU = Math.max(0, s.threadU - dt / 0.22);
      moving = true;
    } else {
      for (let i = 0; i < 2; i++) {
        if (s.pinY[i] < PIN_DROP) {
          s.pinY[i] = Math.min(PIN_DROP, s.pinY[i] + 60 * dt);
          s.pinV[i] = 0;
          moving = true;
        }
      }
    }
  }
  return moving;
}

/* ---------- scratch objects for instance matrices and projection ---------- */

const Y = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, tiltX: 0, tiltZ: 0, s: 1 };

function writeInstance(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, pose: Pose) {
  _qy.setFromAxisAngle(Y, pose.yaw);
  _e.set(pose.tiltX, 0, pose.tiltZ, "XYZ");
  _qt.setFromEuler(_e);
  _q.multiplyQuaternions(_qt, _qy);
  _p.set(x, y, z);
  _s.setScalar(pose.s);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(i, _m);
}

function setCursor(el: HTMLElement | null, cursor: string) {
  if (el) el.style.cursor = cursor;
}

const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _table = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();

/** The pointer (normalised device coordinates) on the table, through this camera. */
function pointerOnTable(camera: THREE.Camera, x: number, y: number): [number, number] | null {
  _ndc.set(x, y);
  _ray.setFromCamera(_ndc, camera);
  return _ray.ray.intersectPlane(_table, _hit) ? [_hit.x, _hit.z] : null;
}

let seed = 1;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function WorldScene(props: CallSceneProps) {
  const { events, section, readLayout, fonts, dark, reduced, step, armed, apiRef, labels, onPileHover, onReady } = props;
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const pointer = usePointer(events);
  const kit = useCardKit();
  const toys = useMemo(() => Array.from({ length: TOY_CAP }, makeToy), []);

  const layout = useMemo(() => readLayout(size.width, size.height), [readLayout, size.width, size.height]);
  const world = useMemo(() => (layout ? makeWorld(layout) : null), [layout]);
  const poses = useMemo(() => (world ? posesFor(world) : null), [world]);

  const rainMesh = useRef<THREE.InstancedMesh>(null);
  const toyMesh = useRef<THREE.InstancedMesh>(null);
  const gauge = useRef<GaugeHandles>({ root: null, clamp: null, marker: null });
  const thread = useRef<ThreadHandles>({ root: null, pinA: null, pinB: null, thread: null });
  const mat = useRef<MatUniforms | null>(null);

  const cards = useMemo(() => makeRain(COUNTS, 11), []);
  const end = useMemo(() => rainEnd(cards), [cards]);

  // Mutable state the frame loop owns.
  const st = useRef({
    step: step as number,
    reduced,
    rain: "idle" as "idle" | "running" | "done",
    rainT: 0,
    counts: [0, 0] as [number, number],
    shown: [-1, -1],
    toyNext: 0,
    hover: null as 0 | 1 | null,
    peek: [0, 0],
    /** 0 = the gauge in place, 1 = off the right edge. */
    gaugeS: 1,
    gaugeFrom: 1,
    gaugeT: 0,
    gaugeWant: 1,
    clampY: 0,
    clampV: 0,
    clampHop: true,
    clampSeated: true,
    /** The verdict's zero thread: time in the verdict, pin heights and speeds, how much thread is drawn. */
    threadT: 0,
    pinY: [PIN_DROP, PIN_DROP],
    pinV: [0, 0],
    threadU: 0,
    cam: null as number[] | null,
    camV: [0, 0, 0, 0, 0, 0, 0, 0],
    drift: 0,
    glow: [0, 0],
    piled: false,
    frames: 0,
  });

  // A new layout moves the piles: rewrite their cards.
  useEffect(() => {
    st.current.piled = false;
    invalidate();
  }, [world, invalidate]);

  // Instance colours: each card a hair different, so a pile's edge reads as separate cards.
  useLayoutEffect(() => {
    const mesh = rainMesh.current;
    const toyM = toyMesh.current;
    if (!mesh || !toyM) return;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    toyM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    let s = 5;
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < TOTAL; i++) {
      const v = 0.955 + r() * 0.045;
      mesh.setColorAt(i, c.setRGB(v, v * (0.99 + r() * 0.01), v));
    }
    for (let i = 0; i < TOY_CAP; i++) toyM.setColorAt(i, c.setRGB(1, 1, 1));
    _s.setScalar(0);
    _m.compose(_p.set(0, -50, 0), _q.identity(), _s);
    for (let i = 0; i < TOTAL; i++) mesh.setMatrixAt(i, _m);
    for (let i = 0; i < TOY_CAP; i++) toyM.setMatrixAt(i, _m);
    mesh.instanceMatrix.needsUpdate = true;
    toyM.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (toyM.instanceColor) toyM.instanceColor.needsUpdate = true;
  }, [kit]);

  // Props into the frame loop's state.
  useEffect(() => {
    const s = st.current;
    s.step = step;
    s.reduced = reduced;
    if (step > 0 && s.rain === "idle") s.rain = "done";
    if (reduced && s.rain !== "done") s.rain = "done";
    invalidate();
  }, [step, reduced, invalidate]);

  useEffect(() => {
    const s = st.current;
    if (armed && s.rain === "idle" && s.step === 0 && !s.reduced) {
      s.rain = "running";
      s.rainT = 0;
      invalidate();
    }
  }, [armed, invalidate]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  // Scroll nudges the camera a little within a step, so the desk answers the wheel.
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = Math.max(1, r.height - innerHeight);
      const p = clamp01(-r.top / total);
      const s = st.current.step;
      const a = s === 0 ? 0 : STEP_EDGES[s - 1];
      const b = s === 2 ? 1 : STEP_EDGES[s];
      const inStep = clamp01((p - a) / (b - a));
      const drift = (inStep - 0.5) * 0.1;
      if (Math.abs(drift - st.current.drift) > 1e-4) {
        st.current.drift = drift;
        invalidate();
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [section, invalidate]);

  // Buttons.
  useEffect(() => {
    apiRef.current = {
      throwCard(pile) {
        if (!world) return;
        const s = st.current;
        const p: 0 | 1 = pile ?? (rand() < 0.5 ? 0 : 1);
        const toy = toys[s.toyNext];
        s.toyNext = (s.toyNext + 1) % TOY_CAP;
        const spot: PileSpot = {
          x: world.piles[p].x,
          z: world.piles[p].z,
          top: (s.rain === "done" ? COUNTS[p] : s.counts[p]) * CARD.t,
          side: p === 0 ? -1 : 1,
        };
        if (s.reduced) placeToy(toy, p, spot, rand, toys);
        else throwToy(toy, p, spot, rand);
        invalidate();
      },
      replay() {
        const s = st.current;
        for (const t of toys) t.phase = "off";
        s.rain = s.reduced ? "done" : "running";
        s.rainT = 0;
        s.shown = [-1, -1];
        invalidate();
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, world, toys, invalidate]);

  /** Where the camera looks on the table (the lights follow it). */
  function focus(): readonly [number, number] {
    const c = st.current.cam;
    return c ? [c[0], c[2]] : lampRest();
  }

  /** The lamp's eased aim, shared with the mat's warm pool. */
  function aim(): readonly [number, number] {
    return [st.current.glow[0], st.current.glow[1]];
  }

  function lampRest(): readonly [number, number] {
    if (!world) return [0, 0];
    return st.current.step === 0
      ? [(world.piles[0].x + world.piles[1].x) / 2, (world.piles[0].z + world.piles[1].z) / 2]
      : [world.gauge.x + axisX(-0.05), world.gauge.z];
  }

  function placeLabels(s: (typeof st)["current"], w: World, gx: number) {
    const L = labels;
    const put = (ref: RefObject<HTMLElement | null>, x: number, y: number, z: number) => {
      const el = ref.current;
      if (!el) return;
      _v.set(x, y, z).project(camera);
      const sx = ((_v.x + 1) / 2) * w.W;
      const sy = ((1 - _v.y) / 2) * w.H;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    };
    const top = (p: 0 | 1) => s.counts[p] * CARD.t + s.peek[p] * 0.75;
    put(L.away, w.piles[0].x, top(0) + 1, w.piles[0].z - CARD.d / 2);
    put(L.home, w.piles[1].x, top(1) + 1, w.piles[1].z - CARD.d / 2);
    for (const p of [0, 1] as const) {
      const el = (p === 0 ? L.awayN : L.homeN).current;
      if (el && s.shown[p] !== s.counts[p]) {
        el.textContent = String(s.counts[p]);
        s.shown[p] = s.counts[p];
      }
    }
    const piles = L.piles.current;
    if (piles) {
      const on = (s.counts[0] > 0 || s.rain === "done") && s.step === 0;
      if (piles.dataset.on !== String(on)) piles.dataset.on = String(on);
      const raining = String(s.rain === "running");
      if (piles.dataset.rain !== raining) piles.dataset.rain = raining;
    }
    const back = w.gauge.z - GAUGE.width / 2 - 0.3;
    const front = w.gauge.z + GAUGE.width / 2 + 0.06 + GAUGE.clamp.rail + 0.3;
    put(L.est, gx + axisX(FACTS.estimate), GAUGE.height + GAUGE.marker.t, back);
    put(L.zero, gx + axisX(0), GAUGE.height, back);
    put(L.lo, gx + axisX(FACTS.lo), 0, front);
    put(L.hi, gx + axisX(FACTS.hi), 0, front);
    const marks = L.gauge.current;
    if (marks) {
      const on = s.step >= 1 && s.gaugeS < 0.01 && s.clampSeated;
      if (marks.dataset.on !== String(on)) marks.dataset.on = String(on);
    }
  }

  useFrame((_, rawDt) => {
    const s = st.current;
    const mesh = rainMesh.current;
    const toyM = toyMesh.current;
    if (!world || !poses || !mesh || !toyM) return;
    const dt = Math.min(rawDt, 1 / 30);
    let moving = false;
    s.frames++;

    /* rain */
    if (s.rain === "running") {
      s.rainT += dt;
      if (s.rainT >= end) s.rain = "done";
      moving = true;
    }
    const done = s.rain === "done";
    if (done) {
      s.counts[0] = COUNTS[0];
      s.counts[1] = COUNTS[1];
    } else if (s.rain === "running") landedCounts(cards, s.rainT, s.counts);
    else s.counts[0] = s.counts[1] = 0;

    // Hover peek: the top card lifts a little, inviting a click.
    for (let p = 0; p < 2; p++) {
      const want = done && s.hover === p ? 1 : 0;
      const d = want - s.peek[p];
      if (Math.abs(d) > 0.002) {
        s.peek[p] += d * (1 - Math.exp(-dt * 14));
        moving = true;
      } else s.peek[p] = want;
    }

    if (s.rain === "running" || !s.piled || moving) {
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        const base = world.piles[c.pile];
        const pose = s.rain === "running" ? rainPose(c, s.rainT, _pose) : s.rain === "done" ? restPose(c, _pose) : hide(_pose);
        let lift = 0;
        if (c.k === COUNTS[c.pile] - 1 && s.peek[c.pile] > 0) {
          lift = s.peek[c.pile] * 0.75;
          pose.tiltX = -s.peek[c.pile] * 0.07;
        }
        writeInstance(mesh, i, base.x + pose.x, pose.y + lift, base.z + pose.z, pose);
      }
      mesh.instanceMatrix.needsUpdate = true;
      s.piled = s.rain === "done" && s.peek[0] === 0 && s.peek[1] === 0;
    }

    /* toys */
    const spots: PileSpot[] = [0, 1].map((p) => ({
      x: world.piles[p].x,
      z: world.piles[p].z,
      top: s.counts[p] * CARD.t,
      side: p === 0 ? -1 : 1,
    }));
    if (stepToys(toys, dt, spots)) moving = true;
    for (let i = 0; i < TOY_CAP; i++) {
      const t = toys[i];
      _pose.s = t.phase === "off" ? 0 : 1;
      _pose.yaw = t.yaw;
      _pose.tiltX = t.tiltX;
      _pose.tiltZ = t.tiltZ;
      writeInstance(toyM, i, t.x, t.y, t.z, _pose);
    }
    toyM.instanceMatrix.needsUpdate = true;

    /* gauge: slides in for steps 2 and 3; once it stops, the clamp clacks down onto it */
    const want = s.step >= 1 ? 0 : 1;
    if (want !== s.gaugeWant) {
      s.gaugeWant = want;
      s.gaugeFrom = s.gaugeS;
      s.gaugeT = 0;
    }
    if (s.reduced) {
      s.gaugeS = want;
      s.clampY = 0;
      s.clampV = 0;
      s.clampHop = false;
    } else if (s.gaugeS !== want) {
      s.gaugeT += dt;
      if (want === 0) {
        const T = Math.max(0.35, 0.95 * s.gaugeFrom);
        const u = clamp01(s.gaugeT / T);
        s.gaugeS = s.gaugeFrom * (1 - u) * (1 - u);
        if (u >= 1) s.gaugeS = 0;
      } else {
        const T = Math.max(0.25, 0.6 * (1 - s.gaugeFrom));
        const u = clamp01(s.gaugeT / T);
        s.gaugeS = s.gaugeFrom + (1 - s.gaugeFrom) * u * u;
        if (u >= 1) s.gaugeS = 1;
      }
      moving = true;
    }
    if (!s.reduced) {
      if (want === 0 && s.gaugeS < 0.04 && s.clampHop) {
        // The bar has stopped: the clamp hops and seats, so the interval lands with a clack.
        s.clampHop = false;
        s.clampV = 62;
        s.clampY = 0.001;
      } else if (want === 1 && s.gaugeS >= 1) {
        s.clampHop = true;
      }
      if (s.clampY > 0 || s.clampV !== 0) {
        s.clampV -= 980 * dt;
        s.clampY += s.clampV * dt;
        if (s.clampY <= 0) {
          s.clampY = 0;
          s.clampV = -s.clampV * 0.25;
          if (s.clampV < 14) s.clampV = 0;
        }
        moving = true;
      }
    }
    s.clampSeated = s.clampY === 0 && s.clampV === 0;
    const g = gauge.current;
    const gx = world.gauge.x + s.gaugeS * SLIDE;
    if (g.root) {
      g.root.visible = s.gaugeS < 0.999;
      g.root.position.set(gx, 0, world.gauge.z);
      g.root.rotation.y = 0.05 * s.gaugeS * s.gaugeS;
    }
    if (g.clamp) g.clamp.position.y = s.clampY;

    /* verdict: two pins drop in, then a red thread pulls taut along zero, through the clamp */
    if (stepThread(s, dt)) moving = true;
    const th = thread.current;
    if (th.root) {
      const show = s.threadU > 0 || s.pinY[0] < PIN_DROP || s.pinY[1] < PIN_DROP;
      th.root.visible = show;
      th.root.position.set(gx + axisX(0), 0, world.gauge.z);
      th.pinA?.position.set(0, s.pinY[0], -THREAD.half);
      th.pinB?.position.set(0, s.pinY[1], THREAD.half);
      if (th.thread) {
        const len = 2 * THREAD.half * easeOut(s.threadU);
        th.thread.visible = len > 0.01;
        th.thread.scale.set(1, Math.max(len, 0.001), 1);
        th.thread.position.set(0, THREAD.y, -THREAD.half + len / 2);
      }
    }

    /* camera */
    const target = cameraTarget(s, poses, cards.length ? s.counts[0] / COUNTS[0] : 1);
    // The scroll orbit only applies once the camera is tilted; top-down, it would just spin the mat.
    if (!s.reduced) target[4] += s.drift * smooth(clamp01(target[3] / 0.6));
    if (!s.cam || s.reduced) {
      s.cam = target.slice();
      s.camV.fill(0);
    } else {
      const w = 4.4;
      for (let k = 0; k < 8; k++) {
        const x = s.cam[k];
        const v = s.camV[k] + (w * w * (target[k] - x) - 2 * w * s.camV[k]) * dt;
        s.camV[k] = v;
        s.cam[k] = x + v * dt;
        // Settled once the rest of the move is far below a pixel: cm, radians, zoom, screen px.
        const eps = CAM_EPS[k];
        if (Math.abs(target[k] - s.cam[k]) > eps || Math.abs(v) > eps * 4) moving = true;
        else {
          s.cam[k] = target[k];
          s.camV[k] = 0;
        }
      }
    }
    applyCamera(camera, s.cam as CamPose, world);

    /* the lamp's aim: the pointer's real spot on the table, eased once for the lamp and the mat's pool */
    const ptr = pointer.current;
    const onTable = ptr?.active ? pointerOnTable(camera, ptr.x, ptr.y) : null;
    const [tx, tz] = onTable ?? lampRest();
    s.glow[0] += (tx - s.glow[0]) * 0.18;
    s.glow[1] += (tz - s.glow[1]) * 0.18;
    if (dark && (Math.abs(tx - s.glow[0]) > 0.05 || Math.abs(tz - s.glow[1]) > 0.05)) moving = true;

    /* mat: grid phase so the lines land where the CSS mat draws them; the lamp's pool */
    const u = mat.current;
    if (u) {
      u.uPhase.value.set(world.W / (2 * world.scale), world.H / (2 * world.scale));
      u.uRes.value.set(size.width * dpr, size.height * dpr);
      u.uDpr.value = dpr;
      u.uGlowPos.value.set(s.glow[0], s.glow[1]);
    }

    /* HTML labels follow their objects */
    placeLabels(s, world, gx);

    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __call?: unknown }).__call = {
        frames: s.frames,
        rain: s.rain,
        rainT: s.rainT,
        counts: [...s.counts],
        toys: toys.filter((t) => t.phase !== "off").map((t) => t.phase),
        gauge: s.gaugeS,
        clamp: s.clampY,
        thread: s.threadU,
        step: s.step,
        moving,
      };
    }
    if (moving) invalidate();
  });

  const onOver = (p: 0 | 1) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    st.current.hover = p;
    setCursor(events.current, "pointer");
    onPileHover(p);
    invalidate();
  };
  const onOut = (p: 0 | 1) => () => {
    if (st.current.hover === p) st.current.hover = null;
    setCursor(events.current, "");
    onPileHover(null);
    invalidate();
  };
  const onClick = (p: 0 | 1) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    apiRef.current?.throwCard(p);
  };

  if (!world) return null;
  const pileH = COUNTS[0] * CARD.t;

  return (
    <>
      {/* A tilted camera sees more desk than the top-down area, so the shadow box is a little larger. */}
      <CallLights
        dark={dark}
        pointer={pointer}
        areaW={(world.W / world.scale) * 1.3}
        areaH={(world.H / world.scale) * 1.3}
        focus={focus}
        aim={aim}
      />
      {/* A soft fill from the camera's side, like a reflector card, so the stacked edges read yellow. */}
      <directionalLight position={[30, 70, 160]} intensity={dark ? 0.12 : 0.85} color="#fff6ea" />
      <MatSurface dark={dark} uniformsRef={mat} />
      <instancedMesh
        ref={rainMesh}
        args={[kit.geometry, kit.materials, TOTAL]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={toyMesh}
        args={[kit.geometry, kit.materials, TOY_CAP]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <GaugeModel fonts={fonts} handlesRef={gauge} />
      <ZeroThread handlesRef={thread} />
      {world.piles.map((p, i) => (
        <PileHitArea
          key={i}
          position={[p.x, pileH / 2, p.z]}
          size={[CARD.w + 0.6, pileH + 1, CARD.d + 0.6]}
          onOver={onOver(i as 0 | 1)}
          onOut={onOut(i as 0 | 1)}
          onClick={onClick(i as 0 | 1)}
        />
      ))}
    </>
  );
}

function hide(out: Pose): Pose {
  out.s = 0;
  out.x = out.z = 0;
  out.y = -50;
  out.yaw = out.tiltX = out.tiltZ = 0;
  return out;
}

function cameraTarget(
  s: { step: number; rain: string; reduced: boolean },
  poses: [CamPose, CamPose, CamPose, CamPose],
  awayShare: number,
): number[] {
  if (s.step === 1) return poses[2].slice();
  if (s.step === 2) return poses[3].slice();
  // Step one: ease from top-down to the low three-quarter view as the piles grow.
  const f = s.reduced || s.rain === "done" ? 1 : s.rain === "idle" ? 0 : smooth(clamp01(awayShare * 1.15));
  const a = poses[0];
  const b = poses[1];
  return a.map((v, k) => v + (b[k] - v) * f);
}

function applyCamera(cam: THREE.PerspectiveCamera, pose: CamPose, w: World) {
  const [tx, ty, tz, polar, azim, zoom, sx, sy] = pose;
  const d0 = w.H / 2 / (w.scale * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  const d = d0 / zoom;
  const sp = Math.sin(polar);
  const cp = Math.cos(polar);
  const sa = Math.sin(azim);
  const ca = Math.cos(azim);
  // A long lens, like the kit's top-down camera, so the piles keep their proportions.
  cam.fov = FOV;
  cam.near = 4;
  cam.far = 4000;
  cam.position.set(tx + d * sp * sa, ty + d * cp, tz + d * sp * ca);
  cam.up.set(-sa, 0, -ca);
  cam.lookAt(tx, ty, tz);
  cam.setViewOffset(w.W, w.H, w.W / 2 - sx, w.H / 2 - sy, w.W, w.H);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

export default function CallScene(props: CallSceneProps) {
  return (
    <DeskCanvas stage={props.events} className="cl-canvas">
      <WorldScene {...props} />
    </DeskCanvas>
  );
}

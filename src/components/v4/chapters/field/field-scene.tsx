"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { DeskCanvas, DeskLights, cssToDesk, usePointer, useTopDownCamera } from "../../desk/kit/stage";
import { LEGS, SHEET, pencilAt, type Pt } from "./field-geo";
import {
  FIELD_MODELS,
  LINE_POINTS,
  Model,
  SIZES,
  mapHeight,
  useCourtAssets,
  useKitAssets,
  useTripAssets,
  type CourtText,
  type KitText,
} from "./field-objects";
import {
  RADIUS,
  grab as grabBall,
  makeBall,
  release,
  step as stepBall,
  toss,
  type Bounds,
  type Obstacle,
} from "./ball-sim";
import type { Fonts, MapText } from "./field-paint";

export type FieldSlot = { cx: number; cy: number; w: number; h: number };
export type FieldLayout = {
  /** CSS pixels per centimetre on this desk. */
  scale: number;
  width: number;
  height: number;
  /** CSS pixels at the top of the desk taken by the site header and the chapter bar. */
  top: number;
  slots: Record<string, FieldSlot>;
};

type Common = {
  stage: RefObject<HTMLElement | null>;
  readLayout: () => FieldLayout | null;
  fonts: Fonts;
  dark: boolean;
  reduced: boolean;
};

export type KitSceneProps = Common & {
  panel: "kit";
  text: KitText;
  flipped: boolean;
  onFlip(): void;
  blowKey: number;
  onBlow(): void;
};

export type CourtApi = { toss(): void; grab(e: PointerEvent): void };
export type CourtSceneProps = Common & {
  panel: "court";
  text: CourtText;
  apiRef: MutableRefObject<CourtApi | null>;
  handleRef: RefObject<HTMLElement | null>;
  /** Turns true when the court first comes into view: the ball drops onto the desk. */
  drop: boolean;
};

export type TripState = { draw: number; shown: number; scrolled: boolean };
export type TripSceneProps = Common & {
  panel: "trip";
  text: MapText;
  state: RefObject<TripState>;
  subscribe(cb: () => void): () => void;
};

export type FieldSceneProps = KitSceneProps | CourtSceneProps | TripSceneProps;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const now = () => performance.now() / 1000;

function setCursor(el: HTMLElement | null, cursor: string) {
  if (el) el.style.cursor = cursor;
}

/** Dev only: count rendered frames per desk, so tests can check the scenes idle at zero. */
function useFrameCount(name: string) {
  useFrame(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { __fieldFrames?: Record<string, number> };
    w.__fieldFrames ??= {};
    w.__fieldFrames[name] = (w.__fieldFrames[name] ?? 0) + 1;
  });
}

/**
 * The kit's baked detail maps (paper fibres, plastic grain) load after the
 * materials exist. Keep a desk's objects hidden until they have, so no frame
 * draws a material whose map has no image yet.
 */
function detailsLoaded(mats: Record<string, unknown>) {
  for (const m of Object.values(mats)) {
    const s = m as THREE.MeshStandardMaterial;
    if (!s || !(s as THREE.Material).isMaterial) continue;
    if (s.normalMap && !s.normalMap.image) return false;
    if (s.roughnessMap && !s.roughnessMap.image) return false;
  }
  return true;
}

/** Camera and slot positions shared by the three desks. */
function useDesk(readLayout: () => FieldLayout | null) {
  const { size, invalidate } = useThree();
  const scale = useMemo(() => readLayout()?.scale ?? 19, [readLayout, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(scale);
  const at = useRef<Record<string, [number, number]>>({});
  const layout = useRef<FieldLayout | null>(null);
  useEffect(() => {
    const l = readLayout();
    if (!l) return;
    layout.current = l;
    for (const [id, s] of Object.entries(l.slots)) {
      at.current[id] = cssToDesk(s.cx, s.cy, size.width, size.height, l.scale) as unknown as [number, number];
    }
    invalidate();
  }, [readLayout, size.width, size.height, invalidate]);
  return { size, invalidate, scale, at, layout };
}

/* ---------- 1. the referee's kit ---------- */

type KitId = "notebook" | "red" | "yellow" | "whistle";

/** The whistle model's footprint is off its origin; this centres it on its slot. */
const WHISTLE_CENTRE: Pt = [0.65, 0.18];
/** The red card lies turned a little under the yellow, the way they come out of a pocket. */
const RED_YAW = THREE.MathUtils.degToRad(-9);

/** One object on the kit desk: it lifts under the pointer, and some do something when picked. */
function KitPiece({
  id,
  onMount,
  onHover,
  onHoverEnd,
  onPick,
  children,
}: {
  id: KitId;
  onMount(id: KitId, g: THREE.Group | null): void;
  onHover(id: KitId): void;
  onHoverEnd(id: KitId): void;
  onPick?: () => void;
  children: ReactNode;
}) {
  return (
    <group
      ref={(g) => onMount(id, g)}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(id);
      }}
      onPointerOut={() => onHoverEnd(id)}
      onClick={
        onPick
          ? (e) => {
              e.stopPropagation();
              onPick();
            }
          : undefined
      }
    >
      {children}
    </group>
  );
}

function KitWorld(props: KitSceneProps) {
  const { stage, readLayout, fonts, dark, reduced, text, flipped, onFlip, blowKey, onBlow } = props;
  const a = useKitAssets(fonts, text);
  const { size, invalidate, scale, at } = useDesk(readLayout);
  useFrameCount("kit");
  const pointer = usePointer(stage);
  const groups = useRef<Partial<Record<KitId, THREE.Group | null>>>({});
  const hover = useRef<KitId | null>(null);
  const lift = useRef<Record<KitId, number>>({ notebook: 0, red: 0, yellow: 0, whistle: 0 });
  const flip = useRef({ from: flipped ? 1 : 0, to: flipped ? 1 : 0, start: -1, landed: -1 });
  const blow = useRef({ key: blowKey, start: -1 });

  useEffect(() => {
    const f = flip.current;
    const target = flipped ? 1 : 0;
    if (f.to === target) return;
    if (reduced) {
      f.from = f.to = target;
      f.start = -1;
    } else {
      // From wherever the card is now, so a quick double click reverses smoothly.
      const t = f.start < 0 ? 1 : clamp01((now() - f.start) / 0.82);
      f.from = f.from + (f.to - f.from) * ease(t);
      f.to = target;
      f.start = now();
    }
    invalidate();
  }, [flipped, reduced, invalidate]);

  useEffect(() => {
    if (blowKey === blow.current.key) return;
    blow.current = { key: blowKey, start: reduced ? -1 : now() };
    invalidate();
  }, [blowKey, reduced, invalidate]);

  const root = useRef<THREE.Group>(null);

  useFrame(() => {
    let moving = false;
    const t = now();
    if (root.current) root.current.visible = detailsLoaded(a.m);
    for (const id of Object.keys(lift.current) as KitId[]) {
      const target = hover.current === id ? (id === "yellow" ? 0.8 : 0.5) : 0;
      const d = target - lift.current[id];
      if (Math.abs(d) > 0.004) {
        lift.current[id] += d * 0.2;
        moving = true;
      } else lift.current[id] = target;
    }
    const place = (id: KitId, y: number, rx = 0, ry = 0, rz = 0) => {
      const g = groups.current[id];
      const p = at.current[id];
      if (!g || !p) return;
      g.position.set(p[0], y + lift.current[id], p[1]);
      g.rotation.set(rx, ry, rz);
    };
    place("notebook", 0);
    place("red", 0, 0, RED_YAW, 0);

    // The card: lift, turn over on its long axis, land with a small bounce.
    const f = flip.current;
    let k = f.to;
    let hop = 0;
    let tilt = 0;
    if (f.start >= 0) {
      const p = clamp01((t - f.start) / 0.82);
      k = f.from + (f.to - f.from) * ease(p);
      hop = 5.2 * Math.sin(Math.PI * p);
      tilt = 0.16 * Math.sin(Math.PI * p) * Math.sign(f.to - f.from || 1);
      if (p >= 1) {
        const after = t - f.start - 0.82;
        hop = 0.32 * Math.abs(Math.sin(after * 17)) * Math.exp(-after * 9);
        if (after > 0.45) {
          f.start = -1;
          f.from = f.to;
          hop = 0;
        }
      }
      moving = true;
    }
    // The yellow card lies on the red one.
    place("yellow", SIZES.card.t * 1.5 + hop, tilt, 0, k * Math.PI);

    // The whistle: a hop and a shake, no sound.
    const b = blow.current;
    let wy = 0;
    let yaw = 0;
    let roll = 0;
    if (b.start >= 0) {
      const s = t - b.start;
      wy = 1.7 * Math.abs(Math.sin((Math.PI * s) / 0.34)) * Math.exp(-s * 3.2);
      yaw = 0.15 * Math.sin(2 * Math.PI * 15 * s) * Math.exp(-s * 4);
      roll = 0.1 * Math.sin(2 * Math.PI * 11 * s) * Math.exp(-s * 4);
      if (s > 1.2) b.start = -1;
      moving = true;
    }
    const w = groups.current.whistle;
    const wp = at.current.whistle;
    if (w && wp) {
      w.position.set(wp[0] - WHISTLE_CENTRE[0], wy + lift.current.whistle, wp[1] - WHISTLE_CENTRE[1]);
      w.rotation.set(roll, yaw, 0);
    }
    if (moving) invalidate();
  });

  const setHover = (id: KitId | null) => {
    hover.current = id;
    setCursor(stage.current, id && id !== "notebook" && id !== "red" ? "pointer" : "");
    invalidate();
  };
  const endHover = (id: KitId) => {
    if (hover.current === id) setHover(null);
  };
  const mount = (id: KitId, g: THREE.Group | null) => {
    groups.current[id] = g;
  };
  const shadow = { castShadow: true, receiveShadow: true };

  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={size.width / scale}
        areaH={size.height / scale}
        lampRest={() => at.current.yellow ?? [0, 0]}
      />
      <group ref={root} visible={false}>
        <KitPiece id="notebook" onMount={mount} onHover={setHover} onHoverEnd={endHover}>
          <mesh geometry={a.g.notebook} material={[a.m.cover, a.m.pages]} {...shadow} />
          <mesh
            geometry={a.g.elastic}
            material={a.m.elastic}
            position={[3.25, SIZES.notebook.t - 0.02, 0]}
            {...shadow}
          />
        </KitPiece>
        <KitPiece id="red" onMount={mount} onHover={setHover} onHoverEnd={endHover}>
          <mesh geometry={a.g.cardFull} material={[a.m.red, a.m.red]} {...shadow} />
        </KitPiece>
        <KitPiece id="yellow" onMount={mount} onHover={setHover} onHoverEnd={endHover} onPick={onFlip}>
          <mesh geometry={a.g.cardHalf} material={[a.m.yellow, a.m.yellow]} {...shadow} />
          <mesh
            geometry={a.g.cardHalf}
            material={[a.m.yellowBack, a.m.yellow]}
            rotation={[0, 0, Math.PI]}
            {...shadow}
          />
        </KitPiece>
        <KitPiece id="whistle" onMount={mount} onHover={setHover} onHoverEnd={endHover} onPick={onBlow}>
          <Suspense fallback={null}>
            <Model url={FIELD_MODELS.whistle} />
          </Suspense>
        </KitPiece>
      </group>
    </>
  );
}

/* ---------- 2. the court ---------- */

/** How far the clip sits in from the clipboard's top edge (cm). */
const CLIP_Z = 2.1;

function CourtWorld(props: CourtSceneProps) {
  const { stage, readLayout, fonts, dark, reduced, text, apiRef, handleRef, drop } = props;
  const a = useCourtAssets(fonts, text);
  const { size, invalidate, scale, at, layout } = useDesk(readLayout);
  useFrameCount("court");
  const pointer = usePointer(stage);
  const ball = useRef(makeBall(0, 0));
  const placed = useRef(false);
  const spin = useRef<THREE.Group>(null);
  const ballGroup = useRef<THREE.Group>(null);
  const board = useRef<THREE.Group>(null);
  const bounds = useRef<Bounds>({ minX: -30, maxX: 30, minZ: -20, maxZ: 20 });
  const obstacles = useRef<Obstacle[]>([]);
  const axis = useMemo(() => new THREE.Vector3(), []);
  const turn = useMemo(() => new THREE.Quaternion(), []);

  // Bounds, the clip, and the ball's first place follow the layout.
  useEffect(() => {
    const l = layout.current;
    const home = at.current.ball;
    const cb = at.current.clipboard;
    if (!l || !home || !cb) return;
    const halfW = size.width / scale / 2;
    const halfH = size.height / scale / 2;
    bounds.current = {
      minX: -halfW + 0.5,
      maxX: halfW - 0.5,
      minZ: -halfH + l.top / scale + 0.3,
      maxZ: halfH - 0.5,
    };
    const clipZ = cb[1] - SIZES.clipboard.d / 2 + CLIP_Z;
    obstacles.current = [-4.2, -1.4, 1.4, 4.2].map((dx) => [cb[0] + dx, clipZ, 1.15] as const);
    const b = ball.current;
    if (!placed.current) {
      placed.current = true;
      b.x = home[0];
      b.z = home[1];
    } else {
      b.x = Math.min(bounds.current.maxX - RADIUS, Math.max(bounds.current.minX + RADIUS, b.x));
      b.z = Math.min(bounds.current.maxZ - RADIUS, Math.max(bounds.current.minZ + RADIUS, b.z));
    }
    invalidate();
  }, [size.width, size.height, scale, at, layout, invalidate]);

  // The first time the court comes into view, the ball drops in and bounces.
  const dropped = useRef(drop);
  useEffect(() => {
    if (!drop || dropped.current) return;
    dropped.current = true;
    if (reduced) return;
    const b = ball.current;
    b.y = 30;
    b.vy = 0;
    b.mode = "free";
    invalidate();
  }, [drop, reduced, invalidate]);

  // The ball's controls: the throw button and the grab handle that follows it.
  useEffect(() => {
    const toDesk = (clientX: number, clientY: number) => {
      const el = stage.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return [(clientX - r.left - r.width / 2) / scale, (clientY - r.top - r.height / 2) / scale] as const;
    };
    apiRef.current = {
      toss() {
        const b = ball.current;
        if (reduced) {
          // No flight: the ball is simply somewhere else on the desk.
          const B = bounds.current;
          const r = Math.random();
          b.x = B.minX + RADIUS + (B.maxX - B.minX - 2 * RADIUS) * (0.15 + 0.7 * r);
          b.z = B.minZ + RADIUS + (B.maxZ - B.minZ - 2 * RADIUS) * (0.2 + 0.6 * ((r * 7.31) % 1));
        } else toss(b, bounds.current, Math.floor(Math.random() * 1e9));
        invalidate();
      },
      grab(e: PointerEvent) {
        const p = toDesk(e.clientX, e.clientY);
        if (!p) return;
        const b = ball.current;
        const ox = b.x - p[0];
        const oz = b.z - p[1];
        grabBall(b, p[0] + ox, p[1] + oz);
        setCursor(stage.current, "grabbing");
        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== e.pointerId) return;
          const q = toDesk(ev.clientX, ev.clientY);
          if (q) {
            b.px = q[0] + ox;
            b.pz = q[1] + oz;
          }
          invalidate();
        };
        const up = (ev: PointerEvent) => {
          if (ev.pointerId !== e.pointerId) return;
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          setCursor(stage.current, "");
          release(b, !reduced);
          if (reduced) b.y = 0;
          invalidate();
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
        invalidate();
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, stage, scale, reduced, invalidate]);

  const root = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (root.current) root.current.visible = detailsLoaded(a.m);
    const b = ball.current;
    const moving = stepBall(b, delta, bounds.current, obstacles.current);
    if (ballGroup.current) ballGroup.current.position.set(b.x, RADIUS + b.y, b.z);
    const d = Math.hypot(b.rollX, b.rollZ);
    if (d > 1e-5 && spin.current) {
      axis.set(b.rollZ, 0, -b.rollX).normalize();
      turn.setFromAxisAngle(axis, d / RADIUS);
      spin.current.quaternion.premultiply(turn);
    }
    const cb = at.current.clipboard;
    if (board.current && cb) board.current.position.set(cb[0], 0, cb[1]);
    const h = handleRef.current;
    if (h) {
      const x = size.width / 2 + b.x * scale;
      const y = size.height / 2 + (b.z - b.y * 0.35) * scale;
      h.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
    if (moving) invalidate();
  });

  const shadow = { castShadow: true, receiveShadow: true };
  const { clipboard, sheet } = SIZES;
  const top = -clipboard.d / 2;
  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={size.width / scale}
        areaH={size.height / scale}
        lampRest={() => [ball.current.x, ball.current.z]}
      />
      <group ref={root} visible={false}>
        <group ref={board}>
          <mesh geometry={a.g.board} material={[a.m.board, a.m.boardEdge]} {...shadow} />
          <mesh
            geometry={a.g.sheet}
            material={[a.m.sheet, a.m.sheetEdge]}
            position={[0, clipboard.t, (clipboard.d - sheet.d) / 2 - 0.55]}
            {...shadow}
          />
          <group position={[0, clipboard.t, top + CLIP_Z]}>
            <mesh geometry={a.g.plate} material={a.m.steel} {...shadow} />
            <mesh
              geometry={a.g.jaw}
              material={a.m.steel}
              position={[0, 0.1, 0.75]}
              rotation={[0.07, 0, 0]}
              {...shadow}
            />
            <mesh geometry={a.g.roll} material={a.m.steel} position={[0, 0.46, -0.72]} {...shadow} />
            <mesh
              geometry={a.g.lever}
              material={a.m.lever}
              position={[0, 0.58, -0.9]}
              rotation={[-0.38, 0, 0]}
              {...shadow}
            />
            {[-4.7, 4.7].map((x) => (
              <mesh key={x} geometry={a.g.rivet} material={a.m.steel} position={[x, 0.12, -0.9]} {...shadow} />
            ))}
          </group>
        </group>
        <group ref={ballGroup}>
          <group ref={spin} rotation={[0.4, 0.9, 0.2]}>
            <Suspense fallback={null}>
              <Model url={FIELD_MODELS.ball} />
            </Suspense>
          </group>
        </group>
      </group>
    </>
  );
}

/* ---------- 3. the trip ---------- */

/** Draw progress is shared out: pick the pencil up, draw the plan, put it down. */
const PICK = 0.05;
const DOWN = 0.95;

const X = new THREE.Vector3(-1, 0, 0);

function bodyDir(azDeg: number, elDeg: number) {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
}

function TripWorld(props: TripSceneProps) {
  const { stage, readLayout, fonts, dark, text, state, subscribe } = props;
  const lines = useMemo(() => LEGS.map((l) => l.pts), []);
  const labelSpots = useMemo(() => LEGS.map((l) => l.label), []);
  const a = useTripAssets(fonts, text, lines, labelSpots);
  const numbers = useRef<(THREE.Mesh | null)[]>([]);
  const { size, invalidate, scale, at } = useDesk(readLayout);
  useFrameCount("trip");
  const pointer = usePointer(stage);
  const mapGroup = useRef<THREE.Group>(null);
  const pencil = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const last = useRef({ key: "" });
  const tipWorld = useRef<[number, number]>([0, 0]);
  const scratch = useMemo(
    () => ({ qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), v: new THREE.Vector3(), rest: bodyDir(0, 0) }),
    [],
  );

  useEffect(() => subscribe(() => invalidate()), [subscribe, invalidate]);

  const root = useRef<THREE.Group>(null);

  useFrame(() => {
    if (root.current) root.current.visible = detailsLoaded(a.m);
    const centre = at.current.map;
    const g = mapGroup.current;
    const p = pencil.current;
    if (!centre || !g || !p) return;
    g.position.set(centre[0], 0, centre[1]);
    const s = state.current;
    const draw = s.scrolled ? s.draw : s.shown >= LEGS.length ? 1 : 0;
    const key = `${s.scrolled ? draw.toFixed(5) : `n${s.shown}`}|${centre[0].toFixed(2)},${centre[1].toFixed(2)}`;
    if (key === last.current.key) return;
    last.current.key = key;

    // Which lines are drawn, and how far.
    let drawn: number[];
    let tip: Pt;
    let lift = 0;
    let dir: Pt = [1, 0];
    if (s.scrolled) {
      const st = pencilAt(clamp01((draw - PICK) / (DOWN - PICK)));
      drawn = st.drawn;
      tip = st.tip;
      lift = st.lift;
      dir = st.dir;
    } else {
      drawn = LEGS.map((_, i) => (i < s.shown ? 1 : 0));
      tip = LEGS[Math.max(0, s.shown - 1)].pts[LEGS[Math.max(0, s.shown - 1)].pts.length - 1];
    }
    drawn.forEach((f, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const segs = Math.floor(f * (LINE_POINTS - 1) + 1e-6);
      m.visible = segs > 0;
      m.geometry.setDrawRange(0, segs * 6);
      // The number is jotted as the pencil passes the middle of the leg.
      const n = numbers.current[i];
      if (n) n.visible = f >= 0.5;
    });

    // The pencil: resting beside the map, or upright with its point on the paper.
    const local = (pt: Pt, up: number) =>
      scratch.v
        .set(centre[0] + pt[0] - SHEET.w / 2, mapHeight(pt[0], pt[1]) + up, centre[1] + pt[1] - SHEET.h / 2)
        .clone();
    const restTip = new THREE.Vector3(
      centre[0] - SHEET.w / 2 + 3.2,
      SIZES.pencil.radius,
      centre[1] + SHEET.h / 2 + 1.7,
    );
    const restQ = scratch.qa.setFromUnitVectors(X, scratch.rest).clone();
    const lean = new THREE.Vector3(-dir[0] * 0.22, 0, -dir[1] * 0.22);
    const drawDir = bodyDir(38, 56).add(lean).normalize();
    const drawQ = scratch.qb.setFromUnitVectors(X, drawDir).clone();
    let pos: THREE.Vector3;
    let q: THREE.Quaternion;
    const first = LEGS[0].pts[0];
    const home = LEGS[LEGS.length - 1].pts[LEGS[LEGS.length - 1].pts.length - 1];
    if (!s.scrolled || draw <= 0) {
      pos = restTip;
      q = restQ;
    } else if (draw < PICK) {
      const e = smooth(draw / PICK);
      pos = restTip.clone().lerp(local(first, 0), e);
      pos.y += Math.sin(Math.PI * e) * 5;
      q = restQ.clone().slerp(drawQ, e);
    } else if (draw > DOWN) {
      const e = smooth((draw - DOWN) / (1 - DOWN));
      pos = local(home, 0).lerp(restTip, e);
      pos.y += Math.sin(Math.PI * e) * 5;
      q = drawQ.clone().slerp(restQ, e);
    } else {
      pos = local(tip, lift);
      q = drawQ;
    }
    p.position.copy(pos);
    p.quaternion.copy(q);
    tipWorld.current = [pos.x, pos.z];
  });

  const shadow = { castShadow: true, receiveShadow: true };
  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={size.width / scale}
        areaH={size.height / scale}
        lampRest={() => tipWorld.current}
      />
      <group ref={root} visible={false}>
        <group ref={mapGroup}>
          <mesh geometry={a.g.map} material={a.m.map} {...shadow} />
          {a.g.labels.map((l, i) => (
            <mesh
              key={`n${i}`}
              ref={(m) => {
                numbers.current[i] = m;
              }}
              geometry={l.geo}
              material={a.m.numerals}
              position={l.position}
              quaternion={l.quaternion}
              receiveShadow
              visible={false}
              renderOrder={3}
            />
          ))}
          {a.g.lines.map((geo, i) => (
            <mesh
              key={i}
              ref={(m) => {
                meshes.current[i] = m;
              }}
              geometry={geo}
              material={a.m.graphite}
              receiveShadow
              visible={false}
              renderOrder={2}
            />
          ))}
        </group>
        <group ref={pencil}>
          <mesh geometry={a.g.pencil.body} material={a.m.pencilPaint} {...shadow} />
          <mesh geometry={a.g.pencil.ferrule} material={a.m.ferrule} {...shadow} />
          <mesh geometry={a.g.pencil.eraser} material={a.m.eraser} {...shadow} />
          <mesh geometry={a.g.pencil.cone} material={a.m.wood} {...shadow} />
          <mesh geometry={a.g.pencil.tip} material={a.m.lead} {...shadow} />
        </group>
      </group>
    </>
  );
}

export default function FieldScene(props: FieldSceneProps) {
  return (
    <DeskCanvas stage={props.stage}>
      {props.panel === "kit" ? (
        <KitWorld {...props} />
      ) : props.panel === "court" ? (
        <CourtWorld {...props} />
      ) : (
        <TripWorld {...props} />
      )}
    </DeskCanvas>
  );
}

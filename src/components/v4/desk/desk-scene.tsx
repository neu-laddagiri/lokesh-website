"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { DESK_OBJECTS, type DeskObjectId } from "./objects-data";
import { drop, isTidy, makeBody, mess, step, tidy, type Body, type Bounds } from "./sim";
import * as P from "./paint";
import { DECK } from "../chapters/deck/deck-data";
import { dividerShape, rectSlab, roundedRect, slab } from "./kit/geometry";
import { DESK_COLORS, coatedCard, matte, metal, paper, plastic, printTexture, withFibres, withGrain } from "./kit/materials";
import { DeskCanvas, DeskLights, cssToDesk, useCompiled, usePointer, useScrollProgress, useTopDownCamera } from "./kit/stage";
import { useNarrow, yieldToMain } from "./kit/hooks";

export type Slot = { cx: number; cy: number; w: number; h: number };
export type DeskLayout = {
  /** CSS pixels per centimetre. */
  scale: number;
  width: number;
  height: number;
  slots: Partial<Record<DeskObjectId, Slot>>;
};
export type DeskApi = {
  mess(): void;
  tidy(): void;
  /** Keyboard focus on an object's link: lift it and show its tip, as a hover does (null lets go). */
  focus(id: DeskObjectId | null): void;
};

export type DeskSceneProps = {
  stage: RefObject<HTMLElement | null>;
  readLayout: () => DeskLayout | null;
  fonts: P.DeskFonts;
  dark: boolean;
  intro: boolean;
  apiRef: MutableRefObject<DeskApi | null>;
  onHover(id: DeskObjectId | null, x: number, y: number): void;
  onOpen(id: DeskObjectId): void;
  onTidyChange(tidy: boolean): void;
  /** The first frame of the live desk has been drawn. */
  onReady?(): void;
};

const TERMS = [
  { label: "SU25", count: 1 },
  { label: "FA25", count: 5 },
  { label: "SP26", count: 5 },
  { label: "SU26", count: 3 },
  { label: "FA26", count: 5 },
] as const;

/**
 * The hero's five project cards print exactly what the deck chapter prints
 * (one source: chapters/deck/deck-data.ts, built from project-cases.ts), bottom
 * to top; the top card is the one fully seen.
 */
const HERO_DECK_IDS = ["rate-shifts", "sec-football", "nfl-salary", "banking-fraud", "referee"] as const;
const PROJECT_CARDS = HERO_DECK_IDS.map((id) => {
  const d = DECK.find((x) => x.entry.id === id);
  if (!d) throw new Error('No deck card for ' + id);
  return d.print;
});

/* ---------- assets ---------- */

/**
 * The prints and shapes, made one at a time with a turn for the browser after each. Built in one
 * go they were a single task of about a second on a phone (at 4x CPU), long enough to delay taps
 * and scrolling; as steps, none is long. Phones print at half density (see make() in paint.ts).
 */
async function prepareDesk(fonts: P.DeskFonts, k: number) {
  const step = async <T,>(make: () => T) => {
    await yieldToMain();
    return make();
  };
  const prints = {
    pass: await step(() => P.paintPass(fonts, k)),
    phone: await step(() => P.paintPhone(fonts, k)),
    index: await step(() => P.paintIndexCard(fonts, TERMS, 19, 29, k)),
    cards: [] as HTMLCanvasElement[],
    badge: await step(() => P.paintBadge(fonts, k)),
    ruler: await step(() => P.paintRuler(fonts, k)),
  };
  for (const c of PROJECT_CARDS) prints.cards.push(await step(() => P.paintProjectCard(fonts, c, k)));

  const along = (geo: THREE.BufferGeometry, z: number) => {
    geo.rotateZ(z);
    return geo;
  };
  const g = {
    pass: await step(() => rectSlab(21, 8.2, 0.04, 0.35)),
    phoneBody: await step(() => rectSlab(7.15, 14.7, 0.78, 1.05, 0.24)),
    phoneScreen: await step(() => rectSlab(6.6, 14.1, 0.004, 0.86)),
    refCard: await step(() => rectSlab(8, 11, 0.07, 0.5, 0.02)),
    card: await step(() => rectSlab(12.7, 7.6, 0.022, 0.35)),
    dividers: await step(() => TERMS.map((_, i) => slab(dividerShape(12.7, 7.6, 0.35, -4.6 + i * 2.3, 2.1, 0.75), 12.7, 7.6, 0.03))),
    projCard: await step(() => rectSlab(6.3, 8.8, 0.04, 0.35, 0.008)),
    badge: await step(() => rectSlab(5.4, 8.6, 0.08, 0.35, 0.02)),
    clip: new THREE.BoxGeometry(1.7, 0.28, 0.9),
    // Six sides with a flat face down, the way a pencil rests.
    pencilBody: along(new THREE.CylinderGeometry(0.36, 0.36, 13.4, 6, 1), Math.PI / 2),
    ferrule: along(new THREE.CylinderGeometry(0.375, 0.375, 1.0, 32, 4), Math.PI / 2),
    eraser: along(new THREE.CapsuleGeometry(0.34, 0.5, 6, 24), Math.PI / 2),
    cone: along(new THREE.ConeGeometry(0.36, 1.9, 6, 1), -Math.PI / 2),
    tip: along(new THREE.ConeGeometry(0.12, 0.48, 16, 1), -Math.PI / 2),
    ruler: await step(() => {
      const shape = roundedRect(30, 2.6, 0.18);
      const hole = new THREE.Path();
      hole.absarc(-14.25, 0, 0.32, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      return slab(shape, 30, 2.6, 0.08, 0);
    }),
  };
  return { prints, g };
}

type Prepared = Awaited<ReturnType<typeof prepareDesk>>;

function useDeskAssets(prepared: Promise<Prepared>) {
  const gl = useThree((s) => s.gl);
  const { prints, g } = use(prepared);
  return useMemo(() => {
    const tex = (c: HTMLCanvasElement, srgb = true) => printTexture(c, gl, srgb);
    const phone = tex(prints.phone);

    const m = {
      passFace: withFibres(paper(tex(prints.pass)), 21, 8.2),
      paperEdge: withFibres(paper(), 12, 12),
      phoneGlass: new THREE.MeshPhysicalMaterial({
        color: "#07070a",
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
      }),
      phoneBody: new THREE.MeshPhysicalMaterial({ color: "#3b3c40", metalness: 0.85, roughness: 0.32 }),
      phoneScreen: new THREE.MeshPhysicalMaterial({
        map: phone,
        emissiveMap: phone,
        emissive: new THREE.Color("#ffffff"),
        emissiveIntensity: 0.32,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
      }),
      yellow: withGrain(plastic(DESK_COLORS.yellow), 8, 11),
      red: withGrain(plastic(DESK_COLORS.red), 8, 11),
      indexFace: withFibres(paper(tex(prints.index)), 12.7, 7.6),
      indexCard: withFibres(paper(), 12.7, 7.6),
      tabs: DESK_COLORS.tabs.map((c) => matte(c)),
      cardFaces: prints.cards.map((c) => coatedCard(tex(c))),
      cardEdge: matte("#efece4", 0.7),
      badgeFace: new THREE.MeshPhysicalMaterial({
        map: tex(prints.badge),
        roughness: 0.38,
        clearcoat: 0.6,
        clearcoatRoughness: 0.15,
      }),
      badgeEdge: matte("#f4f4f0", 0.5),
      clip: metal(),
      pencilPaint: new THREE.MeshPhysicalMaterial({
        color: DESK_COLORS.pencil,
        roughness: 0.42,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
      }),
      wood: matte("#e2c08f", 0.8),
      graphite: new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.4, metalness: 0.35 }),
      ferrule: metal("#c9c2b2"),
      eraser: matte("#e78c93", 0.9),
      steelFace: new THREE.MeshPhysicalMaterial({ map: tex(prints.ruler), metalness: 0.5, roughness: 0.4 }),
      steelEdge: metal("#b3b8bd", 0.3),
    };

    return { m, g };
  }, [gl, prints, g]);
}

/* ---------- objects ---------- */

/** A Blender-made object (public/v4/models), every mesh casting and catching shadows. */
function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url, false);
  const copy = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);
  return <primitive object={copy} />;
}

useGLTF.preload("/v4/models/whistle.glb", false);
useGLTF.preload("/v4/models/ball.glb", false);

type Assets = ReturnType<typeof useDeskAssets>;

/**
 * The course cards inside the coursework stack, as one instanced mesh: they share a geometry and a
 * material pair, so all nineteen take one draw per material group in each pass, instead of two
 * draws each (about 70 to 110 fewer draws a frame while the desk moves).
 */
function StackedCards({
  geometry,
  material,
  positions,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material[];
  positions: readonly (readonly [number, number, number])[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m4 = new THREE.Matrix4();
    positions.forEach(([x, y, z], i) => mesh.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [positions]);
  return <instancedMesh ref={ref} args={[geometry, material, positions.length]} castShadow receiveShadow />;
}

function ObjectMeshes({ id, a, ballRef }: { id: DeskObjectId; a: Assets; ballRef: RefObject<THREE.Group | null> }) {
  const { m, g } = a;
  const shadow = { castShadow: true, receiveShadow: true };
  switch (id) {
    case "pass":
      return <mesh geometry={g.pass} material={[m.passFace, m.paperEdge]} {...shadow} />;
    case "phone":
      return (
        <group>
          <mesh geometry={g.phoneBody} material={[m.phoneGlass, m.phoneBody]} {...shadow} />
          <mesh geometry={g.phoneScreen} material={[m.phoneScreen, m.phoneGlass]} position={[0, 0.781, 0]} receiveShadow />
        </group>
      );
    case "cards":
      return (
        <group>
          <mesh geometry={g.refCard} material={[m.red, m.red]} position={[-0.7, 0, 0.6]} {...shadow} />
          <mesh geometry={g.refCard} material={[m.yellow, m.yellow]} position={[0.7, 0.075, -0.6]} {...shadow} />
        </group>
      );
    case "ball":
      // Modelled and baked in Blender: a carved seam and felt (tools/blender/build_ball.py).
      return (
        <group ref={ballRef} position={[0, 3.35, 0]} rotation={[0.4, 0.9, 0.2]}>
          <Suspense fallback={null}>
            <Model url="/v4/models/ball.glb" />
          </Suspense>
        </group>
      );
    case "index": {
      // Five term dividers, each followed by that term's course cards, the summary card on top.
      const layers: ReactNode[] = [];
      const cards: [number, number, number][] = [];
      let y = 0;
      let k = 0;
      TERMS.forEach((t, i) => {
        layers.push(<mesh key={`d${i}`} geometry={g.dividers[i]} material={[m.tabs[i], m.tabs[i]]} position={[0, y, 0]} {...shadow} />);
        y += 0.03;
        for (let c = 0; c < t.count; c++) {
          const jitter = Math.sin(k * 12.9898) * 0.06;
          cards.push([jitter, y, jitter * 0.7]);
          y += 0.022;
          k++;
        }
      });
      layers.push(<StackedCards key="cards" geometry={g.card} material={[m.indexCard, m.paperEdge]} positions={cards} />);
      layers.push(<mesh key="top" geometry={g.card} material={[m.indexFace, m.paperEdge]} position={[0, y, 0]} {...shadow} />);
      return <group position={[0, 0, 0.4]}>{layers}</group>;
    }
    case "deck":
      return (
        <group position={[-1.3, 0, 0]}>
          {PROJECT_CARDS.map((_, i) => (
            <mesh key={i} geometry={g.projCard} material={[m.cardFaces[i], m.cardEdge]} position={[i * 0.65, i * 0.042, 0]} {...shadow} />
          ))}
        </group>
      );
    case "badge":
      return (
        <group>
          <mesh geometry={g.badge} material={[m.badgeFace, m.badgeEdge]} {...shadow} />
          <mesh geometry={g.clip} material={m.clip} position={[0, 0.16, -4.15]} {...shadow} />
        </group>
      );
    case "pencil":
      return (
        <group position={[0, 0.312, 0]}>
          <mesh geometry={g.pencilBody} material={m.pencilPaint} position={[0.2, 0, 0]} {...shadow} />
          <mesh geometry={g.ferrule} material={m.ferrule} position={[-7.0, 0, 0]} {...shadow} />
          <mesh geometry={g.eraser} material={m.eraser} position={[-7.75, 0, 0]} {...shadow} />
          <mesh geometry={g.cone} material={m.wood} position={[7.85, 0, 0]} {...shadow} />
          <mesh geometry={g.tip} material={m.graphite} position={[8.62, 0, 0]} {...shadow} />
        </group>
      );
    case "ruler":
      return <mesh geometry={g.ruler} material={[m.steelFace, m.steelEdge]} {...shadow} />;
    case "whistle":
      return (
        <Suspense fallback={null}>
          <Model url="/v4/models/whistle.glb" />
        </Suspense>
      );
  }
}


/* ---------- dragging (outside render, so it can touch the DOM and the clock) ---------- */

type DragCtx = {
  bodies: Body[];
  stage: HTMLElement;
  camera: THREE.Camera;
  invalidate: () => void;
  onOpen: (id: DeskObjectId) => void;
};

const ray = new THREE.Raycaster();
const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const ndc = new THREE.Vector2();

function pointToDesk(ctx: DragCtx, clientX: number, clientY: number) {
  const r = ctx.stage.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, ctx.camera);
  return ray.ray.intersectPlane(tablePlane, hitPoint) ? { x: hitPoint.x, z: hitPoint.z } : null;
}

function setCursor(el: HTMLElement | null, cursor: string) {
  if (el) el.style.cursor = cursor;
}

/** Pick an object up. A quick tap opens it; a drag moves it; a flick throws it. */
function beginDrag(ctx: DragCtx, id: DeskObjectId, e: { clientX: number; clientY: number; pointerId: number }) {
  const b = ctx.bodies.find((x) => x.id === id);
  if (!b) return;
  const p = pointToDesk(ctx, e.clientX, e.clientY);
  if (!p) return;
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  b.gx = dx * c - dz * s;
  b.gz = dx * s + dz * c;
  b.px = p.x;
  b.pz = p.z;
  b.mode = "drag";
  b.vy = 0;
  if (id === "ball") b.vyaw = 0;
  const t0 = performance.now();
  const x0 = e.clientX;
  const y0 = e.clientY;
  let travelled = 0;
  setCursor(ctx.stage, "grabbing");
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    travelled = Math.max(travelled, Math.hypot(ev.clientX - x0, ev.clientY - y0));
    const q = pointToDesk(ctx, ev.clientX, ev.clientY);
    if (q) {
      b.px = q.x;
      b.pz = q.z;
    }
    ctx.invalidate();
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    setCursor(ctx.stage, "");
    const quick = performance.now() - t0 < 380 && travelled < 6;
    if (quick) {
      b.mode = "tidy";
      b.delay = 0;
      ctx.onOpen(id);
    } else {
      const sp = Math.hypot(b.vx, b.vz);
      const max = 420;
      if (sp > max) {
        b.vx *= max / sp;
        b.vz *= max / sp;
      }
      b.mode = "free";
    }
    ctx.invalidate();
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  ctx.invalidate();
}

/* ---------- world ---------- */

const DROP_ORDER: DeskObjectId[] = ["ruler", "pass", "index", "deck", "badge", "cards", "phone", "whistle", "pencil", "ball"];

function World(props: DeskSceneProps & { prepared: Promise<Prepared> }) {
  const { stage, readLayout, dark, intro, apiRef, onHover, onOpen, onTidyChange, prepared } = props;
  const assets = useDeskAssets(prepared);
  const { camera, size, invalidate } = useThree();
  const pointer = usePointer(stage);
  // 0.5 while the hero fills the screen, 1 once it has scrolled away.
  const scroll = useScrollProgress(stage);
  const exit = useRef(0);
  // The drop starts once every material has compiled, so nothing stutters mid-fall.
  const compiled = useCompiled();
  const groups = useRef<Partial<Record<DeskObjectId, THREE.Group | null>>>({});
  const ballRef = useRef<THREE.Group | null>(null);
  const bodies = useRef<Body[]>([]);
  const bounds = useRef<Bounds>({ minX: -40, maxX: 40, minZ: -25, maxZ: 25 });
  const hovered = useRef<DeskObjectId | null>(null);
  const tidyState = useRef(true);
  const introDone = useRef(false);

  const scale = useMemo(() => readLayout()?.scale ?? 19, [readLayout, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(scale);

  // Slots and bounds follow the layout.
  useEffect(() => {
    const layout = readLayout();
    if (!layout) return;
    const S = layout.scale;
    const halfW = size.width / S / 2;
    const halfH = size.height / S / 2;
    bounds.current = { minX: -halfW + 0.6, maxX: halfW - 0.6, minZ: -halfH + 0.6, maxZ: halfH - 0.6 };
    const toWorld = (s: Slot) => cssToDesk(s.cx, s.cy, size.width, size.height, S);
    if (bodies.current.length === 0) {
      bodies.current = DESK_OBJECTS.filter((o) => layout.slots[o.id]).map((o) => {
        const [x, z] = toWorld(layout.slots[o.id]!);
        const b = makeBody(o.id, o.circles, o.mass, x, z, THREE.MathUtils.degToRad(-o.yaw));
        if (o.id === "ball") b.bounce = 0.52;
        return b;
      });
      if (intro && !introDone.current) {
        drop(bodies.current, DROP_ORDER, 7);
        introDone.current = true;
      }
    } else {
      for (const b of bodies.current) {
        const s = layout.slots[b.id as DeskObjectId];
        if (!s) continue;
        const [x, z] = toWorld(s);
        const wasHome = b.mode === "rest" && Math.hypot(b.x - b.tx, b.z - b.tz) < 0.5;
        b.tx = x;
        b.tz = z;
        if (wasHome) {
          b.x = x;
          b.z = z;
        }
      }
    }
    invalidate();
  }, [size.width, size.height, readLayout, intro, invalidate]);

  // Dev only: expose the bodies for inspection from tests.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __desk?: Body[] }).__desk = bodies.current;
  });

  // Imperative controls for the buttons.
  useEffect(() => {
    apiRef.current = {
      mess() {
        mess(bodies.current, bounds.current);
        invalidate();
      },
      tidy() {
        tidy(bodies.current);
        invalidate();
      },
      focus(id) {
        const prev = hovered.current;
        if (prev && prev !== id) {
          const pb = bodies.current.find((x) => x.id === prev);
          if (pb) pb.lift = 0;
        }
        hovered.current = id;
        const b = id ? bodies.current.find((x) => x.id === id) : undefined;
        if (b) b.lift = id === "ball" ? 0 : 1.4;
        if (!id) onHover(null, 0, 0);
        invalidate();
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, invalidate, onHover]);

  const proj = useMemo(() => new THREE.Vector3(), []);
  const roll = useMemo(() => new THREE.Quaternion(), []);
  const axis = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __deskFrames?: number };
      w.__deskFrames = (w.__deskFrames ?? 0) + 1;
    }
    if (intro && !compiled.current) return;
    // Simulate real elapsed time in small steps, so a slow device sees the same
    // motion at a lower frame rate instead of slow motion.
    let moving = false;
    let left = Math.min(delta, 0.25);
    while (left > 1e-4) {
      const dt = Math.min(left, 1 / 60);
      moving = step(bodies.current, dt, bounds.current) || moving;
      left -= dt;
    }

    // Leaving the hero, the objects lift off the desk at different rates and
    // tilt, as if picked up; their shadows stretch away with the height.
    // Measured from the desk's bottom edge, so on a phone (where the desk sits below
    // the fold) nothing lifts until the whole desk has been on screen.
    let out = 0;
    const el = stage.current;
    if (intro && el && scroll.current > 0) {
      const r = el.getBoundingClientRect();
      out = Math.min(1, Math.max(0, (innerHeight - r.bottom) / (innerHeight * 0.75)));
    }
    const lift = out * out * (3 - 2 * out);
    exit.current = lift;

    bodies.current.forEach((b, i) => {
      const grp = groups.current[b.id as DeskObjectId];
      if (!grp) return;
      grp.visible = b.mode !== "wait";
      grp.position.set(b.x, b.y + b.liftNow + lift * (5 + (i % 5) * 3.2), b.z);
      if (b.id === "ball") {
        grp.rotation.set(0, 0, 0);
        const d = Math.hypot(b.rollX, b.rollZ);
        if (d > 1e-5 && ballRef.current) {
          axis.set(b.rollZ, 0, -b.rollX).normalize();
          roll.setFromAxisAngle(axis, d / 3.35);
          ballRef.current.quaternion.premultiply(roll);
        }
      } else {
        const sway = lift * (i % 2 ? 0.22 : -0.18);
        grp.rotation.set(b.tiltX + sway, b.yaw + lift * ((i % 3) - 1) * 0.12, b.tiltZ - sway * 0.6, "YXZ");
      }
    });

    // Tooltip follows the hovered object.
    const h = hovered.current;
    if (h) {
      const b = bodies.current.find((x) => x.id === h);
      if (b) {
        proj.set(b.x, b.y + b.liftNow + 2, b.z).project(camera);
        onHover(h, ((proj.x + 1) / 2) * size.width, ((1 - proj.y) / 2) * size.height);
      }
    }

    const nowTidy = isTidy(bodies.current);
    if (nowTidy !== tidyState.current) {
      tidyState.current = nowTidy;
      onTidyChange(nowTidy);
    }
    if (moving) invalidate();
  });

  const setLift = (id: DeskObjectId, v: number) => {
    const b = bodies.current.find((x) => x.id === id);
    if (b) b.lift = id === "ball" ? 0 : v;
    invalidate();
  };

  const lampRest = () => {
    const n = bodies.current.length || 1;
    return [bodies.current.reduce((a, b) => a + b.tx, 0) / n, bodies.current.reduce((a, b) => a + b.tz, 0) / n] as const;
  };

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={size.width / scale} areaH={size.height / scale} lampRest={lampRest} fade={exit} />
      {DESK_OBJECTS.map((o) => (
        <group
          key={o.id}
          ref={(g) => {
            groups.current[o.id] = g;
          }}
          visible={!intro}
          onPointerOver={(e) => {
            e.stopPropagation();
            hovered.current = o.id;
            setLift(o.id, 1.4);
            setCursor(stage.current, "grab");
          }}
          onPointerOut={() => {
            if (hovered.current === o.id) hovered.current = null;
            setLift(o.id, 0);
            onHover(null, 0, 0);
            if (stage.current?.style.cursor === "grab") setCursor(stage.current, "");
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (stage.current)
              beginDrag({ bodies: bodies.current, stage: stage.current, camera, invalidate, onOpen }, o.id, e.nativeEvent);
          }}
        >
          <ObjectMeshes id={o.id} a={assets} ballRef={ballRef} />
        </group>
      ))}
    </>
  );
}

export default function DeskScene(props: DeskSceneProps) {
  const narrow = useNarrow();
  // Starts at once, in steps, while the canvas and its WebGL context are being set up.
  const [prepared] = useState(() => prepareDesk(props.fonts, narrow ? 0.5 : 1));
  return (
    <DeskCanvas stage={props.stage} onFirstFrame={props.onReady}>
      <World {...props} prepared={prepared} />
    </DeskCanvas>
  );
}

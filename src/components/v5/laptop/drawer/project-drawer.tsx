"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { BOX, CARD, GUIDE, itemZ } from "@/components/v4/chapters/index-box/index-data";
import { CardFileBox, backMapFor, itemGeometry } from "@/components/v4/chapters/index-box/index-objects";
import { printTexture } from "@/components/v4/desk/kit/materials";
import { useStepped } from "@/components/v4/desk/kit/stepped";
import { uploadInTurns } from "@/components/v5/kit/warm-up";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DECK } from "@/components/v4/chapters/deck/deck-data";
import { DRAWER_ALL, DRAWER_COUNT, DRAWER_ITEMS, DRAWER_KINDS, DRAWER_LABEL, tabOf } from "./drawer-data";
import { paintKindGuide, paintProjectCard } from "./drawer-paint";

/*
 * The projects' card-file drawer: the index box's box with a divider per kind and a card per project. The page writes
 * what it wants into `ctl` each frame (where the drawer is in its flip, which card the pointer is on, how far the
 * cards have flown in from the laptop's screen); the drawer springs toward it.
 */

export type DrawerControl = {
  /** 0 the box whole, 1..K a kind's divider at the front, K + 1 all upright again. */
  t: number;
  /** The item under the pointer, or null. */
  hovered: number | null;
  /** 0 every card still in the laptop, 1 all filed. */
  fly: number;
  /** Where the cards come from (the screen's centre and facing, world space), or null to drop them from above. */
  from: { pos: THREE.Vector3; quat: THREE.Quaternion } | null;
  reduced: boolean;
  /** 0 the drawer is off the desk (it slides in from the right), 1 in its place. */
  enter: number;
  /** Set by the drawer when something is still moving. */
  moving: boolean;
};

export function createDrawerControl(): DrawerControl {
  return { t: 0, hovered: null, fly: 1, from: null, reduced: false, enter: 1, moving: false };
}

export type DrawerPick = { meshes: THREE.Object3D[]; itemOf: Map<THREE.Object3D, number> };

const DEG = Math.PI / 180;
const LEAN_FWD = 30;
const LEAN_BACK = -8;
const HOVER_LIFT = 3;

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const REST = DRAWER_ITEMS.map((it) => ({
  lean: -1.6 + (hash(it.index + 7) - 0.5) * 2.4,
  x: (hash(it.index + 47) - 0.5) * 0.16,
  yaw: (hash(it.index + 87) - 0.5) * 1.1,
  jitter: (hash(it.index + 127) - 0.5) * 2.2,
}));

const ITEM_H = DRAWER_ITEMS.map((it) => (it.kind === "card" ? CARD.h + CARD.tab.h : GUIDE.h + GUIDE.tab.h));
const MAX_GAP = DRAWER_ITEMS.map((_, i) => (i === 0 ? 90 : Math.asin(BOX.pitch / ITEM_H[i]) / DEG));
/** The cards in the order they fly, and each card's place in that order. */
const CARD_ITEMS = DRAWER_ITEMS.filter((it) => it.kind === "card").map((it) => it.index);
const FLY_ORDER = new Map(CARD_ITEMS.map((item, j) => [item, j]));

const smooth = (v: number) => v * v * (3 - 2 * v);
const smoothstep = (a: number, b: number, v: number) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function wedgeAmp(t: number) {
  if (t <= 1) return smooth(Math.max(0, t));
  if (t >= DRAWER_ALL - 1) return 1 - smooth(Math.min(1, t - (DRAWER_ALL - 1)));
  return 1;
}

/** The opening, in item positions: just in front of the current kind's divider. */
function boundary(t: number) {
  const at = (k: number) => DRAWER_KINDS[Math.min(DRAWER_KINDS.length - 1, Math.max(0, k - 1))].item - 0.5;
  const c = Math.min(DRAWER_ALL - 1, Math.max(1, t));
  const i = Math.floor(c);
  return lerp(at(i), at(Math.min(i + 1, DRAWER_ALL - 1)), c - i);
}

function step(x: number, v: number, target: number, w: number, z: number, dt: number): [number, number] {
  const a = -2 * z * w * v - w * w * (x - target);
  const nv = v + a * dt;
  return [x + nv * dt, nv];
}

/** A card's lean and lift, how fast each changes, and how it stood in the last frame. */
type Spring = { lean: number; leanV: number; lift: number; liftV: number; leanWas: number; liftWas: number };
/** The drawer is at rest once every card has stood still for this many frames (a spring stands still at each turn, too). */
const STILL_FRAMES = 8;

const scratch = {
  inv: new THREE.Matrix4(),
  start: new THREE.Vector3(),
  end: new THREE.Vector3(),
  mid: new THREE.Vector3(),
  qStart: new THREE.Quaternion(),
  qEnd: new THREE.Quaternion(),
  qParent: new THREE.Quaternion(),
  e: new THREE.Euler(),
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
};

/** Pose every item for this frame. Returns whether any card stands differently from the last frame. */
function poseItems(groups: (THREE.Group | null)[], springs: Spring[], box: THREE.Object3D, c: DrawerControl, dt: number) {
  let moving = false;
  const amp = wedgeAmp(c.t);
  const bnd = boundary(c.t);
  for (let i = 0; i < DRAWER_COUNT; i++) {
    const s = springs[i];
    const rest = REST[i];
    const front = smoothstep(-0.55, 0.55, bnd - i);
    const wedge = LEAN_BACK + (LEAN_FWD - LEAN_BACK) * front + rest.jitter;
    let leanT = rest.lean + amp * (wedge - rest.lean);
    let liftT = 0;
    if (c.hovered === i) {
      liftT = DRAWER_ITEMS[i].kind === "card" ? HOVER_LIFT : 1.2;
      leanT += 5;
    }
    if (c.reduced) {
      s.lean = leanT;
      s.lift = liftT;
      s.leanV = s.liftV = 0;
    } else {
      [s.lean, s.leanV] = step(s.lean, s.leanV, leanT, 13, 0.46, dt);
      [s.lift, s.liftV] = step(s.lift, s.liftV, liftT, 15, 0.62, dt);
      if (Math.abs(s.lean - leanT) <= 0.02 && Math.abs(s.leanV) <= 0.05 && Math.abs(s.lift - liftT) <= 0.002 && Math.abs(s.liftV) <= 0.01) {
        s.lean = leanT;
        s.lift = liftT;
        s.leanV = s.liftV = 0;
      }
    }
  }
  // A card's top can't pass the one beside it.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < DRAWER_COUNT; i++) {
      if (c.hovered === i || c.hovered === i - 1 || springs[i].lift > 0.8 || springs[i - 1].lift > 0.8) continue;
      const over = springs[i].lean - springs[i - 1].lean - MAX_GAP[i];
      if (over > 0) {
        springs[i].lean -= over / 2;
        springs[i - 1].lean += over / 2;
      }
    }
  }
  // Not how far each spring is from its target: two neighbours that hold each other off never get there.
  for (const s of springs) {
    if (Math.abs(s.lean - s.leanWas) > 0.004 || Math.abs(s.lift - s.liftWas) > 0.0008) moving = true;
    s.leanWas = s.lean;
    s.liftWas = s.lift;
  }
  // Where the cards come from, in the drawer's own space.
  box.updateWorldMatrix(true, false);
  const hasFrom = c.from !== null;
  if (c.from) {
    scratch.inv.copy(box.matrixWorld).invert();
    scratch.start.copy(c.from.pos).applyMatrix4(scratch.inv);
    box.getWorldQuaternion(scratch.qParent).invert();
    scratch.qStart.copy(scratch.qParent).multiply(c.from.quat);
  }
  const n = CARD_ITEMS.length;
  for (let i = 0; i < DRAWER_COUNT; i++) {
    const g = groups[i];
    if (!g) continue;
    const s = springs[i];
    const rest = REST[i];
    const lean = s.lean * DEG;
    scratch.end.set(rest.x, BOX.floor + Math.cos(lean) * s.lift, itemZ(i) - Math.sin(lean) * s.lift);
    scratch.e.set(-lean, rest.yaw * DEG, 0, "YXZ");
    scratch.qEnd.setFromEuler(scratch.e);
    const j = FLY_ORDER.get(i);
    if (j === undefined || c.fly >= 1) {
      g.position.copy(scratch.end);
      g.quaternion.copy(scratch.qEnd);
      g.scale.setScalar(1);
      g.visible = true;
      continue;
    }
    // Card j leaves the screen after the one before it, and lands in its slot.
    const span = 0.42;
    const k = Math.min(1, Math.max(0, (c.fly - (j / Math.max(1, n - 1)) * (1 - span)) / span));
    g.visible = k > 0;
    if (!g.visible) continue;
    const e = smooth(k);
    if (hasFrom) {
      scratch.mid.copy(scratch.start).lerp(scratch.end, 0.5);
      scratch.mid.y = Math.max(scratch.start.y, scratch.end.y) + 9;
      // A quadratic arc: up out of the screen, over, and down into the box.
      scratch.a.copy(scratch.start).lerp(scratch.mid, e);
      scratch.b.copy(scratch.mid).lerp(scratch.end, e);
      g.position.copy(scratch.a.lerp(scratch.b, e));
      g.quaternion.copy(scratch.qStart).slerp(scratch.qEnd, smooth(Math.min(1, k * 1.25)));
      g.scale.setScalar(lerp(0.45, 1, e));
    } else {
      g.position.copy(scratch.end);
      g.position.y += 14 * (1 - e) * (1 - e);
      g.quaternion.copy(scratch.qEnd);
      g.scale.setScalar(1);
    }
  }
  return moving;
}

/** The box slides in from the right along the desk, and is hidden until it starts to. */
function placeBox(g: THREE.Object3D, at: readonly [number, number, number], enter: number) {
  const k = 1 - (1 - Math.min(1, Math.max(0, enter))) ** 3;
  g.visible = enter > 0.001;
  g.position.set(at[0] + 46 * (1 - k), at[1], at[2] - 6 * (1 - k));
}

/** Faces are painted one per task, as the index box does, so the page never stalls on them. */
function useDrawerFaces(fonts: DeskFonts) {
  return useStepped(`drawer:${fonts.display}|${fonts.mono}`, async (step) => {
    const out: HTMLCanvasElement[] = [];
    for (const it of DRAWER_ITEMS) {
      if (it.kind === "guide") {
        const kind = DRAWER_KINDS[it.k];
        out.push(await step(() => paintKindGuide(fonts, kind, it.k, DRAWER_KINDS.length, kind.cards.map((d) => tabOf(DECK[d])))));
        await step(() => itemGeometry(GUIDE, kind.tabX));
      } else {
        const kind = DRAWER_KINDS[it.k];
        out.push(await step(() => paintProjectCard(fonts, DECK[it.deck], it.deck, kind, it.tabX, it.tab)));
        await step(() => itemGeometry(CARD, it.tabX));
      }
    }
    return out;
  });
}

function makeMaterials(faces: HTMLCanvasElement[], gl: THREE.WebGLRenderer) {
  const backMap = backMapFor(gl);
  return DRAWER_ITEMS.map((it, i) => {
    const front = new THREE.MeshStandardMaterial({ map: printTexture(faces[i], gl), roughness: it.kind === "card" ? 0.86 : 0.7 });
    if (it.kind === "card") {
      return [front, new THREE.MeshStandardMaterial({ color: "#e9e3d5", roughness: 0.92 }), new THREE.MeshStandardMaterial({ map: backMap, roughness: 0.88 })];
    }
    const base = new THREE.Color(DRAWER_KINDS[it.k].color);
    return [front, new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.82), roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: base, roughness: 0.74 })];
  });
}

function disposeAll(mats: THREE.Material[][]) {
  for (const set of mats) {
    for (const m of set) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  }
}

export function ProjectDrawer({
  fonts,
  ctlRef,
  pickRef,
  position,
  rotationY = 0,
}: {
  fonts: DeskFonts;
  ctlRef: RefObject<DrawerControl>;
  /** Filled with the meshes to raycast for hover and clicks. */
  pickRef: RefObject<DrawerPick | null>;
  position: [number, number, number];
  rotationY?: number;
}) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const faces = useDrawerFaces(fonts);
  const materials = useMemo(() => makeMaterials(faces, gl), [faces, gl]);
  useEffect(() => () => disposeAll(materials), [materials]);
  const box = useRef<THREE.Group>(null);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const still = useRef(0);
  const springs = useRef<Spring[]>(REST.map((r) => ({ lean: r.lean, leanV: 0, lift: 0, liftV: 0, leanWas: r.lean, liftWas: 0 })));

  // Its prints (thirty-odd cards and the box) go up to the GPU one per task now, long before it slides in: left to
  // the frame it first shows in, they made that frame several hundred milliseconds long on a phone.
  useEffect(() => {
    const g = box.current;
    if (!g) return;
    let live = true;
    void uploadInTurns(gl, g, () => live);
    return () => {
      live = false;
    };
  }, [materials, gl]);

  useEffect(() => {
    const meshes: THREE.Object3D[] = [];
    const itemOf = new Map<THREE.Object3D, number>();
    groups.current.forEach((g, i) => {
      const m = g?.children[0];
      if (m) {
        meshes.push(m);
        itemOf.set(m, i);
      }
    });
    pickRef.current = { meshes, itemOf };
    invalidate();
    return () => {
      pickRef.current = null;
    };
  }, [materials, pickRef, invalidate]);

  useFrame((_, dt) => {
    const c = ctlRef.current;
    if (!c || !box.current) return;
    placeBox(box.current, position, c.enter);
    if (!box.current.visible) return;
    // In flight the cards are where the scroll has them, so they move only with it.
    still.current = poseItems(groups.current, springs.current, box.current, c, Math.min(dt, 1 / 20)) ? 0 : still.current + 1;
    c.moving = still.current < STILL_FRAMES;
    if (c.moving) invalidate();
  });

  return (
    <group ref={box} position={position} rotation-y={rotationY}>
      <CardFileBox fonts={fonts} label={DRAWER_LABEL} count={DRAWER_COUNT} />
      {DRAWER_ITEMS.map((it, i) => (
        <group
          key={i}
          ref={(g) => {
            groups.current[i] = g;
          }}
        >
          <mesh
            geometry={itemGeometry(it.kind === "card" ? CARD : GUIDE, it.kind === "card" ? it.tabX : DRAWER_KINDS[it.k].tabX)}
            material={materials[i]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
    </group>
  );
}

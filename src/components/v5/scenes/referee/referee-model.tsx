"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { DESK_COLORS, metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { settle, span, type StoryClock } from "@/components/v5/story/clock";
import { REFEREE_STUDY as R } from "@/lib/v5/referee";
import { BRIDGE_Z, BUNDLES, CARD, COLUMN, GAP, GAP_COUNTS, JAW, LEDGER, PIN, PITCH, RULE, SHEET, TOP, axisX, jitter } from "./layout";
import { paintFelt, paintFixtures, paintRule, paintSheet, type Fonts } from "./paint";
import { W, bundleLand, columnLand, gapLand, gapLeave } from "./steps";

export const KIT = "/v5/models/referee-kit.glb";
const PIN_GLB = "/v5/models/map-pin.glb";

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

/**
 * A copy of a geometry with plain float attributes. The compressed kit stores positions (and UVs) as normalized
 * integers; baking the node's dequantization transform into them would clamp anything larger than a unit.
 */
function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

/** Every Proto_ part of the kit at its true size (cm), one geometry per material. */
export function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out: Kit = new Map();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A part with several materials loads as a group Proto_X of meshes Proto_X_1...: walk up to the part.
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

/* ---------------------------------------------------------------- materials by role */

function glTFPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  // The kit's UVs follow glTF: v runs down the image.
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** A one-pixel stand-in, so a printed material compiles with its map before the print is painted. */
function blank(color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = pen(c);
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  return c;
}

/**
 * The model's materials, by the kit's role names. Printed surfaces start on a stand-in; paintPrints() draws the real
 * prints a task at a time, so building the scene never holds the main thread for long.
 */
export function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => {
    const felt = new THREE.MeshPhysicalMaterial({
      map: glTFPrint(blank("#2f6a3c"), gl),
      roughness: 1,
      sheen: 0.55,
      sheenColor: new THREE.Color("#8fc09a"),
      sheenRoughness: 0.55,
    });
    const sheet = withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f6f3ea"), gl), roughness: 0.82 }), SHEET.w, SHEET.d, 0.4);
    const leaf = withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f4f1e8"), gl), roughness: 0.82 }), SHEET.w, SHEET.d, 0.4);
    return {
      // A referee's card: glossy moulded faces, a duller cut edge.
      CardFace: plastic(DESK_COLORS.yellow),
      CardEdge: new THREE.MeshPhysicalMaterial({ color: "#f4c000", roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
      Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.74 }),
      PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
      Felt: felt,
      GoalWhite: new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.42 }),
      Paper: withFibres(new THREE.MeshStandardMaterial({ color: "#f3f0e8", roughness: 0.86 }), SHEET.w, SHEET.d, 0.4),
      SheetPrint: sheet,
      LeafPrint: leaf,
      Steel: metal("#b8bdc2", 0.28),
      // Satin stainless with the scale printed on it; low enough metalness that the print reads (v4's gauge face).
      RulePrint: new THREE.MeshPhysicalMaterial({
        map: glTFPrint(blank("#cfd3d6"), gl),
        metalness: 0.32,
        roughness: 0.4,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      }),
      // Gunmetal anodised aluminium: darker than the steel rule by day, and still clear of the dark mat at night.
      Anodised: new THREE.MeshPhysicalMaterial({ color: "#4b525c", metalness: 0.6, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
      Knurl: metal("#c3c6ca", 0.4),
      PinHead: plastic(DESK_COLORS.red),
      PinNeedle: metal("#cfd2d6", 0.22),
    };
  }, [gl]);
  // Disposed a tick after unmount, and not at all if the same set mounts again at once (React's development double
  // mount): the scene is compiling these materials off the main thread, and a disposed one would break that.
  const pending = useRef<{ of: object; timer: number } | null>(null);
  useEffect(() => {
    if (pending.current?.of === roles) {
      window.clearTimeout(pending.current.timer);
      pending.current = null;
    }
    return () => {
      pending.current = { of: roles, timer: window.setTimeout(() => disposeRoles(roles), 0) };
    };
  }, [roles]);
  return roles;
}
export type Roles = ReturnType<typeof useRoles>;

function disposeRoles(roles: Record<string, THREE.Material>) {
  for (const m of Object.values(roles)) {
    (m as THREE.MeshStandardMaterial).map?.dispose();
    m.dispose();
  }
}

/**
 * Swaps a print in for its stand-in. The stand-in may already be on the GPU (a canvas that mounts with the kit already
 * loaded uploads it at once), and three.js gives a texture fixed-size storage on its first upload: drop that first, so
 * the print gets storage of its own size (otherwise it never shows: "Offset overflows texture dimensions").
 */
function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/** Paints the felt's chalk, the rule's scale and the two sheets into their materials, one print per task. */
export async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean, rest: () => Promise<void>) {
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    [roles.Felt.map, () => paintFelt(narrow ? 30 : 44)],
    [roles.RulePrint.map, () => paintRule(fonts)],
    [roles.SheetPrint.map, () => paintSheet(fonts)],
    [roles.LeafPrint.map, () => paintFixtures(fonts)],
  ];
  for (const [tex, paint] of jobs) {
    await rest();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

const mat = (roles: Roles, role: string) => (roles as Record<string, THREE.Material>)[role] ?? roles.Paper;

/* ---------------------------------------------------------------- shared pose helpers */

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const pos = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

function compose(m: THREE.Matrix4, x: number, y: number, z: number, yaw: number, tiltX = 0, tiltZ = 0) {
  m.compose(pos.set(x, y, z), q.setFromEuler(e.set(tiltX, yaw, tiltZ, "YXZ")), one);
}

function writeInstances(meshes: readonly (THREE.InstancedMesh | null)[], count: number, pose: (i: number, m: THREE.Matrix4) => boolean, m: THREE.Matrix4) {
  let any = false;
  for (let i = 0; i < count; i++) {
    const on = pose(i, m);
    any ||= on;
    for (const im of meshes) im?.setMatrixAt(i, on ? m : HIDDEN);
  }
  for (const im of meshes) {
    if (!im) continue;
    im.instanceMatrix.needsUpdate = true;
    im.visible = any;
  }
}

/** Instanced copies of one kit part, posed every time story time moves. */
function Instanced({
  part,
  roles,
  count,
  clock,
  pose,
  shadows = true,
}: {
  part: Part | undefined;
  roles: Roles;
  count: number;
  clock: StoryClock;
  pose: (i: number, t: number, m: THREE.Matrix4) => boolean;
  shadows?: boolean;
}) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(Number.NaN);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writeInstances(meshes.current, count, (i, mm) => pose(i, t, mm), m);
  });
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <instancedMesh
          key={k}
          ref={(el) => {
            meshes.current[k] = el;
          }}
          args={[prim.geometry, mat(roles, prim.role), count]}
          castShadow={shadows}
          receiveShadow
          visible={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

function PartMesh({ part, roles, shadows = true }: { part: Part | undefined; roles: Roles; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={mat(roles, prim.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the board */

/** The felt board: birch ply, green felt with the pitch in chalk, and a goal at each end. */
export function Board({ kit, roles }: { kit: Kit; roles: Roles }) {
  const goal = kit.get("Proto_Goal");
  return (
    <group>
      <PartMesh part={kit.get("Proto_Board")} roles={roles} />
      <PartMesh part={kit.get("Proto_Felt")} roles={roles} shadows={false} />
      <group position={[PITCH.len / 2, TOP, 0]}>
        <PartMesh part={goal} roles={roles} />
      </group>
      <group position={[-PITCH.len / 2, TOP, 0]} rotation-y={Math.PI}>
        <PartMesh part={goal} roles={roles} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- the cards */

const COLS = [COLUMN.away, COLUMN.home] as const;
const SLOTS = COLS[0].count + COLS[1].count + GAP_COUNTS[0];
const JIT = Array.from({ length: SLOTS }, (_, i) => jitter(i + 1));

/** How long a dealt card falls, and how long a removed one takes to leave (story time). */
const FALL = 0.045;
const LEAVE = 0.07;

/** Column card: card 0 is set down by hand in the question step; the rest are dealt onto it. */
function columnPose(c: 0 | 1, k: number, t: number, m: THREE.Matrix4) {
  const col = COLS[c];
  if (k >= col.count) return false;
  const land = columnLand(k);
  const first = k === 0;
  const dur = first ? W.firstCards.to - W.firstCards.from : FALL;
  const s = (t - (land - dur)) / dur;
  if (s <= 0) return false;
  const j = JIT[c === 0 ? k : COLS[0].count + k];
  // Squared up by hand, but never perfectly: up to 0.7 mm and half a degree out.
  const x = col.x + j.x * 0.14;
  const z = col.z + j.z * 0.14;
  const yaw = j.r * 0.018;
  const y = TOP + k * CARD.t;
  if (s >= 1) {
    compose(m, x, y, z, yaw);
    return true;
  }
  if (first) {
    // Set down by hand: comes in from above and in front, turning flat as it lands.
    const k2 = settle(s, 0, 1);
    compose(m, x - (1 - k2) * 3 * Math.sign(col.x), y + (1 - k2) * 14, z + (1 - k2) * 6, yaw + (1 - k2) * 0.9 * Math.sign(col.x), (1 - k2) * 0.5);
    return true;
  }
  // Dealt: falls (accelerating), tilted a little, and lands flat.
  const f = 1 - s * s;
  compose(m, x, y + f * 6, z + f * 1.2, yaw + f * 0.35, f * 0.22);
  return true;
}

/** Gap card: dealt onto the centre spot, then taken away again from the top as more is held equal. */
function gapPose(jx: number, t: number, m: THREE.Matrix4) {
  const land = gapLand(jx);
  const s = (t - (land - FALL)) / FALL;
  if (s <= 0) return false;
  const j = JIT[COLS[0].count + COLS[1].count + jx];
  const x = GAP.x + j.x * 0.14;
  const z = GAP.z + j.z * 0.14;
  const yaw = j.r * 0.018;
  const y = TOP + jx * CARD.t;
  const leave = gapLeave(jx);
  const out = (t - leave) / LEAVE;
  if (out >= 1) return false;
  if (out > 0) {
    // Picked up flat off the top, then carried up and back out of the picture (kept face up: a card seen edge-on
    // reads as a dark sliver).
    const lift = settle(out, 0, 0.3);
    const away = Math.max(0, (out - 0.3) / 0.7) ** 2;
    compose(m, x, y + lift * 2.4 + away * 26, z - away * 14, yaw + away * 0.5, -away * 0.12);
    return true;
  }
  if (s >= 1) {
    compose(m, x, y, z, yaw);
    return true;
  }
  const f = 1 - s * s;
  compose(m, x, y + f * 5, z + f * 1.2, yaw - f * 0.4, f * 0.25);
  return true;
}

/** Every yellow card: the away column, the home column, then the gap's stack, as one set of instances. */
export function Cards({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const pose = useMemo(
    () => (i: number, t: number, m: THREE.Matrix4) => {
      if (i < COLS[0].count) return columnPose(0, i, t, m);
      if (i < COLS[0].count + COLS[1].count) return columnPose(1, i - COLS[0].count, t, m);
      return gapPose(i - COLS[0].count - COLS[1].count, t, m);
    },
    [],
  );
  return <Instanced part={kit.get("Proto_Card")} roles={roles} count={SLOTS} clock={clock} pose={pose} />;
}

/* ---------------------------------------------------------------- the ledger */

const BUNDLE_T = SHEET.t * SHEET.per;
const BJIT = Array.from({ length: BUNDLES }, (_, i) => jitter(500 + i));

/** A bundle of 20 match sheets: one API request. Falls onto the stack. */
function bundlePose(b: number, t: number, m: THREE.Matrix4) {
  const land = bundleLand(b);
  const dur = 0.05;
  const s = (t - (land - dur)) / dur;
  if (s <= 0) return false;
  const j = BJIT[b];
  const x = LEDGER.x + j.x * 0.3;
  const z = LEDGER.z + j.z * 0.3;
  const yaw = j.r * 0.035;
  const y = SHEET.t + b * BUNDLE_T;
  if (s >= 1) {
    compose(m, x, y, z, yaw);
    return true;
  }
  const f = 1 - s * s;
  compose(m, x + f * 1.5, y + f * 7, z + f * 2, yaw + f * 0.3, f * 0.12);
  return true;
}

function placeLeaf(g: THREE.Object3D, t: number) {
  const s = span(t, W.leaf.from, W.leaf.to);
  g.visible = s > 0;
  // Paper settles: it drifts a little side to side on the way down.
  const k = settle(s, 0, 1);
  g.position.set(LEDGER.x + Math.sin(s * Math.PI * 2) * 0.8 * (1 - s), (1 - k) * 9, LEDGER.z + (1 - k) * 2);
  g.rotation.set((1 - k) * 0.25, (1 - k) * 0.4, 0);
}

/** 380 matches: the fixture list, then 19 bundles of 20 match sheets, one per API request. */
export function Ledger({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const leaf = useRef<THREE.Group>(null);
  const pose = useMemo(() => bundlePose, []);
  useFrame(() => {
    if (leaf.current) placeLeaf(leaf.current, clock.shown);
  });
  return (
    <group>
      <group ref={leaf} visible={false}>
        <PartMesh part={kit.get("Proto_Leaf")} roles={roles} />
      </group>
      <Instanced part={kit.get("Proto_Bundle")} roles={roles} count={BUNDLES} clock={clock} pose={pose} />
    </group>
  );
}

/* ---------------------------------------------------------------- the rule, the pin and the bracket */

/** Where the jaws' index faces stand at story time t: closed around the estimate, then open to the interval. */
export function jawValues(t: number) {
  const k = settle(t, W.jawsOpen.from, W.jawsOpen.to);
  const lo = R.estimate - 0.02 + (R.lo - (R.estimate - 0.02)) * k;
  const hi = R.estimate + 0.02 + (R.hi - (R.estimate + 0.02)) * k;
  return { lo, hi };
}

/** How high the bracket is above the rule (it drops on before it opens). */
export function jawLift(t: number) {
  const k = settle(t, W.jawsDown.from, W.jawsDown.to);
  return (1 - k) * 9;
}

/** The pin's height above its rest: dropped in with a small bounce. */
export function pinLift(t: number) {
  const s = span(t, W.pin.from, W.pin.to);
  const fall = 1 - s;
  const bounce = Math.sin(span(t, W.pin.to, W.pin.to + 0.06) * Math.PI) * 0.45 * (s >= 1 ? 1 : 0);
  return 20 * fall * fall + bounce;
}

const PIN_REST = -0.35; // pushed into the mat

type Rig<T> = Record<"jawL" | "jawR" | "below" | "above" | "pin", T | null>;

/** One stretch of the bar behind the rule, from x0 to x1. */
function stretch(bar: THREE.Object3D | null, x0: number, x1: number, lift: number, on: boolean) {
  if (!bar) return;
  bar.visible = on && x1 - x0 > 0.02;
  bar.position.set((x0 + x1) / 2, lift, BRIDGE_Z);
  bar.scale.set(Math.max(0.02, x1 - x0), 1, 1);
}

function placeRig(h: Rig<THREE.Object3D>, t: number) {
  const { lo, hi } = jawValues(t);
  const lift = jawLift(t);
  const on = t >= W.jawsDown.from;
  const xL = axisX(lo);
  const xR = axisX(hi);
  if (h.jawL) {
    h.jawL.visible = on;
    h.jawL.position.set(xL - JAW.x / 2, lift, RULE.z);
  }
  if (h.jawR) {
    h.jawR.visible = on;
    h.jawR.position.set(xR + JAW.x / 2, lift, RULE.z);
  }
  // The bar changes color at zero, so the part past it shows as the bracket opens.
  const zero = Math.min(axisX(0), xR + 0.3);
  stretch(h.below, xL - 0.3, zero, lift, on);
  stretch(h.above, zero, xR + 0.3, lift, on);
  if (h.pin) {
    h.pin.visible = t >= W.pin.from - 0.005;
    h.pin.position.set(PIN.x, PIN_REST + pinLift(t), PIN.z);
  }
}

/** The steel rule lies in front of the board from the start; the pin and the bracket arrive in the interval step. */
export function RuleSet({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const handles = useRef<Rig<THREE.Group>>({ jawL: null, jawR: null, below: null, above: null, pin: null });
  const yellow = useMemo(() => ({ ...roles, Anodised: roles.CardFace }), [roles]);
  const { scene: pinScene } = useGLTF(PIN_GLB, false, true);
  const pin = useMemo(() => {
    const c = pinScene.clone(true);
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
        o.material = role === "Metal" ? roles.PinNeedle : roles.PinHead;
        o.castShadow = true;
      }
    });
    return c;
  }, [pinScene, roles]);
  useFrame(() => placeRig(handles.current, clock.shown));
  const jaw = kit.get("Proto_Jaw");
  return (
    <group>
      <group position={[0, 0, RULE.z]}>
        <PartMesh part={kit.get("Proto_Rule")} roles={roles} />
      </group>
      <group
        ref={(g) => {
          handles.current.pin = g;
        }}
        visible={false}
      >
        <primitive object={pin} />
      </group>
      <group
        ref={(g) => {
          handles.current.jawL = g;
        }}
        visible={false}
      >
        <PartMesh part={jaw} roles={roles} />
      </group>
      <group
        ref={(g) => {
          handles.current.jawR = g;
        }}
        visible={false}
      >
        <PartMesh part={jaw} roles={roles} />
      </group>
      <group
        ref={(g) => {
          handles.current.below = g;
        }}
        visible={false}
      >
        <PartMesh part={kit.get("Proto_Bridge")} roles={yellow} />
      </group>
      <group
        ref={(g) => {
          handles.current.above = g;
        }}
        visible={false}
      >
        <PartMesh part={kit.get("Proto_Bridge")} roles={roles} />
      </group>
    </group>
  );
}

useGLTF.preload(KIT, false, true);
useGLTF.preload(PIN_GLB, false, true);

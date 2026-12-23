"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { DESK_COLORS, metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { floatCopy } from "@/components/v5/kit/gltf";
import { settle, span, type StoryClock } from "@/components/v5/story/clock";
import { TSHIRT, demandAt, profitAt, revenueAt } from "@/lib/v5/tshirt";
import {
  LENGTHS,
  PRICE_MAX,
  PROFIT_FROM,
  RULE,
  SHEET_Z,
  SHIRT,
  SLAT,
  SLATS,
  SLAT_COUNT,
  WIRE,
  X0,
  Y0,
  demandY,
  moneyY,
  px,
} from "./layout";
import { paintBoard, paintRule, paintSticker, paintTag, type Fonts } from "./paint";
import { FALL, W, costTaken, cursorPrice, demandDrawn, revenueDrawn, sheetOn, stripLand } from "./steps";

export const KIT = "/v5/models/tshirt-kit.glb";

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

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
      while (proto && !/^Proto_[A-Za-z0-9]+$/.test(proto.name)) proto = proto.parent;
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

/** Black cotton jersey: rough, with the soft sheen that makes cloth read as cloth at a glancing angle. */
function cotton(color: string) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.9,
    sheen: 1,
    sheenColor: new THREE.Color("#8d8d96"),
    sheenRoughness: 0.42,
  });
}

/**
 * The model's materials, by the kit's role names, and the ones the site adds (the wires, the sheet, the cost band).
 * Printed surfaces start on a stand-in; paintPrints() draws the real prints a task at a time.
 */
export function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => {
    const yellow = DESK_COLORS.yellow;
    return {
      Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.74 }),
      PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
      BoardPrint: withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f4f2ec"), gl), roughness: 0.88 }), 49.6, 44.3, 0.2),
      BoardBack: new THREE.MeshStandardMaterial({ color: "#efede6", roughness: 0.9 }),
      FoamEdge: new THREE.MeshStandardMaterial({ color: "#e8e6e0", roughness: 0.95 }),
      // Satin stainless with the scale printed on it; low enough metalness that the print reads (v4's gauge face).
      RulePrint: new THREE.MeshPhysicalMaterial({
        map: glTFPrint(blank("#cfd3d6"), gl),
        metalness: 0.32,
        roughness: 0.4,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      }),
      // Brushed steel: a mirror finish on an upright part mirrors the dark half of the studio and reads black.
      Steel: new THREE.MeshPhysicalMaterial({ color: "#c4c8cd", metalness: 0.55, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
      Anodised: new THREE.MeshPhysicalMaterial({ color: "#41464f", metalness: 0.6, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
      Knurl: metal("#c3c6ca", 0.4),
      Acrylic: new THREE.MeshPhysicalMaterial({
        color: "#eef4f7",
        roughness: 0.06,
        clearcoat: 1,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      Hairline: new THREE.MeshStandardMaterial({ color: DESK_COLORS.red, roughness: 0.5 }),
      RodYellow: plastic(yellow),
      BirchA: new THREE.MeshStandardMaterial({ color: "#ebd7ae", roughness: 0.72 }),
      BirchB: new THREE.MeshStandardMaterial({ color: "#dcc294", roughness: 0.74 }),
      BirchTab: new THREE.MeshStandardMaterial({ color: "#c4a06a", roughness: 0.74 }),
      Fabric: cotton("#28282b"),
      Rib: cotton("#303034"),
      TagPrint: withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f3efe5"), gl), roughness: 0.82 }), 4.4, 7.2, 0.3),
      TagEdge: new THREE.MeshStandardMaterial({ color: "#e6e0d2", roughness: 0.85 }),
      Cord: new THREE.MeshStandardMaterial({ color: "#161617", roughness: 0.7 }),
      StickerPrint: new THREE.MeshPhysicalMaterial({ map: glTFPrint(blank("#ffd21f"), gl), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
      StickerEdge: new THREE.MeshStandardMaterial({ color: "#f2c200", roughness: 0.42 }),
      CrimpYellow: new THREE.MeshPhysicalMaterial({ color: "#ffcf00", metalness: 0.45, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
      // The site's own parts: blued-steel wire for demand and revenue, red enamel for profit, the answer.
      DemandWire: new THREE.MeshPhysicalMaterial({ color: "#2b2d31", metalness: 0.7, roughness: 0.34, clearcoat: 0.3 }),
      RevenueWire: new THREE.MeshPhysicalMaterial({ color: "#2f333a", metalness: 0.65, roughness: 0.32, clearcoat: 0.35 }),
      ProfitWire: new THREE.MeshPhysicalMaterial({ color: "#d4241b", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
      Sheet: new THREE.MeshPhysicalMaterial({
        color: "#ffd21f",
        roughness: 0.3,
        clearcoat: 0.6,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      SheetEdge: plastic(yellow),
      Cost: new THREE.MeshStandardMaterial({
        color: "#7d828a",
        roughness: 0.6,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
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
 * Swaps a print in for its stand-in. The stand-in may already be on the GPU (the story's warm-up uploads textures as
 * soon as the world mounts), and three.js gives a texture fixed-size storage on its first upload: drop that first, so
 * the print gets storage of its own size.
 */
function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/** Paints the board's face, the rule, the tag and the sticker into their materials, one print per task. */
export async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean, rest: () => Promise<void>) {
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    [roles.BoardPrint.map, () => paintBoard(fonts, narrow ? 15 : 24)],
    [roles.RulePrint.map, () => paintRule(fonts, narrow ? 28 : 44)],
    [roles.TagPrint.map, () => paintTag(fonts, narrow ? 60 : 90)],
    [roles.StickerPrint.map, () => paintSticker(fonts, narrow ? 70 : 110)],
  ];
  for (const [tex, paint] of jobs) {
    await rest();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

const mat = (roles: Roles, role: string) => (roles as Record<string, THREE.Material>)[role] ?? roles.Steel;

function PartMesh({ part, roles, shadows = true, role }: { part: Part | undefined; roles: Roles; shadows?: boolean; role?: string }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={mat(roles, role ?? prim.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- shared pose helpers */

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const pos = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

function compose(m: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  m.compose(pos.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), one);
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
  role,
  count,
  clock,
  pose,
}: {
  part: Part | undefined;
  roles: Roles;
  role?: string;
  count: number;
  clock: StoryClock;
  pose: (i: number, t: number, m: THREE.Matrix4) => boolean;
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
  if (!part || count === 0) return null;
  return (
    <>
      {part.map((prim, k) => (
        <instancedMesh
          key={k}
          ref={(el) => {
            meshes.current[k] = el;
          }}
          args={[prim.geometry, mat(roles, role ?? prim.role), count]}
          castShadow
          receiveShadow
          visible={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the stand: base, board, rule, frame */

export function Stand({ kit, roles }: { kit: Kit; roles: Roles }) {
  return (
    <group>
      <PartMesh part={kit.get("Proto_Base")} roles={roles} />
      <PartMesh part={kit.get("Proto_Board")} roles={roles} />
      <PartMesh part={kit.get("Proto_Rule")} roles={roles} shadows={false} />
      <PartMesh part={kit.get("Proto_Frame")} roles={roles} />
    </group>
  );
}

/* ---------------------------------------------------------------- the fifty answers */

/** Each strip's own small, fixed misalignment (laser-cut strips stack well, never perfectly). */
const JIT = Array.from({ length: SLAT_COUNT }, (_, i) => {
  let s = (i + 1) * 9781;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  return { x: r() * 0.06, z: r() * 0.08, yaw: r() * 0.004, tilt: r(), side: r() };
});

/*
 * One answer group: every strip cut to the same price, so one step of the stair. Once a group's last strip is down it
 * is drawn as one block with the strips' joints in a texture: fifty bevelled strips a few pixels tall alias into grey
 * noise at rest (on a phone each is under two pixels), and a mipmapped texture does not.
 */
const GROUPS = (() => {
  const out: { price: number; k0: number; k1: number }[] = [];
  for (const s of SLATS) {
    const last = out[out.length - 1];
    if (last && last.price === s.price) last.k1 = s.k;
    else out.push({ price: s.price, k0: s.k, k1: s.k });
  }
  return out;
})();
const GROUP_OF = SLATS.map((s) => GROUPS.findIndex((g) => s.k >= g.k0 && s.k <= g.k1));
/** When group g's last strip has landed: from then on it is a block. */
const settledAt = (g: number) => stripLand(GROUPS[g].k1);

/** Strip k of the stack: falls onto the stack, a little turned, and lands square. False once its group is a block. */
function stripPose(k: number, t: number, m: THREE.Matrix4) {
  const land = stripLand(k);
  const s = (t - (land - FALL)) / FALL;
  if (s <= 0 || t >= settledAt(GROUP_OF[k])) return false;
  const j = JIT[k];
  const x = px(0);
  const y = Y0 + k * SLAT.t;
  if (s >= 1) {
    compose(m, x, y, SLAT.z);
    return true;
  }
  // Dropped by hand from above the stack: falls (accelerating), its far end a little high, and lands square.
  const f = 1 - s * s;
  compose(m, x + f * j.side * 1.2, y + f * 9, SLAT.z + f * 2.4, f * 0.08 * j.tilt, f * 0.05 * j.side, f * 0.06);
  return true;
}

const BY_LENGTH = LENGTHS.map((L) => SLATS.filter((s) => s.price === L).map((s) => s.k));
/** Alternate groups take the darker birch, so each answer's step reads as one band. */
const TONE = (L: number) => ((L / 5) % 2 === 0 ? "BirchA" : "BirchB");

/** The joints texture repeats every four strips (each a shade apart, as cut strips are) and every 6 cm along. */
const JOINT_V = SLAT.t * 4;
const JOINT_U = 6;

/** The strips' joints: a fine groove at each strip's edge, a faint grain along its length. Greyscale, tinted by the material. */
function paintJoints() {
  const W = 96;
  const H = 128;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = pen(c);
  const per = H / 4;
  const shades = [246, 236, 250, 240];
  let s = 41;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 4; i++) {
    const v = shades[i];
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(0, i * per, W, per);
    for (let n = 0; n < 26; n++) {
      g.fillStyle = `rgba(90,70,40,${0.03 + r() * 0.05})`;
      g.fillRect(r() * W, i * per + 3 + r() * (per - 6), 8 + r() * 30, 1);
    }
    // The groove between this strip and the next: a dark line with a softer shoulder either side.
    g.fillStyle = "rgba(70,52,28,0.55)";
    g.fillRect(0, i * per, W, 1.5);
    g.fillStyle = "rgba(70,52,28,0.18)";
    g.fillRect(0, i * per + 1.5, W, 1.5);
    g.fillRect(0, (i + 1) * per - 1.5, W, 1.5);
  }
  return c;
}

/** A block from x0 to x1 (world) and strips k0..k1, with UVs in centimetres so the joints land on the strips' edges. */
function blockGeometry(x0: number, x1: number, k0: number, k1: number) {
  const y0 = Y0 + k0 * SLAT.t;
  const y1 = Y0 + (k1 + 1) * SLAT.t - 0.004;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, SLAT.d);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, SLAT.z);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) - Y0) / JOINT_V;
    // The top face shows one strip's plain face: the middle of a band, clear of its joints.
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i) / JOINT_U, 0.375);
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i) / JOINT_U, v);
    else uv.setXY(i, p.getX(i) / JOINT_U, v);
  }
  return g;
}

function showBlocks(blocks: readonly (THREE.Object3D | null)[], t: number) {
  blocks.forEach((b, i) => {
    if (b) b.visible = t >= settledAt(i >> 1);
  });
}

export function Strips({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const tabPose = useMemo(() => (i: number, t: number, m: THREE.Matrix4) => stripPose(i, t, m), []);
  const poses = useMemo(() => BY_LENGTH.map((ks) => (i: number, t: number, m: THREE.Matrix4) => stripPose(ks[i], t, m)), []);
  const blocks = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => {
    const joints = printTexture(paintJoints(), gl);
    joints.wrapS = joints.wrapT = THREE.RepeatWrapping;
    const tint = (m: THREE.MeshStandardMaterial) => new THREE.MeshStandardMaterial({ color: m.color, roughness: m.roughness, map: joints });
    const mats = { BirchA: tint(roles.BirchA), BirchB: tint(roles.BirchB), BirchTab: tint(roles.BirchTab) };
    // Per group: its tabs, then its strips (a $0 group is tabs alone).
    const list = GROUPS.flatMap((grp) => [
      { geometry: blockGeometry(px(0) - SLAT.tab, px(0), grp.k0, grp.k1), material: mats.BirchTab },
      grp.price > 0 ? { geometry: blockGeometry(px(0), px(grp.price), grp.k0, grp.k1), material: mats[TONE(grp.price)] } : null,
    ]);
    return { joints, mats, list };
  }, [gl, roles]);
  useEffect(
    () => () => {
      for (const b of parts.list) b?.geometry.dispose();
      for (const m of Object.values(parts.mats)) m.dispose();
      parts.joints.dispose();
    },
    [parts],
  );
  useFrame(() => showBlocks(blocks.current, clock.shown));
  return (
    <group>
      <Instanced part={kit.get("Proto_Tab")} roles={roles} count={SLAT_COUNT} clock={clock} pose={tabPose} />
      {LENGTHS.map((L, li) => (
        <Instanced key={L} part={kit.get(`Proto_Strip${L}`)} roles={roles} role={TONE(L)} count={BY_LENGTH[li].length} clock={clock} pose={poses[li]} />
      ))}
      {parts.list.map((b, i) =>
        b ? (
          <mesh
            key={i}
            ref={(el) => {
              blocks.current[i] = el;
            }}
            geometry={b.geometry}
            material={b.material}
            castShadow
            receiveShadow
            visible={false}
          />
        ) : null,
      )}
    </group>
  );
}

/* ---------------------------------------------------------------- the wires */

type Pt = readonly [number, number];

/**
 * A round wire along a curve in the plane z = WIRE.z: one ring per point, the ring's frame the curve's normal in the
 * plane and the plane's normal (no twist). The index runs ring by ring, so a draw range reveals it from its start.
 */
function planarTube(points: readonly Pt[], r: number, radial = 8) {
  const n = points.length;
  const posA = new Float32Array(n * radial * 3);
  const nrmA = new Float32Array(n * radial * 3);
  const xs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y] = points[i];
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(n - 1, i + 1)];
    let tx = bx - ax;
    let ty = by - ay;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    // In-plane normal (-ty, tx), and the plane's normal (0, 0, 1).
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = -ty * c;
      const ny = tx * c;
      const nz = s;
      const o = (i * radial + k) * 3;
      posA[o] = x + nx * r;
      posA[o + 1] = y + ny * r;
      posA[o + 2] = WIRE.z + nz * r;
      nrmA[o] = nx;
      nrmA[o + 1] = ny;
      nrmA[o + 2] = nz;
    }
    xs[i] = x;
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < radial; k++) {
      const a = i * radial + k;
      const b = i * radial + ((k + 1) % radial);
      const c = (i + 1) * radial + k;
      const d = (i + 1) * radial + ((k + 1) % radial);
      // Counter-clockwise seen from outside: the ring turns from the in-plane normal toward +z, about the tangent.
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(posA, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrmA, 3));
  g.setIndex(idx);
  return { geometry: g, xs, perRing: radial * 6 };
}

const SAMPLES = 220;

function curve(f: (x: number) => number, a: number, b: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const x = a + ((b - a) * i) / SAMPLES;
    out.push([px(x), f(x)]);
  }
  return out;
}

/** The demand wire: a leg standing on the rule at $0, bent over into slide 17's D(x), which it follows to $40. */
function demandPoints(): Pt[] {
  const f = (x: number) => demandY(demandAt(x));
  const top = f(0);
  const foot = Y0 + RULE.t;
  const out: Pt[] = [];
  for (let i = 0; i < 12; i++) out.push([px(0), foot + ((top - 0.12 - foot) * i) / 11]);
  for (const p of curve(f, 0, PRICE_MAX)) out.push(p);
  return out;
}

/** How many index entries show the wire up to world x (rings at or left of it). */
function reveal(xs: Float32Array, perRing: number, x: number) {
  let lo = 0;
  let hi = xs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x + 1e-6) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1) * perRing;
}

function drawTo(mesh: THREE.Mesh | null, xs: Float32Array, perRing: number, k: number) {
  if (!mesh) return;
  const g = mesh.geometry;
  mesh.visible = k > 0;
  const count = k >= 1 ? g.index!.count : reveal(xs, perRing, px(k * PRICE_MAX));
  if (g.drawRange.count !== count) g.setDrawRange(0, count);
}

type Sink = { from: Float32Array; to: Float32Array; fromN: Float32Array; toN: Float32Array; rev: readonly number[]; k: number };

/** The profit wire sinks from revenue to profit: positions between the two, with the cost band filled between. */
function sinkWire(mesh: THREE.Mesh | null, band: THREE.Mesh | null, s: Sink, k: number) {
  if (!mesh || !band) return;
  mesh.visible = k > 0.001;
  band.visible = k > 0.001;
  if (!mesh.visible || s.k === k) return;
  s.k = k;
  const { from, to, fromN, toN, rev } = s;
  const p = mesh.geometry.attributes.position as THREE.BufferAttribute;
  const a = p.array as Float32Array;
  for (let i = 0; i < a.length; i++) a[i] = from[i] + (to[i] - from[i]) * k;
  p.needsUpdate = true;
  const nAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute;
  const nn = nAttr.array as Float32Array;
  for (let i = 0; i < nn.length; i++) nn[i] = fromN[i] + (toN[i] - fromN[i]) * k;
  nAttr.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
  // The band: top edge on revenue, bottom edge on the sinking wire.
  const bp = band.geometry.attributes.position as THREE.BufferAttribute;
  const b = bp.array as Float32Array;
  const n = rev.length / 2;
  for (let i = 0; i < n; i++) {
    const x = rev[i * 2];
    const yTop = rev[i * 2 + 1];
    const yBot = yTop + (profitBandY[i] - yTop) * k;
    b.set([x, yTop, WIRE.z - 0.02], i * 6);
    b.set([x, yBot, WIRE.z - 0.02], i * 6 + 3);
  }
  bp.needsUpdate = true;
  band.geometry.computeBoundingSphere();
}

const PROFIT_SAMPLES = curve((x) => moneyY(profitAt(x)), PROFIT_FROM, PRICE_MAX);
const REV_ON_PROFIT = curve((x) => moneyY(revenueAt(x)), PROFIT_FROM, PRICE_MAX);
const profitBandY = PROFIT_SAMPLES.map((p) => p[1]);

function bandGeometry(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  const normals = new Float32Array(n * 6);
  for (let i = 2; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  g.setIndex(idx);
  return g;
}

export function Wires({ roles, clock }: { roles: Roles; clock: StoryClock }) {
  const dem = useRef<THREE.Mesh>(null);
  const rev = useRef<THREE.Mesh>(null);
  const pro = useRef<THREE.Mesh>(null);
  const band = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const d = planarTube(demandPoints(), WIRE.r);
    const r = planarTube(curve((x) => moneyY(revenueAt(x)), 0, PRICE_MAX), WIRE.r);
    // The sinking wire: the same rings on revenue (from) and on profit (to), from where profit is $0 to $40.
    const from = planarTube(REV_ON_PROFIT, WIRE.r);
    const to = planarTube(PROFIT_SAMPLES, WIRE.r);
    const sink = from.geometry.clone();
    const state: Sink = {
      from: (from.geometry.attributes.position.array as Float32Array).slice(),
      to: (to.geometry.attributes.position.array as Float32Array).slice(),
      fromN: (from.geometry.attributes.normal.array as Float32Array).slice(),
      toN: (to.geometry.attributes.normal.array as Float32Array).slice(),
      rev: REV_ON_PROFIT.flatMap((p) => [p[0], p[1]]),
      k: -1,
    };
    from.geometry.dispose();
    to.geometry.dispose();
    return { d, r, sink, state, band: bandGeometry(REV_ON_PROFIT.length) };
  }, []);
  useEffect(
    () => () => {
      for (const g of [geo.d.geometry, geo.r.geometry, geo.sink, geo.band]) g.dispose();
    },
    [geo],
  );
  useFrame(() => {
    const t = clock.shown;
    drawTo(dem.current, geo.d.xs, geo.d.perRing, demandDrawn(t));
    drawTo(rev.current, geo.r.xs, geo.r.perRing, revenueDrawn(t));
    sinkWire(pro.current, band.current, geo.state, costTaken(t));
  });
  return (
    <group>
      <mesh ref={dem} geometry={geo.d.geometry} material={roles.DemandWire} castShadow visible={false} />
      <mesh ref={rev} geometry={geo.r.geometry} material={roles.RevenueWire} castShadow visible={false} />
      <mesh ref={pro} geometry={geo.sink} material={roles.ProfitWire} castShadow visible={false} />
      <mesh ref={band} geometry={geo.band} material={roles.Cost} visible={false} renderOrder={1} />
    </group>
  );
}

/* ---------------------------------------------------------------- standoffs and crimps */

/** The revenue wire's posts (they go in as the wire reaches them), then the profit wire's (once it has sunk). */
const REV_POSTS = [3, 12, 27, 37];
const PRO_POSTS = [13, 29, 37.5];
const POSTS = [...REV_POSTS.map((x) => ({ x, f: revenueAt, rev: true })), ...PRO_POSTS.map((x) => ({ x, f: profitAt, rev: false }))];

function slopeAngle(f: (x: number) => number, x: number) {
  const d = (moneyY(f(x + 0.05)) - moneyY(f(x - 0.05))) / 0.1;
  return Math.atan(d);
}

function postPose(i: number, t: number, m: THREE.Matrix4) {
  const p = POSTS[i];
  let k: number;
  if (p.rev) {
    const reach = W.revenueSweep.from + ((W.revenueSweep.to - W.revenueSweep.from) * p.x) / PRICE_MAX;
    k = settle(t, reach - 0.03, reach + 0.03);
  } else {
    k = settle(t, W.cost.to, W.cost.to + 0.08);
  }
  if (k <= 0.001) return false;
  // The post slides out of the board to the wire; its eye turns with the wire's slope.
  const y = moneyY(p.f(p.x));
  m.compose(pos.set(px(p.x), y, BOARD_FACE), q.setFromEuler(e.set(0, 0, slopeAngle(p.f, p.x))), grow.set(1, 1, Math.max(0.001, k)));
  return true;
}

const BOARD_FACE = -7.4;
const grow = new THREE.Vector3();

const CRIMPS = [
  { x: TSHIRT.revenuePrice, f: revenueAt, w: W.revenueCrimp },
  { x: TSHIRT.profitPrice, f: profitAt, w: W.profitCrimp },
];

function crimpPose(i: number, t: number, m: THREE.Matrix4) {
  const c = CRIMPS[i];
  const s = span(t, c.w.from, c.w.to);
  if (s <= 0) return false;
  // Slid down the board's face onto the wire's peak, with a small press as it bites.
  const k = settle(s, 0, 1);
  const press = Math.sin(span(s, 0.7, 1) * Math.PI) * 0.06;
  compose(m, px(c.x), moneyY(c.f(c.x)) + (1 - k) * 4 - press, WIRE.z + (1 - k) * 1.5);
  return true;
}

export function Posts({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const post = useMemo(() => (i: number, t: number, m: THREE.Matrix4) => postPose(i, t, m), []);
  const crimp = useMemo(() => (i: number, t: number, m: THREE.Matrix4) => crimpPose(i, t, m), []);
  return (
    <group>
      <Instanced part={kit.get("Proto_Standoff")} roles={roles} count={POSTS.length} clock={clock} pose={post} />
      <Instanced part={kit.get("Proto_Crimp")} roles={roles} count={CRIMPS.length} clock={clock} pose={crimp} />
    </group>
  );
}

/* ---------------------------------------------------------------- the cursor and the revenue sheet */

function placeCursor(g: THREE.Object3D | null, t: number) {
  if (g) g.position.x = px(cursorPrice(t));
}

function placeSheet(sheet: THREE.Object3D | null, edge: THREE.Object3D | null, t: number) {
  if (!sheet || !edge) return;
  const on = sheetOn(t);
  const p = cursorPrice(t);
  sheet.visible = on && p > 0.02;
  edge.visible = sheet.visible;
  if (!sheet.visible) return;
  const h = demandY(demandAt(p)) - Y0;
  sheet.scale.set(p, Math.max(0.001, h), 1);
  edge.position.set(px(0) + p / 2, Y0 + h, SHEET_Z);
  edge.scale.set(p, 1, 1);
}

export function Cursor({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const cursor = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Mesh>(null);
  const edge = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1);
    plane.translate(0.5, 0.5, 0);
    const bar = new THREE.BoxGeometry(1, 0.12, 0.12);
    return { plane, bar };
  }, []);
  useEffect(
    () => () => {
      geo.plane.dispose();
      geo.bar.dispose();
    },
    [geo],
  );
  useFrame(() => {
    const t = clock.shown;
    placeCursor(cursor.current, t);
    placeSheet(sheet.current, edge.current, t);
  });
  return (
    <group>
      <group ref={cursor} position={[px(PRICE_MAX), 0, 0]}>
        <PartMesh part={kit.get("Proto_Cursor")} roles={roles} />
      </group>
      <mesh ref={sheet} geometry={geo.plane} material={roles.Sheet} position={[X0, Y0, SHEET_Z]} visible={false} renderOrder={2} />
      <mesh ref={edge} geometry={geo.bar} material={roles.SheetEdge} visible={false} />
    </group>
  );
}

/* ---------------------------------------------------------------- the shirt, its tag, the sticker */

function placeSticker(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  const s = span(t, W.sticker.from, W.sticker.to);
  g.visible = s > 0;
  if (!g.visible) return;
  // Pressed on by a thumb: comes down turned a little, lands, and is smoothed flat.
  const k = settle(s, 0, 0.75);
  const press = Math.sin(span(s, 0.7, 1) * Math.PI) * 0.05;
  g.position.y = (1 - k) * 7 - press;
  g.position.z = (1 - k) * 2.5;
  g.rotation.set((1 - k) * 0.5, 0, (1 - k) * -0.35);
}

export function Shirt({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const sticker = useRef<THREE.Group>(null);
  const part = kit.get("Proto_Sticker");
  // The sticker turns about its own centre: a pivot there, the print offset back.
  const centre = useMemo(() => {
    const box = new THREE.Box3();
    for (const p of part ?? []) {
      p.geometry.computeBoundingBox();
      box.union(p.geometry.boundingBox!);
    }
    return box.getCenter(new THREE.Vector3());
  }, [part]);
  useFrame(() => placeSticker(sticker.current, clock.shown));
  return (
    <group position={[SHIRT.x, 0, SHIRT.z]} rotation-y={SHIRT.yaw}>
      <PartMesh part={kit.get("Proto_Shirt")} roles={roles} />
      <PartMesh part={kit.get("Proto_Tag")} roles={roles} />
      <group position={centre.toArray()}>
        <group ref={sticker} visible={false}>
          <group position={centre.clone().negate().toArray()}>
            <PartMesh part={part} roles={roles} />
          </group>
        </group>
      </group>
    </group>
  );
}

useGLTF.preload(KIT, false, true);

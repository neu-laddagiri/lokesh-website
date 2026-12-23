"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { floatCopy } from "@/components/v5/kit/gltf";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import {
  ARM,
  B_Y,
  CRATES,
  CRATE_FROM,
  DIVIDER,
  MATCHED,
  MAT_TOP,
  PAIR,
  RAISE,
  RECORD,
  RECORD_OUT,
  SINGLE,
  SINGLE_AT,
  SLEEVE,
  SLEEVES,
  SPINDLE,
  TOGGLE,
  UPGRADE,
  lensOutline,
  sleeveZ,
} from "./layout";
import {
  A_TRACKS,
  BLEND_TRACKS,
  B_TRACKS,
  SINGLE_TRACKS,
  TALK_TRACKS,
  paintDivider,
  paintGrooves,
  paintLabel,
  paintTogglePlate,
  type Fonts,
} from "./paint";
import { W, armPose, cratesIn, platterAngle, recordOut, sleeveRise, togglePitch, upgradeRise, upgradeTint } from "./steps";

export const KIT = "/v5/models/spotifymatch-kit.glb";

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

/**
 * Tangents that run round the record (records are built about their own centre). Without them three takes the tangent
 * frame from each facet's UVs, and the drawn-out highlight on the grooves shows the facets as spokes.
 */
function circleTangents(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const t = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z) || 1;
    t[i * 4] = -z / r;
    t[i * 4 + 1] = 0;
    t[i * 4 + 2] = x / r;
    t[i * 4 + 3] = 1;
  }
  g.setAttribute("tangent", new THREE.BufferAttribute(t, 4));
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
      while (proto && !/^Proto_[A-Za-z0-9]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      if (role === "Vinyl") circleTangents(g);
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

/** A record's grooves as a roughness map, clamped at both ends so a shifted map leaves the rest smooth. */
function grooveMap(tracks: readonly number[], seed: number) {
  const t = new THREE.CanvasTexture(paintGrooves(tracks, seed));
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/**
 * Pressed vinyl: glossy, its grooves in the roughness map, so the smooth gaps between tracks catch the light as rings.
 * By day the highlight is drawn out across the grooves (anisotropy), as on a real record; at night it is not: under the
 * desk lamp, which hangs close overhead, the drawn-out highlight washed the whole disc silver. See setVinylSheen.
 */
function vinyl(color: string, map: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 1,
    roughnessMap: map,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    anisotropy: 0.55,
    anisotropyRotation: Math.PI / 2,
  });
}

/** The vinyl's finish for the theme (three recompiles a material when its anisotropy crosses zero). */
export function setVinylSheen(roles: Roles, dark: boolean) {
  for (const m of Object.values(roles.vinyls)) {
    m.anisotropy = dark ? 0 : 0.55;
    m.roughness = dark ? 1.3 : 1;
  }
}

export const RECORDS = ["talk", "a", "b", "single", "blend", "match"] as const;
export type RecordId = (typeof RECORDS)[number];
const TRACKS: Record<RecordId, readonly number[]> = {
  talk: TALK_TRACKS,
  a: A_TRACKS,
  b: B_TRACKS,
  single: SINGLE_TRACKS,
  blend: BLEND_TRACKS,
  match: BLEND_TRACKS,
};
const BLACK = "#141416";
/** The site's yellow, pressed: the Blend and the Match records are yellow vinyl. */
const YELLOW_VINYL = "#f7c600";
const vinylColor = (id: RecordId) => (id === "blend" || id === "match" ? YELLOW_VINYL : BLACK);

/**
 * The model's materials, by the kit's role names, and the ones the site adds: a vinyl and a label for each record, a
 * print for each divider, the lens. Printed surfaces start on a stand-in; paintPrints() draws the real prints.
 */
export function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => {
    const vinyls = Object.fromEntries(RECORDS.map((id, i) => [id, vinyl(vinylColor(id), grooveMap(TRACKS[id], 17 + i * 13))])) as Record<
      RecordId,
      THREE.MeshPhysicalMaterial
    >;
    const edges = {
      black: new THREE.MeshPhysicalMaterial({ color: BLACK, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
      yellow: new THREE.MeshPhysicalMaterial({ color: YELLOW_VINYL, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    };
    const labels = Object.fromEntries(
      RECORDS.map((id) => [id, withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank(id === "single" ? "#ffd21f" : "#f4f1e8"), gl), roughness: 0.8 }), 10, 10, 0.25)]),
    ) as Record<RecordId, THREE.MeshStandardMaterial>;
    return {
      Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.72 }),
      PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
      PlyEdge: new THREE.MeshStandardMaterial({ color: "#d9bf8f", roughness: 0.8 }),
      Anodised: new THREE.MeshPhysicalMaterial({ color: "#33373e", metalness: 0.6, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.22 }),
      Rubber: new THREE.MeshStandardMaterial({ color: "#1d1e21", roughness: 0.92 }),
      // Satin aluminium: a mirror finish on the platter's rim mirrors the dark half of the studio and reads black.
      Alu: new THREE.MeshPhysicalMaterial({ color: "#cdd0d4", metalness: 0.62, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
      Felt: new THREE.MeshStandardMaterial({ color: "#3a3c42", roughness: 0.96 }),
      Steel: new THREE.MeshPhysicalMaterial({ color: "#c4c8cd", metalness: 0.55, roughness: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
      Cartridge: new THREE.MeshStandardMaterial({ color: "#1b1c1f", roughness: 0.45 }),
      Accent: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
      TogglePrint: new THREE.MeshPhysicalMaterial({ map: glTFPrint(blank("#cfd3d6"), gl), metalness: 0.32, roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
      LabelBack: new THREE.MeshStandardMaterial({ color: "#ebe6da", roughness: 0.82 }),
      Sleeve: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.84 }),
      DividerPremium: withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f6f4ee"), gl), roughness: 0.84 }), 32, 35.4, 0.25),
      DividerFree: withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f6f4ee"), gl), roughness: 0.84 }), 32, 35.4, 0.25),
      DividerBack: new THREE.MeshStandardMaterial({ color: "#efece4", roughness: 0.86 }),
      DividerEdge: new THREE.MeshStandardMaterial({ color: "#e2ded3", roughness: 0.9 }),
      // Cut yellow acrylic, laid where the two records overlap: their grooves show through it.
      Lens: new THREE.MeshPhysicalMaterial({
        color: "#ffd21f",
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
      vinyls,
      edges,
      labels,
    };
  }, [gl]);
  // Disposed a tick after unmount, and not at all if the same set mounts again at once (React's development double
  // mount): the scene compiles these materials off the main thread, and a disposed one would break that.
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

function allMaterials(roles: Roles): THREE.Material[] {
  const out: THREE.Material[] = [];
  for (const [k, v] of Object.entries(roles)) {
    if (k === "vinyls" || k === "edges" || k === "labels") out.push(...Object.values(v as Record<string, THREE.Material>));
    else out.push(v as THREE.Material);
  }
  return out;
}

function disposeRoles(roles: Roles) {
  for (const m of allMaterials(roles)) {
    const s = m as THREE.MeshStandardMaterial;
    s.map?.dispose();
    s.roughnessMap?.dispose();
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

/** Paints every label, the dividers and the toggle's plate into their materials, one print per task. */
export async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean, rest: () => Promise<void>) {
  const ppl = narrow ? 44 : 72;
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    ...RECORDS.map((id) => [roles.labels[id].map, () => paintLabel(id, fonts, ppl)] as [THREE.Texture | null, () => HTMLCanvasElement]),
    [roles.DividerPremium.map, () => paintDivider("premium", fonts, narrow ? 12 : 18)],
    [roles.DividerFree.map, () => paintDivider("free", fonts, narrow ? 12 : 18)],
    [roles.TogglePrint.map, () => paintTogglePlate(fonts, narrow ? 70 : 110)],
  ];
  for (const [tex, paint] of jobs) {
    await rest();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

/** A role's material for a part; a record's vinyl, edge and label come from its own set. */
function mat(roles: Roles, role: string, record?: RecordId): THREE.Material {
  if (record) {
    if (role === "Vinyl") return roles.vinyls[record];
    if (role === "VinylEdge") return record === "blend" || record === "match" ? roles.edges.yellow : roles.edges.black;
    if (role === "LabelPrint") return roles.labels[record];
    if (role === "LabelBack") return record === "single" ? roles.labels.single : roles.LabelBack;
  }
  return ((roles as unknown as Record<string, THREE.Material>)[role] as THREE.Material | undefined) ?? roles.Steel;
}

function PartMesh({ part, roles, record, shadows = true, override }: { part: Part | undefined; roles: Roles; record?: RecordId; shadows?: boolean; override?: Record<string, THREE.Material> }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={override?.[prim.role] ?? mat(roles, prim.role, record)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the turntable */

export function Deck({ kit, roles }: { kit: Kit; roles: Roles }) {
  return <PartMesh part={kit.get("Proto_Deck")} roles={roles} />;
}

function poseArm(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  const { yaw, pitch } = armPose(t);
  g.rotation.set(pitch, yaw, 0, "YXZ");
}

export function Arm({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => poseArm(ref.current, clock.shown));
  return (
    <group ref={ref} position={[ARM.x, ARM.y, ARM.z]}>
      <PartMesh part={kit.get("Proto_Arm")} roles={roles} />
    </group>
  );
}

function poseBat(g: THREE.Object3D | null, t: number) {
  if (g) g.rotation.x = togglePitch(t, TOGGLE.off, TOGGLE.on);
}

export function Toggle({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => poseBat(ref.current, clock.shown));
  return (
    <group ref={ref} position={[TOGGLE.x, TOGGLE.y, TOGGLE.z]} rotation-x={TOGGLE.off}>
      <PartMesh part={kit.get("Proto_Bat")} roles={roles} />
    </group>
  );
}

/* ---------------------------------------------------------------- the records on the platter */

/** The talk's label faces the camera at about the middle of the first step. */
const TALK_PHASE = -platterAngle(0.72);
const BLEND_PHASE = 0.9;

/** The lens's centre on the desk, and the height of its top: the Blend rises from there. */
const LENS = lensOutline();
const LENS_Y = B_Y + RECORD.t + 0.02;

function poseTalk(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  const k = settle(t, W.press.from, W.press.to);
  g.visible = t >= W.press.from;
  g.position.set(SPINDLE.x, MAT_TOP + (1 - k) * 26, SPINDLE.z);
  g.rotation.set(0, platterAngle(t) + TALK_PHASE, 0);
}

/** The Blend: out of the overlap (small, growing), over to the platter, down the spindle onto the talk, then turning. */
function poseBlend(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  g.visible = t >= W.blendRise.from;
  if (!g.visible) return;
  const top = MAT_TOP + RECORD.t;
  const landYaw = platterAngle(W.blendDrop.to) + BLEND_PHASE;
  const [lx, lz] = LENS.centre;
  if (t < W.blendFly.from) {
    const k = settle(t, W.blendRise.from, W.blendRise.to);
    g.position.set(lx, LENS_Y + k * 13, lz);
    g.scale.setScalar(0.3 + 0.7 * k);
    g.rotation.set(0, 0, 0);
  } else if (t < W.blendDrop.from) {
    const k = ease(t, W.blendFly.from, W.blendFly.to);
    g.position.set(lx + (SPINDLE.x - lx) * k, LENS_Y + 13 + (16 - 13 - LENS_Y) * k + Math.sin(k * Math.PI) * 4, lz + (SPINDLE.z - lz) * k);
    g.scale.setScalar(1);
    g.rotation.set(0, landYaw * k, 0);
  } else if (t < W.blendDrop.to) {
    const k = ease(t, W.blendDrop.from, W.blendDrop.to);
    g.position.set(SPINDLE.x, 16 + (top - 16) * k, SPINDLE.z);
    g.scale.setScalar(1);
    g.rotation.set(0, landYaw, 0);
  } else {
    g.position.set(SPINDLE.x, top, SPINDLE.z);
    g.scale.setScalar(1);
    g.rotation.set(0, platterAngle(t) + BLEND_PHASE, 0);
  }
}

/** The Blend's grooves are cut from the rim inward: the map is shifted so the inner part stays smooth lacquer. */
function cutGrooves(m: THREE.MeshPhysicalMaterial, t: number) {
  const k = span(t, W.grooves.from, W.grooves.to);
  const map = m.roughnessMap;
  if (!map) return;
  const o = -(1 - (0.04 + 0.96 * k));
  if (map.offset.y !== o) map.offset.set(0, o);
}

export function PlatterRecords({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const talk = useRef<THREE.Group>(null);
  const blend = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.shown;
    poseTalk(talk.current, t);
    poseBlend(blend.current, t);
    cutGrooves(roles.vinyls.blend, t);
  });
  const part = kit.get("Proto_Record");
  return (
    <>
      <group ref={talk} visible={false}>
        <PartMesh part={part} roles={roles} record="talk" />
      </group>
      <group ref={blend} visible={false}>
        <PartMesh part={part} roles={roles} record="blend" />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- two listeners, the overlap, a song */

function slide(g: THREE.Object3D | null, t: number, w: { from: number; to: number }, fromX: number, x: number, y: number, z: number, spin: number) {
  if (!g) return;
  g.visible = t >= w.from;
  const k = settle(t, w.from, w.to);
  g.position.set(fromX + (x - fromX) * k, y, z);
  g.rotation.set(0, spin * (1 - k), 0);
}

function poseLens(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  const k = settle(t, W.lens.from, W.lens.to);
  g.visible = k > 0.001;
  g.scale.setScalar(Math.max(0.001, k));
}

const SINGLE_YAW = 0.28;

/** The single: dropped onto A, then carried over to B and laid on it. */
function poseSingle(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  g.visible = t >= W.singleDrop.from;
  if (!g.visible) return;
  const onA = RECORD.t + 0.002;
  const onB = B_Y + RECORD.t + 0.002;
  if (t < W.singleFly.from) {
    const k = settle(t, W.singleDrop.from, W.singleDrop.to);
    g.position.set(PAIR.a.x, onA + (1 - k) * 18, PAIR.a.z);
    g.rotation.set(0, -0.6 * (1 - k), 0);
    return;
  }
  const k = ease(t, W.singleFly.from, W.singleFly.to);
  const lift = Math.sin(k * Math.PI) * 11;
  g.position.set(PAIR.a.x + (SINGLE_AT.x - PAIR.a.x) * k, onA + (onB - onA) * k + lift, PAIR.a.z + (SINGLE_AT.z - PAIR.a.z) * k);
  // Tipped toward where it is going while it flies, flat again as it lands.
  g.rotation.set(0.18 * Math.sin(k * Math.PI), SINGLE_YAW * k, -0.22 * Math.sin(k * Math.PI));
}

function lensGeometry() {
  const shape = new THREE.Shape();
  // Shape space (x, -z): the geometry is turned flat below, so shape y becomes the desk's -z.
  LENS.pts.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x - LENS.centre[0], -(z - LENS.centre[1])) : shape.lineTo(x - LENS.centre[0], -(z - LENS.centre[1]))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 1, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function Pair({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const a = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  const lens = useRef<THREE.Mesh>(null);
  const single = useRef<THREE.Group>(null);
  const geo = useMemo(() => lensGeometry(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const t = clock.shown;
    slide(a.current, t, W.slideA, -88, PAIR.a.x, 0, PAIR.a.z, 2.4);
    slide(b.current, t, W.slideB, 88, PAIR.b.x, B_Y, PAIR.b.z, -2.8);
    poseLens(lens.current, t);
    poseSingle(single.current, t);
  });
  const record = kit.get("Proto_Record");
  return (
    <>
      <group ref={a} visible={false}>
        <PartMesh part={record} roles={roles} record="a" />
      </group>
      <group ref={b} visible={false}>
        <PartMesh part={record} roles={roles} record="b" />
      </group>
      <mesh ref={lens} geometry={geo} material={roles.Lens} position={[LENS.centre[0], LENS_Y, LENS.centre[1]]} visible={false} renderOrder={2} />
      <group ref={single} visible={false}>
        <PartMesh part={kit.get("Proto_Single")} roles={roles} record="single" />
      </group>
    </>
  );
}

export const LENS_CENTRE = LENS.centre;
export const LENS_TOP = LENS_Y + 0.15;

/* ---------------------------------------------------------------- the crates */

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const pos = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);

/** Each sleeve's own small, fixed lean and offset: a full crate never stands perfectly square. */
const JIT = Array.from({ length: SLEEVES * 2 }, (_, i) => {
  let s = (i + 1) * 7919;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  return { x: r() * 0.5, lean: r() * 0.035, yaw: r() * 0.012, y: r() * 0.16, shade: r() };
});

const WHITE = new THREE.Color("#f4f2ec");
const KRAFT = new THREE.Color("#c4a982");

/** Where the crates stand at t: pushed in from behind their places. */
export const crateOffset = (t: number) => CRATE_FROM * (1 - cratesIn(t));

function sleevePose(i: number, t: number, m: THREE.Matrix4, color: THREE.Color) {
  const free = i >= SLEEVES;
  const k = free ? i - SLEEVES : i;
  const c = free ? CRATES.free : CRATES.premium;
  const j = JIT[i];
  const up = free ? (k === UPGRADE ? RAISE * upgradeRise(t) : 0) : RAISE * sleeveRise(k, t);
  m.compose(pos.set(c.x + j.x, SLEEVE.y0 + j.y * 0.2 + up, c.z + crateOffset(t) + sleeveZ(k)), q.setFromEuler(e.set(j.lean, j.yaw, 0)), one);
  if (free) {
    color.copy(KRAFT).offsetHSL(0, 0, j.shade * 0.05);
    if (k === UPGRADE) color.lerp(WHITE, upgradeTint(t));
  } else {
    color.copy(WHITE).offsetHSL(0, 0, j.shade * 0.035);
  }
}

/** Gives every sleeve its colour once, at mount: the material then compiles with instance colours from the start. */
function seedSleeves(im: THREE.InstancedMesh | null, t: number, m: THREE.Matrix4, color: THREE.Color) {
  if (!im) return;
  for (let i = 0; i < SLEEVES * 2; i++) {
    sleevePose(i, t, m, color);
    im.setMatrixAt(i, m);
    im.setColorAt(i, color);
  }
}

function writeSleeves(im: THREE.InstancedMesh | null, t: number, m: THREE.Matrix4, color: THREE.Color) {
  if (!im) return;
  im.visible = t >= W.crates.from;
  if (!im.visible) return;
  for (let i = 0; i < SLEEVES * 2; i++) {
    sleevePose(i, t, m, color);
    im.setMatrixAt(i, m);
    im.setColorAt(i, color);
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
}

function placeCrate(g: THREE.Object3D | null, t: number) {
  if (!g) return;
  g.visible = t >= W.crates.from;
  g.position.z = crateOffset(t);
}

/** A Match record standing in its sleeve, pushed up out of it. */
function poseMatchRecord(g: THREE.Object3D | null, i: number, t: number) {
  if (!g) return;
  const k = MATCHED[i];
  const out = recordOut(i, t);
  g.visible = out > 0.001;
  if (!g.visible) return;
  const j = JIT[k];
  const c = CRATES.premium;
  g.position.set(c.x + j.x, SLEEVE.y0 + RAISE * sleeveRise(k, t) + SLEEVE.h / 2 + RECORD_OUT * out, c.z + crateOffset(t) + sleeveZ(k));
  g.rotation.set(Math.PI / 2 + j.lean, j.yaw, 0, "YXZ");
}

export function Crates({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const sleeves = useRef<THREE.InstancedMesh>(null);
  const crates = useRef<THREE.Group>(null);
  const recs = useRef<(THREE.Group | null)[]>([]);
  const last = useRef(Number.NaN);
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), c: new THREE.Color() }), []);
  const sleeve = kit.get("Proto_Sleeve")?.[0];
  useLayoutEffect(() => seedSleeves(sleeves.current, clock.shown, scratch.m, scratch.c), [clock, scratch]);
  useFrame(() => {
    const t = clock.shown;
    placeCrate(crates.current, t);
    poseMatchRecord(recs.current[0], 0, t);
    poseMatchRecord(recs.current[1], 1, t);
    if (t === last.current) return;
    last.current = t;
    writeSleeves(sleeves.current, t, scratch.m, scratch.c);
  });
  const crate = kit.get("Proto_Crate");
  const divider = kit.get("Proto_Divider");
  const record = kit.get("Proto_Record");
  return (
    <>
      <group ref={crates} visible={false}>
        {(["premium", "free"] as const).map((id) => (
          <group key={id} position={[CRATES[id].x, 0, CRATES[id].z]}>
            <PartMesh part={crate} roles={roles} />
            <group position={[0, SLEEVE.y0, DIVIDER.z]}>
              <PartMesh part={divider} roles={roles} override={{ DividerPrint: id === "premium" ? roles.DividerPremium : roles.DividerFree }} />
            </group>
          </group>
        ))}
      </group>
      {sleeve ? (
        <instancedMesh ref={sleeves} args={[sleeve.geometry, roles.Sleeve, SLEEVES * 2]} castShadow receiveShadow visible={false} frustumCulled={false} />
      ) : null}
      {[0, 1].map((i) => (
        <group
          key={i}
          ref={(g) => {
            recs.current[i] = g;
          }}
          visible={false}
        >
          {/* The record turned on edge about its centre: built flat with its centre at the origin. */}
          <group position={[0, -RECORD.t / 2, 0]}>
            <PartMesh part={record} roles={roles} record="match" />
          </group>
        </group>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the single, for the scene's anchors */

export const SINGLE_REST = { x: SINGLE_AT.x, y: B_Y + RECORD.t + SINGLE.t, z: SINGLE_AT.z } as const;

useGLTF.preload(KIT, false, true);

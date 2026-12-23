import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { DESK_COLORS, metal, plastic, printTexture } from "@/components/v4/desk/kit/materials";
import type { StoryClock } from "@/components/v5/story/clock";
import { blank } from "./paint";

/*
 * What the Seoul and New York model's parts share: the kit's parts as loaded, the materials by role, and the helpers
 * that place parts and their instances.
 */

export type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

/* ---------------------------------------------------------------- materials by role */

export function card(color: string, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

/** The kit's roles. Parts drawn one by one and parts drawn as instances each get their own set (two programs). */
function kitRoles() {
  return {
    Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.74 }),
    PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
    Steel: new THREE.MeshPhysicalMaterial({ color: "#c9cdd1", metalness: 0.5, roughness: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.3 }),
    White: card("#f3f1eb", 0.78),
    Roof: new THREE.MeshStandardMaterial({ color: "#5a5e65", roughness: 0.66 }),
    Stone: card("#d6d1c6", 0.92),
    Court: card("#e9e3d4", 0.95),
    Timber: card("#aa8660", 0.72),
    Brown: card("#b08f77", 0.86),
    Tar: card("#8f8b85", 0.94),
    Trim: card("#efe9dd", 0.7),
    Glass: new THREE.MeshPhysicalMaterial({ color: "#3c444c", roughness: 0.16, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    Iron: new THREE.MeshStandardMaterial({ color: "#2a2c30", roughness: 0.5, metalness: 0.4 }),
  };
}
export type KitRoles = ReturnType<typeof kitRoles>;

export function makeRoles(gl: THREE.WebGLRenderer) {
  const print = (color: string) => printTexture(blank(color), gl);
  return {
    plain: kitRoles(),
    inst: kitRoles(),
    // The shadow pass's depth material for every instanced part.
    Depth: new THREE.MeshDepthMaterial(),
    Card: card("#f2f0ea", 0.9),
    Massing: card("#f6f5f1", 0.82),
    Paving: card("#d9d3c6", 0.94),
    Road: card("#b9b5ac", 0.95),
    Walk: card("#e7e3d9", 0.92),
    Visitor: plastic(DESK_COLORS.yellow),
    Resident: new THREE.MeshStandardMaterial({ color: "#3a3e45", roughness: 0.55 }),
    Sign: card("#fbfaf6", 0.8),
    Tag: plastic(DESK_COLORS.yellow),
    Cursor: plastic(DESK_COLORS.yellow),
    Pin: plastic(DESK_COLORS.yellow),
    Clear: new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false }),
    Index: new THREE.MeshBasicMaterial({ color: "#c8372d" }),
    Hook: metal("#c4c7cb", 0.28),
    Hand: new THREE.MeshPhysicalMaterial({ color: "#2a2d32", metalness: 0.4, roughness: 0.3, clearcoat: 0.5 }),
    plateSeoul: new THREE.MeshStandardMaterial({ map: print("#d3d5d6"), metalness: 0.35, roughness: 0.42 }),
    plateNyc: new THREE.MeshStandardMaterial({ map: print("#d3d5d6"), metalness: 0.35, roughness: 0.42 }),
    PlateEdge: new THREE.MeshStandardMaterial({ color: "#b9bcbf", metalness: 0.5, roughness: 0.36 }),
    dial: new THREE.MeshStandardMaterial({ map: print("#f4f1e9"), roughness: 0.6 }),
    // The norms' six tiles, row by row, Seoul's then New York's.
    norm0: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    norm1: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    norm2: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    norm3: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    norm4: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    norm5: new THREE.MeshStandardMaterial({ map: print("#2c2f34"), roughness: 0.6 }),
    Tile: new THREE.MeshStandardMaterial({ color: "#2c2f34", roughness: 0.6 }),
  };
}
export type Roles = ReturnType<typeof makeRoles>;

/** The model's materials. Disposed a tick after unmount, and not at all if the same set mounts again at once (React's
 * development double mount): the scene compiles them off the main thread, and a disposed one would break that. */
export function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => makeRoles(gl), [gl]);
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

function disposeMaterial(m: THREE.Material) {
  (m as THREE.MeshStandardMaterial).map?.dispose();
  m.dispose();
}

function disposeRoles(roles: Roles) {
  for (const [k, v] of Object.entries(roles)) {
    if (k === "plain" || k === "inst") Object.values(v as KitRoles).forEach(disposeMaterial);
    else disposeMaterial(v as THREE.Material);
  }
}

/** Swaps a print in for its stand-in. The stand-in's storage on the GPU is one pixel and cannot grow, so the texture
 * is released first and allocated again at the print's size on its next upload. */
export function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/* ---------------------------------------------------------------- shared bits */

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const ps = new THREE.Vector3();
const sc = new THREE.Vector3();
export const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
export const UP = new THREE.Vector3(0, 1, 0);

const kitMat = (set: KitRoles, role: string) => (set as unknown as Record<string, THREE.Material>)[role] ?? set.White;

export function PartMesh({ part, set, shadows = true }: { part: Part | undefined; set: KitRoles; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={kitMat(set, prim.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/** One instanced mesh per primitive of a part; `pose` writes instance i's matrix and says whether it shows. */
export function Instanced({
  part,
  set,
  depth,
  count,
  clock,
  pose,
  shadows = true,
}: {
  part: Part | undefined;
  set: KitRoles;
  depth: THREE.Material;
  count: number;
  clock: StoryClock;
  pose: (i: number, t: number, m: THREE.Matrix4) => boolean;
  shadows?: boolean;
}) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writeInstances(meshes.current, count, (i, m) => pose(i, t, m));
  });
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <instancedMesh
          key={k}
          ref={(el) => holdInstanced(meshes.current, k, el, depth)}
          args={[prim.geometry, kitMat(set, prim.role), count]}
          castShadow={shadows}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/**
 * Instances not yet in the story are drawn at zero size rather than hidden: the meshes stay in every pass, so their
 * programs (the shadow pass's too) compile when the model first shows, not in the middle of the scroll.
 */
export function writeInstances(meshes: readonly (THREE.InstancedMesh | null)[], count: number, pose: (i: number, m: THREE.Matrix4) => boolean) {
  for (let i = 0; i < count; i++) {
    const on = pose(i, m4);
    for (const im of meshes) im?.setMatrixAt(i, on ? m4 : HIDDEN);
  }
  for (const im of meshes) if (im) im.instanceMatrix.needsUpdate = true;
}

function holdInstanced(list: (THREE.InstancedMesh | null)[], k: number, im: THREE.InstancedMesh | null, depth: THREE.Material) {
  list[k] = im;
  if (im) im.customDepthMaterial = depth;
}

export function place(m: THREE.Matrix4, x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1) {
  m.compose(ps.set(x, y, z), qt.setFromAxisAngle(UP, yaw), sc.set(sx, sy, sz));
}


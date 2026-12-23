import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { printTexture } from "@/components/v4/desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { floatCopy } from "@/components/v5/kit/gltf";
import { FLOOR, PAGES, PORTS, type PageId } from "./layout";
import { ATLAS, type Cell } from "./paint";

export const KIT = "/v5/models/vibecheck-kit.glb";

/* ---------------------------------------------------------------- the kit */

type Prim = { geometry: THREE.BufferGeometry; role: string };
export type Part = Prim[];
export type Kit = Map<string, Part>;

/** Every Proto_ part of the kit at its true size (cm), one geometry per material role. */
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
      g.computeBoundingSphere();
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

/** A part's primitives (throws if the kit lacks it: the kit and the scene must agree). */
export function part(kit: Kit, name: string): Part {
  const p = kit.get(name);
  if (!p) throw new Error(`vibecheck kit: no ${name}`);
  return p;
}

/** One primitive's geometry by role. */
export function prim(kit: Kit, name: string, role: string) {
  const hit = part(kit, name).find((p) => p.role === role);
  if (!hit) throw new Error(`vibecheck kit: ${name} has no ${role}`);
  return hit.geometry;
}

/* ---------------------------------------------------------------- prints */

/** A print for the kit's own UVs (glTF: v runs down the image). The canvas must be at its final size already. */
export function glTFPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** A flat print (a plane facing +z, centred) showing one cell of the atlas, w x h centimetres. */
export function decal(w: number, h: number, [x, y, cw, ch]: Cell) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // The atlas canvas has its top at v = 1 (three's default flipY).
  const u0 = x / ATLAS;
  const u1 = (x + cw) / ATLAS;
  const v0 = 1 - (y + ch) / ATLAS;
  const v1 = 1 - y / ATLAS;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  uv.needsUpdate = true;
  return g;
}

/* ---------------------------------------------------------------- materials by role */

export const YELLOW = new THREE.Color("#ffd21f");
const LABEL = new THREE.Color("#f6f2e6");
const PORT_DIM = new THREE.Color("#5f5a52");

/** The drawers never go below the base's top; one rising out of the loader is cut off there. */
const UNDER_BASE = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR)];

const acrylic = (opacity: number, color: string) =>
  new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.05,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });

function steel() {
  return new THREE.MeshPhysicalMaterial({ color: "#c4c8cd", metalness: 0.55, roughness: 0.38, clearcoat: 0.2, clearcoatRoughness: 0.4 });
}

/**
 * The model's materials, by the kit's role names, and the ones the site adds: a print for each screen, the base's
 * etched top, the atlas of small prints, a ring that lights for each port, and the drawers' own set (cut off under the
 * base). Printed surfaces start blank; the scene paints them once the faces load.
 */
export function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => {
    const blank = (w: number, h: number, color: string) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = pen(c);
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      return c;
    };
    const base = {
      Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.72 }),
      PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
      Steel: steel(),
      Rubber: new THREE.MeshStandardMaterial({ color: "#1d1e21", roughness: 0.92 }),
      Acrylic: acrylic(0.2, "#eef5f6"),
      AcrylicEdge: acrylic(0.58, "#d8e8eb"),
      White: new THREE.MeshStandardMaterial({ color: "#f1efe9", roughness: 0.64 }),
      Recess: new THREE.MeshStandardMaterial({ color: "#2c2d31", roughness: 0.8 }),
      DrawerBox: new THREE.MeshStandardMaterial({ color: "#ece5d6", roughness: 0.85 }),
      CardStock: new THREE.MeshStandardMaterial({ color: "#f4efe2", roughness: 0.88 }),
      Anodised: new THREE.MeshPhysicalMaterial({ color: "#33373e", metalness: 0.6, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.22 }),
      PortHole: new THREE.MeshStandardMaterial({ color: "#0e0f11", roughness: 0.6 }),
      Accent: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
      CardBack: new THREE.MeshStandardMaterial({ color: "#eeeae0", roughness: 0.7 }),
      CardEdge: new THREE.MeshStandardMaterial({ color: "#e4dfd3", roughness: 0.8 }),
      SignFace: new THREE.MeshStandardMaterial({ color: "#f9f7f1", roughness: 0.62 }),
      Pearl: new THREE.MeshPhysicalMaterial({ color: "#f3f1ea", roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      Paper: new THREE.MeshStandardMaterial({ color: "#f8f6f0", roughness: 0.82 }),
      PageEdge: new THREE.MeshStandardMaterial({ color: "#ece8dd", roughness: 0.9 }),
      // The base's top: etched birch, painted once the faces load.
      PlyTop: new THREE.MeshStandardMaterial({ map: glTFPrint(blank(2, 2, "#e4d6b8"), gl), roughness: 0.7 }),
      Label: new THREE.MeshStandardMaterial({ color: LABEL, roughness: 0.8 }),
    };
    // The screens' prints, one material each.
    const screens = Object.fromEntries(
      PAGES.map((p) => [p.id, new THREE.MeshStandardMaterial({ map: glTFPrint(blank(2, 2, "#fbfaf6"), gl), roughness: 0.55 })]),
    ) as Record<PageId, THREE.MeshStandardMaterial>;
    // The atlas: plates, stickers, the README's cover and the lift's signs.
    const atlas = printTexture(blank(2, 2, "#f4f1ea"), gl);
    const ink = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const inkMetal = new THREE.MeshPhysicalMaterial({ map: atlas, metalness: 0.45, roughness: 0.42, clearcoat: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // A ring that lights in each port.
    // Double-sided: the ring is a flat annulus, and a one-sided one facing into the bore would never show.
    const ports = PORTS.x.map(
      () => new THREE.MeshStandardMaterial({ color: PORT_DIM.clone(), roughness: 0.5, emissive: YELLOW.clone(), emissiveIntensity: 0, side: THREE.DoubleSide }),
    );
    // The Popularity Explorer's highlight, laid over one range of its chart while the knob steps.
    const highlight = new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0, depthWrite: false });
    // The drawers' own set: the same looks, cut off under the base, the labels tinted per drawer.
    const clip = <M extends THREE.Material>(m: M) => {
      m.clippingPlanes = UNDER_BASE;
      return m;
    };
    const drawer = {
      Ply: clip(new THREE.MeshStandardMaterial({ color: "#e2c99a", roughness: 0.7 })),
      Steel: clip(steel()),
      Label: clip(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 })),
      DrawerBox: clip(new THREE.MeshStandardMaterial({ color: "#ece5d6", roughness: 0.85 })),
      CardStock: clip(new THREE.MeshStandardMaterial({ color: "#f4efe2", roughness: 0.88 })),
    };
    return { ...base, screens, atlas, ink, inkMetal, ports, highlight, drawer };
  }, [gl]);
  // Disposed a tick after unmount, and not at all if the same set mounts again at once (React's development double
  // mount): the scene compiles these off the main thread, and a disposed one would break that.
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

function disposeRoles(roles: Roles) {
  const seen = new Set<THREE.Material>();
  const visit = (v: unknown) => {
    if (v instanceof THREE.Material) seen.add(v);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object" && !(v instanceof THREE.Texture)) Object.values(v).forEach(visit);
  };
  visit(roles);
  for (const m of seen) {
    const s = m as THREE.MeshStandardMaterial;
    s.map?.dispose();
    m.dispose();
  }
  roles.atlas.dispose();
}

/** A role's material for a part's primitive; unknown roles fall back to steel. */
export function mat(roles: Roles, role: string): THREE.Material {
  return ((roles as unknown as Record<string, THREE.Material>)[role] as THREE.Material | undefined) ?? roles.Steel;
}

/** The drawers' set: their own materials, cut off under the base. */
export function drawerMat(roles: Roles, role: string): THREE.Material {
  return (roles.drawer as Record<string, THREE.Material>)[role] ?? roles.drawer.Steel;
}

/**
 * Swaps a print in for its stand-in. The stand-in may already be on the GPU (the story's warm-up uploads textures as
 * soon as the world mounts), and three.js gives a texture fixed-size storage on its first upload: drop that first, so
 * the print gets storage of its own size.
 */
export function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/** Lights a port's ring (0 to 1). */
export function lightPort(m: THREE.MeshStandardMaterial, k: number) {
  m.color.copy(PORT_DIM).lerp(YELLOW, k);
  m.emissiveIntensity = 1.1 * k;
}

/** A drawer label's tint: cream, or yellow while the 404's search passes. */
export function labelTint(out: THREE.Color, k: number) {
  return out.copy(LABEL).lerp(YELLOW, k);
}

useGLTF.preload(KIT, false, true);

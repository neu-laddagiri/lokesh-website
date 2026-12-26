import * as THREE from "three";
import { invalidate as invalidateAllRoots } from "@react-three/fiber";

/**
 * The desk's material presets. Values were tuned on the hero under the kit's
 * lights with Neutral tone mapping; reuse them so every scene matches.
 */
export const DESK_COLORS = {
  yellow: "#ffd400",
  red: "#c81d17",
  ink: "#161616",
  paper: "#e9e5da",
  pencil: "#f4bd00",
  tabs: ["#ffd21f", "#e2302a", "#2f6fe4", "#1f9d6b", "#8a5cf0"],
} as const;

/** Uncoated paper or card stock; pass a printed canvas texture as the map. */
export function paper(map?: THREE.Texture) {
  return new THREE.MeshStandardMaterial(map ? { map, roughness: 0.82 } : { color: DESK_COLORS.paper, roughness: 0.85 });
}

/** Glossy moulded plastic (referee cards, chips, tokens). */
export function plastic(color: string, map?: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({
    color: map ? "#ffffff" : color,
    ...(map ? { map } : {}),
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
}

/** Coated printed card (trading cards, badges): a little gloss, keeps print readable. */
export function coatedCard(map: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 });
}

/** Bare metal (clips, ferrules, rule edges). */
export function metal(color = "#b9bcc0", roughness = 0.28) {
  return new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness });
}

/** Matte coloured surface (tabs, rubber, felt without fuzz). */
export function matte(color: string, roughness = 0.6) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

/** A canvas texture with the settings every printed surface needs. */
export function printTexture(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.needsUpdate = true;
  return t;
}

/*
 * Surface detail baked in Blender (tools/blender/bake_surfaces.py). The tiles
 * are seamless; each object gets its own repeat so the grain stays the same
 * physical size (centimetres) on every object.
 */
const detailCache = new Map<string, THREE.Texture>();
const detailLoads = new Map<string, Promise<void>>();
/** Clones made before their tile arrived, flagged for upload once it does. */
const detailWaiting = new Map<string, THREE.Texture[]>();

function detailBase(url: string) {
  let t = detailCache.get(url);
  if (!t) {
    let settle = () => {};
    detailLoads.set(url, new Promise<void>((resolve) => (settle = resolve)));
    const loaded = () => {
      for (const c of detailWaiting.get(url) ?? []) c.needsUpdate = true;
      detailWaiting.delete(url);
      settle();
      invalidateAllRoots();
    };
    t = new THREE.TextureLoader().load(url, loaded, undefined, () => settle());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    detailCache.set(url, t);
  }
  return t;
}

/** A repeat of a detail tile sized for an object w x d centimetres, `tileCm` per tile. */
function detail(url: string, w: number, d: number, tileCm: number) {
  const base = detailBase(url);
  const t = base.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / tileCm, d / tileCm);
  if (!base.image) {
    // clone() marks the copy for upload, and with no image yet three warns
    // ("no image data found"). It waits at version 0 until the tile loads.
    t.version = 0;
    detailWaiting.set(url, [...(detailWaiting.get(url) ?? []), t]);
  }
  return t;
}

/** A picture used once and as it is, waited for like the tiles. */
export const picture = (url: string) => detailBase(url);

/** Resolves once every detail tile asked for so far has loaded (or failed). */
export function detailTexturesReady(): Promise<void> {
  return Promise.all(detailLoads.values()).then(() => undefined);
}

/** Paper fibres as a normal map for a w x d cm sheet. */
export function paperFibres(w: number, d: number) {
  return detail("/v4/textures/paper-normal.webp", w, d, 3.2);
}

/** Moulded-plastic roughness variation for a w x d cm part. */
export function plasticGrain(w: number, d: number) {
  return detail("/v4/textures/plastic-rough.webp", w, d, 5);
}

/** Give a printed or plain paper material its fibres. */
export function withFibres<M extends THREE.MeshStandardMaterial>(m: M, w: number, d: number, strength = 0.55) {
  m.normalMap = paperFibres(w, d);
  m.normalScale.set(strength, strength);
  return m;
}

/** Give a plastic material its micro-roughness (roughness becomes the map's value). */
export function withGrain<M extends THREE.MeshStandardMaterial>(m: M, w: number, d: number) {
  m.roughnessMap = plasticGrain(w, d);
  m.roughness = 1;
  return m;
}

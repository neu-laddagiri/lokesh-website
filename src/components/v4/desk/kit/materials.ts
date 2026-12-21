import * as THREE from "three";

/**
 * The desk's material presets. Values were tuned on the hero under the kit's
 * lights with Neutral tone mapping; reuse them so every scene matches.
 */
export const DESK_COLORS = {
  yellow: "#ffcc00",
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

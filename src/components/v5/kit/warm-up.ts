import * as THREE from "three";
import { yieldToMain } from "@/components/v4/desk/kit/hooks";
import { compileShadows, holdFrames } from "@/components/v4/desk/kit/stage";

/**
 * Compile a scene's materials off the main thread, hidden parts included, and upload its textures one per task.
 *
 * The desk canvas compiles once, when it mounts, which is before a story's world (waiting on its model and fonts)
 * exists. Without this, each part compiles its shaders the first time it appears, a long stall in the middle of the
 * scroll. Call it once the world has mounted, and again when late parts arrive (fonts, a second model).
 */
/**
 * A placeholder image a few pixels wide, waiting for its real print. Uploading it would fix the texture's size on the
 * GPU (three allocates immutable storage), and the real print painted into it later would never show.
 */
function isStandIn(t: THREE.Texture) {
  const img = t.image as { width?: number; height?: number } | null;
  return !!img && typeof img.width === "number" && typeof img.height === "number" && (img.width <= 4 || img.height <= 4);
}

/**
 * The canvas draws nothing until this is done (holdFrames): a frame drawn while the shaders are still linking would
 * wait for them. The shadow pass's own depth shaders compile here too.
 */
export function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  return holdFrames(gl, warm(gl, scene, camera));
}

async function warm(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const shown: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) {
      o.visible = true;
      shown.push(o);
    }
  });
  // three gathers the materials synchronously, so no frame ever sees the unhidden parts.
  const compiled = Promise.all([gl.compileAsync(scene, camera), compileShadows(gl, scene, camera)]);
  for (const o of shown) o.visible = false;
  const textures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
    }
  });
  for (const t of textures) {
    if (!t.image || t.version === 0 || isStandIn(t)) continue;
    await yieldToMain();
    gl.initTexture(t);
  }
  await compiled.catch(() => undefined);
}

import * as THREE from "three";
import { yieldToMain } from "@/components/v4/desk/kit/hooks";

/**
 * Compile a scene's materials off the main thread, hidden parts included, and upload its textures one per task.
 *
 * The desk canvas compiles once, when it mounts, which is before a story's world (waiting on its model and fonts)
 * exists. Without this, each part compiles its shaders the first time it appears, a long stall in the middle of the
 * scroll. Call it once the world has mounted, and again when late parts arrive (fonts, a second model).
 */
export async function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const shown: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) {
      o.visible = true;
      shown.push(o);
    }
  });
  // three gathers the materials synchronously, so no frame ever sees the unhidden parts.
  const compiled = gl.compileAsync(scene, camera);
  for (const o of shown) o.visible = false;
  const textures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v);
    }
  });
  for (const t of textures) {
    if (!t.image || t.version === 0) continue;
    await yieldToMain();
    gl.initTexture(t);
  }
  await compiled.catch(() => undefined);
}

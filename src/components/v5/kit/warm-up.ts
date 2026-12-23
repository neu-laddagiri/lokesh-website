import * as THREE from "three";
import { sendTextures, texturesUnder } from "@/components/v4/desk/kit/send-textures";
import { compileInTurns, compileShadows, holdFrames } from "@/components/v4/desk/kit/stage";

/**
 * Sends the prints under `root` to the GPU one by one, without holding the canvas (it may be on screen): for a part
 * that shows later (the laptop's drawer of cards), so the frame it first shows in does not upload them all at once.
 * Stops early once `live()` says the part has gone.
 */
export function uploadInTurns(gl: THREE.WebGLRenderer, root: THREE.Object3D, live?: () => boolean) {
  return sendTextures(gl, texturesUnder(root), live);
}

/**
 * Compile a scene's materials off the main thread, hidden parts included, and send its textures one by one.
 *
 * The desk canvas compiles once, when it mounts, which is before a story's world (waiting on its model and fonts)
 * exists. Without this, each part compiles its shaders the first time it appears, a long stall in the middle of the
 * scroll. Call it once the world has mounted, and again when late parts arrive (fonts, a second model).
 *
 * The canvas draws nothing until this is done (holdFrames): a frame drawn while the shaders are still linking would
 * wait for them. The shadow pass's own depth shaders compile here too.
 */
export function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  return holdFrames(gl, warm(gl, scene, camera));
}

async function warm(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  // A few programs per task, hidden parts included (compileInTurns).
  const compiled = Promise.all([compileInTurns(gl, scene, camera), compileShadows(gl, scene, camera)]);
  await sendTextures(gl, texturesUnder(scene));
  await compiled.catch(() => undefined);
}

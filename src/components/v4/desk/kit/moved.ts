import type * as THREE from "three";

/*
 * What has moved since a canvas last drew its shadows.
 *
 * The lights' shadow maps and the contact shadows each draw the whole scene again: together more than half of a
 * frame's draw calls. They only change when a part or a light does, not when the camera moves, a label fades or a
 * screen plays. So each frame is checked against a log of what the last shadows were drawn from (every shown part's
 * place, shape and count, and the lights that cast), and the shadows are drawn again only when it differs.
 *
 * A part whose shape is moved by its shader (the depth material is its own, with uniforms) says so with
 * `depthMaterial.userData.watch`, the uniforms to log. Prints with cut-outs (alphaTest) would need the same; no desk
 * scene has any.
 */

/** A shown part moved, changed shape, came or went: the contact shadows are out of date. */
export const PARTS = 1;
/** One that casts a shadow did, or a light: the shadow maps are too. */
export const CASTERS = 2;

/** Less than this cannot show in a shadow: a thousandth of a millimetre, or a turn as small. */
const EPS = 1e-4;

const logs = new WeakMap<THREE.WebGLRenderer, number[]>();
const stack: THREE.Object3D[] = [];
/** The log being checked, and the place in it. */
let log: number[] = [];
let at = 0;

type Drawn = THREE.Mesh & { isLine?: boolean; isPoints?: boolean; isSprite?: boolean };
type Caster = THREE.DirectionalLight | THREE.SpotLight;

/** Whether `v` is not what the log has next (which it then has). Values keep their logged state while within EPS, so a slow drift adds up and is caught. */
function differs(v: number) {
  // A number not logged yet compares as false.
  if (Math.abs(log[at] - v) <= EPS) {
    at++;
    return false;
  }
  log[at++] = v;
  return true;
}

/** What moved in the scene since the last time this was asked (PARTS and CASTERS bits); its matrices must be up to date. */
export function moved(gl: THREE.WebGLRenderer, scene: THREE.Object3D) {
  let mine = logs.get(gl);
  if (!mine) logs.set(gl, (mine = []));
  log = mine;
  at = 0;
  let what = 0;
  stack.length = 0;
  stack.push(scene);
  while (stack.length) {
    const o = stack.pop()!;
    if (!o.visible) continue;
    const d = o as Drawn;
    if (d.isMesh || d.isLine || d.isPoints || d.isSprite) {
      // Another part where this one was, or it casts now and did not: the one before may have cast, so both go.
      if (differs(d.castShadow ? d.id : -d.id)) what = PARTS | CASTERS;
      if (partDiffers(d)) what |= d.castShadow ? PARTS | CASTERS : PARTS;
    } else if ((o as THREE.Light).isLight && o.castShadow) {
      if (differs(o.id + 0.5)) what = PARTS | CASTERS;
      if (lightDiffers(o as Caster)) what |= CASTERS;
    }
    for (let i = 0; i < o.children.length; i++) stack.push(o.children[i]);
  }
  if (log.length !== at) {
    log.length = at;
    what = PARTS | CASTERS;
  }
  return what;
}

/** Forgets the log: the shadows are drawn again in the next frame whatever has moved (their targets are blank, or hold something else). */
export function staleShadows(gl: THREE.WebGLRenderer) {
  logs.delete(gl);
}

/** Every number is checked, also after one differs, so the log stays in step. */
function partDiffers(d: Drawn) {
  let hit = false;
  const e = d.matrixWorld.elements;
  for (let i = 0; i < 15; i++) if ((i & 3) !== 3 && differs(e[i])) hit = true;
  const g = d.geometry;
  if (differs(g.id)) hit = true;
  if (differs(versionOf(g.attributes.position))) hit = true;
  if (differs(g.drawRange.start)) hit = true;
  // Infinity by default, and Infinity less Infinity is no number.
  if (differs(Math.min(g.drawRange.count, 1e9))) hit = true;
  if (Array.isArray(d.material)) {
    for (const m of d.material) if (materialDiffers(m)) hit = true;
  } else if (materialDiffers(d.material)) hit = true;
  const im = d as unknown as THREE.InstancedMesh;
  if (im.isInstancedMesh) {
    if (differs(im.count)) hit = true;
    if (differs(im.instanceMatrix.version)) hit = true;
  }
  const watch = d.customDepthMaterial?.userData.watch as { value: number }[] | undefined;
  if (watch) for (const u of watch) if (differs(u.value)) hit = true;
  return hit;
}

function versionOf(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined) {
  if (!a) return -1;
  return (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data.version : (a as THREE.BufferAttribute).version;
}

/** Hidden or shown, another one, or rebuilt (which side it shows the light). */
function materialDiffers(m: THREE.Material | undefined) {
  const swap = differs(m?.visible ? m.id : -1);
  return differs(m?.version ?? -1) || swap;
}

function lightDiffers(l: Caster) {
  let hit = l.shadow.map === null;
  const from = l.matrixWorld.elements;
  // A point light has nothing it aims at.
  const to = l.target?.matrixWorld.elements ?? from;
  for (let i = 12; i < 15; i++) {
    if (differs(from[i])) hit = true;
    if (differs(to[i])) hit = true;
  }
  if (differs(l.shadow.mapSize.x)) hit = true;
  // What the light's camera takes in: a spot's follows its cone (three sets it as it draws), the sun's is a box.
  const spot = l as THREE.SpotLight;
  if (spot.isSpotLight) {
    if (differs(spot.angle)) hit = true;
    if (differs(spot.distance)) hit = true;
  } else {
    const c = l.shadow.camera as THREE.OrthographicCamera;
    if (differs(c.left)) hit = true;
    if (differs(c.right)) hit = true;
    if (differs(c.top)) hit = true;
    if (differs(c.bottom)) hit = true;
    if (differs(c.near)) hit = true;
    if (differs(c.far)) hit = true;
  }
  return hit;
}

import * as THREE from "three";
import { yieldToMain } from "./hooks";
import { contactKit } from "./frame-hold";
import { sendTextures, texturesUnder } from "./send-textures";

/*
 * Compiling a scene's shaders ahead of its frames, off the main thread (KHR_parallel_shader_compile), a few per task:
 * its own materials, the shadow pass's depth materials and the contact shadows'. A frame drawn with a program still
 * linking waits for it inside the frame (several hundred milliseconds on a phone). Used by the canvas (stage.tsx),
 * the contact shadows and warmUp.
 */

const pending: THREE.Object3D[] = [];
/** Per entry in `pending`: whether it, or a parent, is hidden. */
const hiddenTo: boolean[] = [];

/** All drawn parts are ready. */
export const READY = 0;
/** A part this frame draws has shaders not built yet, or still linking: hold the frame and compile. */
export const UNREADY = 1;
/** Only hidden parts are new (a late part, waiting for its step): compile them now, while they are hidden. */
export const LATE = 2;

/**
 * Whether anything this frame draws has shaders not built yet, or still linking (asking does not wait): the meshes,
 * lines, points and sprites that are shown (what three's own compile covers, less what is hidden). It visits what the
 * renderer is about to visit anyway. Hidden parts are visited too, only to find any that arrived after the scene was
 * compiled (a part that mounts when its fonts load and shows at its step): shown, it would build its shaders inside
 * the frame it first appears in. And the lights shown are tallied: three builds a program for a set of lights (how many
 * of each kind, which cast shadows), so a light that comes or goes (the night lamp, on a change of theme) rebuilds
 * every lit material's program inside the next frame, over three seconds for the home page's scenes together.
 */
export function unready(gl: THREE.WebGLRenderer, scene: THREE.Object3D) {
  pending.length = 0;
  hiddenTo.length = 0;
  pending.push(scene);
  hiddenTo.push(false);
  let late = false;
  let lights = 0;
  while (pending.length) {
    const o = pending.pop()!;
    const hidden = hiddenTo.pop()! || !o.visible;
    if (!hidden && (o as THREE.Light).isLight) lights += lightCode(o as THREE.Light);
    const d = o as THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
    if ((d.isMesh || d.isPoints || d.isLine || d.isSprite) && d.material) {
      for (const m of Array.isArray(d.material) ? d.material : [d.material]) {
        if (!m) continue;
        // A kind of mesh this material has not been compiled for (instanced, morphing): a program of its own, here
        // and in the shadow and contact passes.
        const fresh = d.isMesh === true && !compiledFor.get(m)?.has(kindOf(d as THREE.Mesh));
        if (hidden) {
          if (fresh) late = true;
          continue;
        }
        const props = gl.properties.get(m) as { currentProgram?: { isReady(): boolean }; __version?: number };
        const program = props.currentProgram;
        // Changed since it was last drawn (a map arrived, needsUpdate): the draw builds it a new program.
        const changed = props.__version !== undefined && props.__version !== m.version;
        if (!program || !program.isReady() || changed || fresh) {
          pending.length = 0;
          hiddenTo.length = 0;
          return UNREADY;
        }
      }
    }
    for (let i = 0; i < o.children.length; i++) {
      pending.push(o.children[i]);
      hiddenTo.push(hidden);
    }
  }
  const before = drawnLights.get(gl);
  drawnLights.set(gl, lights);
  if (before !== undefined && before !== lights) return UNREADY;
  return late ? LATE : READY;
}

/** The lights of the last frame checked whole, per renderer (see lightCode). */
const drawnLights = new WeakMap<THREE.WebGLRenderer, number>();

/** A light's share of a number that changes whenever three's programs would: a digit (base 16) per kind of light. */
function lightCode(l: THREE.Light) {
  const shadow = l.castShadow ? 1 : 0;
  if ((l as THREE.DirectionalLight).isDirectionalLight) return 1 + 16 * shadow;
  if ((l as THREE.SpotLight).isSpotLight) return 256 + 4096 * shadow;
  if ((l as THREE.PointLight).isPointLight) return 65536 + 1048576 * shadow;
  if ((l as THREE.HemisphereLight).isHemisphereLight) return 16777216;
  if ((l as THREE.RectAreaLight).isRectAreaLight) return 268435456;
  if ((l as THREE.LightProbe).isLightProbe) return 4294967296;
  return 0;
}

/** The background compile of late hidden parts under way, per renderer (one at a time). */
const lateRuns = new WeakMap<THREE.WebGLRenderer, Promise<unknown>>();

/** Compiles a scene's late hidden parts (see LATE) and sends their prints, in the background: frames keep drawing meanwhile. */
export function readyLate(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  if (lateRuns.has(gl)) return;
  const run = readyAll(gl, scene, camera).finally(() => lateRuns.delete(gl));
  lateRuns.set(gl, run);
}

/** Everything a frame of the scene needs on the graphics chip: every program (compileAll) and every print. */
export function readyAll(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  return Promise.all([compileAll(gl, scene, camera), sendTextures(gl, texturesUnder(scene))]);
}

type Drawable = THREE.Object3D & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean; material?: THREE.Material | THREE.Material[] };

/**
 * Compiles every material in the scene, a few per task, and waits (without blocking) until every program has linked.
 * three's compile writes each program's source on the main thread, a few milliseconds a program; called on a whole
 * scene, a dozen-odd programs made one long task on a phone. Hidden parts count, and so do lights hidden for now (as
 * they would when shown): each batch shows them for its synchronous call and puts them back as they were.
 */
export async function compileInTurns(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const hidden: THREE.Object3D[] = [];
  const firsts: THREE.Object3D[] = [];
  const pairs: [THREE.Material, string][] = [];
  const seen = new Set<string>();
  scene.traverse((o) => {
    if (!o.visible) hidden.push(o);
    const d = o as Drawable;
    if (!(d.isMesh || d.isPoints || d.isLine || d.isSprite) || !d.material) return;
    const kind = d.isMesh ? kindOf(d as THREE.Mesh) : "";
    let fresh = false;
    for (const m of Array.isArray(d.material) ? d.material : [d.material]) {
      if (!m || seen.has(m.uuid + kind)) continue;
      seen.add(m.uuid + kind);
      pairs.push([m, kind]);
      fresh = true;
    }
    if (fresh) firsts.push(o);
  });
  await compileEach(gl, firsts.map(alone), camera, scene, false, hidden);
  const mine = touchedBy(gl, camera);
  for (const [m, kind] of pairs) {
    let set = compiledFor.get(m);
    if (!set) compiledFor.set(m, (set = new Set()));
    set.add(kind);
    mine.add(m);
  }
}

/*
 * three leaves a listener of each renderer on every material it draws (for the material's dispose), and a renderer's
 * own dispose does not take them back. A material that outlives the canvas (a cached model's, a kit's) then keeps
 * every renderer that ever drew it alive: about half a megabyte a page visit. Each renderer's listener is found once
 * (on a throwaway material), the materials it compiles are noted, and releaseRenderer takes the listener off them.
 */
type Listener = (event: unknown) => void;
const listenerOf = new WeakMap<THREE.WebGLRenderer, Listener | null>();
const touched = new WeakMap<THREE.WebGLRenderer, Set<THREE.Material>>();

function touchedBy(gl: THREE.WebGLRenderer, camera: THREE.Camera) {
  if (!listenerOf.has(gl)) {
    const probe = new THREE.MeshBasicMaterial();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    gl.compile(new THREE.Mesh(geo, probe), camera);
    const own = (probe as unknown as { _listeners?: Record<string, Listener[] | undefined> })._listeners?.dispose;
    listenerOf.set(gl, own?.length === 1 ? own[0] : null);
    // Not disposed: its program is still linking in parallel, and deleting it now makes the GPU process ask about a
    // program that is gone (a console warning per program). The probe is garbage; the one small program stays with
    // the renderer until the canvas goes.
  }
  let set = touched.get(gl);
  if (!set) touched.set(gl, (set = new Set()));
  return set;
}

/** On a canvas's way out: its renderer's listener comes off the materials it compiled (see touchedBy). */
export function releaseRenderer(gl: THREE.WebGLRenderer) {
  const listener = listenerOf.get(gl);
  const set = touched.get(gl);
  if (listener && set) for (const m of set) m.removeEventListener("dispose", listener);
  touched.delete(gl);
  listenerOf.delete(gl);
}

/** Per material, the kinds of mesh it has been compiled for (see kindOf). */
const compiledFor = new WeakMap<THREE.Material, Set<string>>();
const kinds = new WeakMap<THREE.Object3D, { geo: THREE.BufferGeometry; tint: boolean; key: string }>();

/** A mesh's kind (shapeKey), remembered per mesh while its geometry stays the same: asked every frame. */
function kindOf(o: THREE.Mesh) {
  const tint = (o as THREE.InstancedMesh).instanceColor != null;
  const k = kinds.get(o);
  if (k && k.geo === o.geometry && k.tint === tint) return k.key;
  const key = shapeKey(o);
  kinds.set(o, { geo: o.geometry, tint, key });
  return key;
}

/**
 * The object without its children: three's compile takes the whole subtree, so a model's root would compile all of
 * its parts in one task. A mesh with children is compiled through a stand-in of its own (same geometry and material).
 */
function alone(o: THREE.Object3D): THREE.Object3D {
  const m = o as THREE.Mesh;
  if (!o.children.length || !m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return o;
  return standIn(m, m.material);
}

/**
 * Compiles each object (with its children, so pass them childless), a few per task: lit by `lights` (the scene the
 * real draw has; none when null), into a render target when `toTarget` (as the shadow and contact passes draw);
 * `hidden` are shown for each synchronous call and put back (hidden lights count, as when they show). Then waits,
 * without blocking, until every program has linked.
 */
async function compileEach(
  gl: THREE.WebGLRenderer,
  objects: readonly THREE.Object3D[],
  camera: THREE.Camera,
  lights: THREE.Scene | null,
  toTarget: boolean,
  hidden: readonly THREE.Object3D[] = [],
) {
  const all = new Set<THREE.Material>();
  const target = toTarget ? new THREE.WebGLRenderTarget(1, 1) : null;
  const was: boolean[] = [];
  let since = performance.now();
  try {
    for (let i = 0; i < objects.length; i++) {
      if (i > 0 && performance.now() - since > 6) {
        await yieldToMain();
        since = performance.now();
      }
      for (let k = 0; k < hidden.length; k++) {
        was[k] = hidden[k].visible;
        hidden[k].visible = true;
      }
      const prev = gl.getRenderTarget();
      if (target) gl.setRenderTarget(target);
      for (const m of gl.compile(objects[i], camera, lights)) all.add(m);
      if (target) gl.setRenderTarget(prev);
      for (let k = 0; k < hidden.length; k++) hidden[k].visible = was[k];
    }
    await linked(gl, all);
  } finally {
    target?.dispose();
  }
}

/** Resolves once every material's program has linked, asking every 10 ms (asking does not wait). */
function linked(gl: THREE.WebGLRenderer, materials: Set<THREE.Material>) {
  return new Promise<void>((resolve) => {
    const check = () => {
      for (const m of materials) {
        const program = (gl.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram;
        if (!program || program.isReady()) materials.delete(m);
      }
      if (materials.size === 0) resolve();
      else setTimeout(check, 10);
    };
    check();
  });
}

/** Compiles every material in the scene, hidden parts' too, the shadow pass's and the contact shadows', off the main thread. */
export function compileAll(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  return Promise.all([compileInTurns(gl, scene, camera), compileShadows(gl, scene, camera), compileContact(gl, scene, camera)]);
}

/**
 * Builds, ahead and off the main thread, the programs some materials will need when a scene changes them later (made
 * transparent for an X-ray, say): `change` is applied to a copy of each, and the copy is compiled on every kind of
 * mesh in `root` that uses the original, under the scene's lights. three shares a program between materials whose
 * settings match, so when the scene makes the same change the program is there. Call the returned function to let
 * the copies go (on unmount: until then they keep the programs alive).
 */
export function compileVariants(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  root: THREE.Object3D,
  materials: readonly THREE.Material[],
  change: (m: THREE.Material) => void,
) {
  const copies = new Map<THREE.Material, THREE.Material>();
  for (const m of materials) {
    const c = m.clone();
    change(c);
    copies.set(m, c);
  }
  const stands: THREE.Object3D[] = [];
  const kinds = new Set<string>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const copy = copies.get(mesh.material);
    if (!copy) return;
    const key = `${copy.uuid}|${kindOf(mesh)}`;
    if (kinds.has(key)) return;
    kinds.add(key);
    stands.push(standIn(mesh, copy));
  });
  void compileEach(gl, stands, camera, scene, false);
  return () => {
    for (const c of copies.values()) c.dispose();
  };
}

/**
 * The contact shadows draw the whole scene with their depth material (into a target, under the scene's lights), then
 * blur it twice: those programs are built on first use, inside a frame, unless compiled here first, for plain and for
 * instanced parts.
 */
export function compileContact(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<unknown> {
  const kit = contactKit(gl);
  if (!kit) return Promise.resolve();
  // The depth material on every kind of mesh the pass will draw (it draws them all).
  const geo = new THREE.PlaneGeometry(1, 1);
  // A plain mesh always (any part that arrives later is one), then every other kind the scene has.
  const pass: THREE.Object3D[] = [new THREE.Mesh(geo, kit.depth)];
  const seenKinds = new Set<string>([shapeKey(pass[0] as THREE.Mesh)]);
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    const key = shapeKey(mesh);
    if (seenKinds.has(key)) return;
    seenKinds.add(key);
    pass.push(standIn(mesh, kit.depth));
  });
  const blur = kit.blur.map((m) => new THREE.Mesh(geo, m));
  // The depth pass under the scene's lights; the blurs with none (each is drawn as a plane on its own).
  return Promise.all([compileEach(gl, pass, camera, scene, true), compileEach(gl, blur, camera, null, true)])
    .catch(() => undefined)
    .finally(() => geo.dispose());
}

/**
 * What a depth program needs from a mesh beyond its material: morph targets, instancing, and whether the geometry has
 * normals at all (three builds a program without them for a mesh that has none). A depth material has no vertex
 * colours, normal map or second UV set to ask for. Stand-ins for compiling ahead use a real geometry of each.
 */
function shapeKey(o: THREE.Mesh) {
  const g = o.geometry;
  const im = o as THREE.InstancedMesh;
  const inst = im.isInstancedMesh === true;
  return [!!g.morphAttributes.position, !!g.morphAttributes.normal, !!g.morphAttributes.color, inst, inst && im.instanceColor !== null, !!g.attributes.normal].join();
}

/** A stand-in drawn like `o` (same geometry, instanced or not, no children) with material `m`, for compiling ahead. */
function standIn(o: THREE.Mesh, m: THREE.Material | THREE.Material[]) {
  const im = o as THREE.InstancedMesh;
  if (!im.isInstancedMesh) return new THREE.Mesh(o.geometry, m);
  const s = new THREE.InstancedMesh(o.geometry, m, 1);
  if (im.instanceColor) s.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
  return s;
}

const SHADOW_SIDE: Record<number, THREE.Side> = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

/**
 * The shadow pass draws every caster with three's own depth material, built the first time it is needed, inside a
 * frame: its shaders compile right then and the frame waits for them. This compiles the same programs ahead, off the
 * main thread: a depth material for each kind of caster (the side it shows the light, a print, a cut-out, instanced
 * or not, and any depth material of its own), into a render target as the pass does, under the scene's lights.
 */
export function compileShadows(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<unknown> {
  if (!gl.shadowMap.enabled) return Promise.resolve();
  let lit = false;
  scene.traverse((o) => {
    if ((o as THREE.Light).isLight && o.castShadow) lit = true;
  });
  if (!lit) return Promise.resolve();
  const stands: THREE.Object3D[] = [];
  const made: THREE.Material[] = [];
  const kinds = new Set<string>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.castShadow || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    const shape = shapeKey(mesh);
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!m) continue;
      const side = m.shadowSide ?? SHADOW_SIDE[m.side];
      const own = mesh.customDepthMaterial;
      const p = m as THREE.MeshStandardMaterial;
      const key = (own ? own.uuid + side : [side, !!p.map, !!p.alphaMap, m.alphaTest > 0, !!p.displacementMap].join()) + "|" + shape;
      if (kinds.has(key)) continue;
      kinds.add(key);
      let d = own;
      if (d) d.side = side;
      else {
        d = new THREE.MeshDepthMaterial({ side, map: p.map ?? null, alphaMap: p.alphaMap ?? null, alphaTest: m.alphaTest, displacementMap: p.displacementMap ?? null });
        made.push(d);
      }
      stands.push(standIn(mesh, d));
    }
  });
  if (!stands.length) return Promise.resolve();
  // Into a render target, as the shadow pass draws (no tone mapping, linear colour), with the scene's lights.
  return compileEach(gl, stands, camera, scene, true)
    .catch(() => undefined)
    .finally(() => {
      // A program goes with its last material: these stay until the shadow pass has taken the programs up.
      setTimeout(() => made.forEach((m) => m.dispose()), 5000);
    });
}


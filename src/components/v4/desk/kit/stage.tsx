"use client";

import * as THREE from "three";
import { Canvas, invalidate as invalidateAll, useFrame, useThree } from "@react-three/fiber";
import { BakedEnvironment } from "./baked-env";
import { DeskSoftShadows } from "./soft-shadows";
import { DeskContactShadows } from "./contact-shadows";
import { contactKit, framesHeld, holdFrames, setWake } from "./frame-hold";
import { detailTexturesReady } from "./materials";
import { markWebGLFailed, useNarrow, yieldToMain } from "./hooks";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

export { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "./hooks";

/**
 * The desk kit's stage. Every v4 scene is a table seen from above, measured
 * in centimetres, lit the same way, and rendered only when something moves.
 *
 * Conventions:
 * - World units are centimetres. The table is the plane y = 0; +y is up.
 * - The default camera looks straight down; screen right is +x and screen
 *   down is +z, so a CSS position maps to the table by (px - centre) / scale.
 * - `scale` is CSS pixels per centimetre, read from the page (var(--cm)).
 * - Frames are on demand: call invalidate() whenever state changes.
 */

export type PointerState = { x: number; y: number; active: boolean };

/** Pointer over an element in normalised device coordinates, kept in a ref. */
export function usePointer(stage: RefObject<HTMLElement | null>) {
  const pointer = useRef<PointerState>({ x: 0, y: 0, active: false });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      // Against the canvas when there is one: a scene may be smaller than its section.
      const r = (el.querySelector("canvas") ?? el).getBoundingClientRect();
      pointer.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      pointer.current.active = true;
      invalidateAll();
    };
    const leave = () => {
      pointer.current.active = false;
      invalidateAll();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [stage]);
  return pointer;
}

/** Point the default camera straight down so 1 cm on the table = `scale` CSS px. */
export function useTopDownCamera(scale: number, fov = 18) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const { camera, invalidate } = get();
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = fov;
    cam.near = 5;
    cam.far = 4000;
    const visibleH = size.height / scale;
    const h = visibleH / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    cam.position.set(0, h, 0);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    invalidate();
  }, [get, size.width, size.height, scale, fov]);
}

/** CSS position inside the canvas (px) to table coordinates (cm). */
export function cssToDesk(px: number, py: number, width: number, height: number, scale: number) {
  return [(px - width / 2) / scale, (py - height / 2) / scale] as const;
}

/**
 * Sends every texture the scene's materials use (that has its image) to the GPU, one per task.
 * The first frame would otherwise upload them all inside a single task: on a phone, the hero's
 * prints alone made that frame several hundred milliseconds long.
 */
async function uploadTextures(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  const textures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
    }
  });
  for (const t of textures) {
    // Detail tiles still loading have no image yet; they upload when they arrive. A stand-in a few pixels wide waits
    // for its print: uploaded, it would fix the texture's size on the GPU and the print could never show.
    if (!t.image || t.version === 0 || isStandIn(t)) continue;
    await yieldToMain();
    gl.initTexture(t);
  }
}

/** A placeholder image a few pixels wide, waiting for its real print (see uploadTextures). */
export function isStandIn(t: THREE.Texture) {
  const img = t.image as { width?: number; height?: number } | null;
  return !!img && typeof img.width === "number" && typeof img.height === "number" && (img.width <= 4 || img.height <= 4);
}

export { holdFrames } from "./frame-hold";

const pending: THREE.Object3D[] = [];

/**
 * Whether anything this frame draws has shaders not built yet, or still linking (asking does not wait): the meshes,
 * lines, points and sprites that are shown (what three's own compile covers, less what is hidden). It visits what the
 * renderer is about to visit anyway.
 */
function unready(gl: THREE.WebGLRenderer, scene: THREE.Object3D) {
  pending.length = 0;
  pending.push(scene);
  while (pending.length) {
    const o = pending.pop()!;
    if (!o.visible) continue;
    const d = o as THREE.Mesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
    if ((d.isMesh || d.isPoints || d.isLine || d.isSprite) && d.material) {
      for (const m of Array.isArray(d.material) ? d.material : [d.material]) {
        if (!m) continue;
        const program = (gl.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram;
        if (!program || !program.isReady()) {
          pending.length = 0;
          return true;
        }
      }
    }
    for (let i = 0; i < o.children.length; i++) pending.push(o.children[i]);
  }
  return false;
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
  const seen = new Set<THREE.Material>();
  scene.traverse((o) => {
    if (!o.visible) hidden.push(o);
    const d = o as Drawable;
    if (!(d.isMesh || d.isPoints || d.isLine || d.isSprite) || !d.material) return;
    let fresh = false;
    for (const m of Array.isArray(d.material) ? d.material : [d.material]) {
      if (m && !seen.has(m)) {
        seen.add(m);
        fresh = true;
      }
    }
    if (fresh) firsts.push(o);
  });
  const all = new Set<THREE.Material>();
  const was: boolean[] = [];
  let since = performance.now();
  for (let i = 0; i < firsts.length; i++) {
    if (i > 0 && performance.now() - since > 6) {
      await yieldToMain();
      since = performance.now();
    }
    for (let k = 0; k < hidden.length; k++) {
      was[k] = hidden[k].visible;
      hidden[k].visible = true;
    }
    for (const m of gl.compile(firsts[i], camera, scene)) all.add(m);
    for (let k = 0; k < hidden.length; k++) hidden[k].visible = was[k];
  }
  await linked(gl, all);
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
function compileAll(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  return Promise.all([compileInTurns(gl, scene, camera), compileShadows(gl, scene, camera), compileContact(gl, scene, camera)]);
}

/**
 * The contact shadows draw the whole scene with their depth material (into a target, under the scene's lights), then
 * blur it twice: those programs are built on first use, inside a frame, unless compiled here first, for plain and for
 * instanced parts.
 */
export function compileContact(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<unknown> {
  const kit = contactKit(gl);
  if (!kit) return Promise.resolve();
  let inst = false;
  let tint = false;
  scene.traverse((o) => {
    const im = o as THREE.InstancedMesh;
    if (!im.isInstancedMesh) return;
    inst = true;
    if (im.instanceColor) tint = true;
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const pass = new THREE.Group();
  pass.add(new THREE.Mesh(geo, kit.depth));
  if (inst) pass.add(new THREE.InstancedMesh(geo, kit.depth, 1));
  if (tint) {
    const im = new THREE.InstancedMesh(geo, kit.depth, 1);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    pass.add(im);
  }
  const blur = new THREE.Group();
  for (const m of kit.blur) blur.add(new THREE.Mesh(geo, m));
  const target = new THREE.WebGLRenderTarget(1, 1);
  const was = gl.getRenderTarget();
  gl.setRenderTarget(target);
  // The depth pass under the scene's lights; the blurs with none (each is drawn as a plane on its own).
  const done = Promise.all([gl.compileAsync(pass, camera, scene), gl.compileAsync(blur, camera)]);
  gl.setRenderTarget(was);
  return done
    .catch(() => undefined)
    .finally(() => {
      target.dispose();
      geo.dispose();
    });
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
  const temp = new THREE.Scene();
  const geo = new THREE.PlaneGeometry(1, 1);
  const made: THREE.Material[] = [];
  const kinds = new Set<string>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.castShadow) return;
    const inst = (mesh as THREE.InstancedMesh).isInstancedMesh === true;
    const tint = inst && (mesh as THREE.InstancedMesh).instanceColor !== null;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!m) continue;
      const side = m.shadowSide ?? SHADOW_SIDE[m.side];
      const own = mesh.customDepthMaterial;
      const p = m as THREE.MeshStandardMaterial;
      const key = own ? own.uuid + side : [side, !!p.map, !!p.alphaMap, m.alphaTest > 0, !!p.displacementMap, inst, tint].join();
      if (kinds.has(key)) continue;
      kinds.add(key);
      let d = own;
      if (d) d.side = side;
      else {
        d = new THREE.MeshDepthMaterial({ side, map: p.map ?? null, alphaMap: p.alphaMap ?? null, alphaTest: m.alphaTest, displacementMap: p.displacementMap ?? null });
        made.push(d);
      }
      if (inst) {
        const stand = new THREE.InstancedMesh(geo, d, 1);
        if (tint) stand.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
        temp.add(stand);
      } else temp.add(new THREE.Mesh(geo, d));
    }
  });
  if (!temp.children.length) return Promise.resolve();
  // Into a render target, as the shadow pass draws (no tone mapping, linear colour), with the scene's lights.
  const target = new THREE.WebGLRenderTarget(1, 1);
  const was = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const done = gl.compileAsync(temp, camera, scene);
  gl.setRenderTarget(was);
  return done
    .catch(() => undefined)
    .finally(() => {
      target.dispose();
      geo.dispose();
      // A program goes with its last material: these stay until the shadow pass has taken the programs up.
      setTimeout(() => made.forEach((m) => m.dispose()), 5000);
    });
}

/**
 * Compile every material in the scene off the main thread (KHR_parallel_shader_compile)
 * before the scene first shows. Hidden objects are briefly made visible so their
 * materials are included; three gathers them synchronously, so no frame sees them.
 * Returns a ref that turns true once compiled.
 */
export function useCompiled() {
  const get = useThree((s) => s.get);
  const ready = useRef(false);
  useEffect(() => {
    const { gl, scene, camera } = get();
    // Shaders compile off the main thread, a few per task; the paper and plastic detail tiles
    // load alongside, so nothing is shown with a normal map that has not arrived. The printed
    // textures go up to the GPU one per task meanwhile, instead of all at once inside the first frame.
    const pending = holdFrames(
      gl,
      Promise.all([compileInTurns(gl, scene, camera), compileShadows(gl, scene, camera), compileContact(gl, scene, camera), detailTexturesReady(), uploadTextures(gl, scene)]),
    );
    let live = true;
    const done = () => {
      if (!live) return;
      ready.current = true;
      get().invalidate();
    };
    pending.then(done, done);
    return () => {
      live = false;
    };
  }, [get]);
  return ready;
}

/**
 * Scroll progress of an element through the viewport: 0 when its top meets
 * the bottom of the screen, 1 when its bottom meets the top. Pinned sections
 * usually map a sub-range of this. Kept in a ref; requests a frame on change.
 */
export function useScrollProgress(target: RefObject<HTMLElement | null>) {
  const progress = useRef(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = target.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height + innerHeight;
      const p = Math.min(1, Math.max(0, (innerHeight - r.top) / total));
      if (Math.abs(p - progress.current) > 1e-4) {
        progress.current = p;
        invalidateAll();
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [target]);
  return progress;
}

/**
 * Lights for the desk. By day a low sun from the upper left casts long soft
 * shadows and leans a little with the pointer. By night (dark theme) a desk
 * lamp, hung up and to the left of where it points, follows the pointer.
 * Includes the transparent shadow catcher and soft contact shadows, so the
 * HTML behind the canvas shows through with shadows printed on it.
 */
export function DeskLights({
  dark,
  pointer,
  areaW,
  areaH,
  lampRest,
  fade,
  sun: sunAt = [-80, -95],
}: {
  dark: boolean;
  pointer: RefObject<PointerState>;
  /** Visible table size in cm (for the shadow camera and contact shadows). */
  areaW: number;
  areaH: number;
  /** Where the lamp points when the pointer is away, in table cm. */
  lampRest?: () => readonly [number, number];
  /** 0..1: how far objects have lifted off the desk; their shadows fade as they rise. */
  fade?: RefObject<number>;
  /** Where the day sun sits (desk cm, x and z; it is always 85 cm up). Default: up and to the left, behind. */
  sun?: readonly [number, number];
}) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const lamp = useRef<THREE.SpotLight>(null);
  const catcher = useRef<THREE.ShadowMaterial>(null);
  const invalidate = useThree((s) => s.invalidate);
  const baseOpacity = dark ? 0.55 : 0.34;
  // Phones: a smaller shadow map and no contact-shadow pass. The contact pass re-renders the
  // scene's depth and blurs it twice on every animated frame; on a phone-sized desk the soft
  // (PCSS) shadows already ground the objects.
  const narrow = useNarrow();
  const mapSize: [number, number] = narrow ? [1024, 1024] : [2048, 2048];

  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    const ext = Math.max(areaW, areaH) * 0.65 + 12;
    const sc = light.shadow.camera as THREE.OrthographicCamera;
    sc.left = -ext;
    sc.right = ext;
    sc.top = ext;
    sc.bottom = -ext;
    sc.near = 1;
    sc.far = 600;
    sc.updateProjectionMatrix();
    invalidate();
  }, [areaW, areaH, invalidate]);

  useFrame(() => {
    let moving = false;
    if (catcher.current) catcher.current.opacity = baseOpacity * (1 - 0.8 * (fade?.current ?? 0));
    const p = pointer.current;
    const px = p?.active ? p.x : 0;
    const py = p?.active ? p.y : 0;
    if (sun.current) {
      const tx = sunAt[0] + px * 18;
      const tz = sunAt[1] - py * 14;
      const cur = sun.current.position;
      cur.x += (tx - cur.x) * 0.12;
      cur.z += (tz - cur.z) * 0.12;
      cur.y = 85;
      if (Math.abs(tx - cur.x) > 0.05 || Math.abs(tz - cur.z) > 0.05) moving = true;
    }
    if (lamp.current) {
      let tx = (px * areaW) / 2;
      let tz = (-py * areaH) / 2;
      if (!p?.active && lampRest) [tx, tz] = lampRest();
      const aim = lamp.current.target.position;
      aim.x += (tx - aim.x) * 0.18;
      aim.z += (tz - aim.z) * 0.18;
      aim.y = 0;
      lamp.current.target.updateMatrixWorld();
      // Off to the side so glossy surfaces don't flash it back at the camera.
      lamp.current.position.set(aim.x - 55, 95, aim.z - 45);
      if (Math.abs(tx - aim.x) > 0.05 || Math.abs(tz - aim.z) > 0.05) moving = true;
    }
    if (moving) invalidate();
  });

  return (
    <>
      {/* The studio light: four soft panels and a ring, baked (tools/v4/env-bake). */}
      <BakedEnvironment intensity={dark ? 0.3 : 0.6} />
      <hemisphereLight args={["#ffffff", "#d6cfc0", dark ? 0.08 : 0.3]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[sunAt[0], 85, sunAt[1]]}
        intensity={dark ? 0.18 : 2.1}
        color="#fff3e2"
        shadow-mapSize={mapSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {dark && (
        <spotLight
          ref={lamp}
          castShadow
          position={[-55, 95, -45]}
          angle={0.3}
          penumbra={1}
          intensity={2.6}
          decay={0}
          color="#fff0d2"
          shadow-mapSize={mapSize}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
      )}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1200, 1200]} />
        <shadowMaterial ref={catcher} transparent opacity={baseOpacity} />
      </mesh>
      {!narrow && (
        <DeskContactShadows
          position={[0, 0.004, 0]}
          scale={[areaW + 4, areaH + 4]}
          resolution={1024}
          blur={2.2}
          far={3.5}
          opacity={dark ? 0.75 : 0.5}
          color="#1d1a14"
        />
      )}
    </>
  );
}

/**
 * Holds every frame until the scene's materials have compiled off the main
 * thread (useCompiled), then renders as R3F would. Without it, a chapter's
 * first frame compiled its shaders synchronously: up to ~100 ms of jank as
 * each chapter scrolled in. A positive priority hands rendering to this
 * callback; the scenes' own frame callbacks still run first, every frame.
 */
function CompileGate({ onFirstFrame }: { onFirstFrame?: () => void }) {
  const ready = useCompiled();
  const first = useRef(true);
  /** The frame after a catch-up compile draws whatever is left (so nothing can hold the canvas for good). */
  const caughtUp = useRef(false);
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, invalidate } = get();
    setWake(gl, () => invalidate());
  }, [get]);
  // First in every frame, before anything draws (the contact shadows draw in the frame's middle): a world that arrived
  // after the canvas (its model and fonts load first), or a late part, with shaders not built or still linking, would
  // make the frame wait for them (several hundred milliseconds on a phone). Compile them off the main thread first;
  // nothing draws until they are ready.
  useFrame(({ gl, scene, camera }) => {
    if (!ready.current || framesHeld(gl)) return;
    if (!caughtUp.current && unready(gl, scene)) {
      caughtUp.current = true;
      holdFrames(gl, compileAll(gl, scene as THREE.Scene, camera));
    }
  }, -1);
  useFrame(({ gl, scene, camera }) => {
    // Also held while a scene that came later is still warming up (holdFrames).
    if (!ready.current || framesHeld(gl)) return;
    caughtUp.current = false;
    gl.render(scene, camera);
    if (first.current) {
      first.current = false;
      onFirstFrame?.();
    }
  }, 1);
  return null;
}

/**
 * The canvas every desk scene renders into: transparent, on-demand, soft
 * shadows, Neutral tone mapping. Events come from `stage` (usually the
 * section), so HTML under the canvas stays clickable.
 */
export function DeskCanvas({
  stage,
  children,
  className = "desk-canvas",
  onFirstFrame,
}: {
  stage: RefObject<HTMLElement | null>;
  children: ReactNode;
  className?: string;
  /** Called once, right after the first frame that shows the scene (a still can give way then). */
  onFirstFrame?: () => void;
}) {
  return (
    <Canvas
      className={className}
      // Basic from the start: the soft-shadow patch needs the plain depth map, and three r187
      // no longer has the PCFSoftShadowMap r3f would otherwise begin with (it warns).
      shadows="basic"
      frameloop="demand"
      dpr={[1, 1.75]}
      // Measure the canvas on resize only: on scroll r3f would read every canvas's box (forced layouts mid-scroll),
      // and the pointer mapping below reads the box live anyway.
      resize={{ scroll: false, debounce: { scroll: 0, resize: 50 } }}
      gl={(defaults) => {
        try {
          return new THREE.WebGLRenderer({ ...defaults, alpha: true, antialias: true, powerPreference: "high-performance" });
        } catch (error) {
          // No context after all (a blocklisted GPU, WebGL switched off): every chapter falls back.
          markWebGLFailed();
          throw error;
        }
      }}
      eventSource={stage as RefObject<HTMLElement>}
      onCreated={({ gl, setEvents }) => {
        // Map the pointer against where the canvas is on screen right now, so
        // hover and drag line up anywhere on the page, not only at the top.
        setEvents({
          compute: (event, state) => {
            const r = state.gl.domElement.getBoundingClientRect();
            state.pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
            state.raycaster.setFromCamera(state.pointer, state.camera);
          },
        });
        gl.toneMapping = THREE.NeutralToneMapping;
        // Matched so white paper on the desk reads as bright as the HTML mat under it.
        gl.toneMappingExposure = 1.24;
        gl.setClearColor(0x000000, 0);
        // Reading compile status right after each compile stalls the main thread.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      }}
    >
      <DeskSoftShadows />
      {children}
      <CompileGate onFirstFrame={onFirstFrame} />
    </Canvas>
  );
}

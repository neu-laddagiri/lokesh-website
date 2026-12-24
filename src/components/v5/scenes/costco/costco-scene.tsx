"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, writeStyle } from "@/components/v4/desk/kit/hooks";
import { metal, plastic, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, placeCamera, type Shot } from "@/components/v5/story/camera";
import { ease, passThrough, settle, span, type Passage, type StoryClock } from "@/components/v5/story/clock";
import { ABOVE, AROUND, declutter, makeTags, measureTags, retext, type Tag, type TagSpec } from "@/components/v5/story/declutter";
import { LABELS } from "./labels";
import { SiteModel } from "./site-model";
import { SITE_FROM, SITE_UNTIL, STEP, WINDOWS, built } from "./steps";

const TERRAIN = "/v5/models/chile-terrain.glb";
const ROUTE = "/v5/models/chile-route.glb";

/*
 * Units: centimetres of model on the desk. The region is a 72 x 50 cm contour model (1 cm = 2 km); the site model is
 * 1:500 (1 cm = 5 m). Three.js is Y-up: north on the map is -Z, so a camera to the south (+Z) reads it the right way up.
 * Only one model is on stage at a time; the dive into the pin (an iris in the page) hides the cut between them.
 */

const DIVE = STEP.land; // the cut from the region to the site
const RISE = STEP.next; // the cut back
/** The iris starts to close this long before each cut, and is open again this long after it. */
const CLOSE = 0.14;
const OPEN = 0.16;
/** Nobody rests behind the closed iris: the story plays through both cuts by itself. */
const CUTS: readonly Passage[] = [
  [DIVE - CLOSE, DIVE + OPEN],
  [RISE - CLOSE, RISE + OPEN],
];

/*
 * Site coordinates on the desk (cm, 1:500): the lot is 60 x 40, the building x -14.5 to 14.5, z -12.4 to 7.6, the
 * entrance at x -5.4 on the front (z 7.6), the east lot x 17 to 27, the docks along z -12.4. Wide shots fit the
 * stage's width; close-ups do not.
 */
const W = 2.15; // fit for whole-model shots
const SHOTS: readonly Shot[] = [
  // The region.
  ...hold(STEP.brief, { pos: [4, 74, 70], look: [6, -2, 6], fit: W }, { pos: [2, 66, 64], look: [6, -1, 6], fit: W }, 0, 0.97),
  ...hold(STEP.where, { pos: [-4, 46, 48], look: [-3, 0, 4], fit: 1.6 }, { pos: [2, 36, 40], look: [3, 0, 5], fit: 1.5 }, 0.14, 0.7),
  { at: DIVE - 0.2, pos: [8, 20, 26], look: [11, 0.6, 9], fov: 30, fit: 1.2 },
  { at: DIVE - 0.02, pos: [12.1, 6, 13.2], look: [12.1, 0.6, 9.83], fov: 30 },
  // The site, after the cut. Models sit low and left of centre: Figure 9 takes the stage's top right.
  { at: DIVE, pos: [-6, 16, 22], look: [-2, 0, 2], cut: true },
  ...hold(STEP.land, { pos: [-16, 46, 50], look: [5, -3, -2], fit: 1.6 }, { pos: [-8, 44, 50], look: [5, -3, -2], fit: 1.6 }, 0.36, 0.97),
  ...hold(STEP.building, { pos: [-40, 24, 38], look: [4, 0, -4], fit: 1.35 }, { pos: [-30, 21, 42], look: [5, 0, -4], fit: 1.35 }),
  ...hold(STEP.site, { pos: [-4, 50, 46], look: [8, -4, 2], fit: 1.6 }, { pos: [4, 48, 48], look: [8, -4, 2], fit: 1.6 }),
  ...hold(STEP.inside, { pos: [-20, 22, 24], look: [0, -1, -4] }, { pos: [-12, 20, 26], look: [1, -1, -4] }),
  ...hold(STEP.chile, { pos: [0, 16, 32], look: [9, -2, 5] }, { pos: [6, 15, 32], look: [10, -2, 5] }),
  ...hold(STEP.green, { pos: [-6, 34, 20], look: [4, 0, -4], fit: 1.25 }, { pos: [2, 34, 22], look: [4, 0, -4], fit: 1.25 }),
  ...hold(STEP.people, { pos: [-13, 7, 22], look: [-3, 0, 8] }, { pos: [-7, 6.5, 22], look: [-2.5, 0, 8] }),
  ...hold(STEP.stock, { pos: [24, 20, -26], look: [2, -2, -6] }, { pos: [16, 18, -28], look: [2, -2, -6] }),
  ...hold(STEP.open, { pos: [-38, 34, 44], look: [6, -4, 0], fit: 1.6 }, { pos: [-26, 32, 48], look: [6, -4, 0], fit: 1.6 }),
  ...hold(STEP.reserve, { pos: [-40, 28, 20], look: [-6, -2, -12], fit: 1.3 }, { pos: [-36, 26, 26], look: [-6, -2, -12], fit: 1.3 }),
  ...hold(STEP.scale, { pos: [44, 70, 230], look: [44, 34, -4], fit: 1.6 }, { pos: [38, 76, 240], look: [44, 34, -4], fit: 1.6 }, 0.2, 0.97),
  { at: RISE, pos: [0, 64, 58], look: [0, 0, 1], fov: 30, cut: true, fit: W },
  ...hold(STEP.next, { pos: [-2, 60, 56], look: [0, 0, 2], fit: W }, { pos: [-6, 56, 54], look: [0, 0, 2], fit: W }, 0.2, 0.97),
];

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; onReady: () => void };

export default function CostcoScene({ stage, clock, onReady }: Props) {
  return (
    <DeskCanvas stage={stage} className="cc-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: { stage: RefObject<HTMLDivElement | null>; clock: StoryClock }) {
  const dark = useDarkTheme();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const region = useRef<THREE.Group>(null);
  const site = useRef<THREE.Group>(null);
  const anchors = useMemo(() => new Map<string, THREE.Vector3>(), []);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const moving = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const iris = useRef<HTMLElement | null>(null);
  const tags = useRef<Tag[]>([]);

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => passThrough(clock, CUTS), [clock]);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  // Compile everything once the world (and its late parts) is here, so nothing compiles mid-scroll.
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => {
      warmUp(gl, scene, camera).then(() => {
        if (live) invalidate();
      });
    }, 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [gl, scene, camera, invalidate]);
  useEffect(() => {
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __costco?: unknown }).__costco = get();
  }, [get]);
  useEffect(() => {
    // Deep enough for the scale step's pull-back.
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 0.5;
    cam.far = 5000;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    tags.current = makeTags([...el.querySelectorAll<HTMLElement>("[data-label]")], specOf);
    iris.current = el.querySelector<HTMLElement>(".cc-iris");
  }, [stage]);
  useEffect(() => measureTags(tags.current), [size.width]);

  // The clock moves first (priority -1), so every part reads this frame's story time, not last frame's.
  useFrame((_, dt) => {
    moving.current = clock.advance(Math.min(dt, 0.05));
  }, -1);

  useFrame(() => {
    const t = clock.shown;

    // A little parallax with the pointer: the model turns toward it.
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.07 : 0;
    const wantPitch = p.active ? -p.y * 0.035 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    placeCamera(camera, SHOTS, t, orbit.current, look);
    camera.updateMatrixWorld();

    const onSite = t >= SITE_FROM && t < SITE_UNTIL;
    if (region.current) region.current.visible = !onSite;
    if (site.current) site.current.visible = onSite;

    // The dive: a yellow iris opens from the pin's head, covers the cut, and closes on the site.
    const ir = iris.current;
    if (ir) {
      const cover = Math.hypot(size.width, size.height);
      let r = 0;
      let cx = size.width / 2;
      let cy = size.height / 2;
      if (t > DIVE - CLOSE && t < DIVE) {
        r = ease(t, DIVE - CLOSE, DIVE) * cover;
        const pin = anchors.get("warehouse");
        if (pin) {
          v.copy(pin).project(camera);
          cx = (v.x * 0.5 + 0.5) * size.width;
          cy = (-v.y * 0.5 + 0.5) * size.height;
        }
      } else if (t >= DIVE && t < DIVE + OPEN) {
        r = (1 - ease(t, DIVE, DIVE + OPEN)) * cover;
      } else if (t > RISE - CLOSE && t < RISE) {
        r = ease(t, RISE - CLOSE, RISE) * cover;
      } else if (t >= RISE && t < RISE + OPEN) {
        r = (1 - ease(t, RISE, RISE + OPEN)) * cover;
      }
      writeStyle(ir, "clip-path", r > 0.5 ? `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)` : "circle(0px at 50% 50%)", "circle(0px at 50% 50%)");
    }

    // Words on the model, kept on the stage and off each other.
    aimTags(tags.current, t, camera, anchors, size.width, size.height, v);
    const sliding = declutter(tags.current, size.width, size.height);

    if (moving.current || turning || sliding) invalidate();
  });

  return (
    <>
      {/* By night the lamp rests on whatever the story is looking at. */}
      <DeskLights dark={dark} pointer={pointer} areaW={74} areaH={52} lampRest={() => [look.x, look.z]} />
      <group ref={region}>
        <Region clock={clock} anchors={anchors} />
      </group>
      <group ref={site} visible={false}>
        <SiteModel clock={clock} anchors={anchors} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the region */

const lift = (k: number, t: number) => (1 - settle(t, 0.08 + k * 0.03, 0.42 + k * 0.03)) * (k + 1) * 1.15;

/** The layers float apart at the start and settle into the model as the first step plays. */
function settleLayers(layers: readonly { obj: THREE.Object3D; k: number; y: number }[], t: number) {
  for (const l of layers) l.obj.position.y = l.y + lift(l.k, t);
}

function setUniform(u: { value: number }, v: number) {
  u.value = v;
}

/** The story's subject (pins, parts, counts) keeps its place; the map's names make room for it. */
function specOf(el: HTMLElement): TagSpec {
  switch (el.dataset.kind) {
    case "pin":
      return { rank: 5, gap: 8, places: ABOVE };
    case "part":
    case "count":
      return { rank: 4, gap: 6, places: AROUND };
    case "place":
      return { rank: 2, gap: 0, places: AROUND };
    case "sea":
      return { rank: 0, gap: 0, places: AROUND };
    default:
      return { rank: 1, gap: 0, places: AROUND };
  }
}

/** Each label's anchor on the stage this frame and how much it shows (in its window); counters get their running count. */
function aimTags(tags: readonly Tag[], t: number, camera: THREE.Camera, anchors: Map<string, THREE.Vector3>, w: number, h: number, v: THREE.Vector3) {
  for (const tag of tags) {
    const id = tag.el.dataset.label!;
    const def = LABELS.find((l) => l.id === id);
    const at = anchors.get(id);
    if (!def || !at) {
      tag.o = 0;
      continue;
    }
    const o = Math.min(span(t, def.from - 0.05, def.from + 0.2), 1 - span(t, def.until - 0.25, def.until - 0.05));
    v.copy(at).project(camera);
    tag.x = (v.x * 0.5 + 0.5) * w;
    tag.y = (-v.y * 0.5 + 0.5) * h;
    tag.o = o > 0.01 && v.z < 1 ? o : 0;
    if (def.kind === "count" && o > 0) {
      const text = id === "stalls" ? `${built(WINDOWS.stalls, t)} of ${WINDOWS.stalls.total} stalls` : `${built(WINDOWS.staff, t)} of about ${WINDOWS.staff.total} staff`;
      retext(tag, text);
    }
  }
}

function Region({ clock, anchors }: { clock: StoryClock; anchors: Map<string, THREE.Vector3> }) {
  const terrain = useGLTF(TERRAIN, false, true);
  const route = useGLTF(ROUTE, false, true);
  const draw = useRef({ value: 0 });

  const { layers, routeMesh, mats } = useMemo(() => {
    const top = withFibres(new THREE.MeshStandardMaterial({ color: "#efe8da", roughness: 0.86 }), 72, 50, 0.35);
    const edge = new THREE.MeshStandardMaterial({ color: "#a37f55", roughness: 0.92 });
    const sea = new THREE.MeshStandardMaterial({ color: "#a8bcc7", roughness: 0.78 });
    const tape = new THREE.MeshStandardMaterial({ color: "#d63b2a", roughness: 0.55 });
    tape.onBeforeCompile = (s) => {
      s.uniforms.uDraw = draw.current;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aRoute;\nvarying float vRoute;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoute = aRoute;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uDraw;\nvarying float vRoute;")
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vRoute > uDraw) discard;");
    };

    const W = 72.1;
    const H = 49.7;
    const layers: { obj: THREE.Object3D; k: number; y: number }[] = [];
    terrain.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const g = o.geometry as THREE.BufferGeometry;
        if (!g.attributes.normal) g.computeVertexNormals();
        // The role is the Blender material's name, kept on first sight (the swap below would hide it on a rerun).
        const name: string = (o.userData.role ??= (o.material as THREE.Material).name);
        if (name === "Print" || name === "Sea") {
          // Planar UVs over the whole region (the paper grain keeps one size everywhere).
          const pos = g.attributes.position;
          const uv = new Float32Array(pos.count * 2);
          const w = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) {
            w.fromBufferAttribute(pos, i);
            o.localToWorld(w);
            uv[i * 2] = (w.x + W / 2) / W;
            uv[i * 2 + 1] = (w.z + H / 2) / H;
          }
          g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        }
        o.material = name === "Print" ? top : name === "Sea" ? sea : edge;
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    for (const c of terrain.scene.children) {
      const m = /^Layer_(\d+)/.exec(c.name);
      if (m) layers.push({ obj: c, k: Number(m[1]), y: (c.userData.baseY ??= c.position.y) });
    }

    // Assigned inside traverse, which TypeScript cannot follow.
    let routeMesh = null as THREE.Mesh | null;
    route.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const g = o.geometry as THREE.BufferGeometry;
        if (!g.attributes.normal) g.computeVertexNormals();
        const uv = g.attributes.uv;
        const a = new Float32Array(uv.count);
        for (let i = 0; i < uv.count; i++) a[i] = uv.getX(i);
        g.setAttribute("aRoute", new THREE.BufferAttribute(a, 1));
        o.material = tape;
        o.castShadow = true;
        routeMesh = o;
      }
    });
    return { layers, routeMesh, mats: { top, edge, sea, tape } };
  }, [terrain, route, draw]);

  // Anchors for pins and words.
  useEffect(() => {
    const get = (n: string) => route.scene.getObjectByName(n)?.position.clone();
    const wh = get("Anchor_Warehouse");
    const xd = get("Anchor_CrossDock");
    const port = get("Anchor_Port");
    const scl = get("Anchor_Santiago");
    if (wh) anchors.set("warehouse", wh.clone().add(new THREE.Vector3(0, 2.7, 0)));
    if (xd) anchors.set("crossdock", xd.clone().add(new THREE.Vector3(0, 2.7, 0)));
    if (port) anchors.set("valparaiso", port.clone().add(new THREE.Vector3(1.2, 0.6, 0)));
    if (scl) anchors.set("santiago", scl.clone().add(new THREE.Vector3(0, 1.2, 0)));
    if (scl) anchors.set("greater", scl.clone().add(new THREE.Vector3(0, 1.5, 0)));
    if (port) anchors.set("region", port.clone().add(new THREE.Vector3(4, 1.5, 5)));
    anchors.set("pacific", new THREE.Vector3(-33.5, 0.3, 4));
    anchors.set("pacific2", new THREE.Vector3(-33.5, 0.3, 4));
    anchors.set("andes", new THREE.Vector3(30, 5.5, -4));
    if (routeMesh) {
      const g = routeMesh.geometry as THREE.BufferGeometry;
      const a = g.attributes.aRoute;
      // Partway along the road; on a phone further from the cross-dock, whose name would cover it.
      const along = window.innerWidth < 761 ? 0.3 : 0.42;
      let best = 0;
      for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - along) < Math.abs(a.getX(best) - along)) best = i;
      anchors.set("ruta68", new THREE.Vector3().fromBufferAttribute(g.attributes.position, best).add(new THREE.Vector3(0, 0.9, 0)));
    }
  }, [route, routeMesh, anchors]);

  useEffect(
    () => () => {
      for (const m of Object.values(mats)) m.dispose();
    },
    [mats],
  );

  const wh = route.scene.getObjectByName("Anchor_Warehouse")?.position;
  const xd = route.scene.getObjectByName("Anchor_CrossDock")?.position;

  useFrame(() => {
    const t = clock.shown;
    settleLayers(layers, t);
    setUniform(draw.current, t >= STEP.next ? 1 : ease(t, STEP.where + 0.25, STEP.where + 0.8));
  });

  return (
    <group>
      <primitive object={terrain.scene} />
      <primitive object={route.scene} />
      {wh ? <Pin at={wh} clock={clock} from={STEP.where + 0.05} /> : null}
      {/* From 2032, if it does well: the Valparaíso region and more of Greater Santiago, as zones, not sites. */}
      {wh ? <Zone clock={clock} at={[-22, 0.62, -9]} radii={[9, 7]} /> : null}
      {wh ? <Zone clock={clock} at={[15, 0.92, 7.5]} radii={[7, 6]} /> : null}
      {xd ? <Pin at={xd} clock={clock} from={STEP.where + 0.55} /> : null}
    </group>
  );
}

/** A soft yellow zone laid over the model (a planner's wash), for the expansion step. */
function Zone({ clock, at, radii }: { clock: StoryClock; at: readonly [number, number, number]; radii: readonly [number, number] }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#ffd21f", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    [],
  );
  const geo = useMemo(() => new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), []);
  useEffect(
    () => () => {
      mat.dispose();
      geo.dispose();
    },
    [mat, geo],
  );
  useFrame(() => {
    const k = ease(clock.shown, STEP.next + 0.25, STEP.next + 0.6);
    washZone(ref.current, mat, k, radii);
  });
  return <mesh ref={ref} geometry={geo} material={mat} position={[at[0], at[1] + 6, at[2]]} renderOrder={2} visible={false} />;
}

function washZone(m: THREE.Mesh | null, mat: THREE.MeshBasicMaterial, k: number, radii: readonly [number, number]) {
  if (!m) return;
  m.visible = k > 0.001;
  // Laid over the top of the relief: a flat wash a little above the highest card it covers.
  m.scale.set(radii[0] * (0.6 + 0.4 * k), 1, radii[1] * (0.6 + 0.4 * k));
  mat.opacity = 0.32 * k;
}

const PIN = "/v5/models/map-pin.glb";

/** The modelled drafting pin (tip at its origin), dropping in with a small bounce. */
function Pin({ at, clock, from }: { at: THREE.Vector3; clock: StoryClock; from: number }) {
  const ref = useRef<THREE.Group>(null);
  const { scene } = useGLTF(PIN, false, true);
  const pin = useMemo(() => {
    const c = scene.clone(true);
    const mats = { head: plastic("#ffd21f"), needle: metal("#c9ccd0", 0.25) };
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
        o.material = role === "Metal" ? mats.needle : mats.head;
        o.castShadow = true;
      }
    });
    return { c, mats };
  }, [scene]);
  useEffect(() => () => Object.values(pin.mats).forEach((m) => m.dispose()), [pin]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = clock.shown;
    const s = span(t, from, from + 0.22);
    const fall = 1 - s;
    const bounce = Math.sin(span(t, from + 0.22, from + 0.34) * Math.PI) * 0.5 * (s >= 1 ? 1 : 0);
    dropPin(g, at, t >= from - 0.01 || t >= STEP.next, t >= STEP.next ? 0 : 22 * fall * fall + bounce);
  });
  return (
    <group ref={ref}>
      <primitive object={pin.c} />
    </group>
  );
}

function dropPin(g: THREE.Object3D, at: THREE.Vector3, visible: boolean, lift: number) {
  g.visible = visible;
  g.position.set(at.x, at.y + lift, at.z);
}

useGLTF.preload(PIN, false, true);
useGLTF.preload(TERRAIN, false, true);
useGLTF.preload(ROUTE, false, true);

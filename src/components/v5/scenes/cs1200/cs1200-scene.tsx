"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, writeStyle, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { showLabel } from "@/components/v5/story/declutter";
import { metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import type { StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { CS1200 } from "@/lib/v5/cs1200";
import { LABELS } from "./labels";
import {
  BASE,
  BEAD,
  BEAD_REST,
  BR,
  CORK,
  DROP,
  PILES,
  PIN,
  ROD,
  RZ,
  SLIP,
  WEEK_BEAD,
  beadPose,
  branchAngle,
  dropPose,
  mover,
  pinPose,
  pinsIn,
  slipPose,
  weekX,
} from "./layout";
import { blankPrint, paintCork, paintGrain, paintPlate, paintSlip, plateSize, slipSize, type Fonts } from "./paint";
import { STEP } from "./steps";

const KIT = "/v5/models/cs1200-kit.glb";

/*
 * Units: centimetres on the desk. The bead frame stands on its base at the origin, its rods along x at z = RZ, the
 * cork pad and the title plate in front of it. Wide shots fit the stage's width; close ones fit a little less.
 */

type V3 = readonly [number, number, number];

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the desk (degrees) and its distance (cm). */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit?: number): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

/** The stage is about square on a wide screen: shots are framed for that, and stand back on narrower (phone) stages. */
const W = 1;
const SHOTS: readonly Shot[] = [
  // The seminar: the whole frame, then down to the week beads as they are counted.
  ...hold(STEP.seminar, aim([0, 18.5, -2], -15, 14, 122, W), aim([1.5, 11, -3], -9, 11, 108, W), 0, 0.97),
  // Campus: over the cork pad as the slips are pinned.
  ...hold(STEP.campus, aim([-17.2, 3.6, 4.6], -12, 50, 46, W), aim([-17.2, 3.6, 4.6], -5, 47, 44, W)),
  // The droplets slide along the middle rod.
  ...hold(STEP.droplets, aim([2.5, 16.2, -3], 9, 9, 106, W), aim([3.5, 16.2, -3], 4, 9, 104, W)),
  // The repository rod: the bead takes the open branch.
  ...hold(STEP.branch, aim([-5.5, 29.6, -4], -12, 8, 72, W), aim([-4, 29.8, -4], -7, 8, 70, W)),
  // The branch comes down into its joint; the bead rides on through.
  ...hold(STEP.merge, aim([6, 29.6, -4], 8, 8, 74, W), aim([8, 29.4, -4], 12, 8, 76, W)),
  // The count: everything on the frame.
  ...hold(STEP.count, aim([0, 19, -1], -16, 16, 124, W), aim([0, 19, -1], -10, 15, 120, W), 0.18, 0.97),
];

const ANCHORS: ReadonlyMap<string, V3> = new Map<string, V3>([
  ["campus", [-17.5, BASE.t + CORK.t + 2.35, SLIP.pinZ]],
  ["resume", [BEAD_REST.x, BEAD_REST.y + BEAD.r + 0.5, RZ]],
  ["merged", [BR.m, ROD.repo + 1.0, RZ]],
  ["sumWeeks", [PILES.weeks, ROD.weeks + WEEK_BEAD.r + 0.5, RZ]],
  ["sumCampus", [-17.5, BASE.t + CORK.t + 2.35, SLIP.pinZ]],
  ["sumDrops", [PILES.drops, ROD.drops + DROP.ring + 0.6, RZ]],
  ["sumPr", [BEAD.end, ROD.repo + BEAD.r + 0.5, RZ]],
]);

export default function Cs1200Scene({ stage, clock, onReady }: SceneProps) {
  // The canvas shows once the frame is painted and compiled (World says so), not at the desk's first frame: the kit
  // loads inside Suspense, after the canvas's own compile has run on an empty scene.
  return (
    <DeskCanvas stage={stage} className="cs12-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
type Kit = Map<string, Part>;

/**
 * A copy of a geometry with plain float attributes. The compressed kit stores positions as normalized integers;
 * baking the node's dequantization transform into them would clamp anything larger than a unit.
 */
function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

const leases = new WeakMap<object, { n: number; timer: ReturnType<typeof setTimeout> | null }>();

/**
 * An effect's hold on something it must dispose when the scene goes. React runs a cleanup and the same effect again
 * at once when it checks a component in development; disposing there would free what is still in use, so the dispose
 * waits a tick and is called off if the effect takes hold again.
 */
function lease(owner: object, dispose: () => void) {
  let l = leases.get(owner);
  if (!l) leases.set(owner, (l = { n: 0, timer: null }));
  const held = l;
  held.n++;
  if (held.timer) {
    clearTimeout(held.timer);
    held.timer = null;
  }
  return () => {
    held.n--;
    if (held.n > 0) return;
    held.timer = setTimeout(() => {
      held.timer = null;
      if (held.n > 0) return;
      leases.delete(owner);
      dispose();
    }, 0);
  };
}

/** Every Proto_ part of the kit at its true size (cm), one geometry per material. */
function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const kit = useMemo(() => {
    const out: Kit = new Map();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A part with several materials loads as a group Proto_X of meshes Proto_X_1...: walk up to the part.
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => lease(kit, () => kit.forEach((part) => part.forEach((p) => p.geometry.dispose()))), [kit]);
  return kit;
}

/* ---------------------------------------------------------------- materials by role */

function repeating(c: HTMLCanvasElement, gl: THREE.WebGLRenderer, x: number, y: number) {
  const t = printTexture(c, gl);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

/**
 * A print on the kit's UVs (glTF: v runs down the image). Its canvas is made blank at full size, and painted into once
 * the fonts are in: the world's warm-up uploads every texture as soon as it mounts, and a texture's storage keeps the
 * size it was first uploaded at.
 */
function print(gl: THREE.WebGLRenderer, size: readonly [number, number], color: string) {
  const t = printTexture(blankPrint(size, color), gl);
  t.flipY = false;
  return t;
}

/** Pixels per centimetre for the slips and the plate: crisp at the closest shot, less on phones. */
const ppcFor = (narrow: boolean) => (narrow ? 70 : 110);

/**
 * Glass drops without a transmission pass: the middle lets the mat show through, the rim darkens and closes up (where
 * real glass bends the darker room round it and mirrors more of it), under a clear coat for the sharp highlights.
 */
function glassDrop() {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#e2eff3",
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    ior: 1.5,
    specularIntensity: 1,
    envMapIntensity: 2.2,
    transparent: true,
    depthWrite: false,
  });
  // The rim's colour follows the theme (see glassTheme): dark against the pale mat, pale where the lamp catches it.
  const rim = { value: new THREE.Color(0.07, 0.13, 0.16) };
  const core = { value: 0.1 };
  m.userData.glass = { rim, core };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassRim = rim;
    shader.uniforms.uGlassCore = core;
    shader.fragmentShader = `uniform vec3 uGlassRim;\nuniform float uGlassCore;\n${shader.fragmentShader}`.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      {
        float facing = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
        float edge = pow( 1.0 - facing, 1.25 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uGlassRim, edge * 0.92 );
        diffuseColor.a = mix( uGlassCore, 0.97, edge );
      }`,
    );
  };
  m.customProgramCacheKey = () => "cs1200-glass-drop";
  return m;
}

/** The glass by day (a dark rim on the pale mat) or by night (a pale rim, catching the lamp, on the dark mat). */
function glassTheme(m: THREE.Material, dark: boolean) {
  const g = m.userData.glass as { rim: { value: THREE.Color }; core: { value: number } } | undefined;
  if (!g) return;
  if (dark) g.rim.value.setRGB(0.78, 0.85, 0.88);
  else g.rim.value.setRGB(0.07, 0.13, 0.16);
  g.core.value = dark ? 0.34 : 0.1;
}

function makeRoles(gl: THREE.WebGLRenderer, narrow: boolean) {
  const grain = paintGrain();
  const ppc = ppcFor(narrow);
  const std = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness });
  const slips = CS1200.commitments.map(() =>
    withFibres(new THREE.MeshStandardMaterial({ map: print(gl, slipSize(ppc), "#f7f5ef"), roughness: 0.85 }), SLIP.w, SLIP.d, 0.3),
  );
  return {
    // The base's top is 62 x 20 cm on UVs 0..1: a 24 cm tile of grain.
    Birch: new THREE.MeshStandardMaterial({ color: "#f0ddb8", map: repeating(grain, gl, BASE.w / 24, BASE.d / 24), roughness: 0.66 }),
    Ply: std("#e3cc9f", 0.78),
    PlyDark: std("#c9a977", 0.8),
    // The frame's UVs run along its grain, 20 cm to a unit.
    Frame: new THREE.MeshStandardMaterial({ color: "#e6c995", map: repeating(grain, gl, 0.85, 0.85), roughness: 0.58 }),
    // Satin steel: thin rods mirror the dark horizon if fully metallic, so a little of it is lit like paint.
    Steel: new THREE.MeshPhysicalMaterial({ color: "#d4d8dc", metalness: 0.78, roughness: 0.34 }),
    WeekBead: new THREE.MeshPhysicalMaterial({ color: "#f6f4ee", roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08 }),
    Glass: glassDrop(),
    Bead: plastic("#ffd21f"),
    Cork: new THREE.MeshStandardMaterial({ map: repeating(paintCork(), gl, (CORK.x1 - CORK.x0) / 6, (CORK.z1 - CORK.z0) / 6), roughness: 0.95 }),
    Paper: std("#f2f0ea", 0.87),
    PinHead: new THREE.MeshPhysicalMaterial({ color: "#4a5260", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
    Needle: metal("#cfd2d6", 0.22),
    Graphite: new THREE.MeshPhysicalMaterial({ color: "#4a5260", metalness: 0.5, roughness: 0.42 }),
    PlatePrint: new THREE.MeshPhysicalMaterial({ map: print(gl, plateSize(ppc * 0.9), "#4b5361"), metalness: 0.45, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    slips,
  };
}
type Roles = ReturnType<typeof makeRoles>;

function disposeRoles(roles: Roles) {
  const { slips, ...single } = roles;
  const all: THREE.Material[] = [...Object.values(single), ...slips];
  for (const m of all) {
    (m as THREE.MeshStandardMaterial).map?.dispose();
    m.dispose();
  }
}

function useRoles(narrow: boolean) {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => makeRoles(gl, narrow), [gl, narrow]);
  useEffect(() => lease(roles, () => disposeRoles(roles)), [roles]);
  return roles;
}

const matFor = (roles: Roles, role: string, slip = 0): THREE.Material =>
  role === "SlipPrint" ? roles.slips[slip] : ((roles as unknown as Record<string, THREE.Material>)[role] ?? roles.Paper);

/** Paints into a print's own canvas (the size its texture was made at) and sends it up again. */
function repaint(t: THREE.Texture | null, paint: (c: HTMLCanvasElement) => void) {
  const c = t?.image as HTMLCanvasElement | undefined;
  if (!t || !c) return;
  paint(c);
  t.needsUpdate = true;
}

/** Paints the slips and the plate, one print per task. */
async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean) {
  const ppc = ppcFor(narrow);
  for (let i = 0; i < roles.slips.length; i++) {
    await yieldToMain();
    if (!alive()) return;
    repaint(roles.slips[i].map, (c) => paintSlip(c, CS1200.commitments[i], fonts, ppc));
  }
  await yieldToMain();
  if (!alive()) return;
  repaint(roles.PlatePrint.map, (c) => paintPlate(c, fonts, ppc * 0.9));
}

/* ---------------------------------------------------------------- posing (mutations live here, not in hooks) */

type Rig = {
  weeks: (THREE.Object3D | null)[];
  drops: (THREE.Object3D | null)[];
  slips: (THREE.Object3D | null)[];
  pins: (THREE.Object3D | null)[];
  branch: THREE.Object3D | null;
  bead: THREE.Object3D | null;
};

function poseRig(r: Rig, t: number) {
  r.weeks.forEach((o, k) => {
    if (o) o.position.x = weekX(k, t);
  });
  r.drops.forEach((o, j) => {
    if (!o) return;
    const p = dropPose(j, t);
    o.position.x = p.x;
    o.rotation.z = p.swing;
  });
  r.slips.forEach((o, i) => {
    if (!o) return;
    const p = slipPose(i, t);
    o.visible = p.on;
    o.position.set(SLIP.x[i] + p.dx, p.y, SLIP.z);
    o.rotation.set(p.tilt, p.yaw, 0);
  });
  r.pins.forEach((o, i) => {
    if (!o) return;
    const p = pinPose(i, t);
    o.visible = p.on;
    o.position.set(SLIP.x[i], p.y, SLIP.pinZ);
  });
  if (r.branch) r.branch.rotation.z = branchAngle(t);
  if (r.bead) {
    const p = beadPose(t);
    r.bead.position.set(p.x, p.y, RZ);
    r.bead.rotation.z = p.rot;
  }
}

function reveal(o: THREE.Object3D | null) {
  if (o) o.visible = true;
}

/** The words that ride with the moving beads, projected onto the stage. */
const moverWidths = new Map<string, number>();
function placeMover(el: HTMLElement | null, t: number, camera: THREE.Camera, w: number, h: number, v: THREE.Vector3) {
  if (!el) return;
  const m = mover(t);
  if (!m || m.o <= 0.01) {
    showLabel(el, 0);
    return;
  }
  if (el.textContent !== m.text) el.textContent = m.text;
  let half = moverWidths.get(m.text);
  if (half === undefined) {
    half = el.offsetWidth / 2;
    moverWidths.set(m.text, half);
  }
  v.set(m.at[0], m.at[1], m.at[2]).project(camera);
  const x = Math.min(Math.max((v.x * 0.5 + 0.5) * w, half + 6), w - half - 6);
  const y = (-v.y * 0.5 + 0.5) * h;
  showLabel(el, v.z < 1 ? m.o : 0);
  writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
}

/* ---------------------------------------------------------------- the world */

function PartMesh({ part, roles, slip = 0, shadows = true }: { part: Part | undefined; roles: Roles; slip?: number; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((p, k) => (
        <mesh key={k} geometry={p.geometry} material={matFor(roles, p.role, slip)} castShadow={shadows && p.role !== "Glass"} receiveShadow />
      ))}
    </>
  );
}

function World({ stage, clock, onReady }: { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; onReady: () => void }) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const roles = useRoles(narrow);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const root = useRef<THREE.Group>(null);
  const rig = useRef<Rig>({ weeks: [], drops: [], slips: [], pins: [], branch: null, bead: null });
  const moverEl = useRef<HTMLElement | null>(null);
  const v = useMemo(() => new THREE.Vector3(), []);

  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: ANCHORS,
    name: "cs1200",
    warm: [fonts],
    text: (id, t) => {
      if (id !== "campus") return null;
      const n = pinsIn(t);
      return `${n} campus ${n === 1 ? "commitment" : "commitments"}`;
    },
  });

  useEffect(() => {
    moverEl.current = stage.current?.querySelector<HTMLElement>("[data-mover]") ?? null;
  }, [stage]);
  useEffect(() => {
    glassTheme(roles.Glass, dark);
    invalidate();
  }, [roles, dark, invalidate]);

  // The stage hands down a new onReady on each of its renders (each step): keep the latest, so a step change does not
  // paint and compile everything again.
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  // Hidden until its prints are painted and every material has compiled; then shown, and the stage told.
  useEffect(() => {
    if (!fonts) return;
    let live = true;
    const alive = () => live;
    const { gl, scene, camera: cam } = get();
    paintPrints(roles, fonts, narrow, alive)
      .then(() => (live ? warmUp(gl, scene, cam) : undefined))
      .then(() => {
        if (!live) return;
        reveal(root.current);
        invalidate();
        // Once the frame that shows the model has been drawn.
        requestAnimationFrame(() => requestAnimationFrame(() => live && ready.current()));
      });
    return () => {
      live = false;
    };
  }, [fonts, roles, narrow, get, invalidate]);

  useFrame(() => {
    const t = clock.shown;
    poseRig(rig.current, t);
    placeMover(moverEl.current, t, camera, size.width, size.height, v);
  });

  const drop = kit.get("Proto_Drop");
  const weekBead = kit.get("Proto_WeekBead");
  return (
    <>
      {/* A front sun: the frame stands 39 cm tall, and a low sun from behind would leave its face and the beads dark.
          By night the lamp rests on whatever the story is looking at. */}
      <DeskLights dark={dark} pointer={pointer} areaW={84} areaH={52} sun={[-38, 42]} lampRest={() => [look.x, look.z]} />
      <group ref={root} visible={false}>
        <PartMesh part={kit.get("Proto_Base")} roles={roles} />
        <PartMesh part={kit.get("Proto_Frame")} roles={roles} />
        <PartMesh part={kit.get("Proto_Rods")} roles={roles} />
        <PartMesh part={kit.get("Proto_Cork")} roles={roles} />
        <PartMesh part={kit.get("Proto_Plate")} roles={roles} />
        {Array.from({ length: WEEK_BEAD.count }, (_, k) => (
          <group
            key={k}
            ref={(g) => {
              rig.current.weeks[k] = g;
            }}
            position={[weekX(k, 0), ROD.weeks, RZ]}
          >
            <PartMesh part={weekBead} roles={roles} />
          </group>
        ))}
        {Array.from({ length: DROP.count }, (_, j) => (
          <group
            key={j}
            ref={(g) => {
              rig.current.drops[j] = g;
            }}
            position={[dropPose(j, 0).x, ROD.drops, RZ]}
          >
            <PartMesh part={drop} roles={roles} />
          </group>
        ))}
        <group
          ref={(g) => {
            rig.current.branch = g;
          }}
          position={[BR.s, ROD.repo, RZ]}
        >
          <PartMesh part={kit.get("Proto_Branch")} roles={roles} />
        </group>
        <group
          ref={(g) => {
            rig.current.bead = g;
          }}
          position={[BEAD.start, ROD.repo, RZ]}
        >
          <PartMesh part={kit.get("Proto_Bead")} roles={roles} />
        </group>
        {SLIP.x.map((x, i) => (
          <group
            key={`s${i}`}
            ref={(g) => {
              rig.current.slips[i] = g;
            }}
            position={[x, BASE.t + CORK.t, SLIP.z]}
            visible={false}
          >
            <PartMesh part={kit.get("Proto_Slip")} roles={roles} slip={i} shadows={false} />
          </group>
        ))}
        {SLIP.x.map((x, i) => (
          <group
            key={`p${i}`}
            ref={(g) => {
              rig.current.pins[i] = g;
            }}
            position={[x, BASE.t + CORK.t + SLIP.t - PIN.sink, SLIP.pinZ]}
            visible={false}
          >
            <PartMesh part={kit.get("Proto_Pin")} roles={roles} />
          </group>
        ))}
      </group>
    </>
  );
}

useGLTF.preload(KIT, false, true);

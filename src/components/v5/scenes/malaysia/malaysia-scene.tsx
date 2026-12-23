"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { metal, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { floatCopy } from "@/components/v5/kit/gltf";
import { warmUp } from "@/components/v5/kit/warm-up";
import type { Pose, Shot } from "@/components/v5/story/camera";
import { span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { CRISES, yearIndex } from "@/lib/v5/malaysia";
import { LABELS } from "./labels";
import {
  BAND,
  N,
  NORMAL,
  PLATE,
  PLINTH,
  RAIL,
  ROD,
  SLOPE,
  TAPE,
  TAPE_H,
  TAPE_W,
  ZERO,
  deficitH,
  gapH,
  investH,
  penPoint,
  savingH,
  tapePoint,
  yearX,
} from "./layout";
import { paintInk, paintScale, paintTape, type Fonts } from "./paint";
import { INK_FROM, STEP, W, penIndex, penReaches, waveK } from "./steps";

const KIT = "/v5/models/malaysia-kit.glb";

type V3 = readonly [number, number, number];

/*
 * Units: centimetres on the desk; the model's long axis is X (2000 on the left), its front +Z. See layout.ts.
 */

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the desk (degrees) and its distance (cm). `fit` is the stage aspect the shot was framed for. */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit?: number): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

const at = (time: number, p: Pose): Shot => ({ at: time, ...p });

/*
 * Each step's camera arrives early in the step and holds (drifting) to 0.97, so a step's finished state, the one reduced
 * motion shows, is seen from its own shot.
 *
 * Whole-model shots stand 100 cm off on a stage 1.5 wide or wider (the course page's finished model, about 2:1) and
 * further back on narrower ones: about 143 cm on the story's near-square stage, about 175 cm on a phone. Closer than
 * that, the near end's perspective pushes the model out of the frame.
 */
// A little right of the model's middle: seen from the left, its near end draws larger, which pushed it right.
const WIDE: V3 = [3, 14, -1];
const FAR = 100;
const FIT = 1.5;
const SHOTS: readonly Shot[] = [
  // Saving: the whole rail, from a little to the left, as the ply plates rise.
  at(STEP.saving, aim(WIDE, -16, 13, FAR, FIT)),
  at(STEP.saving + 0.97, aim(WIDE, -11, 14, FAR, FIT)),
  // Investment: square on, so plate heights compare fairly.
  at(STEP.investment + 0.3, aim(WIDE, -6, 12, FAR, FIT)),
  at(STEP.investment + 0.97, aim(WIDE, -3, 12, FAR - 1, FIT)),
  // The gap: in on the 2000s, where the surplus is widest, then back to the whole run as it narrows.
  at(STEP.gap + 0.3, aim([-12, 18, -2], -14, 13, 84, 1.05)),
  at(STEP.gap + 0.97, aim(WIDE, -7, 15, FAR, FIT)),
  // 2009: from the front right, 2000 to about 2012: the pen running up to the crisis, the tab under the rail, the band.
  at(STEP.gfc + 0.25, aim([-11, 17, -1], 17, 14, 84, 1.05)),
  at(STEP.gfc + 0.97, aim([-10, 17, -1], 12, 14, 82, 1.05)),
  // 2020: the same from the front left, a decade on.
  at(STEP.covid + 0.25, aim([8, 17, -1], -17, 14, 84, 1.05)),
  at(STEP.covid + 0.97, aim([9, 17, -1], -12, 14, 82, 1.05)),
  // Enough: the last decade from a little higher, the tape in view as the pen finishes; then the whole model, high
  // enough that the line on the tape reads under the plates.
  at(STEP.enough + 0.18, aim([11, 13, 0], -10, 21, 86, 1.05)),
  at(STEP.enough + 0.46, aim([13, 13, 0], -7, 21, 84, 1.05)),
  at(STEP.enough + 0.8, aim(WIDE, -12, 21, FAR, FIT)),
  at(STEP.enough + 0.97, aim(WIDE, -10, 21, FAR, FIT)),
];

const lifted = (p: [number, number, number], d: number): V3 => [p[0] + NORMAL[0] * d, p[1] + NORMAL[1] * d, p[2] + NORMAL[2] * d];

/**
 * Where each label is pinned. Tops of plates are named on their front edge. A deficit is named from the plinth right
 * under its tab, so the label sits in the clear space between the plinth and the tab.
 */
const Y = (year: number) => yearIndex(year);
const savingTop = (year: number): V3 => [yearX(Y(year)), ZERO + savingH(Y(year)) + 0.5, PLATE.sz];
const investTop = (year: number): V3 => [yearX(Y(year)), ZERO + investH(Y(year)) + 0.4, PLATE.iz];
const underTab = (year: number): V3 => [yearX(Y(year)), PLINTH.t + 0.05, RAIL.z];

const ANCHORS: ReadonlyMap<string, V3> = new Map<string, V3>([
  ["s2000", savingTop(2000)],
  ["s2026", savingTop(2026)],
  ["inv", investTop(2023)],
  ["peak", savingTop(2008)],
  ["narrow", savingTop(2026)],
  ["gfc", [yearX(Y(CRISES[0].year)), BAND.y + BAND.h + 0.4, BAND.z]],
  ["i2009", investTop(2009)],
  ["d2009", underTab(2009)],
  // Lower on its band than 2009's tag (still clear of the 2020 plates), so the two never run into each other.
  ["covid", [yearX(Y(CRISES[1].year)), BAND.y + BAND.h - 5.5, BAND.z]],
  ["i2020", investTop(2020)],
  ["d2021", underTab(2021)],
  ["g2000", lifted(penPoint(Y(2000)), 0.4)],
  ["g2026", lifted(penPoint(Y(2026)), 2.2)],
]);

export default function MalaysiaScene({ stage, clock, onReady }: SceneProps) {
  // Ready is reported by the world itself, once its prints are painted, its materials compiled and the model shows.
  return (
    <DeskCanvas stage={stage} className="mly-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- disposal */

const leases = new WeakMap<object, { n: number; timer: ReturnType<typeof setTimeout> | null }>();

/**
 * An effect's hold on something it disposes when the scene goes. React runs a cleanup and the same effect again at
 * once when it checks a component in development; disposing there would free programs and buffers still in use, so
 * the dispose waits a tick and is called off if the effect takes hold again (the pattern of banking/archive.ts).
 */
function lease(owner: object, dispose: () => void) {
  let l = leases.get(owner);
  if (!l) leases.set(owner, (l = { n: 0, timer: null }));
  const hold = l;
  hold.n++;
  if (hold.timer) {
    clearTimeout(hold.timer);
    hold.timer = null;
  }
  return () => {
    hold.n--;
    if (hold.n > 0) return;
    hold.timer = setTimeout(() => {
      hold.timer = null;
      if (hold.n > 0) return;
      leases.delete(owner);
      dispose();
    }, 0);
  };
}

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
type Kit = Map<string, Part>;

/** Every Proto_ part of the kit at its true size (cm), one geometry per material. */
function partsOf(scene: THREE.Object3D): Kit {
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
}

function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => partsOf(scene), [scene]);
  useEffect(() => lease(parts, () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose()))), [parts]);
  return parts;
}

/* ---------------------------------------------------------------- materials by role */

/** A one-pixel stand-in, so a printed material compiles with its map before the print is painted. */
function blank(color: string | null) {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = pen(c);
  if (color) {
    g.fillStyle = color;
    g.fillRect(0, 0, 1, 1);
  }
  return c;
}

/** A print on a kit part: the kit's UVs follow glTF (v runs down the image). */
function kitPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/**
 * The model's materials, by the kit's role names. Parts drawn as instances (plates, sleeves, tabs) have roles of their
 * own, never shared with a plain mesh: a material drawn both ways needs two programs.
 */
function makeRoles(gl: THREE.WebGLRenderer) {
  const ink = printTexture(blank(null), gl);
  return {
    Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.74 }),
    PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
    PlatePly: new THREE.MeshStandardMaterial({ color: "#e2c797", roughness: 0.7 }),
    Burnt: new THREE.MeshStandardMaterial({ color: "#5b3d26", roughness: 0.86 }),
    White: new THREE.MeshPhysicalMaterial({ color: "#f7f6f2", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    WhiteEdge: new THREE.MeshStandardMaterial({ color: "#dedad0", roughness: 0.5 }),
    Accent: new THREE.MeshStandardMaterial({ color: "#ffd21f", roughness: 0.44 }),
    AccentEdge: new THREE.MeshStandardMaterial({ color: "#e9b600", roughness: 0.5 }),
    Graphite: new THREE.MeshPhysicalMaterial({ color: "#3a3d44", roughness: 0.48, metalness: 0.15, clearcoat: 0.25 }),
    Clip: new THREE.MeshPhysicalMaterial({ color: "#34373d", roughness: 0.42, metalness: 0.2, clearcoat: 0.3 }),
    Steel: metal("#c3c7cb", 0.3),
    Anodised: new THREE.MeshPhysicalMaterial({ color: "#2d3036", metalness: 0.5, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
    PenBody: new THREE.MeshPhysicalMaterial({ color: "#1f2125", roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    // Tracing paper: frosted, lets the plates behind it read through.
    Tracing: new THREE.MeshPhysicalMaterial({
      color: "#f6f6f1",
      roughness: 0.62,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    Paper: withFibres(new THREE.MeshStandardMaterial({ color: "#f2efe6", roughness: 0.86 }), TAPE_W, TAPE_H, 0.35),
    TapePrint: withFibres(new THREE.MeshStandardMaterial({ map: kitPrint(blank("#f4f1e8"), gl), roughness: 0.84 }), TAPE_W, TAPE_H, 0.3),
    ScaleL: new THREE.MeshStandardMaterial({ map: kitPrint(blank("#e5cfa3"), gl), roughness: 0.76 }),
    ScaleR: new THREE.MeshStandardMaterial({ map: kitPrint(blank("#e6d0a4"), gl), roughness: 0.76 }),
    // The pen's line, on its own clear sheet over the tape (a plain plane, so its map keeps three's own orientation).
    Ink: new THREE.MeshStandardMaterial({
      map: ink,
      transparent: true,
      roughness: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    // The shadow pass's depth material for every instanced part: one shared depth material re-resolves its program
    // each time it switches between plain and instanced meshes.
    Depth: new THREE.MeshDepthMaterial(),
  };
}
type Roles = ReturnType<typeof makeRoles>;

function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => makeRoles(gl), [gl]);
  useEffect(
    () =>
      lease(roles, () => {
        for (const m of Object.values(roles)) {
          (m as THREE.MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
      }),
    [roles],
  );
  return roles;
}

const mat = (roles: Roles, role: string) => (roles as unknown as Record<string, THREE.Material>)[role] ?? roles.Ply;

/**
 * Puts a painted print in place of its stand-in. The warm-up may already have uploaded the one-pixel stand-in, and
 * three keeps a texture's first size on the GPU, so the old texture is let go first and the print uploads at its size.
 */
function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/** Paints the tape, the line and the two scales into their materials, one print per task. */
async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean) {
  const ppc = narrow ? 26 : 40;
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    [roles.TapePrint.map, () => paintTape(fonts, ppc)],
    [roles.Ink.map, () => paintInk(ppc)],
    [roles.ScaleL.map, () => paintScale(fonts, narrow ? 24 : 34, "L")],
    [roles.ScaleR.map, () => paintScale(fonts, narrow ? 24 : 34, "R")],
  ];
  for (const [tex, paint] of jobs) {
    await yieldToMain();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

/* ---------------------------------------------------------------- the world */

function reveal(g: THREE.Object3D | null) {
  if (g) g.visible = true;
}

function World({ stage, clock, onReady }: SceneProps) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const roles = useRoles();
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<THREE.Group>(null);
  const ready = useRef(onReady);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: ANCHORS,
    name: "malaysia",
    warm: [fonts],
  });

  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  // Once the faces are in: paint the prints a task at a time, compile everything (hidden parts too), then show the
  // model and say so. Until then the stage stays clear.
  useEffect(() => {
    if (!fonts) return;
    let live = true;
    const alive = () => live;
    paintPrints(roles, fonts, narrow, alive)
      .then(async () => {
        if (!live) return;
        const { gl, scene, camera } = get();
        await warmUp(gl, scene, camera);
      })
      .then(() => {
        if (!live) return;
        reveal(root.current);
        invalidate();
        requestAnimationFrame(() => requestAnimationFrame(() => live && ready.current()));
      });
    return () => {
      live = false;
    };
  }, [fonts, roles, narrow, get, invalidate]);

  return (
    <>
      {/* A sun well in front: the plates stand up to 32 cm and face the camera; a higher or rearer sun leaves them grey. */}
      <DeskLights dark={dark} pointer={pointer} areaW={96} areaH={64} sun={[-34, 78]} lampRest={() => [look.x, look.z]} />
      {/* By night the desk lamp hangs behind and left of what it lights, which leaves upright faces dark: a soft fill
          from the front lets the plates keep their colours (no shadows of its own). */}
      {dark ? <directionalLight position={[-24, 50, 120]} intensity={0.95} color="#ffe8c6" /> : null}
      <group ref={root} visible={false}>
        <Static kit={kit} roles={roles} />
        <Plates kit={kit} roles={roles} clock={clock} />
        <Bands kit={kit} roles={roles} clock={clock} />
        <Plotter kit={kit} roles={roles} clock={clock} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- parts that stand still */

function PartMesh({ part, roles, shadows = true }: { part: Part | undefined; roles: Roles; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={mat(roles, prim.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

const STATIC = ["Proto_Plinth", "Proto_Ledge", "Proto_Tape", "Proto_Rail", "Proto_Standoffs", "Proto_EndL", "Proto_EndR", "Proto_Rod"];

function Static({ kit, roles }: { kit: Kit; roles: Roles }) {
  return (
    <group>
      {STATIC.map((name) => (
        <PartMesh key={name} part={kit.get(name)} roles={roles} shadows={name !== "Proto_Tape"} />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- plates, sleeves and tabs */

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const S = new THREE.Vector3();

function place(m: THREE.Matrix4, x: number, y: number, z: number, sy: number) {
  m.compose(P.set(x, y, z), Q.identity(), S.set(1, Math.max(1e-4, sy), 1));
}

const out3 = (k: number) => 1 - (1 - k) ** 3;

/** A saving plate rises out of the rail to its year's height. */
function savingPose(i: number, t: number, m: THREE.Matrix4) {
  const k = waveK(W.saving, i, t);
  if (k <= 0) return false;
  place(m, yearX(i), ZERO, PLATE.sz, savingH(i) * out3(k));
  return true;
}

function investPose(i: number, t: number, m: THREE.Matrix4) {
  const k = waveK(W.investment, i, t);
  if (k <= 0) return false;
  place(m, yearX(i), ZERO, PLATE.iz, investH(i) * out3(k));
  return true;
}

/** A sleeve slides down over its saving plate and seats where investment ends. */
function sleevePose(i: number, t: number, m: THREE.Matrix4) {
  const k = waveK(W.gap, i, t);
  if (k <= 0 || gapH(i) <= 0) return false;
  place(m, yearX(i), ZERO + investH(i) + (1 - out3(k)) * 11, PLATE.sz, gapH(i));
  return true;
}

/** A deficit tab slides down out of the rail's underside as the pen reaches its year. */
function deficitPose(i: number, t: number, m: THREE.Matrix4) {
  const t0 = penReaches(i);
  const k = span(t, t0, t0 + W.tab);
  if (k <= 0 || deficitH(i) <= 0) return false;
  place(m, yearX(i), RAIL.bottom, RAIL.z, deficitH(i) * out3(k));
  return true;
}

/**
 * Years not yet built are drawn at zero size rather than hidden: the meshes stay in every pass, so their programs
 * (the shadow pass's too) compile on the frame the model first shows, not in the middle of the scroll.
 */
function writeInstances(meshes: readonly (THREE.InstancedMesh | null)[], pose: (i: number, m: THREE.Matrix4) => boolean, m: THREE.Matrix4) {
  for (let i = 0; i < N; i++) {
    const on = pose(i, m);
    for (const im of meshes) im?.setMatrixAt(i, on ? m : HIDDEN);
  }
  for (const im of meshes) if (im) im.instanceMatrix.needsUpdate = true;
}

function holdInstanced(list: (THREE.InstancedMesh | null)[], k: number, im: THREE.InstancedMesh | null, depth: THREE.Material) {
  list[k] = im;
  if (im) im.customDepthMaterial = depth;
}

/** One instance a year of a kit part, posed whenever story time moves. */
function Instanced({ part, roles, clock, pose }: { part: Part | undefined; roles: Roles; clock: StoryClock; pose: (i: number, t: number, m: THREE.Matrix4) => boolean }) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(Number.NaN);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writeInstances(meshes.current, (i, mm) => pose(i, t, mm), m);
  });
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <instancedMesh
          key={k}
          ref={(el) => holdInstanced(meshes.current, k, el, roles.Depth)}
          args={[prim.geometry, mat(roles, prim.role), N]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

function Plates({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  return (
    <group>
      <Instanced part={kit.get("Proto_Saving")} roles={roles} clock={clock} pose={savingPose} />
      <Instanced part={kit.get("Proto_Invest")} roles={roles} clock={clock} pose={investPose} />
      <Instanced part={kit.get("Proto_Sleeve")} roles={roles} clock={clock} pose={sleevePose} />
      <Instanced part={kit.get("Proto_Deficit")} roles={roles} clock={clock} pose={deficitPose} />
    </group>
  );
}

/* ---------------------------------------------------------------- the crisis bands */

const BAND_YEARS = [
  { i: yearIndex(CRISES[0].year), w: W.band2009 },
  { i: yearIndex(CRISES[1].year), w: W.band2020 },
] as const;

/** A band drops into its slot behind its year, from above the tallest plate. */
function placeBand(g: THREE.Object3D | null, t: number, w: { from: number; to: number }) {
  if (!g) return;
  const k = span(t, w.from, w.to);
  g.visible = k > 0;
  g.position.y = BAND.y + (1 - out3(k)) * 36;
}

function Bands({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.shown;
    BAND_YEARS.forEach((b, k) => placeBand(refs.current[k], t, b.w));
  });
  return (
    <>
      {BAND_YEARS.map((b, k) => (
        <group
          key={b.i}
          ref={(g) => {
            refs.current[k] = g;
          }}
          position={[yearX(b.i), BAND.y, BAND.z]}
          visible={false}
        >
          {/* Tracing paper: no hard shadow of its own. */}
          <PartMesh part={kit.get("Proto_Band")} roles={roles} shadows={false} />
        </group>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the plotter */

type Rig = { carriage: THREE.Group | null; pen: THREE.Group | null; ink: THREE.Mesh | null };

/** The carriage rides the rod to the pen's year; the pen sits on the line; the ink shows up to the pen. */
function placePlotter(rig: Rig, ink: THREE.Texture | null, t: number) {
  const f = penIndex(t);
  const [x, y, z] = penPoint(f);
  if (rig.carriage) rig.carriage.position.set(x, ROD.y, ROD.z);
  if (rig.pen) rig.pen.position.set(x, y, z);
  if (rig.ink && ink) {
    const k = Math.min(1, Math.max(0.001, (x - TAPE.x0) / TAPE_W));
    rig.ink.visible = t >= INK_FROM;
    rig.ink.scale.x = k;
    ink.repeat.x = k;
  }
}

function holdRig(rig: Rig, key: keyof Rig, o: THREE.Object3D | null) {
  (rig as Record<keyof Rig, THREE.Object3D | null>)[key] = o;
}

function Plotter({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const rig = useRef<Rig>({ carriage: null, pen: null, ink: null });
  // The ink's sheet: anchored at its left edge, so it can be shown up to the pen without stretching its print.
  const sheet = useMemo(() => new THREE.PlaneGeometry(TAPE_W, TAPE_H).translate(TAPE_W / 2, TAPE_H / 2, 0), []);
  useEffect(() => lease(sheet, () => sheet.dispose()), [sheet]);
  const origin = useMemo(() => tapePoint(TAPE.x0, TAPE.s0, 0.006), []);
  useFrame(() => placePlotter(rig.current, roles.Ink.map, clock.shown));
  return (
    <>
      <group ref={(g) => holdRig(rig.current, "carriage", g)}>
        <PartMesh part={kit.get("Proto_Carriage")} roles={roles} />
      </group>
      <group ref={(g) => holdRig(rig.current, "pen", g)}>
        <PartMesh part={kit.get("Proto_Pen")} roles={roles} />
      </group>
      {/* The sheet's +Y runs up the slope and its +Z along the tape's normal. */}
      <mesh
        ref={(m) => holdRig(rig.current, "ink", m)}
        geometry={sheet}
        material={roles.Ink}
        position={origin}
        rotation-x={SLOPE - Math.PI / 2}
        visible={false}
        renderOrder={1}
      />
    </>
  );
}

useGLTF.preload(KIT, false, true);

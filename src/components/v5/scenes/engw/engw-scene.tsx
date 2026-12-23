"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo } from "react";
import { useDarkTheme, useDeskFonts, useNarrow } from "@/components/v4/desk/kit/hooks";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { hold, type Shot } from "@/components/v5/story/camera";
import { settle, span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { LABELS, LABEL_AT } from "./labels";
import { BASE, BOARD, FACING, FLAG, FLAG_FACE, FLAG_TOP, GROUND, HANG, ROUTE, TIE_Y, threadPath } from "./layout";
import { paintFlag, paintGrain, paintPly } from "./paint";
import { FLAG_AT, FLAG_FALL, RISE, STEP, drawnRun } from "./steps";

const CITY = "/v5/models/engw-boston.glb";

/*
 * Units: centimetres on the desk. The model is central Boston at 1:5,000 (80.2 x 80.0 cm) on a birch board with a
 * 3 cm margin; north is -Z, so a camera to the south (+Z) reads it the right way up. Wide shots are framed for the
 * desktop stage (about square): `fit` keeps the whole board inside narrower stages. Each tour step ends on a shot of
 * its two flags side by side, from the side that keeps them apart; between steps the camera climbs, as a StoryMap
 * pulls out between slides, while the thread crosses the city.
 */
const W = 1.05;
const MID = GROUND + 2.4;
const at = (id: string) => ROUTE.find((r) => r.id === id)!.at;

type Pose = { pos: readonly [number, number, number]; look: readonly [number, number, number]; fit?: number };

/** Two flags side by side: seen from `FACING` (their step's side), `back` cm away and `up` cm above the street. */
function pair(a: string, b: string, back: number, up: number, turn = 0): Pose {
  const [ax, , az] = at(a);
  const [bx, , bz] = at(b);
  const [tx, tz] = FACING[a];
  const n = Math.hypot(tx, tz);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const dx = (tx * c - tz * s) / n;
  const dz = (tx * s + tz * c) / n;
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;
  return { pos: [mx + dx * back, GROUND + up, mz + dz * back], look: [mx, MID, mz], fit: 1 };
}

const SHOTS: readonly Shot[] = [
  // The project: the whole model from the south, a little west, while the city goes up.
  ...hold(STEP.project, { pos: [-10, 142, 146], look: [0, 1, 4], fit: W }, { pos: [6, 138, 150], look: [0, 1, 4], fit: W }, 0, 0.97),
  // The course: higher, nearly a map's view, while the flags go in.
  ...hold(STEP.course, { pos: [8, 170, 92], look: [0, 1, 3], fit: W }, { pos: [-6, 170, 94], look: [0, 1, 3], fit: W }),
  // Slides 1 and 2, from the south-west.
  ...hold(STEP.first, pair("grounds", "fenway", 54, 40, 0.05), pair("grounds", "fenway", 54, 39, -0.05)),
  // Slides 3 and 4: up over the city while the long leg crosses it, then down at the two Gardens, from the east.
  { at: STEP.gardens + 0.24, pos: [-44, 104, 78], look: [0, 2, -8], fit: W },
  { at: STEP.gardens + 0.52, pos: [-30, 100, 70], look: [8, 2, -14], fit: W },
  ...hold(STEP.gardens, pair("boston-garden", "td-garden", 32, 22, 0.04), pair("boston-garden", "td-garden", 32, 21.5, -0.04), 0.8, 0.97),
  // Slides 5 and 6: up again while the thread comes back across, then the finish line and Matthews Arena.
  { at: STEP.last + 0.22, pos: [78, 92, 40], look: [12, 2, -6], fit: W },
  { at: STEP.last + 0.46, pos: [70, 88, 48], look: [8, 2, 0], fit: W },
  ...hold(STEP.last, pair("finish", "matthews", 48, 38, 0.05), pair("finish", "matthews", 48, 37, -0.04), 0.74, 0.97),
  // What it taught me: the whole route, from the south-west. Framed for a wide stage (the course page's finished model
  // is about twice as wide as tall); the story's squarer stage stands back to fit the board's width.
  ...hold(STEP.learned, { pos: [-48.3, 100.9, 106.4], look: [-1, 1, 5], fit: 1.6 }, { pos: [-38.8, 101.4, 110], look: [-1, 1, 5], fit: 1.6 }, 0.3, 0.97),
];

export default function EngwScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="engw-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: Pick<SceneProps, "stage" | "clock">) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const { pointer, look: aim } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: LABEL_AT,
    near: 1,
    far: 1200,
    name: "engw",
    warm: [fonts],
  });
  return (
    <>
      {/* A sun in front, to the south-west: the faces of the blocks toward the camera catch it, and their shadows fall
          north, away from the camera, so the streets stay readable between them. */}
      <DeskLights dark={dark} pointer={pointer} areaW={BOARD.w} areaH={BOARD.d} sun={[-46, 72]} lampRest={() => [aim.x, aim.z]} />
      {/* At night the lamp stands behind what it lights: a soft fill from the front keeps the blocks' faces from going
          murky. No shadows of its own. */}
      {dark ? <directionalLight position={[-20, 60, 120]} intensity={0.55} color="#ffe8c6" /> : null}
      <Board />
      <City clock={clock} />
      {fonts ? <Flags clock={clock} fonts={fonts} /> : null}
      <Thread clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- the birch board */

function Board() {
  const gl = useThree((s) => s.gl);
  const parts = useMemo(() => {
    const geo = new THREE.BoxGeometry(BOARD.w, BASE.h, BOARD.d);
    geo.translate(0, BASE.h / 2, 0);
    const grainMap = printTexture(paintGrain(), gl);
    grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
    grainMap.repeat.set(BOARD.w / 20, BOARD.d / 20);
    const top = new THREE.MeshStandardMaterial({ color: "#e6d8bf", map: grainMap, roughness: 0.62 });
    const plyMap = printTexture(paintPly(), gl);
    plyMap.wrapS = plyMap.wrapT = THREE.RepeatWrapping;
    // Eight plies up the 1.6 cm edge, two to a tile.
    plyMap.repeat.set(1, 4);
    const edge = new THREE.MeshStandardMaterial({ map: plyMap, roughness: 0.74 });
    // Box faces: +x, -x, +y (top), -y, +z, -z.
    return { geo, mats: [edge, edge, top, edge, edge, edge], top, edge, maps: [grainMap, plyMap] };
  }, [gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      for (const m of [parts.top, parts.edge]) m.dispose();
      for (const t of parts.maps) t.dispose();
    },
    [parts],
  );
  return <mesh geometry={parts.geo} material={parts.mats} castShadow receiveShadow />;
}

/* ---------------------------------------------------------------- the city */

/*
 * The model is drawn as it loads: compressed positions (integers, undone by each mesh's own transform) and no normals.
 * The light takes each face's own normal as it is drawn (flat shading); the shadow pass's small offset, which reads the
 * normal attribute, takes "up" instead.
 */
const UP_NORMAL = "vec3 objectNormal = vec3(0.0, 1.0, 0.0);";

/*
 * Every building rises from the card in its own slice of the build window: its place (UV.x, 0 to 1, a sweep from the
 * north-west corner) sets when it starts. `uGround` is the card's top in the mesh's own units. The shadow pass gets the
 * same rise.
 */
const RISE_GLSL = `#include <begin_vertex>
float riseK = smoothstep(uv.x * 0.82, uv.x * 0.82 + 0.18, uRise);
transformed.y = uGround + (transformed.y - uGround) * max(riseK, 0.002);`;

type Uniform = { value: number };

function flat<M extends THREE.Material>(m: M, key: string, rise?: { rise: Uniform; ground: Uniform }) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", UP_NORMAL);
    if (!rise) return;
    s.uniforms.uRise = rise.rise;
    s.uniforms.uGround = rise.ground;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uRise;\nuniform float uGround;")
      .replace("#include <begin_vertex>", RISE_GLSL);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

function setRise(u: Uniform, t: number) {
  u.value = span(t, RISE.from, RISE.to);
}

/** The card's top in a mesh's own units (its transform is a scale and an offset). */
function setGround(u: Uniform, mesh: THREE.Object3D) {
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  u.value = new THREE.Vector3(0, GROUND - BASE.h, 0).applyMatrix4(inv).y;
}

type CityParts = { group: THREE.Group; rise: Uniform; mats: THREE.Material[] };

function City({ clock }: { clock: StoryClock }) {
  const gltf = useGLTF(CITY, false, true);
  const gl = useThree((s) => s.gl);
  const parts = useMemo((): CityParts => {
    const u = { rise: { value: 0 }, ground: { value: 0 } };
    const card = flat(new THREE.MeshStandardMaterial({ color: "#fbfaf7", roughness: 0.74, flatShading: true }), "engw-card", u);
    const depth = flat(new THREE.MeshDepthMaterial(), "engw-card-depth", u);
    // The shadows follow the rise (kit/moved.ts).
    depth.userData.watch = [u.rise, u.ground];
    const water = flat(
      new THREE.MeshPhysicalMaterial({ color: "#94abb9", roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12, flatShading: true }),
      "engw-water",
    );
    const edge = flat(new THREE.MeshStandardMaterial({ color: "#d9d6cf", roughness: 0.9, flatShading: true }), "engw-flat");
    const bridge = flat(new THREE.MeshStandardMaterial({ color: "#eceae4", roughness: 0.84, flatShading: true }), "engw-flat");
    const mats: THREE.Material[] = [card, depth, water, edge, bridge];
    // A copy per canvas (the story and the finished model can share a page); the geometry is shared.
    const scene = gltf.scene.clone(true);
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // The role is the Blender material's name, kept on first sight (a swap would hide it on a rerun).
      const src = o.material as THREE.MeshStandardMaterial;
      const role: string = (o.userData.role ??= src.name);
      if (role === "Card") {
        o.material = card;
        o.customDepthMaterial = depth;
        setGround(u.ground, o);
      } else if (role === "Water") o.material = water;
      else if (role === "GroundEdge") o.material = edge;
      else if (role === "Bridge") o.material = bridge;
      else {
        // The ground card keeps its print (streets, parks and pitches) from the model.
        const map = src.map;
        if (map) map.anisotropy = gl.capabilities.getMaxAnisotropy();
        const ground = flat(new THREE.MeshStandardMaterial({ map, color: map ? "#ffffff" : "#e9e7e1", roughness: 0.86, flatShading: true }), "engw-print");
        mats.push(ground);
        o.material = ground;
      }
      o.castShadow = role === "Card" || role === "Bridge";
      o.receiveShadow = true;
    });
    const group = new THREE.Group();
    group.position.y = BASE.h;
    group.add(scene);
    return { group, rise: u.rise, mats };
  }, [gltf, gl]);
  useEffect(
    () => () => {
      for (const m of parts.mats) m.dispose();
    },
    [parts],
  );
  useFrame(() => setRise(parts.rise, clock.shown));
  return <primitive object={parts.group} />;
}

/* ---------------------------------------------------------------- the flags */

/** Real pins never stand quite straight: a small fixed lean each, and a little more or less turn than their step's side. */
const LEAN: readonly (readonly [number, number, number])[] = [
  [0.008, 0.06, -0.01],
  [-0.01, -0.05, 0.006],
  [0.01, 0.08, 0.01],
  [-0.006, -0.08, -0.008],
  [0.008, 0.04, 0.01],
  [-0.01, -0.06, -0.006],
];

/** Each flag's face turned toward its step's camera and the sun (layout's FLAG_FACE). */
const YAW = ROUTE.map((r) => ((FLAG_FACE[r.id] ?? 0) * Math.PI) / 180);

function placeFlag(g: THREE.Object3D, k: number, t: number) {
  const t0 = FLAG_AT[k];
  g.visible = t >= t0;
  if (!g.visible) return;
  const [x, y, z] = ROUTE[k].at;
  // Falls point first, lands, then goes in.
  const s = span(t, t0, t0 + FLAG_FALL);
  const fall = (1 - s) * (1 - s) * 18;
  const press = settle(t, t0 + FLAG_FALL, t0 + FLAG_FALL + 0.05);
  g.position.set(x, y + fall + FLAG.push * (1 - press), z);
  const [lx, turn, lz] = LEAN[k];
  g.rotation.set(lx * press, YAW[k] + turn, lz * press);
}

type FlagParts = {
  flags: THREE.Group[];
  mats: THREE.Material[];
  geos: THREE.BufferGeometry[];
  maps: THREE.Texture[];
};

function Flags({ clock, fonts }: { clock: StoryClock; fonts: { display: string; mono: string } }) {
  const gl = useThree((s) => s.gl);
  const narrow = useNarrow();
  const parts = useMemo((): FlagParts => {
    const ppc = narrow ? 120 : 200;
    const steel = metal("#c4c8cc", 0.28);
    const edge = new THREE.MeshStandardMaterial({ color: "#e9bf12", roughness: 0.6 });
    const rodGeo = new THREE.CylinderGeometry(FLAG.rod, FLAG.rod, 1, 10);
    rodGeo.translate(0, 0.5, 0);
    const capGeo = new THREE.SphereGeometry(FLAG.rod * 2.1, 14, 10);
    // The card hangs off the rod to the face's right (or left, layout's HANG), its top flush with the rod's.
    const cardGeo = new THREE.BoxGeometry(FLAG.w, FLAG.h, FLAG.t);
    cardGeo.translate(FLAG.w / 2 + FLAG.rod, FLAG.h / 2, 0);
    const cardLeft = new THREE.BoxGeometry(FLAG.w, FLAG.h, FLAG.t);
    cardLeft.translate(-FLAG.w / 2 - FLAG.rod, FLAG.h / 2, 0);
    const geos = [rodGeo, capGeo, cardGeo, cardLeft];
    const mats: THREE.Material[] = [steel, edge];
    const maps: THREE.Texture[] = [];
    const flags = ROUTE.map((r, k) => {
      const map = printTexture(paintFlag(r.slide, fonts, ppc), gl);
      maps.push(map);
      const face = new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
      mats.push(face);
      const g = new THREE.Group();
      // The rod runs from inside the card or roof up to the flag's top.
      const len = FLAG_TOP - (r.at[1] - FLAG.push);
      const rod = new THREE.Mesh(rodGeo, steel);
      rod.position.y = -FLAG.push;
      rod.scale.y = len;
      rod.castShadow = true;
      const cap = new THREE.Mesh(capGeo, steel);
      cap.position.y = FLAG_TOP - r.at[1];
      const card = new THREE.Mesh((HANG[r.id] ?? 1) > 0 ? cardGeo : cardLeft, [edge, edge, edge, edge, face, face]);
      card.position.y = FLAG_TOP - r.at[1] - FLAG.h;
      // No shadow from the card: 5 cm up, its soft shadow lands as a grey smudge on the streets and the water.
      g.add(rod, cap, card);
      g.visible = false;
      g.userData.k = k;
      return g;
    });
    return { flags, mats, geos, maps };
  }, [fonts, gl, narrow]);
  useEffect(
    () => () => {
      for (const g of parts.geos) g.dispose();
      for (const m of parts.mats) m.dispose();
      for (const t of parts.maps) t.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    parts.flags.forEach((g, k) => placeFlag(g, k, t));
  });
  return (
    <>
      {parts.flags.map((g, k) => (
        <primitive key={k} object={g} />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the thread */

const THREAD_R = 0.032;

/** The thread runs out from flag 1: fragments past `uDraw` (cm of thread) are not drawn yet. */
function threadMaterial(draw: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ color: "#b8489e", roughness: 0.7 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDraw = draw;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aRun;\nvarying float vRun;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRun = aRun;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uDraw;\nvarying float vRun;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vRun > uDraw) discard;");
  };
  m.customProgramCacheKey = () => "engw-thread";
  return m;
}

/** A round tube along the thread's points, with each vertex's run (cm of thread from flag 1). */
function threadGeometry() {
  const { pts, legs } = threadPath(0.35);
  const sides = 6;
  const pos: number[] = [];
  const run: number[] = [];
  const idx: number[] = [];
  const t = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    t.set(q.x - o.x, q.y - o.y, q.z - o.z).normalize();
    a.crossVectors(t, up).normalize();
    b.crossVectors(a, t).normalize();
    for (let k = 0; k < sides; k++) {
      const th = (k / sides) * Math.PI * 2;
      pos.push(
        p.x + (a.x * Math.cos(th) + b.x * Math.sin(th)) * THREAD_R,
        p.y + (a.y * Math.cos(th) + b.y * Math.sin(th)) * THREAD_R,
        p.z + (a.z * Math.cos(th) + b.z * Math.sin(th)) * THREAD_R,
      );
      run.push(p.run);
    }
    if (i > 0) {
      const r0 = (i - 1) * sides;
      const r1 = i * sides;
      for (let k = 0; k < sides; k++) {
        const k2 = (k + 1) % sides;
        idx.push(r0 + k, r1 + k, r1 + k2, r0 + k, r1 + k2, r0 + k2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aRun", new THREE.Float32BufferAttribute(run, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, legs };
}

function setDraw(u: { value: number }, run: number) {
  u.value = run;
}

function showKnots(knots: readonly THREE.Object3D[], run: number, legs: readonly number[]) {
  // A knot where the thread is tied on, once the thread has reached that flag.
  knots.forEach((n, k) => {
    n.visible = run > 0 && run >= legs[k] - 1e-3;
  });
}

function Thread({ clock }: { clock: StoryClock }) {
  const parts = useMemo(() => {
    const draw = { value: 0 };
    const mat = threadMaterial(draw);
    const { geometry, legs } = threadGeometry();
    const knotGeo = new THREE.SphereGeometry(THREAD_R * 2.3, 12, 8);
    const knotMat = new THREE.MeshStandardMaterial({ color: "#b8489e", roughness: 0.75 });
    const knots = ROUTE.map((r) => {
      const n = new THREE.Mesh(knotGeo, knotMat);
      n.position.set(r.at[0], TIE_Y, r.at[2]);
      n.visible = false;
      return n;
    });
    return { draw, mat, geometry, legs, knotGeo, knotMat, knots };
  }, []);
  useEffect(
    () => () => {
      parts.geometry.dispose();
      parts.knotGeo.dispose();
      parts.mat.dispose();
      parts.knotMat.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const run = drawnRun(clock.shown, parts.legs);
    setDraw(parts.draw, run);
    showKnots(parts.knots, run, parts.legs);
  });
  return (
    <>
      {/* No shadow: the shadow pass would draw the whole thread before it has run out. */}
      <mesh geometry={parts.geometry} material={parts.mat} frustumCulled={false} />
      {parts.knots.map((n, k) => (
        <primitive key={k} object={n} />
      ))}
    </>
  );
}

useGLTF.preload(CITY, false, true);

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { BakedEnvironment } from "@/components/v4/desk/kit/baked-env";
import { useDarkTheme, useNarrow } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas } from "@/components/v4/desk/kit/stage";
import { floatCopy } from "@/components/v5/kit/gltf";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import { span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { LABELS } from "./labels";
import { shadeFlutes } from "./marble";
import { MEASURE_X, MEASURE_Z, planLines } from "./plan-lines";
import { BLAST_SECONDS } from "./pose";
import { skyAt } from "./sky";
import { STEP, WHEN } from "./steps";
import { layStones, type Kit, type Stones } from "./stones";
import { AXES_X, BEAM_Y, HALF_W, RIDGE_Y } from "./temple";

/*
 * Units: desk centimetres. The model is 1:200, so a metre of the temple is half a centimetre here: 35 by 15.5 cm, and
 * 10 cm tall, on a plywood board with a card top. +x is east, the reader starts on the south side.
 */

const KIT = "/v5/models/parthenon-kit.glb";
useGLTF.preload(KIT, false, true);

const M = 0.5;
const PLY = 0.8;
const CARD = 0.12;
const TOP = PLY + CARD;
const BOARD = [47, 28] as const;

type V3 = readonly [number, number, number];

/** A place in the temple (metres) on the desk. */
const at = (x: number, y: number, z: number): V3 => [x * M, TOP + y * M, z * M];

/** The camera from its bearing (degrees: 0 from the south, 90 from the east, -90 from the west), height and distance. */
function from(bearing: number, up: number, dist: number, look: V3, fit = 1): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

const MIDDLE: V3 = [0, TOP + 3.6, 0];
const FLAT: V3 = [-0.8, TOP, 1.2];

const SHOTS: readonly Shot[] = [
  // The plan, from above.
  { at: 0, ...from(16, 64, 104, FLAT, 1.05) },
  { at: STEP.plan + 0.9, ...from(8, 58, 100, FLAT, 1.05) },
  // Up it goes, the camera coming down and round to the south-west.
  { at: STEP.build + 0.22, ...from(-6, 34, 88, MIDDLE, 1) },
  { at: STEP.build + 0.95, ...from(-40, 17, 80, MIDDLE, 1) },
  // 1687, from the south-west.
  ...hold(STEP.blast, from(-36, 22, 90, [0, TOP + 5, 0], 1), from(-26, 28, 84, [0, TOP + 2.4, 0], 1), 0.2, 0.97),
  // Round by the west to the north side.
  { at: STEP.repair + 0.12, ...from(-62, 27, 86, MIDDLE, 1) },
  { at: STEP.repair + 0.3, ...from(-104, 25, 84, MIDDLE, 1) },
  { at: STEP.repair + 0.48, ...from(-134, 23, 82, MIDDLE, 1) },
  { at: STEP.repair + 0.97, ...from(-150, 20, 76, MIDDLE, 1) },
  // Night, from low down to the west-north-west, as from the next hill.
  ...hold(STEP.night, from(-126, 7, 78, [0, TOP + 3.4, 0], 0.95), from(-120, 6, 74, [0, TOP + 3.4, 0], 0.95), 0.28, 0.97),
  // The last evening: the west front in the sun, and the north side running away from it.
  ...hold(STEP.evening, from(-120, 9, 80, [-1, TOP + 3.6, 0], 1), from(-129, 11, 74, [-2.6, TOP + 3.6, 1], 1), 0.3, 0.97),
];

const ANCHORS: ReadonlyMap<string, V3> = new Map([
  ["long", at(0, 0, MEASURE_Z)],
  ["wide", at(MEASURE_X, 0, 0)],
  ["hall", at(4, 0, 0)],
  ["drum", at(AXES_X[12], 6.4, 15)],
  ["beam", at(AXES_X[5], BEAM_Y + 0.7, HALF_W)],
  ["metope", at(AXES_X[8] - 2, BEAM_Y + 2, HALF_W)],
  ["roof", at(4, RIDGE_Y - 1, 5)],
  ["powder", at(-4, 13, HALF_W)],
  ["south", at(AXES_X[8], 3.4, HALF_W)],
  ["north", at(AXES_X[7], BEAM_Y + 1.4, -HALF_W)],
  ["new", at(AXES_X[8], 7, -HALF_W)],
  ["people", at(-42.2, 2.2, 1.4)],
]);

export default function ParthenonScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: Omit<SceneProps, "onReady">) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  useStoryWorld({ stage, clock, shots: SHOTS, labels: LABELS, anchors: ANCHORS, name: "parthenon", near: 2, far: 700 });
  const stones = useStones(narrow);

  useFrame(() => {
    const t = clock.shown;
    stones.update(t);
    // The page around the stage goes dark with it.
    const night = t > WHEN.dusk[0] + 0.04 && t < WHEN.dawn[0] + 0.12;
    stage.current?.closest(".pt-story")?.toggleAttribute("data-night", night);
  });

  return (
    <>
      <Light clock={clock} stones={stones} dark={dark} narrow={narrow} />
      <Board clock={clock} />
      <group position={[0, TOP, 0]} scale={M}>
        <primitive object={stones.root} />
        <Dust clock={clock} />
        <People clock={clock} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the stones */

function useStones(phone: boolean): Stones {
  const { scene } = useGLTF(KIT, false, true);
  const kit = useMemo((): Kit => {
    const out = new Map<string, THREE.BufferGeometry>();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      out.set(o.name, shadeFlutes(g, o.name.startsWith("Drum")));
    });
    // Plain filling under the steps, one unit each way, standing on its foot.
    out.set("Slab", shadeFlutes(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), false));
    return out;
  }, [scene]);
  const stones = useMemo(() => layStones(kit, phone), [kit, phone]);
  useEffect(() => () => stones.dispose(), [stones]);
  return stones;
}

/* ---------------------------------------------------------------- light */

const DEG = Math.PI / 180;

function shine(
  t: number,
  dark: boolean,
  scene: THREE.Scene,
  stones: Stones,
  sun: THREE.DirectionalLight | null,
  air: THREE.HemisphereLight | null,
  catcher: THREE.ShadowMaterial | null,
  glow: THREE.MeshBasicMaterial | null,
) {
  const s = skyAt(t);
  // On a dark desk the day is a little lower, so the model does not glare.
  const day = dark ? 0.8 : 1;
  if (sun) {
    const r = 150;
    sun.position.set(r * Math.cos(s.up * DEG) * Math.sin(s.from * DEG), TOP + r * Math.sin(s.up * DEG), -r * Math.cos(s.up * DEG) * Math.cos(s.from * DEG));
    sun.intensity = s.sun * day;
    sun.color.setRGB(s.color[0], s.color[1], s.color[2]);
  }
  if (air) air.intensity = s.air * day;
  scene.environmentIntensity = s.env * day;
  if (catcher) catcher.opacity = s.shadow * (dark ? 1.5 : 1);
  if (glow) glow.opacity = s.flood * 0.5;
  stones.dials.flood.value = s.flood;
  stones.dials.roof.value = s.roof;
}

function Light({ clock, stones, dark, narrow }: { clock: StoryClock; stones: Stones; dark: boolean; narrow: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const air = useRef<THREE.HemisphereLight>(null);
  const catcher = useRef<THREE.ShadowMaterial>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const scene = useThree((s) => s.scene);
  const pool = useMemo(() => glowTexture(), []);
  useEffect(() => () => pool.dispose(), [pool]);
  useEffect(() => {
    const c = sun.current?.shadow.camera as THREE.OrthographicCamera | undefined;
    if (!c) return;
    c.left = -30;
    c.right = 30;
    c.top = 26;
    c.bottom = -26;
    c.near = 60;
    c.far = 250;
    c.updateProjectionMatrix();
  }, []);
  useFrame(() => shine(clock.shown, dark, scene, stones, sun.current, air.current, catcher.current, glow.current));
  const map: [number, number] = narrow ? [1024, 1024] : [2048, 2048];
  return (
    <>
      <BakedEnvironment intensity={dark ? 0.45 : 0.6} />
      <hemisphereLight ref={air} args={["#ffffff", "#d6cfc0", 0.3]} />
      <directionalLight ref={sun} castShadow shadow-mapSize={map} shadow-bias={-0.0004} shadow-normalBias={0.03} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[700, 700]} />
        <shadowMaterial ref={catcher} transparent opacity={0.34} />
      </mesh>
      {/* The floodlights' light on the ground around the steps. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, TOP + 0.015, 0]}>
        <planeGeometry args={[BOARD[0] - 1, BOARD[1] - 1]} />
        <meshBasicMaterial ref={glow} map={pool} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </>
  );
}

/** A soft, warm rectangle of light around the temple's steps. */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 150;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.filter = "blur(11px)";
  g.fillStyle = "#c99a54";
  g.fillRect(17, 15, 222, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------------------------------------------------------- the board, and the plan drawn on it */

function plyTexture() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 64;
  const g = c.getContext("2d")!;
  const ply = ["#d8b98a", "#b98f5b", "#dcc096", "#ad8350", "#d9bb8c", "#b78c58", "#dfc39a"];
  const h = c.height / ply.length;
  ply.forEach((color, i) => {
    g.fillStyle = color;
    g.fillRect(0, i * h, c.width, h + 1);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawTo(g: THREE.BufferGeometry, share: number) {
  const n = g.index!.count;
  g.setDrawRange(0, Math.floor((share * n) / 6) * 6);
}

function Board({ clock }: { clock: StoryClock }) {
  const lines = useMemo(() => planLines(0.03), []);
  const ply = useMemo(() => plyTexture(), []);
  useEffect(
    () => () => {
      lines.dispose();
      ply.dispose();
    },
    [lines, ply],
  );
  // The steps' outline is there from the start; the pencil does the rest.
  // A phone's still shows the finished plan until the model is there, so there it starts out finished.
  const narrow = useNarrow();
  useFrame(() => drawTo(lines, narrow ? 1 : 0.13 + 0.87 * span(clock.shown, WHEN.draw[0], WHEN.draw[1])));
  return (
    <>
      <mesh position={[0, PLY / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOARD[0], PLY, BOARD[1]]} />
        <meshStandardMaterial map={ply} roughness={0.8} />
      </mesh>
      <mesh position={[0, PLY + CARD / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOARD[0] - 0.5, CARD, BOARD[1] - 0.5]} />
        <meshStandardMaterial color="#efeadf" roughness={0.94} />
      </mesh>
      <mesh geometry={lines} position={[0, TOP, 0]} scale={[M, 1, M]} receiveShadow>
        <meshStandardMaterial color="#2a2723" roughness={0.9} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </>
  );
}

/* ---------------------------------------------------------------- people, to scale */

/** Where they stand (metres, foot first), and which way they face. One is in the site's yellow. */
const PEOPLE: readonly { at: V3; turn: number }[] = [
  { at: [-41.4, 0, -13.4], turn: 1.2 },
  { at: [-40.2, 0, -12.1], turn: 0.7 },
  { at: [-42.6, 0, -1.6], turn: 1.6 },
  { at: [-41.9, 0, 4.4], turn: 1.4 },
  { at: [-41.0, 0, 5.3], turn: -2 },
  { at: [-26, 0, -19.6], turn: 0.2 },
  { at: [-24.8, 0, -20.2], turn: -0.4 },
  { at: [6, 0, -20.9], turn: 0.3 },
];

function person() {
  const p = [
    [0, 0],
    [0.15, 0],
    [0.17, 0.75],
    [0.25, 1.24],
    [0.19, 1.42],
    [0.07, 1.47],
    [0.12, 1.55],
    [0.125, 1.65],
    [0.08, 1.74],
    [0, 1.76],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(p, 12);
}

function stand(mesh: THREE.InstancedMesh | null, k: number, last: { current: number }) {
  if (!mesh || last.current === k) return;
  last.current = k;
  const o = new THREE.Object3D();
  PEOPLE.forEach((p, i) => {
    // One after another.
    const s = Math.min(1, Math.max(0, k * 2.4 - i * 0.18));
    o.position.set(...p.at);
    o.rotation.set(0, p.turn, 0);
    o.scale.set(s, s * (0.95 + 0.07 * ((i * 7) % 3)), s * 0.72);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (!mesh.instanceColor) mesh.setColorAt(i, INK);
    mesh.setColorAt(i, i === 1 ? YELLOW : INK);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

const INK = new THREE.Color("#2b2824");
const YELLOW = new THREE.Color("#ffd21f");

function People({ clock }: { clock: StoryClock }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const last = useRef(-1);
  const body = useMemo(() => person(), []);
  useEffect(() => () => body.dispose(), [body]);
  useFrame(() => stand(mesh.current, span(clock.shown, STEP.evening + 0.24, STEP.evening + 0.5), last));
  return (
    <instancedMesh ref={mesh} args={[body, undefined, PEOPLE.length]} frustumCulled={false} castShadow receiveShadow>
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}

/* ---------------------------------------------------------------- 1687's dust */

const PUFFS = Array.from({ length: 16 }, (_, i) => {
  const f = (k: number) => {
    const x = Math.sin((i + 1) * k) * 43758.5453;
    return x - Math.floor(x);
  };
  const a = f(12.9898) * Math.PI * 2;
  return { x: -4 + Math.cos(a) * f(78.233) * 16, z: Math.sin(a) * f(39.425) * 8, up: 6 + f(94.673) * 15, size: 11 + f(27.61) * 13, wait: f(51.17) * 0.5, go: Math.cos(a) * 7, gz: Math.sin(a) * 6 };
});

function puffTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, "rgba(255,255,255,0.9)");
  r.addColorStop(0.45, "rgba(255,255,255,0.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function blow(group: THREE.Group | null, t: number) {
  if (!group) return;
  const sec = span(t, WHEN.blast[0], WHEN.blast[1]) * BLAST_SECONDS;
  group.visible = sec > 0 && sec < BLAST_SECONDS;
  if (!group.visible) return;
  group.children.forEach((o, i) => {
    const p = PUFFS[i];
    const s = Math.max(0, sec - p.wait);
    const k = 1 - Math.exp(-s * 1.7);
    o.position.set(p.x + p.go * k, 3 + p.up * k, p.z + p.gz * k);
    const w = p.size * (0.25 + 0.95 * k);
    o.scale.set(w, w, 1);
    ((o as THREE.Sprite).material as THREE.SpriteMaterial).opacity = Math.min(1, s * 7) * Math.max(0, 1 - s / 3.4) ** 1.5 * 0.75;
  });
}

function Dust({ clock }: { clock: StoryClock }) {
  const group = useRef<THREE.Group>(null);
  const soft = useMemo(() => puffTexture(), []);
  useEffect(() => () => soft.dispose(), [soft]);
  useFrame(() => blow(group.current, clock.shown));
  return (
    <group ref={group} visible={false}>
      {PUFFS.map((_, i) => (
        <sprite key={i}>
          <spriteMaterial map={soft} color={i % 3 ? "#d3c4a8" : "#e6dcc8"} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

export type StageRef = RefObject<HTMLDivElement | null>;

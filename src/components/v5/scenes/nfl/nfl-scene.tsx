"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useDarkTheme, useDeskFonts } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { hold, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { LABELS } from "./labels";
import { BINDER, GAMES, METER, MIDWAY_R, REAM, SEASONS, SHEET, binderX, needleAngle, seasonOf } from "./layout";
import { paintMeter, paintSpine } from "./paint";
import { FLY, STEP, flyAt, stacked } from "./steps";

type Fonts = { display: string; mono: string };

const W = 2.0;
const SHOTS: readonly Shot[] = [
  ...hold(STEP.question, { pos: [2, 46, 58], look: [0, 11, -8], fit: 1.7 }, { pos: [-3, 44, 60], look: [0, 11, -8], fit: 1.7 }, 0, 0.97),
  ...hold(STEP.merge, { pos: [-8, 62, 82], look: [-4, 9, 2], fit: W }, { pos: [-3, 60, 84], look: [-4, 9, 2], fit: W }),
  ...hold(STEP.midway, { pos: [32, 28, 56], look: [17, 5, 17], fit: 1.3 }, { pos: [28, 27, 58], look: [17, 5, 17], fit: 1.3 }),
  ...hold(STEP.build, { pos: [4, 60, 88], look: [0, 8, 3], fit: W }, { pos: [-2, 58, 90], look: [0, 8, 3], fit: W }, 0.18, 0.97),
];

const ANCHORS: ReadonlyMap<string, readonly [number, number, number]> = new Map([
  ["seasons", [0, BINDER.h + 1.5, BINDER.z + BINDER.d / 2]],
  ["games", [REAM.x, GAMES * SHEET.t + 1.2, REAM.z]],
  ["r", [METER.x, METER.h + 2.2, METER.z]],
]);

export default function NflScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="nfl-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: Pick<SceneProps, "stage" | "clock">) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: ANCHORS,
    name: "nfl",
    text: (id, t) => {
      if (id !== "games") return null;
      const n = stacked(t, GAMES);
      return n >= GAMES ? `About ${GAMES.toLocaleString("en-US")} games` : `${n.toLocaleString("en-US")} games`;
    },
  });
  return (
    <>
      {/* A higher sun, in front: the binders stand 29 cm, so the usual low sun from behind lays their shadows across everything and leaves the spines, the ream and the meter dark. */}
      <DeskLights dark={dark} pointer={pointer} areaW={72} areaH={70} sun={[-38, 42]} lampRest={() => [look.x, look.z]} />
      {fonts ? <Binders fonts={fonts} clock={clock} /> : null}
      {fonts ? <Meter fonts={fonts} clock={clock} /> : null}
      <Ream clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- ten binders */

const dropAt = (k: number) => STEP.question + 0.08 + k * 0.05;

function Binders({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 22 : 36;
    const geo = new THREE.BoxGeometry(BINDER.w, BINDER.h, BINDER.d);
    const vinyl = new THREE.MeshPhysicalMaterial({ color: "#2b2c30", roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const spines = SEASONS.map(
      (y) =>
        new THREE.MeshPhysicalMaterial({
          map: printTexture(paintSpine(y, fonts, ppc, BINDER.w, BINDER.h), gl),
          roughness: 0.5,
          clearcoat: 0.35,
          clearcoatRoughness: 0.4,
        }),
    );
    // Box faces: +x, -x, +y, -y, +z (the spine), -z.
    const mats = spines.map((s) => [vinyl, vinyl, vinyl, vinyl, s, vinyl]);
    // The pages' edges show along the top, between the covers.
    const pages = new THREE.BoxGeometry(BINDER.w - 0.9, 0.2, BINDER.d - 1.6);
    const paper = new THREE.MeshStandardMaterial({ color: "#f1ede3", roughness: 0.9 });
    return { geo, vinyl, spines, mats, pages, paper };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.pages.dispose();
      parts.vinyl.dispose();
      parts.paper.dispose();
      for (const m of parts.spines) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    SEASONS.forEach((_, k) => dropBinder(refs.current[k], t, k));
  });
  return (
    <>
      {SEASONS.map((y, k) => (
        <group
          key={y}
          ref={(g) => {
            refs.current[k] = g;
          }}
          position={[binderX(k), 0, BINDER.z]}
          visible={false}
        >
          <mesh geometry={parts.geo} material={parts.mats[k]} position={[0, BINDER.h / 2, 0]} castShadow receiveShadow />
          <mesh geometry={parts.pages} material={parts.paper} position={[0, BINDER.h - 0.05, -0.2]} />
        </group>
      ))}
    </>
  );
}

function dropBinder(g: THREE.Group | null, t: number, k: number) {
  if (!g) return;
  const d0 = dropAt(k);
  const s = settle(t, d0, d0 + 0.16);
  g.visible = t >= d0;
  g.position.y = (1 - s) * 22;
  // Lands with a small rock.
  g.rotation.x = Math.sin(span(t, d0 + 0.1, d0 + 0.24) * Math.PI) * 0.03;
}

/* ---------------------------------------------------------------- one ream, a sheet per game */

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const ps = new THREE.Vector3();
const sc = new THREE.Vector3(1, 1, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Each sheet's small, fixed misalignment while it flies (it lands square on the ream). */
const JITTER = (() => {
  let s = 2633;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  return Array.from({ length: GAMES }, () => [r() * 0.16, r() * 0.16, r() * 0.006] as const);
})();

/** A sheet in flight, from its season's binder to the top of the ream; false once it has landed (or not yet left). */
function sheetPose(i: number, t: number) {
  const f0 = flyAt(i, GAMES);
  if (t < f0 || t >= f0 + FLY.each) return false;
  const k = ease(t, f0, f0 + FLY.each);
  const b = seasonOf(i);
  const sx = binderX(b);
  const sy = BINDER.h;
  const sz = BINDER.z;
  const [jx, jz, jr] = JITTER[i];
  const ex = REAM.x + jx;
  const ey = (i + 0.5) * SHEET.t;
  const ez = REAM.z + jz;
  const x = sx + (ex - sx) * k;
  const z = sz + (ez - sz) * k;
  const y = sy + (ey - sy) * k + Math.sin(k * Math.PI) * 7;
  // Pulled up out of the binder on edge, laid flat as it lands.
  const stand = 1 - settle(t, f0, f0 + FLY.each * 0.6);
  m4.compose(ps.set(x, y, z), qt.setFromEuler(eu.set(stand * (Math.PI / 2), jr + (1 - k) * 0.6, 0)), sc);
  return true;
}

/** The edge of a ream: fine lines, a little uneven, drawn once and repeated so the lines keep their size. */
function reamEdge() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = pen(c);
  g.fillStyle = "#f4f1e9";
  g.fillRect(0, 0, 4, 64);
  let s = 7;
  for (let y = 0; y < 64; y += 2) {
    s = (s * 1664525 + 1013904223) >>> 0;
    g.fillStyle = `rgba(120, 110, 92, ${0.08 + (s / 4294967296) * 0.14})`;
    g.fillRect(0, y, 4, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Lines per centimetre of the edge texture: one tile (32 lines) per 0.32 cm, a line per sheet. */
const EDGE_TILE_CM = 0.32;

function Ream({ clock }: { clock: StoryClock }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const block = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => {
    const geo = new THREE.BoxGeometry(SHEET.w, SHEET.t, SHEET.d);
    const mat = new THREE.MeshStandardMaterial({ color: "#f5f2ea", roughness: 0.88 });
    const blockGeo = new THREE.BoxGeometry(SHEET.w, 1, SHEET.d);
    blockGeo.translate(0, 0.5, 0);
    const edgeMap = reamEdge();
    const edge = new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.9 });
    const top = new THREE.MeshStandardMaterial({ color: "#f7f4ec", roughness: 0.86 });
    // Box faces: +x, -x, +y (top), -y, +z, -z.
    const blockMats = [edge, edge, top, top, edge, edge];
    return { geo, mat, blockGeo, edgeMap, edge, top, blockMats };
  }, []);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.blockGeo.dispose();
      parts.edgeMap.dispose();
      for (const m of [parts.mat, parts.edge, parts.top]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = clock.shown;
    for (let i = 0; i < GAMES; i++) m.setMatrixAt(i, sheetPose(i, t) ? m4 : HIDDEN);
    m.instanceMatrix.needsUpdate = true;
    growBlock(block.current, parts.edgeMap, landedSheets(t));
  });
  return (
    <>
      <instancedMesh ref={ref} args={[parts.geo, parts.mat, GAMES]} castShadow frustumCulled={false} />
      <mesh ref={block} geometry={parts.blockGeo} material={parts.blockMats} position={[REAM.x, 0, REAM.z]} castShadow receiveShadow visible={false} />
    </>
  );
}

/** How many sheets have landed by story time t. */
function landedSheets(t: number) {
  let lo = 0;
  let hi = GAMES;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (flyAt(mid, GAMES) + FLY.each <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function growBlock(m: THREE.Mesh | null, edge: THREE.Texture, n: number) {
  if (!m) return;
  const h = n * SHEET.t;
  m.visible = n > 0;
  m.scale.y = Math.max(0.0001, h);
  edge.repeat.set(1, h / EDGE_TILE_CM);
}

/* ---------------------------------------------------------------- the panel meter */

function Meter({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const body = useRef<THREE.Group>(null);
  const needle = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 40 : 64;
    const fw = METER.w - 1.2;
    const fh = METER.h - 1.2;
    const box = new THREE.BoxGeometry(METER.w, METER.h, METER.d);
    const shell = new THREE.MeshPhysicalMaterial({ color: "#26272b", roughness: 0.42, clearcoat: 0.5 });
    const face = new THREE.PlaneGeometry(fw, fh);
    const faceMat = new THREE.MeshStandardMaterial({ map: printTexture(paintMeter(fonts, ppc), gl), roughness: 0.6 });
    const glass = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.08, roughness: 0.02, clearcoat: 1, depthWrite: false });
    const needleGeo = new THREE.BoxGeometry(0.09, 6.2, 0.04);
    needleGeo.translate(0, 3.1, 0);
    const needleMat = new THREE.MeshStandardMaterial({ color: "#c8372d", roughness: 0.4 });
    const hub = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 20).rotateX(Math.PI / 2);
    const steel = metal("#bfc2c6", 0.3);
    const foot = new THREE.BoxGeometry(METER.w * 0.86, 0.6, METER.d * 1.6);
    return { box, shell, face, faceMat, glass, needleGeo, needleMat, hub, steel, foot, fw, fh };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      for (const g of [parts.box, parts.face, parts.needleGeo, parts.hub, parts.foot]) g.dispose();
      parts.faceMat.map?.dispose();
      for (const m of [parts.shell, parts.faceMat, parts.glass, parts.needleMat, parts.steel]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    poseMeter(body.current, needle.current, t);
  });
  // The face sits in the front of the box; the needle pivots 1.3 cm above the face's bottom edge.
  const faceZ = METER.d / 2 + 0.01;
  const pivotY = -parts.fh / 2 + 1.3;
  return (
    <group ref={body} position={[METER.x, 0, METER.z]} visible={false}>
      <mesh geometry={parts.foot} material={parts.shell} position={[0, 0.3, -0.6]} castShadow receiveShadow />
      <group position={[0, METER.h / 2 + 0.5, 0]} rotation={[-METER.tilt, 0, 0]}>
        <mesh geometry={parts.box} material={parts.shell} castShadow receiveShadow />
        <mesh geometry={parts.face} material={parts.faceMat} position={[0, 0, faceZ]} />
        <group ref={needle} position={[0, pivotY, faceZ + 0.06]}>
          <mesh geometry={parts.needleGeo} material={parts.needleMat} castShadow />
        </group>
        <mesh geometry={parts.hub} material={parts.steel} position={[0, pivotY, faceZ + 0.1]} />
        <mesh geometry={parts.face} material={parts.glass} position={[0, 0, faceZ + 0.25]} renderOrder={2} />
      </group>
    </group>
  );
}

function poseMeter(body: THREE.Group | null, needle: THREE.Group | null, t: number) {
  if (!body || !needle) return;
  const up = settle(t, STEP.midway + 0.05, STEP.midway + 0.25);
  body.visible = up > 0.001;
  body.position.y = (1 - up) * 18;
  // The needle swings from -1, overshoots, and settles at the midway reading.
  const k = span(t, STEP.midway + 0.25, STEP.midway + 0.75);
  const wobble = Math.exp(-5 * k) * Math.cos(k * 14);
  const r = MIDWAY_R + (-1 - MIDWAY_R) * wobble * (1 - k * 0.2);
  // Rotation about the face's normal; clockwise (to the right) is negative z.
  needle.rotation.z = -needleAngle(t >= STEP.midway + 0.75 ? MIDWAY_R : r);
}

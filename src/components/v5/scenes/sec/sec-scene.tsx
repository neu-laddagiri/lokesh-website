"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { rectSlab } from "@/components/v4/desk/kit/geometry";
import { useDarkTheme, useDeskFonts, writeStyle } from "@/components/v4/desk/kit/hooks";
import { showLabel } from "@/components/v5/story/declutter";
import { pen } from "@/components/v4/desk/kit/pen";
import { metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { bakedParts } from "@/components/v5/kit/gltf";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, placeCamera, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import { SEC_FIT as F } from "@/lib/project-figures";
import { predictedPlace } from "@/lib/v5/sec-board";
import { paintBoard, paintRule } from "./board-paint";
import { LABELS } from "./labels";
import {
  BAND,
  BAND_Y,
  BOARD,
  CHART,
  FIT_ANGLE,
  PIN,
  PIN_HEAD_Y,
  PIN_TIP_Y,
  PINS,
  PIVOT,
  RULE,
  RULE_SPAN,
  X,
  Z,
  missOf,
} from "./layout";
import { STEP } from "./steps";

const PIN_URL = "/v5/models/map-pin.glb";

/*
 * Units: centimetres on the desk; the board lies flat, 1st place at the far edge. Wide shots fit the stage's width;
 * close-ups do not.
 */
const W = 1.66;
/** Wide shots that leave room for Table 3. */
const T = 1.78;
const SHOTS: readonly Shot[] = [
  ...hold(STEP.question, { pos: [-1.5, 62, 44], look: [-1.5, 0, 1.5], fit: W }, { pos: [1.5, 60, 46], look: [-1, 0, 1.5], fit: W }, 0, 0.97),
  ...hold(STEP.places, { pos: [-13, 44, 32], look: [-10, 0, 0.5], fit: 1.2 }, { pos: [-9, 44, 34], look: [-9, 0, 0.5], fit: 1.2 }),
  ...hold(STEP.spending, { pos: [1, 60, 46], look: [0, 0, 1.5], fit: W }, { pos: [4, 58, 48], look: [0, 0, 1.5], fit: W }),
  ...hold(STEP.flat, { pos: [-5, 44, 52], look: [-2, 1, 1], fit: 1.45 }, { pos: [-2, 44, 53], look: [-2, 1, 1], fit: 1.45 }),
  // From the fit on, Table 3 takes the stage's top right: the board sits lower and to the left.
  ...hold(STEP.fit, { pos: [8, 50, 50], look: [4, 1, -2.5], fit: T }, { pos: [11, 49, 50], look: [4, 1, -2.5], fit: T }),
  ...hold(STEP.miss, { pos: [4, 64, 38], look: [4, 1, -2], fit: T }, { pos: [6, 64, 39], look: [4, 1, -2], fit: T }),
  ...hold(STEP.share, { pos: [8, 58, 44], look: [4, 1, -2], fit: T }, { pos: [4, 59, 43], look: [4, 1, -2], fit: T }),
  ...hold(STEP.verdict, { pos: [1, 56, 52], look: [3.5, 0, -2], fit: T }, { pos: [-3, 54, 54], look: [3.5, 0, -2], fit: T }, 0.2, 0.97),
];

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; onReady: () => void };

export default function SecScene({ stage, clock, onReady }: Props) {
  return (
    <DeskCanvas stage={stage} className="sec-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: { stage: RefObject<HTMLDivElement | null>; clock: StoryClock }) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const anchors = useMemo(() => boardAnchors(), []);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const moving = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const labels = useRef<HTMLElement[]>([]);
  const halves = useRef(new Map<HTMLElement, number>());

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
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
  }, [gl, scene, camera, invalidate, fonts]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __sec?: unknown }).__sec = get();
  }, [get]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 1;
    cam.far = 900;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    labels.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-label]") ?? [])];
  }, [stage]);
  // Half of each label's width, so a label near the stage's edge can stay inside it (the text never changes).
  useEffect(() => {
    for (const el of labels.current) halves.current.set(el, el.offsetWidth / 2);
  }, [size.width]);

  // The clock moves first (priority -1), so every part reads this frame's story time, not last frame's.
  useFrame((_, dt) => {
    moving.current = clock.advance(Math.min(dt, 0.05));
  }, -1);

  useFrame(() => {
    const t = clock.shown;

    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.07 : 0;
    const wantPitch = p.active ? -p.y * 0.035 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    placeCamera(camera, SHOTS, t, orbit.current, look);
    camera.updateMatrixWorld();

    for (const el of labels.current) {
      const id = el.dataset.label!;
      const def = LABELS.find((l) => l.id === id);
      const at = anchors.get(id);
      if (!def || !at) {
        showLabel(el, 0);
        continue;
      }
      const o = Math.min(span(t, def.from - 0.05, def.from + 0.2), 1 - span(t, def.until - 0.25, def.until - 0.05));
      v.copy(at).project(camera);
      const half = halves.current.get(el) ?? 0;
      const x = Math.min(Math.max((v.x * 0.5 + 0.5) * size.width, half + 6), size.width - half - 6);
      const y = (-v.y * 0.5 + 0.5) * size.height;
      showLabel(el, v.z < 1 ? o : 0);
      writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    }

    if (moving.current || turning) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={64} areaH={50} lampRest={() => [look.x, look.z]} />
      {fonts ? <Board fonts={fonts} /> : null}
      <Pins clock={clock} />
      <Bulk clock={clock} />
      <Straightedge clock={clock} />
      <Threads clock={clock} />
    </>
  );
}

/** Where each word sits on the board (fixed: everything it points at has a fixed spot). */
function boardAnchors() {
  const out = new Map<string, THREE.Vector3>();
  const head = (pick: (typeof PINS)[number] | undefined) => (pick ? new THREE.Vector3(pick.x, PIN_HEAD_Y + 0.55, pick.z) : null);
  const lo = head(PINS.find((p) => p.lowest));
  const hi = head(PINS.find((p) => p.outlier));
  if (lo) out.set("lowest", lo);
  if (hi) out.set("outlier", hi);
  out.set("bulk", new THREE.Vector3(X(155), BOARD.t, CHART.z1 + 0.25));
  out.set("mean", new THREE.Vector3(PIVOT.x, RULE.y + 0.75, PIVOT.z));
  out.set("perPlace", new THREE.Vector3(X(250), RULE.y + 0.3, Z(predictedPlace(250))));
  out.set("band", new THREE.Vector3(X(212), BAND_Y, Z(predictedPlace(212) - F.se)));
  return out;
}

/* ---------------------------------------------------------------- the board */

/** Birch ply seen edge on: pale veneers with thin darker glue lines. */
function plyEdge() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 96;
  const g = pen(c);
  g.fillStyle = "#e2c9a0";
  g.fillRect(0, 0, 8, 96);
  const plies = 7;
  for (let i = 0; i < plies; i++) {
    const y0 = (i * 96) / plies;
    g.fillStyle = i % 2 ? "#d9bb8c" : "#e8d2ac";
    g.fillRect(0, y0, 8, 96 / plies);
    g.fillStyle = "#9c7b52";
    g.fillRect(0, y0, 8, 1.2);
  }
  return c;
}

function Board({ fonts }: { fonts: { display: string; mono: string } }) {
  const gl = useThree((s) => s.gl);
  const { geo, mats } = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 40 : 56;
    const geo = rectSlab(BOARD.w, BOARD.d, BOARD.t, 0.5, 0.1);
    const face = withFibres(new THREE.MeshStandardMaterial({ map: printTexture(paintBoard(fonts, ppc), gl), roughness: 0.86 }), BOARD.w, BOARD.d, 0.35);
    const edgeMap = printTexture(plyEdge(), gl);
    const edge = new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.82 });
    return { geo, mats: [face, edge] };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      geo.dispose();
      for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [geo, mats],
  );
  return <mesh geometry={geo} material={mats} position={[BOARD.cx, 0, BOARD.cz]} castShadow receiveShadow />;
}

/** "Most programs spend somewhere between $120 million and $190 million": a wash over that stretch of the scale. */
function Bulk({ clock }: { clock: StoryClock }) {
  const ref = useRef<THREE.Mesh>(null);
  const { geo, mat } = useMemo(() => {
    const w = X(190) - X(120);
    const geo = new THREE.PlaneGeometry(w, 1.5).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: "#ffd21f", transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    return { geo, mat };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame(() => {
    const t = clock.shown;
    const k = Math.min(ease(t, STEP.spending + 0.62, STEP.spending + 0.85), 1 - ease(t, STEP.flat + 0.05, STEP.flat + 0.3));
    showWash(ref.current, mat, k, 0.42);
  });
  return (
    <mesh ref={ref} geometry={geo} material={mat} position={[(X(120) + X(190)) / 2, BOARD.t + 0.004, CHART.z1 + 0.95]} renderOrder={1} visible={false} />
  );
}

function showWash(m: THREE.Mesh | null, mat: THREE.MeshBasicMaterial, k: number, max: number) {
  if (!m) return;
  m.visible = k > 0.001;
  mat.opacity = max * k;
}

/* ---------------------------------------------------------------- the pins */

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const ps = new THREE.Vector3();
const sc = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** When each pin drops into the gutter, and when it slides out to its spending: row by row from 1st. */
const dropAt = (place: number, k: number) => STEP.places + 0.1 + (place - 1) * 0.03 + k * 0.009;
const slideAt = (place: number, k: number) => STEP.spending + 0.06 + (place - 1) * 0.024 + k * 0.012;

/** A pin's pose at story time t, written into m4; false while it is not on the board yet. */
function pinPose(p: (typeof PINS)[number], t: number) {
  const d0 = dropAt(p.place, p.k);
  if (t < d0) return false;
  // Falls in, lands with a small bounce.
  const fall = span(t, d0, d0 + 0.14);
  let y = PIN_TIP_Y + 13 * (1 - fall) * (1 - fall);
  if (fall >= 1) y += Math.sin(span(t, d0 + 0.14, d0 + 0.22) * Math.PI) * 0.35;
  // Then pulled up, carried along its row to its spending, and pushed back in.
  const s0 = slideAt(p.place, p.k);
  const s = settle(t, s0, s0 + 0.3);
  const x = p.gx + (p.x - p.gx) * s;
  const z = Z(p.place) + (p.z - Z(p.place)) * s;
  y += Math.sin(span(t, s0, s0 + 0.3) * Math.PI) * 1.1;
  m4.compose(ps.set(x, y, z), qt.identity(), sc.setScalar(PIN.scale));
  return true;
}

function Pins({ clock }: { clock: StoryClock }) {
  const { scene } = useGLTF(PIN_URL, false, true);
  const heads = useRef<THREE.InstancedMesh>(null);
  const needles = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => {
    const all = bakedParts(scene);
    const head = all.find((p) => p.role === "Accent")?.geometry ?? new THREE.SphereGeometry(0.45);
    const needle = all.find((p) => p.role === "Metal")?.geometry ?? new THREE.CylinderGeometry(0.03, 0.03, 2);
    return {
      head,
      needle,
      headMat: plastic("#ffffff"),
      needleMat: metal("#c9ccd0", 0.25),
      rest: all.filter((p) => p.geometry !== head && p.geometry !== needle).map((p) => p.geometry),
    };
  }, [scene]);
  useEffect(
    () => () => {
      parts.head.dispose();
      parts.needle.dispose();
      parts.headMat.dispose();
      parts.needleMat.dispose();
      for (const g of parts.rest) g.dispose();
    },
    [parts],
  );

  // Graphite heads; the one the report names in the accent yellow.
  useEffect(() => {
    const h = heads.current;
    if (!h) return;
    const ink = new THREE.Color("#26272a");
    const yellow = new THREE.Color("#ffd21f");
    for (const p of PINS) h.setColorAt(p.i, p.outlier ? yellow : ink);
    if (h.instanceColor) h.instanceColor.needsUpdate = true;
  }, []);

  useFrame(() => {
    const t = clock.shown;
    const h = heads.current;
    const n = needles.current;
    if (!h || !n) return;
    for (const p of PINS) {
      const on = pinPose(p, t);
      h.setMatrixAt(p.i, on ? m4 : HIDDEN);
      n.setMatrixAt(p.i, on ? m4 : HIDDEN);
    }
    h.instanceMatrix.needsUpdate = true;
    n.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={heads} args={[parts.head, parts.headMat, PINS.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={needles} args={[parts.needle, parts.needleMat, PINS.length]} castShadow frustumCulled={false} />
    </>
  );
}

/* ---------------------------------------------------------------- the straightedge, its pivot, and the acetate */

function Straightedge({ clock }: { clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const arm = useRef<THREE.Group>(null);
  const post = useRef<THREE.Group>(null);
  const band = useRef<THREE.Mesh>(null);

  const parts = useMemo(() => {
    const len = RULE_SPAN.u1 - RULE_SPAN.u0;
    const bar = new THREE.BoxGeometry(len, RULE.t, RULE.w);
    bar.translate((RULE_SPAN.u0 + RULE_SPAN.u1) / 2, 0, 0);
    const steel = metal("#c3c6ca", 0.3);
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 36 : 56;
    const face = new THREE.MeshPhysicalMaterial({ map: printTexture(paintRule(ppc), gl), metalness: 1, roughness: 0.34 });
    // Box faces: +x, -x, +y, -y, +z, -z. The printed face looks up.
    const barMats = [steel, steel, face, steel, steel, steel];

    // The acetate, in the arm's own frame (the arm sits at the pivot, turned to the fit when it is shown).
    const c = Math.cos(FIT_ANGLE);
    const s = Math.sin(FIT_ANGLE);
    const shape = new THREE.Shape();
    BAND.forEach(([bx, bz], i) => {
      const dx = bx - PIVOT.x;
      const dz = bz - PIVOT.z;
      // Undo the arm's turn (rotation.y = FIT_ANGLE maps local (u, w) to world (u c + w s, -u s + w c)).
      const u = dx * c - dz * s;
      const w = dx * s + dz * c;
      // Shape space is x/y; y here becomes -z after the rotation below.
      if (i === 0) shape.moveTo(u, -w);
      else shape.lineTo(u, -w);
    });
    shape.closePath();
    const film = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const acetate = new THREE.MeshPhysicalMaterial({
      color: "#ffd21f",
      transparent: true,
      opacity: 0,
      roughness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // The brass pivot: a post from the board up through the arm, and a domed cap.
    const brass = metal("#c9a45a", 0.32);
    const stem = new THREE.CylinderGeometry(0.26, 0.3, RULE.y - BOARD.t + 0.05, 24);
    stem.translate(0, (RULE.y + BOARD.t) / 2, 0);
    const cap = new THREE.SphereGeometry(0.48, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, 0.55, 1);
    cap.translate(0, RULE.y + RULE.t / 2, 0);
    const washer = new THREE.CylinderGeometry(0.62, 0.62, 0.08, 28);
    washer.translate(0, BOARD.t + 0.04, 0);
    return { bar, barMats, film, acetate, stem, cap, washer, brass, steel, face };
  }, [gl]);

  useEffect(
    () => () => {
      for (const g of [parts.bar, parts.film, parts.stem, parts.cap, parts.washer]) g.dispose();
      parts.face.map?.dispose();
      for (const m of [parts.acetate, parts.brass, parts.steel, parts.face]) m.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const t = clock.shown;
    poseStraightedge(arm.current, post.current, band.current, parts.acetate, t);
  });

  return (
    <>
      <group ref={post} position={[PIVOT.x, 0, PIVOT.z]} visible={false}>
        <mesh geometry={parts.washer} material={parts.brass} castShadow receiveShadow />
        <mesh geometry={parts.stem} material={parts.brass} castShadow />
        <mesh geometry={parts.cap} material={parts.brass} castShadow />
      </group>
      <group ref={arm} position={[PIVOT.x, RULE.y, PIVOT.z]} visible={false}>
        <mesh geometry={parts.bar} material={parts.barMats} castShadow receiveShadow />
        <mesh ref={band} geometry={parts.film} material={parts.acetate} position={[0, BAND_Y - RULE.y, 0]} renderOrder={2} visible={false} />
      </group>
    </>
  );
}

function poseStraightedge(
  arm: THREE.Group | null,
  post: THREE.Group | null,
  band: THREE.Mesh | null,
  acetate: THREE.MeshPhysicalMaterial,
  t: number,
) {
  if (!arm || !post || !band) return;
  // The pivot rises out of the board, then the arm comes down onto it, flat: no relation.
  const up = settle(t, STEP.flat + 0.04, STEP.flat + 0.26);
  post.visible = up > 0.001;
  post.scale.set(1, Math.max(0.001, up), 1);
  const lower = settle(t, STEP.flat + 0.18, STEP.flat + 0.46);
  arm.visible = lower > 0.001;
  arm.position.y = RULE.y + (1 - lower) * 9;
  // The fit: the arm swings about the averages to the fitted slope, overshooting a touch.
  const swing = ease(t, STEP.fit + 0.1, STEP.fit + 0.6);
  arm.rotation.y = FIT_ANGLE * (swing + 0.07 * Math.sin(swing * Math.PI));
  // The miss: the acetate unrolls from the line; it lightens while the threads are drawn.
  const film = settle(t, STEP.miss + 0.12, STEP.miss + 0.5);
  band.visible = film > 0.001;
  band.scale.set(1, 1, Math.max(0.001, film));
  const thin = ease(t, STEP.share + 0.05, STEP.share + 0.3) * (1 - ease(t, STEP.verdict + 0.1, STEP.verdict + 0.5));
  acetate.opacity = film * (0.36 - 0.18 * thin);
}

/* ---------------------------------------------------------------- what the line misses */

const UP = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3();

function Threads({ clock }: { clock: StoryClock }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geo, mat } = useMemo(
    () => ({
      geo: new THREE.CylinderGeometry(0.03, 0.03, 1, 6, 1),
      mat: new THREE.MeshStandardMaterial({ color: "#c8372d", roughness: 0.62 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = clock.shown;
    for (const p of PINS) {
      const k = settle(t, STEP.share + 0.12 + p.i * 0.004, STEP.share + 0.42 + p.i * 0.004);
      const len = missOf(p) * k;
      if (Math.abs(len) < 0.02) {
        m.setMatrixAt(p.i, HIDDEN);
        continue;
      }
      along.set(0, 0, Math.sign(len));
      qt.setFromUnitVectors(UP, along);
      m4.compose(ps.set(p.x, PIN_HEAD_Y, p.z + len / 2), qt, sc.set(1, Math.abs(len), 1));
      m.setMatrixAt(p.i, m4);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, PINS.length]} castShadow frustumCulled={false} />;
}

useGLTF.preload(PIN_URL, false, true);

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useReducedMotion } from "@/components/v4/desk/kit/hooks";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import { createLaptopStore, type LaptopStore } from "./laptop-store";
import { Cards, LAPTOP, OPEN, prepare, type FanSpec } from "./laptop-scene";
import { paintKeys, paintScreen } from "./paint";

/*
 * The home page's laptop, built as you scroll: the parts come together into his G14, the lid lands and its Slash
 * lights in Aura's rainbow, it opens, and the projects come out of the screen as cards. The page's store carries the
 * scroll (0 to 1) in `out`; the cards have a store of their own.
 */

/** Story windows across the scroll, 0 to 1. */
const PHASE = {
  inside: [0.04, 0.32],
  top: [0.28, 0.44],
  keys: [0.4, 0.58],
  lid: [0.55, 0.67],
  slash: [0.64, 0.74],
  open: [0.7, 0.82],
  screen: [0.77, 0.85],
  cards: [0.83, 1.0],
} as const;

/** Three-quarter views from the front left: tall for the exploded stack, then down to the finished laptop. */
const SHOTS: readonly Shot[] = [
  { at: 0, pos: [-40, 62, 76], look: [1, 12, 0], fov: 30, fit: 1.95 },
  { at: 0.3, pos: [-38, 54, 72], look: [1, 8, 0], fov: 30, fit: 1.95 },
  { at: 0.6, pos: [-36, 46, 68], look: [1, 5, 1], fov: 30, fit: 1.9 },
  { at: 0.82, pos: [-32, 44, 68], look: [1, 6, 2], fov: 30, fit: 1.9 },
  { at: 1, pos: [-26, 72, 98], look: [6, 4, 11], fov: 30, fit: 2.1 },
];

/**
 * Phones: the words sit at the top of the stage, so the laptop is centred below them (the look point sits above the
 * model, which puts it low in the frame) and comes closer.
 */
const PHONE_SHOTS: readonly Shot[] = [
  { at: 0, pos: [-20, 62, 60], look: [7, 23, 0], fov: 30, fit: 1.4 },
  { at: 0.3, pos: [-19, 56, 58], look: [7, 18, 0], fov: 30, fit: 1.4 },
  { at: 0.6, pos: [-18, 48, 54], look: [8, 14, 0], fov: 30, fit: 1.35 },
  { at: 0.82, pos: [-16, 46, 54], look: [8, 15, 1], fov: 30, fit: 1.35 },
  { at: 1, pos: [-12, 68, 80], look: [11, 15, 10], fov: 30, fit: 1.45 },
];

/** The cards land in a fanned hand in front of the laptop and to its right. */
const HOME_FAN: FanSpec = { x: 13, z: 23, r: 34, step: 0.068 };

const span = (p: number, [a, b]: readonly [number, number]) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const ease = (x: number) => x * x * (3 - 2 * x);
const settle = (x: number) => 1 - (1 - x) ** 3;

type Props = {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  onOpen: (row: number) => void;
  onReady: () => void;
};

export default function HomeLaptopScene(props: Props) {
  return (
    <DeskCanvas stage={props.stage} className="lpc-canvas" onFirstFrame={props.onReady}>
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- helpers (mutations live here, not in hooks) */

type Piece = { o: THREE.Object3D; home: THREE.Vector3; from: THREE.Vector3; spin: THREE.Euler; at: number; rot: THREE.Euler };

/** Every part's place when built, and where it waits while the laptop is in pieces. */
function explode(parts: ReturnType<typeof prepare>) {
  let s = 1403;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  const inside: Piece[] = [];
  const meshes = parts.inside.children.filter((c) => !c.name.startsWith("Anchor_"));
  meshes.forEach((o, i) => {
    o.userData.home ??= o.position.clone();
    o.userData.rot ??= o.rotation.clone();
    const home = o.userData.home as THREE.Vector3;
    inside.push({
      o,
      home,
      rot: o.userData.rot as THREE.Euler,
      from: new THREE.Vector3(home.x * 0.35 + r() * 6, home.y + 7 + (i % 9) * 0.9, home.z * 0.35 + r() * 5),
      spin: new THREE.Euler(r() * 0.8, r() * 1.4, r() * 0.8),
      at: i / Math.max(1, meshes.length - 1),
    });
  });
  const keys = [...parts.keys.values()].map((o) => ({ o, baseY: o.userData.baseY as number, row: o.position.z }));
  const zs = keys.map((k) => k.row);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  return {
    inside,
    keys: keys.map((k) => ({ ...k, at: (k.row - z0) / Math.max(1e-6, z1 - z0) })),
    top: { o: parts.top, home: parts.base.top.clone() },
    hinge: { o: parts.hinge, home: parts.base.hinge.clone() },
  };
}

type Exploded = ReturnType<typeof explode>;

const tmp = new THREE.Vector3();

function markDirty(...ts: THREE.Texture[]) {
  for (const t of ts) t.needsUpdate = true;
}

/** Pose every part for build progress p (0 in pieces, 1 built and open). */
function build(x: Exploded, parts: ReturnType<typeof prepare>, p: number) {
  const ins = span(p, PHASE.inside);
  for (const piece of x.inside) {
    const k = settle(Math.min(1, Math.max(0, (ins - piece.at * 0.6) / 0.4)));
    piece.o.position.copy(tmp.copy(piece.from).lerp(piece.home, k));
    piece.o.rotation.set(piece.rot.x + piece.spin.x * (1 - k), piece.rot.y + piece.spin.y * (1 - k), piece.rot.z + piece.spin.z * (1 - k));
  }
  const kt = settle(span(p, PHASE.top));
  x.top.o.position.set(x.top.home.x, x.top.home.y + 16 * (1 - kt), x.top.home.z);
  const kk = span(p, PHASE.keys);
  for (const key of x.keys) {
    // Row by row from the back, each key dropping in from above the deck.
    const k = settle(Math.min(1, Math.max(0, (kk - key.at * 0.7) / 0.3)));
    key.o.visible = kk > key.at * 0.7;
    key.o.position.y = key.baseY + 4.5 * (1 - k);
  }
  const kl = settle(span(p, PHASE.lid));
  x.hinge.o.position.set(x.hinge.home.x, x.hinge.home.y + 24 * (1 - kl), x.hinge.home.z - 3 * (1 - kl));
  x.hinge.o.rotation.x = OPEN * ease(span(p, PHASE.open));
  // The backlight comes on as the last keys land; the slash lights along its length as the lid settles.
  parts.setBacklight(ease(Math.min(1, Math.max(0, (kk - 0.75) / 0.25))));
  parts.setSlashLevel(ease(span(p, PHASE.slash)));
  parts.setScreenLevel(ease(span(p, PHASE.screen)));
}

/** Put every part back where the model has it, for the projects page (which shares this loaded model). */
function restore(x: Exploded, parts: ReturnType<typeof prepare>) {
  for (const piece of x.inside) {
    piece.o.position.copy(piece.home);
    piece.o.rotation.copy(piece.rot);
  }
  x.top.o.position.copy(x.top.home);
  for (const key of x.keys) {
    key.o.visible = true;
    key.o.position.y = key.baseY;
  }
  x.hinge.o.position.copy(x.hinge.home);
  x.hinge.o.rotation.x = 0;
  parts.setSlashLevel(1);
  parts.setScreenLevel(1);
  parts.setBacklight(1);
}

/* ---------------------------------------------------------------- the world */

function World({ stage, fonts, store, onOpen }: Props) {
  const dark = useDarkTheme();
  const reduced = useReducedMotion();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const laptop = useGLTF(LAPTOP, false, true);
  const parts = useMemo(() => prepare(laptop.scene, null, gl), [laptop.scene, gl]);
  const exploded = useMemo(() => explode(parts), [parts]);
  const cards = useMemo(() => createLaptopStore(), []);
  const shown = useRef(-1);
  const t = useRef(0);
  const onScreen = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useEffect(() => () => restore(exploded, parts), [exploded, parts]);
  useEffect(() => {
    // The scene is 40 to 100 cm away: a near plane of 2 cm keeps the lid's thin layers apart in depth.
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 2;
    cam.far = 600;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      onScreen.current = entries.some((e) => e.isIntersecting);
      if (onScreen.current) invalidate();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [stage, invalidate]);

  // The screen shows the projects list and the keys their legends (painted once per theme).
  useEffect(() => {
    paintScreen(parts.canvases.screen.getContext("2d")!, fonts, { hover: -1, selected: -1, skill: null, dark });
    paintKeys(parts.canvases.keys.getContext("2d")!, fonts, null, false);
    paintKeys(parts.canvases.glow.getContext("2d")!, fonts, null, true);
    markDirty(parts.textures.screen, parts.textures.keys, parts.textures.glow);
    parts.setNight(dark);
    invalidate();
  }, [parts, fonts, dark, invalidate]);

  // Compile everything (hidden parts included) once it is here, so nothing compiles mid-scroll.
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

  useFrame((_, dt) => {
    const want = reduced ? 1 : store.read().out;
    let moving = false;
    if (shown.current < 0) shown.current = want;
    const d = want - shown.current;
    shown.current += Math.abs(d) < 1e-4 ? d : d * (1 - Math.exp(-dt * 7));
    if (Math.abs(want - shown.current) > 1e-4) moving = true;
    const p = shown.current;

    build(exploded, parts, p);
    cards.setOut(0.2 + 0.8 * span(p, PHASE.cards));

    const orbit = { yaw: pointer.current.active ? pointer.current.x * 0.05 : 0, pitch: pointer.current.active ? -pointer.current.y * 0.03 : 0 };
    placeCamera(camera, camera.aspect < 0.9 ? PHONE_SHOTS : SHOTS, p, orbit, look);
    if (pointer.current.active) moving = true;

    t.current += dt;
    parts.tickSlash(reduced ? 0.6 : t.current);
    if (!reduced && onScreen.current && p > PHASE.slash[0]) moving = true;
    if (moving) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={80} areaH={60} lampRest={() => [look.x, look.z]} sun={[-70, 60]} />
      {/* Right of centre: the words take the stage's left. */}
      <group position={[9, 0, -2]}>
        <primitive object={laptop.scene} />
      </group>
      <Cards fonts={fonts} store={cards} frame={parts.screenFrame} onOpen={onOpen} stage={stage} fanAt={HOME_FAN} />
    </>
  );
}

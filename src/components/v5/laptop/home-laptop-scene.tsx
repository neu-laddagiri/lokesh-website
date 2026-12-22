"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDarkTheme, useReducedMotion } from "@/components/v4/desk/kit/hooks";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import type { LaptopStore } from "./laptop-store";
import { LAPTOP, OPEN, prepare } from "./laptop-scene";
import { ProjectDrawer, createDrawerControl, type DrawerControl, type DrawerPick } from "./drawer/project-drawer";
import { DRAWER_ALL, DRAWER_ITEMS } from "./drawer/drawer-data";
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
  screen: [0.77, 0.83],
  /** The cards leave the screen and file into the drawer. */
  cards: [0.8, 0.9],
  /** Then the drawer flips through its dividers, one kind at a time. */
  drawer: [0.9, 1.0],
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

/** The drawer stands on the desk to the laptop's right, its front turned to the camera. */
const DRAWER_AT: [number, number, number] = [40, 0, 4];
const DRAWER_YAW = Math.PI - 0.5;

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

/** The screen's centre and facing, for the cards that come out of it: face out of the screen, upright on it. */
function screenPose(parts: ReturnType<typeof prepare>, out: { pos: THREE.Vector3; quat: THREE.Quaternion }) {
  const f = parts.screenFrame();
  out.pos.copy(f.origin).addScaledVector(f.right, 0.5).addScaledVector(f.up, 0.5).addScaledVector(f.normal, 0.4);
  basisTmp.x.copy(f.right).normalize().negate();
  basisTmp.y.copy(f.up).normalize();
  basisTmp.z.copy(f.normal).negate();
  basisTmp.m.makeBasis(basisTmp.x, basisTmp.y, basisTmp.z);
  out.quat.setFromRotationMatrix(basisTmp.m);
  return out;
}
const basisTmp = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4() };

/** Which drawer item the pointer is on, or null. */
function pickItem(pick: DrawerPick | null, ray: THREE.Raycaster) {
  if (!pick) return null;
  const hit = ray.intersectObjects(pick.meshes, false)[0];
  return hit ? (pick.itemOf.get(hit.object) ?? null) : null;
}

function setCursor(el: HTMLElement, v: string) {
  if (el.style.cursor !== v) el.style.cursor = v;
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
  const [drawerCtl] = useState(createDrawerControl);
  const ctl = useRef<DrawerControl>(drawerCtl);
  const pick = useRef<DrawerPick | null>(null);
  const fromPose = useMemo(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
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

  // A click on a card in the drawer opens its project.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element | null)?.closest("a, button")) return;
      const { camera: cam, gl: renderer } = get();
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const i = pickItem(pick.current, ray);
      const it = i === null ? null : DRAWER_ITEMS[i];
      if (it?.kind === "card") onOpen(it.deck);
    };
    el.addEventListener("pointerdown", down);
    return () => el.removeEventListener("pointerdown", down);
  }, [stage, get, ndc, ray, onOpen]);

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
    const c = ctl.current;
    c.reduced = reduced;
    c.fly = reduced ? 1 : span(p, PHASE.cards);
    c.from = screenPose(parts, fromPose);
    c.t = reduced ? 0 : span(p, PHASE.drawer) * DRAWER_ALL;
    if (c.moving) moving = true;

    const orbit = { yaw: pointer.current.active ? pointer.current.x * 0.05 : 0, pitch: pointer.current.active ? -pointer.current.y * 0.03 : 0 };
    placeCamera(camera, camera.aspect < 0.9 ? PHONE_SHOTS : SHOTS, p, orbit, look);
    if (pointer.current.active) moving = true;

    // The card under the pointer lifts out of the drawer.
    let hovered: number | null = null;
    if (pointer.current.active && c.fly >= 1) {
      ndc.set(pointer.current.x, pointer.current.y);
      ray.setFromCamera(ndc, camera);
      hovered = pickItem(pick.current, ray);
    }
    if (hovered !== c.hovered) {
      c.hovered = hovered;
      setCursor(gl.domElement, hovered !== null && DRAWER_ITEMS[hovered].kind === "card" ? "pointer" : "");
      moving = true;
    }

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
      <Suspense fallback={null}>
        <ProjectDrawer fonts={fonts} ctlRef={ctl} pickRef={pick} position={DRAWER_AT} rotationY={DRAWER_YAW} />
      </Suspense>
    </>
  );
}

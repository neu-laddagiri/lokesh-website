"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDarkTheme, useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import type { LaptopStore } from "./laptop-store";
import { LAPTOP, OPEN, prepare } from "./laptop-scene";
import { PART_LABELS } from "./laptop-parts";
import { PAGE } from "./home-plan";
import { paintKeys } from "./paint";
import { paintNow, halfAt } from "./now/paint-now";
import { KRILLION_URL, type Now } from "./now/now-data";
import { ProjectDrawer, createDrawerControl, type DrawerControl, type DrawerPick } from "./drawer/project-drawer";
import { DRAWER_ALL, DRAWER_ITEMS } from "./drawer/drawer-data";

/*
 * The home page's laptop, built as you scroll: every part flies in and lands with its name beside it (the bottom
 * cover, the battery, the board and its chips, the SSD, the Wi-Fi card, the cooling, the fans, the speakers, the top
 * case, every key, the touchpad, the hinge, the lid, the OLED panel and the bezel); the lid closes and its Slash lights,
 * then it opens on what I'm playing on Spotify beside my Krillion dive; then the projects come out of the screen into
 * the card drawer, which flips through its kinds. Once it is built it can be taken apart. The page's store carries the
 * scroll (0 to 1) in `out` and the take-apart switch in `apart`.
 */


/** Build windows (0 to 1 within PAGE.build): when each part flies in and lands. */
const WINDOW: Record<string, readonly [number, number]> = {
  BottomCover: [0.0, 0.06],
  Battery: [0.05, 0.11],
  Board: [0.1, 0.17],
  Ssd: [0.16, 0.21],
  Wifi: [0.19, 0.24],
  Cooling: [0.23, 0.29],
  FanL: [0.28, 0.33],
  FanR: [0.3, 0.35],
  Speakers: [0.34, 0.39],
  TopCase: [0.39, 0.46],
  Keyboard: [0.45, 0.6],
  Touchpad: [0.59, 0.63],
  Hinge: [0.62, 0.66],
  LidCover: [0.65, 0.71],
  Panel: [0.7, 0.76],
  Bezel: [0.75, 0.8],
  Slash: [0.83, 0.87],
};
/** The lid: open while its cover, panel and bezel land, shut to light the Slash, open again for the screen. */
const LID = { close: [0.8, 0.85], slash: [0.84, 0.9], open: [0.9, 0.96], screen: [0.95, 1.0] } as const;
const INSIDE = ["Battery", "Board", "Ssd", "Wifi", "Cooling", "FanL", "FanR", "Speakers"] as const;

/**
 * The camera, by page progress: high over the open chassis for the inside, lower for the keys, back for the lid, up
 * over the shut lid for the Slash, round to the front for the screen, then across to the drawer.
 */
const SHOTS: readonly Shot[] = [
  { at: 0.0, pos: [-24, 60, 40], look: [4, 0, -1], fov: 30, fit: 1.6 },
  { at: 0.12, pos: [-20, 50, 38], look: [4, 1, -1], fov: 30, fit: 1.6 },
  { at: 0.26, pos: [-22, 47, 40], look: [4, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.34, pos: [-24, 40, 44], look: [4, 2, 2], fov: 30, fit: 1.6 },
  { at: 0.44, pos: [-30, 34, 54], look: [4, 7, -3], fov: 30, fit: 1.6 },
  { at: 0.56, pos: [-30, 34, 54], look: [4, 7, -3], fov: 30, fit: 1.6 },
  { at: 0.6, pos: [-20, 56, 42], look: [4, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.63, pos: [-20, 56, 42], look: [4, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.68, pos: [-28, 30, 56], look: [4, 9, -2], fov: 30, fit: 1.6 },
  { at: 0.72, pos: [-28, 30, 56], look: [4, 9, -2], fov: 30, fit: 1.6 },
  { at: 0.8, pos: [-6, 42, 72], look: [22, 6, 4], fov: 30, fit: 1.7 },
  { at: 0.88, pos: [10, 40, 62], look: [34, 4, 8], fov: 30, fit: 1.6 },
  { at: 1.0, pos: [12, 40, 60], look: [34, 4, 8], fov: 30, fit: 1.6 },
];
/** Phones: the words sit at the top, so the model sits low in the frame and comes closer. */
const PHONE_SHOTS: readonly Shot[] = SHOTS.map((s) => ({
  ...s,
  pos: [s.pos[0] * 0.8, s.pos[1] * 1.05, s.pos[2] * 0.9] as const,
  look: [s.look[0], s.look[1] + 8, s.look[2]] as const,
  fit: (s.fit ?? 1.6) * 0.85,
}));
/** Taken apart: from above the front, the layers spread up the frame. */
const APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-6, 52, 64], look: [4, 10, -4], fov: 30, fit: 1.6 }];
const PHONE_APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-4, 58, 66], look: [4, 16, -4], fov: 30, fit: 1.3 }];

/** The laptop stands left of the desk's middle; the drawer to its right, turned to the camera. */
const LAPTOP_AT: [number, number, number] = [11, 0, 0];
const DRAWER_AT: [number, number, number] = [42, 0, 10];
const DRAWER_YAW = Math.PI - 0.55;
/** The lid's angle when the laptop is apart. */
const OPEN_APART = THREE.MathUtils.degToRad(-100);

const span = (p: number, [a, b]: readonly [number, number]) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const ease = (x: number) => x * x * (3 - 2 * x);
const settle = (x: number) => 1 - (1 - x) ** 3;

type Props = {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  onOpen: (row: number) => void;
  onReady: () => void;
  /** What the screen shows: Spotify and Krillion, from /api/now. */
  now: Now | null;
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

/* ---------------------------------------------------------------- the plan (mutations live in helpers, not hooks) */

type Prepared = ReturnType<typeof prepare>;

type Flyer = {
  o: THREE.Object3D;
  home: THREE.Vector3;
  homeQ: THREE.Quaternion;
  /** Where it starts, as an offset from home (its parent's space). */
  from: THREE.Vector3;
  spin: THREE.Euler;
  /** Where it goes when the laptop is taken apart, as an offset from home. */
  apart: THREE.Vector3;
  win: readonly [number, number];
  /** Fans turn as they land and while apart. */
  fan: boolean;
};

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
}

function remember(o: THREE.Object3D) {
  o.userData.home ??= o.position.clone();
  o.userData.homeQ ??= o.quaternion.clone();
  return { home: o.userData.home as THREE.Vector3, homeQ: o.userData.homeQ as THREE.Quaternion };
}

/** How each part comes in and where it goes apart. The model: x right, y up, z toward the front; cm. */
function plan(scene: THREE.Object3D, parts: Prepared) {
  const r = seeded(1403);
  const flyers: Flyer[] = [];
  const add = (id: string, from: THREE.Vector3, apart: THREE.Vector3, spin = 0.5) => {
    const o = scene.getObjectByName(`Part_${id}`);
    if (!o) return;
    const { home, homeQ } = remember(o);
    flyers.push({ o, home, homeQ, from, spin: new THREE.Euler(r() * spin, r() * spin * 2, r() * spin), apart, win: WINDOW[id], fan: id.startsWith("Fan") });
  };
  add("BottomCover", new THREE.Vector3(0, 22, 0), new THREE.Vector3(0, 0, 0), 0.15);
  // The inside drops in from above, each part from a little outside its place.
  INSIDE.forEach((id, i) => {
    const o = scene.getObjectByName(`Part_${id}`);
    if (!o) return;
    const h = remember(o).home;
    const out = new THREE.Vector3(h.x, 0, h.z).multiplyScalar(0.35);
    add(id, new THREE.Vector3(out.x + r() * 4, 15 + (i % 3) * 2, out.z + r() * 3), new THREE.Vector3(out.x * 0.25, 5.5, out.z * 0.2));
  });
  add("TopCase", new THREE.Vector3(0, 20, 0), new THREE.Vector3(0, 12, 0), 0.12);
  add("Touchpad", new THREE.Vector3(0, 6, 18), new THREE.Vector3(0, 13.5, 3), 0.2);
  add("Hinge", new THREE.Vector3(0, 8, -16), new THREE.Vector3(0, 12, -1.5), 0.2);
  // The lid's parts, in the hinge's own space (the lid stands open while they land): the cover from behind it, the
  // panel and the bezel from in front of the screen.
  add("LidCover", new THREE.Vector3(0, 16, -2), new THREE.Vector3(0, 5, 0), 0.25);
  add("Panel", new THREE.Vector3(0, -14, 2), new THREE.Vector3(0, -1, 0), 0.15);
  add("Bezel", new THREE.Vector3(0, -10, 1), new THREE.Vector3(0, -6, 0), 0.1);

  // Every key: from all over, tumbling, landing row by row from the back.
  const keys = [...parts.keys.values()].map((o) => ({ o, ...remember(o) }));
  const zs = keys.map((k) => k.home.z);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const [ka, kb] = WINDOW.Keyboard;
  for (const k of keys) {
    const row = (k.home.z - z0) / Math.max(1e-6, z1 - z0);
    const at = ka + (row * 0.62 + (r() + 0.5) * 0.12) * (kb - ka);
    flyers.push({
      o: k.o,
      home: k.home,
      homeQ: k.homeQ,
      from: new THREE.Vector3(r() * 46 + k.home.x * 0.4, 10 + (r() + 0.5) * 14, r() * 20 + 8),
      spin: new THREE.Euler(r() * 6, r() * 6, r() * 6),
      apart: new THREE.Vector3(0, 14.5, 0),
      win: [at, Math.min(kb, at + 0.26 * (kb - ka))],
      fan: false,
    });
  }
  const hinge = parts.hinge;
  remember(hinge);
  return { flyers, hinge, hingeHome: hinge.userData.home as THREE.Vector3 };
}

type Plan = ReturnType<typeof plan>;

const tq = new THREE.Quaternion();
const te = new THREE.Euler();
const tmpV = new THREE.Vector3();

/** Pose every part for build progress b (0 to 1) and apart amount e (0 to 1); t spins the fans. */
function pose(pl: Plan, parts: Prepared, b: number, e: number, t: number) {
  for (const f of pl.flyers) {
    const k = settle(span(b, f.win));
    f.o.visible = k > 0 || e > 0;
    const back = 1 - k;
    f.o.position.copy(f.home).addScaledVector(f.from, back).addScaledVector(f.apart, e);
    te.set(f.spin.x * back, f.spin.y * back + (f.fan ? t * 2.4 * Math.max(back, e) : 0), f.spin.z * back);
    f.o.quaternion.copy(f.homeQ).multiply(tq.setFromEuler(te));
  }
  // The lid stands open as its parts land, shuts to show the Slash, then opens; apart, it lifts away and leans back.
  const shut = ease(span(b, LID.close)) * (1 - ease(span(b, LID.open)));
  const angle = OPEN * (1 - shut);
  pl.hinge.rotation.x = angle + (OPEN_APART - angle) * e;
  pl.hinge.position.copy(pl.hingeHome).add(tmpV.set(0, 13 * e, -5 * e));
  parts.setSlashLevel(ease(span(b, LID.slash)));
  parts.setScreenLevel(Math.max(ease(span(b, LID.screen)), e));
  const kb = WINDOW.Keyboard[1];
  parts.setBacklight(ease(span(b, [kb - 0.04, kb + 0.02])));
}

/** Put every part back where the model has it, for /projects (which shares this loaded model). */
function restore(pl: Plan, parts: Prepared) {
  for (const f of pl.flyers) {
    f.o.position.copy(f.home);
    f.o.quaternion.copy(f.homeQ);
    f.o.visible = true;
  }
  pl.hinge.position.copy(pl.hingeHome);
  pl.hinge.rotation.x = 0;
  parts.setSlashLevel(1);
  parts.setScreenLevel(1);
  parts.setBacklight(1);
}

/* ---------------------------------------------------------------- labels */

type LabelSlot = { el: HTMLElement; anchor: THREE.Object3D | null; box: THREE.Vector3 | null; win: readonly [number, number] };

/** The labels the chapter rendered, each tied to its anchor (or the top of its part's middle). */
function bindLabels(stage: HTMLElement, scene: THREE.Object3D) {
  const slots: LabelSlot[] = [];
  scene.updateWorldMatrix(true, true);
  for (const l of PART_LABELS) {
    const el = stage.querySelector<HTMLElement>(`[data-label="${l.key}"]`);
    if (!el) continue;
    const anchor = l.anchor ? (scene.getObjectByName(`Anchor_${l.anchor}`) ?? null) : null;
    const name = l.part === "Keyboard" ? "Part_Keyboard" : l.part === "Slash" ? "Slash" : `Part_${l.part}`;
    const target = scene.getObjectByName(name) ?? null;
    let box: THREE.Vector3 | null = null;
    if (!anchor && target) {
      const b = new THREE.Box3().setFromObject(target);
      const c = b.getCenter(new THREE.Vector3());
      c.y = b.max.y + 0.4;
      box = target.worldToLocal(c);
    }
    const w = WINDOW[l.part] ?? [0, 0];
    slots.push({ el, anchor: anchor ?? target, box, win: l.sub ? [w[1] - 0.01, w[1] + 0.1] : w });
  }
  return slots;
}

const lv = new THREE.Vector3();

/** Place each label on its part, in while its part lands and for a while after; all of them while it is apart. */
function placeLabels(slots: LabelSlot[], camera: THREE.Camera, w: number, h: number, b: number, e: number) {
  for (const s of slots) {
    if (!s.anchor) continue;
    if (s.box) lv.copy(s.box).applyMatrix4(s.anchor.matrixWorld);
    else s.anchor.getWorldPosition(lv);
    lv.project(camera);
    const x = (lv.x * 0.5 + 0.5) * w;
    const y = (-lv.y * 0.5 + 0.5) * h;
    const [a, z] = s.win;
    const len = z - a;
    const build = Math.min(span(b, [a + len * 0.25, a + len * 0.55]), 1 - span(b, [z + 0.03, z + 0.06]));
    const o = Math.max(build * (1 - e), e > 0.6 ? (e - 0.6) / 0.4 : 0);
    writeStyle(s.el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    writeStyle(s.el, "opacity", o.toFixed(2), "0");
  }
}

/* ---------------------------------------------------------------- the screen and the drawer */

type ScreenLook = { hover: -1 | 0 | 1; painted: number };

function markDirty(...ts: THREE.Texture[]) {
  for (const t of ts) t.needsUpdate = true;
}

/** Paint the split screen and mark it for upload. */
function paintHomeScreen(parts: Prepared, fonts: DeskFonts, now: Now | null, art: HTMLImageElement | null, t: number, hover: -1 | 0 | 1) {
  paintNow(parts.canvases.screen.getContext("2d")!, fonts, { now, art, t, hover });
  markDirty(parts.textures.screen);
}

/** Where a link from the screen goes: the left half opens my Spotify profile (when it is connected), the right Krillion. */
function screenLink(now: Now | null, half: 0 | 1) {
  if (half === 1) return KRILLION_URL;
  return now?.spotify?.profileUrl ?? null;
}

/** Which half of the screen the ray points at, or -1. */
function screenHalf(parts: Prepared, ray: THREE.Raycaster): -1 | 0 | 1 {
  const hit = ray.intersectObject(parts.screen, false)[0];
  return hit?.uv ? halfAt(hit.uv.x) : -1;
}

/** The screen's centre and facing, for the cards that come out of it: face out of the screen, upright on it. */
function screenPose(parts: Prepared, out: { pos: THREE.Vector3; quat: THREE.Quaternion }) {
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

/** Blend two cameras' poses (the scroll's shot and the apart shot). */
function blendCamera(out: THREE.PerspectiveCamera, a: THREE.PerspectiveCamera, b: THREE.PerspectiveCamera, la: THREE.Vector3, lb: THREE.Vector3, k: number, look: THREE.Vector3) {
  out.position.copy(a.position).lerp(b.position, k);
  look.copy(la).lerp(lb, k);
  out.lookAt(look);
  const fov = a.fov + (b.fov - a.fov) * k;
  if (Math.abs(out.fov - fov) > 1e-3) {
    out.fov = fov;
    out.updateProjectionMatrix();
  }
}

function syncAspect(c: THREE.PerspectiveCamera, from: THREE.PerspectiveCamera) {
  c.aspect = from.aspect;
}

/* ---------------------------------------------------------------- the world */

function World({ stage, fonts, store, onOpen, now }: Props) {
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
  const pl = useMemo(() => plan(laptop.scene, parts), [laptop.scene, parts]);
  const [drawerCtl] = useState(createDrawerControl);
  const ctl = useRef<DrawerControl>(drawerCtl);
  const pick = useRef<DrawerPick | null>(null);
  const fromPose = useMemo(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const cams = useMemo(() => ({ a: new THREE.PerspectiveCamera(), b: new THREE.PerspectiveCamera(), la: new THREE.Vector3(), lb: new THREE.Vector3() }), []);
  const shown = useRef(-1);
  const apartK = useRef(0);
  const t = useRef(0);
  const onScreen = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);
  const nowRef = useRef<Now | null>(now);
  const art = useRef<HTMLImageElement | null>(null);
  const screenLook = useRef<ScreenLook>({ hover: -1, painted: -1 });
  const labels = useRef<LabelSlot[]>([]);
  const [artReady, setArtReady] = useState(0);

  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useEffect(() => () => restore(pl, parts), [pl, parts]);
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
    labels.current = bindLabels(el, laptop.scene);
    const io = new IntersectionObserver((entries) => {
      onScreen.current = entries.some((e) => e.isIntersecting);
      if (onScreen.current) invalidate();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [stage, invalidate, laptop.scene]);

  // The album art, loaded when the track changes (it comes through the site, so the canvas can draw it).
  const artUrl = now?.spotify?.art ?? "";
  useEffect(() => {
    art.current = null;
    if (!artUrl) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      art.current = img;
      setArtReady((k) => k + 1);
    };
    img.src = artUrl;
    return () => {
      img.onload = null;
    };
  }, [artUrl]);

  // The screen: Spotify beside Krillion, repainted when either changes.
  useEffect(() => {
    nowRef.current = now;
    paintHomeScreen(parts, fonts, now, art.current, t.current, screenLook.current.hover);
    invalidate();
  }, [parts, fonts, now, artReady, invalidate]);

  // The keys' legends, painted once per theme.
  useEffect(() => {
    paintKeys(parts.canvases.keys.getContext("2d")!, fonts, null, false);
    paintKeys(parts.canvases.glow.getContext("2d")!, fonts, null, true);
    markDirty(parts.textures.keys, parts.textures.glow);
    parts.setNight(dark);
    invalidate();
  }, [parts, fonts, dark, invalidate]);

  // A click on a card in the drawer opens its project; on the screen, its half's link.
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
      if (it?.kind === "card") {
        onOpen(it.deck);
        return;
      }
      const half = screenHalf(parts, ray);
      const href = half < 0 ? null : screenLink(nowRef.current, half as 0 | 1);
      if (href) window.open(href, "_blank", "noopener,noreferrer");
    };
    el.addEventListener("pointerdown", down);
    return () => el.removeEventListener("pointerdown", down);
  }, [stage, get, ndc, ray, onOpen, parts]);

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

  useFrame((state, dt) => {
    const want = reduced ? 1 : store.read().out;
    let moving = false;
    if (shown.current < 0) shown.current = want;
    const d = want - shown.current;
    shown.current += Math.abs(d) < 1e-4 ? d : d * (1 - Math.exp(-dt * 7));
    if (Math.abs(want - shown.current) > 1e-4) moving = true;
    const p = shown.current;
    const b = span(p, PAGE.build);
    t.current += dt;

    // Apart only once it is built; scrolling back into the build puts it together again.
    const wantApart = store.read().apart && b >= 1 ? 1 : 0;
    apartK.current += (wantApart - apartK.current) * (reduced ? 1 : Math.min(1, dt * 3.2));
    if (Math.abs(wantApart - apartK.current) > 1e-3) moving = true;
    else apartK.current = wantApart;
    const e = ease(apartK.current);
    pose(pl, parts, b, e, t.current);
    if (e > 0) moving = true;

    // The drawer: cards fly in from the screen, then it flips through its kinds.
    const c = ctl.current;
    c.reduced = reduced;
    c.enter = reduced ? 1 : span(p, [PAGE.cards[0] - 0.06, PAGE.cards[0] + 0.02]);
    c.fly = reduced ? 1 : span(p, PAGE.cards);
    c.from = screenPose(parts, fromPose);
    c.t = reduced ? 0 : span(p, PAGE.drawer) * DRAWER_ALL;
    if (c.moving) moving = true;

    // Camera: the scroll's shot, blended toward the apart shot.
    const phone = camera.aspect < 0.9;
    const orbit = { yaw: pointer.current.active ? pointer.current.x * 0.05 : 0, pitch: pointer.current.active ? -pointer.current.y * 0.03 : 0 };
    syncAspect(cams.a, camera);
    syncAspect(cams.b, camera);
    placeCamera(cams.a, phone ? PHONE_SHOTS : SHOTS, p, orbit, cams.la);
    placeCamera(cams.b, phone ? PHONE_APART_SHOT : APART_SHOT, 0, orbit, cams.lb);
    blendCamera(camera, cams.a, cams.b, cams.la, cams.lb, e, look);
    if (pointer.current.active) moving = true;
    camera.updateMatrixWorld();

    // The card under the pointer lifts out of the drawer; the screen's halves light up under it.
    let hovered: number | null = null;
    let half: -1 | 0 | 1 = -1;
    if (pointer.current.active) {
      ndc.set(pointer.current.x, pointer.current.y);
      ray.setFromCamera(ndc, camera);
      if (c.fly >= 1) hovered = pickItem(pick.current, ray);
      if (hovered === null && b >= 1) {
        half = screenHalf(parts, ray);
        if (half >= 0 && !screenLink(nowRef.current, half as 0 | 1)) half = -1;
      }
    }
    if (hovered !== c.hovered) {
      c.hovered = hovered;
      moving = true;
    }
    const L = screenLook.current;
    const playing = nowRef.current?.spotify?.status === "playing";
    const due = playing && onScreen.current && b >= LID.screen[0] && t.current - L.painted > 0.25;
    if (half !== L.hover || due) {
      L.hover = half;
      L.painted = t.current;
      paintHomeScreen(parts, fonts, nowRef.current, art.current, t.current, half);
      moving = true;
    }
    setCursor(gl.domElement, (hovered !== null && DRAWER_ITEMS[hovered].kind === "card") || half >= 0 ? "pointer" : "");

    laptop.scene.updateWorldMatrix(true, true);
    placeLabels(labels.current, camera, state.size.width, state.size.height, b, e);

    parts.tickSlash(reduced ? 0.6 : t.current);
    if (!reduced && onScreen.current && b > WINDOW.Keyboard[1] - 0.05) moving = true;
    if (moving) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={90} areaH={64} lampRest={() => [look.x, look.z]} sun={[-70, 60]} />
      <group position={LAPTOP_AT}>
        <primitive object={laptop.scene} />
      </group>
      <Suspense fallback={null}>
        <ProjectDrawer fonts={fonts} ctlRef={ctl} pickRef={pick} position={DRAWER_AT} rotationY={DRAWER_YAW} />
      </Suspense>
    </>
  );
}

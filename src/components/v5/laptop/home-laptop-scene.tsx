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
import { KRILLION_URL, SPOTIFY_PROFILE_URL, type Now } from "./now/now-data";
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


/**
 * The build, in the factory's order. The top case lands upside down as a tray and the inside goes into it (the
 * board's chips face the bottom cover, so they face up here), the bottom cover closes it, the laptop turns over, the
 * keycaps land, then the hinges and the lid; the lid shuts to show the Slash and opens on the screen. Every window is
 * a share of PAGE.build. A part the model does not have is skipped.
 */
const TRAY = [
  "TopCase",
  "KeyboardModule",
  "Touchpad",
  "Tweeters",
  "Board",
  "Cooling",
  "FanL",
  "FanR",
  "Wifi",
  "Speakers",
  "Battery",
  "Ssd",
  "BottomCover",
] as const;
/** How long each tray part takes, relative to the others. */
const WEIGHT: Record<string, number> = { TopCase: 1.3, Board: 1.5, Cooling: 1.3, BottomCover: 1.3 };
const TRAY_SPAN: readonly [number, number] = [0.0, 0.5];
/** The laptop turns right side up. */
const FLIP: readonly [number, number] = [0.5, 0.58];
const UPRIGHT: Record<string, readonly [number, number]> = {
  Keyboard: [0.58, 0.71],
  Hinge: [0.71, 0.74],
  LidCover: [0.74, 0.79],
  Panel: [0.79, 0.84],
  Bezel: [0.84, 0.88],
  Slash: [0.9, 0.94],
};
/** The lid: open while its cover, panel and bezel land, shut to light the Slash, open again for the screen. */
const LID = { close: [0.88, 0.91], slash: [0.9, 0.94], open: [0.94, 0.975], screen: [0.965, 1.0] } as const;

/** Every part's window: the tray parts share TRAY_SPAN by weight, in order (overlapping a little), then the rest. */
function windows(present: (id: string) => boolean) {
  const ids = TRAY.filter(present);
  const total = ids.reduce((s, id) => s + (WEIGHT[id] ?? 1), 0);
  const out: Record<string, readonly [number, number]> = { ...UPRIGHT };
  let at = TRAY_SPAN[0];
  const len = TRAY_SPAN[1] - TRAY_SPAN[0];
  for (const id of ids) {
    const w = ((WEIGHT[id] ?? 1) / total) * len;
    out[id] = [at, Math.min(TRAY_SPAN[1], at + w * 1.35)];
    at += w;
  }
  return out;
}

/**
 * The camera, by page progress: high over the tray while the inside goes in, back for the turn, close over the deck
 * for the keys, round to the front for the lid, up over the shut lid for the Slash, the front again for the screen,
 * then across to the drawer.
 */
const SHOTS: readonly Shot[] = [
  { at: 0.0, pos: [-20, 58, 38], look: [11, 0, 0], fov: 30, fit: 1.6 },
  { at: 0.16, pos: [-16, 50, 34], look: [11, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.33, pos: [-18, 48, 36], look: [11, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.36, pos: [-26, 40, 52], look: [11, 4, 0], fov: 30, fit: 1.6 },
  { at: 0.41, pos: [-22, 42, 44], look: [11, 1, 2], fov: 30, fit: 1.6 },
  { at: 0.5, pos: [-22, 40, 44], look: [11, 1, 2], fov: 30, fit: 1.6 },
  { at: 0.55, pos: [-28, 32, 56], look: [11, 8, -3], fov: 30, fit: 1.6 },
  { at: 0.61, pos: [-28, 32, 56], look: [11, 8, -3], fov: 30, fit: 1.6 },
  { at: 0.635, pos: [-18, 56, 42], look: [11, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.655, pos: [-18, 56, 42], look: [11, 1, 0], fov: 30, fit: 1.6 },
  { at: 0.685, pos: [-26, 30, 56], look: [11, 9, -2], fov: 30, fit: 1.6 },
  { at: 0.72, pos: [-26, 30, 56], look: [11, 9, -2], fov: 30, fit: 1.6 },
  // The end: the whole laptop, its screen still live, and the drawer well to its right, side by side.
  { at: 0.8, pos: [-14, 63.5, 90], look: [19, 11.5, 2], fov: 30, fit: 1.6 },
  { at: 1.0, pos: [-13, 62.5, 89], look: [20, 11.5, 2], fov: 30, fit: 1.6 },
];
/** Phones: the words sit at the top, so the model sits low in the frame and comes closer. */
const PHONE_SHOTS: readonly Shot[] = [
  ...SHOTS.filter((s) => s.at <= 0.72).map((s) => ({
    ...s,
    pos: [s.pos[0] * 0.8, s.pos[1] * 1.05, s.pos[2] * 0.9] as const,
    look: [s.look[0], s.look[1] + 8, s.look[2]] as const,
    fit: (s.fit ?? 1.6) * 0.85,
  })),
  { at: 0.8, pos: [-2, 95, 88], look: [10, 13, 10], fov: 30, fit: 0.62 },
  { at: 1.0, pos: [-2, 93, 86], look: [10, 13, 10], fov: 30, fit: 0.62 },
];
/** Taken apart: upside down with the bottom cover off, the layers lifted above it, seen from the front. */
const APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-4, 50, 66], look: [11, 11, -2], fov: 30, fit: 1.6 }];
const PHONE_APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-2, 56, 70], look: [11, 17, -2], fov: 30, fit: 1.3 }];

/** The laptop stands left of the desk's middle; the drawer to its right, turned to the camera. */
const LAPTOP_AT: [number, number, number] = [11, 0, 0];
const DRAWER_AT: [number, number, number] = [47, 0, 14];
const DRAWER_YAW = Math.PI - 0.62;
const PHONE_DRAWER_AT: [number, number, number] = [8, 0, 32];
const PHONE_DRAWER_YAW = Math.PI - 0.12;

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
  id: string;
  o: THREE.Object3D;
  home: THREE.Vector3;
  homeQ: THREE.Quaternion;
  /** Where it starts, as an offset from home in the model's own space. */
  from: THREE.Vector3;
  spin: THREE.Euler;
  /** Where it goes when the laptop is taken apart (upside down), as an offset from home in the model's space. */
  apart: THREE.Vector3;
  win: readonly [number, number];
  /** A fan's impeller (its housing stays still): it turns as the fan lands and while the laptop is apart. */
  rotor: THREE.Object3D | null;
  rotorQ: THREE.Quaternion | null;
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

/** How high the model reaches (y, cm) with the given groups shown, the lid shut: for standing it upside down. */
function heightOf(scene: THREE.Object3D, hinge: THREE.Object3D, withLid: boolean) {
  const keep = hinge.rotation.x;
  hinge.rotation.x = 0;
  scene.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  for (const name of ["BottomGroup", "InsideGroup", "TopGroup", ...(withLid ? ["LidHinge"] : [])]) {
    const o = scene.getObjectByName(name);
    if (o) box.expandByObject(o);
  }
  hinge.rotation.x = keep;
  return box.isEmpty() ? 2 : box.max.y - Math.min(0, box.min.y);
}

/**
 * How each part comes in and where it goes apart. The model: x right, y up, z toward the user; cm. While the tray
 * parts land the whole laptop is upside down, so "from above" is -y in the model's space.
 */
/**
 * A part the model nests inside another (the tweeters inside the woofers, the keyboard module inside the top case)
 * flies on its own: it moves up a level, keeping its place exactly. Done once per loaded model.
 */
function liftNested(scene: THREE.Object3D) {
  if (scene.userData.liftedNested) return;
  scene.updateWorldMatrix(true, true);
  for (const id of TRAY) {
    const o = scene.getObjectByName(`Part_${id}`);
    const parent = o?.parent;
    if (o && parent && parent.name.startsWith("Part_") && parent.parent) parent.parent.attach(o);
  }
  scene.userData.liftedNested = true;
}

function plan(scene: THREE.Object3D, parts: Prepared) {
  liftNested(scene);
  const r = seeded(1403);
  const has = (id: string) => !!scene.getObjectByName(`Part_${id}`);
  const win = windows(has);
  const flyers: Flyer[] = [];
  const add = (id: string, from: THREE.Vector3, apart: THREE.Vector3, spin = 0.5) => {
    const o = scene.getObjectByName(`Part_${id}`);
    if (!o) return;
    const { home, homeQ } = remember(o);
    const rotor = id.startsWith("Fan") ? (o.getObjectByName(`${id}_Rotor`) ?? null) : null;
    const rotorQ = rotor ? remember(rotor).homeQ : null;
    flyers.push({ id, o, home, homeQ, from, spin: new THREE.Euler(r() * spin, r() * spin * 2, r() * spin), apart, win: win[id], rotor, rotorQ });
  };
  /** Layers of the opened laptop, from the top case up (the model's -y once it is upside down). */
  const LIFT: Record<string, number> = {
    TopCase: 0,
    KeyboardModule: -2.5,
    Touchpad: -2.5,
    Tweeters: -2.5,
    Board: -5.5,
    Cooling: -9,
    FanL: -9,
    FanR: -9,
    Wifi: -9,
    Speakers: -9,
    Battery: -9,
    Ssd: -9,
    BottomCover: -14,
  };
  TRAY.forEach((id, i) => {
    const o = scene.getObjectByName(`Part_${id}`);
    if (!o) return;
    const h = remember(o).home;
    const out = new THREE.Vector3(h.x, 0, h.z).multiplyScalar(0.3);
    const drop = id === "TopCase" || id === "BottomCover" ? -20 : -(14 + (i % 3) * 2);
    add(id, new THREE.Vector3(out.x + r() * 4, drop, out.z + r() * 3), new THREE.Vector3(out.x * 0.15, LIFT[id] ?? -9, out.z * 0.1), id === "TopCase" || id === "BottomCover" ? 0.12 : 0.5);
  });
  add("Hinge", new THREE.Vector3(0, 8, -16), new THREE.Vector3(0, 0, 0), 0.2);
  // The lid's parts, in the hinge's own space (the lid stands open while they land): the cover from behind it, the
  // panel and the bezel from in front of the screen. Apart, the lid stays shut on the desk under the laptop.
  add("LidCover", new THREE.Vector3(0, 16, -2), new THREE.Vector3(0, 0, 0), 0.25);
  add("Panel", new THREE.Vector3(0, -14, 2), new THREE.Vector3(0, 0, 0), 0.15);
  add("Bezel", new THREE.Vector3(0, -10, 1), new THREE.Vector3(0, 0, 0), 0.1);

  // Every keycap: from all over, tumbling, landing row by row from the back, once the laptop is right side up.
  const keys = [...parts.keys.values()].map((o) => ({ o, ...remember(o) }));
  const zs = keys.map((k) => k.home.z);
  const z0 = Math.min(...zs);
  const z1 = Math.max(...zs);
  const [ka, kb] = win.Keyboard;
  for (const k of keys) {
    const row = (k.home.z - z0) / Math.max(1e-6, z1 - z0);
    const at = ka + (row * 0.62 + (r() + 0.5) * 0.12) * (kb - ka);
    flyers.push({
      id: "Key",
      o: k.o,
      home: k.home,
      homeQ: k.homeQ,
      from: new THREE.Vector3(r() * 46 + k.home.x * 0.4, 10 + (r() + 0.5) * 14, r() * 20 + 8),
      spin: new THREE.Euler(r() * 6, r() * 6, r() * 6),
      apart: new THREE.Vector3(0, 0, 0),
      win: [at, Math.min(kb, at + 0.26 * (kb - ka))],
      rotor: null,
      rotorQ: null,
    });
  }
  const hinge = parts.hinge;
  remember(hinge);
  return {
    flyers,
    win,
    hinge,
    hingeHome: hinge.userData.home as THREE.Vector3,
    /** Heights for standing it upside down: the base alone, and with the lid shut. */
    baseH: heightOf(scene, hinge, false),
    fullH: heightOf(scene, hinge, true),
  };
}

type Plan = ReturnType<typeof plan>;

const tq = new THREE.Quaternion();
const te = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Pose every part for build progress b (0 to 1) and apart amount e (0 to 1); t spins the fans. The rig is the group
 * that holds the whole laptop: it turns it over and lifts it so the upside-down laptop sits on the desk.
 */
function pose(pl: Plan, parts: Prepared, rig: THREE.Object3D, b: number, e: number, t: number) {
  // Apart: the lid shuts, the laptop turns over, then the layers lift.
  const eShut = ease(span(e, [0, 0.25]));
  const eTurn = ease(span(e, [0.2, 0.55]));
  const eLift = ease(span(e, [0.5, 1]));
  for (const f of pl.flyers) {
    const k = settle(span(b, f.win));
    f.o.visible = k > 0 || e > 0;
    const back = 1 - k;
    f.o.position.copy(f.home).addScaledVector(f.from, back).addScaledVector(f.apart, eLift);
    te.set(f.spin.x * back, f.spin.y * back, f.spin.z * back);
    f.o.quaternion.copy(f.homeQ).multiply(tq.setFromEuler(te));
    if (f.rotor && f.rotorQ) f.rotor.quaternion.copy(f.rotorQ).multiply(tq.setFromAxisAngle(UP, t * 9 * Math.max(back, eLift)));
  }
  // The laptop turns right side up over FLIP, rising as it turns; taking it apart turns it back over.
  const turn = ease(span(b, FLIP));
  const upright = Math.max(0, turn - eTurn);
  rig.rotation.set(0, 0, Math.PI * (1 - upright));
  const arc = Math.sin(Math.PI * turn) * (1 - eTurn) + Math.sin(Math.PI * eTurn);
  const stand = (1 - upright) * (e > 0 ? pl.fullH : pl.baseH);
  rig.position.set(0, stand + 9 * arc, 0);

  // The lid stands open as its parts land, shuts to show the Slash, then opens; apart, it is shut.
  const shut = ease(span(b, LID.close)) * (1 - ease(span(b, LID.open)));
  const angle = OPEN * (1 - shut);
  pl.hinge.rotation.x = angle * (1 - eShut);
  pl.hinge.position.copy(pl.hingeHome);
  parts.setSlashLevel(ease(span(b, LID.slash)));
  parts.setScreenLevel(ease(span(b, LID.screen)) * (1 - eShut));
  const kb = pl.win.Keyboard[1];
  parts.setBacklight(ease(span(b, [kb - 0.04, kb + 0.02])));
}

/** Put every part back where the model has it, for /projects (which shares this loaded model). */
function restore(pl: Plan, parts: Prepared) {
  for (const f of pl.flyers) {
    f.o.position.copy(f.home);
    f.o.quaternion.copy(f.homeQ);
    f.o.visible = true;
    if (f.rotor && f.rotorQ) f.rotor.quaternion.copy(f.rotorQ);
  }
  pl.hinge.position.copy(pl.hingeHome);
  pl.hinge.rotation.x = 0;
  parts.setSlashLevel(1);
  parts.setScreenLevel(1);
  parts.setBacklight(1);
}

/* ---------------------------------------------------------------- labels */

type LabelSlot = { el: HTMLElement; target: THREE.Object3D | null; local: THREE.Vector3 | null; win: readonly [number, number] };

/** The labels the chapter rendered, each tied to its anchor (or to its part's middle, in the part's own space). */
function bindLabels(stage: HTMLElement, scene: THREE.Object3D, win: Record<string, readonly [number, number]>) {
  const slots: LabelSlot[] = [];
  scene.updateWorldMatrix(true, true);
  for (const l of PART_LABELS) {
    const el = stage.querySelector<HTMLElement>(`[data-label="${l.key}"]`);
    if (!el) continue;
    const anchor = l.anchor ? (scene.getObjectByName(`Anchor_${l.anchor}`) ?? null) : null;
    const name = l.part === "Keyboard" ? "Part_Keyboard" : l.part === "Slash" ? "Slash" : `Part_${l.part}`;
    const target = scene.getObjectByName(name) ?? null;
    const w = win[l.part];
    if (!w || (!anchor && !target)) {
      el.hidden = true;
      continue;
    }
    let local: THREE.Vector3 | null = null;
    if (!anchor && target) local = target.worldToLocal(new THREE.Box3().setFromObject(target).getCenter(new THREE.Vector3()));
    slots.push({ el, target: anchor ?? target, local, win: l.sub ? [w[1] - 0.01, w[1] + 0.06] : w });
  }
  return slots;
}

const lv = new THREE.Vector3();

/** Place each label just above its part, in while it lands and briefly after; all of them while it is apart. */
function placeLabels(slots: LabelSlot[], camera: THREE.Camera, w: number, h: number, b: number, e: number) {
  for (const s of slots) {
    if (!s.target) continue;
    if (s.local) lv.copy(s.local).applyMatrix4(s.target.matrixWorld);
    else s.target.getWorldPosition(lv);
    lv.y += 0.6;
    lv.project(camera);
    const x = (lv.x * 0.5 + 0.5) * w;
    const y = (-lv.y * 0.5 + 0.5) * h;
    const [a, z] = s.win;
    const len = z - a;
    const build = Math.min(span(b, [a + len * 0.25, a + len * 0.55]), 1 - span(b, [z + 0.02, z + 0.05]));
    const o = Math.max(build * (1 - e), e > 0.7 ? (e - 0.7) / 0.3 : 0);
    writeStyle(s.el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    writeStyle(s.el, "opacity", o.toFixed(2), "0");
    // Near the right edge the words sit to the left of their dot, so they never run off the stage.
    const flip = x > w * 0.58 ? "1" : "";
    if ((s.el.dataset.flip ?? "") !== flip) s.el.dataset.flip = flip;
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

/** Where a link from the screen goes: the left half opens my Spotify profile, the right my Krillion friend invite. */
function screenLink(now: Now | null, half: 0 | 1) {
  if (half === 1) return KRILLION_URL;
  return now?.spotify?.profileUrl ?? SPOTIFY_PROFILE_URL;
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
  const phoneStage = useThree((s) => s.size.width / Math.max(1, s.size.height) < 0.9);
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
  const rig = useRef<THREE.Group>(null);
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
    labels.current = bindLabels(el, laptop.scene, pl.win);
    const io = new IntersectionObserver((entries) => {
      onScreen.current = entries.some((e) => e.isIntersecting);
      if (onScreen.current) invalidate();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [stage, invalidate, laptop.scene, pl]);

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
    if (rig.current) pose(pl, parts, rig.current, b, e, t.current);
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
    if (!reduced && onScreen.current && b > pl.win.Keyboard[1] - 0.05) moving = true;
    if (moving) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={90} areaH={64} lampRest={() => [look.x, look.z]} sun={[-70, 60]} />
      <group position={LAPTOP_AT}>
        <group ref={rig}>
          <primitive object={laptop.scene} />
        </group>
      </group>
      <Suspense fallback={null}>
        <ProjectDrawer
          fonts={fonts}
          ctlRef={ctl}
          pickRef={pick}
          position={phoneStage ? PHONE_DRAWER_AT : DRAWER_AT}
          rotationY={phoneStage ? PHONE_DRAWER_YAW : DRAWER_YAW}
        />
      </Suspense>
    </>
  );
}

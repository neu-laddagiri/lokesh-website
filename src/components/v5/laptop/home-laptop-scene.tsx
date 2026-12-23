"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDarkTheme, useLater, useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { whenPaused } from "@/components/v5/kit/mount-ahead";
import { onTap } from "@/components/v5/kit/on-tap";
import { framesHeld } from "@/components/v4/desk/kit/frame-hold";
import { staleShadows } from "@/components/v4/desk/kit/moved";
import { sendTextures } from "@/components/v4/desk/kit/send-textures";
import { placeCamera, turnToward, type Shot } from "@/components/v5/story/camera";
import type { LaptopStore } from "./laptop-store";
import { LAPTOP, OPEN, prepare, seeKeys, showInsides } from "./laptop-scene";
import { PART_LABELS, UNDER_WHEN_APART } from "./laptop-parts";
import { PAGE } from "./home-plan";
import { paintKeys } from "./paint";
import { NOW_LAYOUT, TIER_SHADE, gaugeY, paintNow, halfAt, roundPoints } from "./now/paint-now";
import { KRILLION_URL, SPOTIFY_PROFILE_URL, type Now, type NowKrillion } from "./now/now-data";
import { ProjectDrawer, createDrawerControl, type DrawerControl, type DrawerPick } from "./drawer/project-drawer";
import { DRAWER_ALL, DRAWER_ITEMS, DRAWER_KINDS } from "./drawer/drawer-data";
import type { CaseKind } from "@/lib/project-cases";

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
  { at: 0.8, pos: [-4, 95, 88], look: [8, 13, 10], fov: 30, fit: 0.62 },
  { at: 1.0, pos: [-4, 93, 86], look: [8, 13, 10], fov: 30, fit: 0.62 },
];
/** Taken apart: upside down with the bottom cover off, the layers lifted above it, seen from the front. */
const APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-4, 50, 66], look: [11, 11, -2], fov: 30, fit: 1.6 }];
const PHONE_APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-2, 56, 70], look: [11, 17, -2], fov: 30, fit: 1.3 }];

/** The laptop stands left of the desk's middle; the drawer to its right, turned to the camera. */
const LAPTOP_AT: [number, number, number] = [11, 0, 0];
const DRAWER_AT: [number, number, number] = [47, 0, 14];
const DRAWER_YAW = Math.PI - 0.62;
const PHONE_DRAWER_AT: [number, number, number] = [6, 0, 32];
const PHONE_DRAWER_YAW = Math.PI - 0.12;

const STILL = { yaw: 0, pitch: 0 } as const;
const span = (p: number, [a, b]: readonly [number, number]) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const ease = (x: number) => x * x * (3 - 2 * x);
const settle = (x: number) => 1 - (1 - x) ** 3;

type Props = {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  onOpen: (row: number) => void;
  /** A divider in the drawer: every project of its kind. */
  onOpenKind: (kind: CaseKind) => void;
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
 * The laptop's outline for keeping it clear of the words: the base in the model's own space, and the lid in the
 * hinge's (so it follows the lid as it opens and shuts).
 */
function outlineBoxes(scene: THREE.Object3D, hinge: THREE.Object3D) {
  scene.updateWorldMatrix(true, true);
  const base = new THREE.Box3();
  for (const name of ["BottomGroup", "InsideGroup", "TopGroup"]) {
    const o = scene.getObjectByName(name);
    if (o) base.expandByObject(o);
  }
  base.applyMatrix4(scene.matrixWorld.clone().invert());
  const lid = new THREE.Box3().setFromObject(hinge).applyMatrix4(hinge.matrixWorld.clone().invert());
  return { base, lid };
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
  // The hinge comes in from the right, the side away from the words (from above, it would cross the headline).
  add("Hinge", new THREE.Vector3(34, 10, -8), new THREE.Vector3(0, 0, 0), 0.2);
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
    outline: outlineBoxes(scene, hinge),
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

type LabelSlot = {
  el: HTMLElement;
  box: HTMLElement | null;
  lead: HTMLElement | null;
  target: THREE.Object3D | null;
  local: THREE.Vector3 | null;
  win: readonly [number, number];
  /** Seen when the laptop is apart: upside down, the lid, its panel, the keycaps and the hinge are underneath. */
  apart: boolean;
  /** A thing on a part (a chip on the board), shown with the part's own label. */
  sub: boolean;
  /** Which side of its dot the box sits: 0 above right, 1 above left, 2 below right, 3 below left; -1 not shown. */
  quad: number;
  /** This frame's opacity. */
  o: number;
  /** How far the box slides sideways to stay on the stage (px). */
  dx: number;
  /** The box's size, measured the first time it is laid out as a callout. */
  size: { w: number; h: number } | null;
  /** Where its dot is this frame, in stage pixels. */
  x: number;
  y: number;
};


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
    slots.push({
      el,
      box: el.querySelector<HTMLElement>(".lpc-label__box"),
      lead: el.querySelector<HTMLElement>(".lpc-label__lead"),
      target: anchor ?? target,
      local,
      win: l.sub ? [w[1] - 0.01, w[1] + 0.06] : w,
      apart: !UNDER_WHEN_APART.has(l.part),
      sub: l.sub,
      quad: -1,
      o: 0,
      dx: 0,
      size: null,
      x: 0,
      y: 0,
    });
  }
  measureLabels(slots);
  return slots;
}

/** Each box's size, for keeping the boxes apart (again whenever the stage changes width). */
function measureLabels(slots: LabelSlot[]) {
  for (const s of slots) {
    if (!s.box) continue;
    const bw = s.box.offsetWidth;
    const bh = s.box.offsetHeight;
    if (bw && bh) s.size = { w: bw, h: bh };
  }
}

const lv = new THREE.Vector3();

/**
 * Place each label just above its part, in while it lands and briefly after. Labels never sit on each other: where two
 * parts' dots mark (nearly) the same spot, the earlier label goes before the later one comes; the rest take whichever
 * side of their dot is clear. While the laptop is apart, the parts that can be seen get callouts: their names in two
 * columns beside it, each tied to its dot by a leader line.
 */
function placeLabels(slots: LabelSlot[], camera: THREE.Camera, w: number, h: number, b: number, e: number, words: readonly number[] | null) {
  const apart = e > 0.01;
  for (const s of slots) {
    if (!s.target) continue;
    if (s.local) lv.copy(s.local).applyMatrix4(s.target.matrixWorld);
    else s.target.getWorldPosition(lv);
    lv.y += 0.6;
    lv.project(camera);
    s.x = (lv.x * 0.5 + 0.5) * w;
    s.y = (-lv.y * 0.5 + 0.5) * h;
    const [a, z] = s.win;
    const len = z - a;
    // In once its part is most of the way home (a label on a part still in flight could be anywhere), out soon after.
    const build = Math.min(span(b, [a + len * 0.45, a + len * 0.7]), 1 - span(b, [z + 0.02, z + 0.05]));
    s.o = Math.max(build * (1 - e), s.apart && e > 0.7 ? (e - 0.7) / 0.3 : 0);
  }
  if (!apart) {
    giveWay(slots, w);
    takeSides(slots, w, h, words);
    yieldOverlaps(slots, w, words);
  }
  for (const s of slots) {
    if (!s.target) continue;
    writeStyle(s.el, "transform", `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`);
    writeStyle(s.el, "opacity", s.o.toFixed(2), "0");
    if (!apart || !s.apart) {
      if (s.el.dataset.apart) delete s.el.dataset.apart;
      if (s.box) writeStyle(s.box, "transform", !apart && s.dx ? `translateX(${s.dx.toFixed(1)}px)` : "none");
      // Near the right edge the words sit to the left of their dot, so they never run off the stage.
      const side = apart || s.quad < 0 ? (s.x > w * 0.58 ? 1 : 0) : s.quad;
      setFlag(s.el, "flip", side & 1);
      setFlag(s.el, "below", side & 2);
    }
  }
  // Wide stages get callouts; a phone shows numbered dots and a legend above the laptop instead (chapter-laptop).
  if (apart && w >= 640) layoutCallouts(slots.filter((s) => s.apart && s.target && s.box && s.lead), w, h);
}

function setFlag(el: HTMLElement, name: "flip" | "below", on: number) {
  const v = on ? "1" : "";
  if ((el.dataset[name] ?? "") !== v) el.dataset[name] = v;
}

/**
 * Two parts whose dots are this close (px) mark the same spot (the lid's cover, its panel and its bezel): the earlier
 * label fades out while the later one's would fade in to half, then the later one fades in, so at no point of the
 * scroll do the two show at once.
 */
function giveWay(slots: LabelSlot[], w: number) {
  const near = w < 640 ? 60 : 96;
  for (let j = 0; j < slots.length; j++) {
    const n = slots[j];
    if (n.sub || !n.target || n.o <= 0) continue;
    const t = n.o;
    let wait = 0;
    for (let i = 0; i < j; i++) {
      const o = slots[i];
      if (o.sub || !o.target || o.o <= 0) continue;
      const c = 1 - span(Math.hypot(n.x - o.x, n.y - o.y), [near * 0.6, near]);
      if (c <= 0) continue;
      wait = Math.max(wait, c * o.o);
      o.o *= 1 - c * Math.min(1, 2 * t);
    }
    n.o = t - wait * (t - Math.max(0, 2 * t - 1));
  }
}

/** The boxes placed so far this frame: left, top, right, bottom for each. */
const placed: number[] = [];
/** One box: left, top, right, bottom, and how far it slid to stay on the stage. */
const sb = [0, 0, 0, 0, 0];

/** Where a label's box would be on side q of its dot; too near an edge for its words, it slides back on (its dot stays). */
function sideBox(s: LabelSlot, q: number, w: number) {
  const bw = s.size?.w ?? 120;
  const bh = s.size?.h ?? 30;
  const x0 = q & 1 ? s.x - 12 - bw : s.x + 12;
  const dx = Math.max(8 - x0, Math.min(0, w - 8 - (x0 + bw)));
  sb[0] = x0 + dx;
  sb[1] = q & 2 ? s.y + 8 : s.y - 8 - bh;
  sb[2] = sb[0] + bw;
  sb[3] = sb[1] + bh;
  sb[4] = dx;
}

/** How badly side q crowds the boxes already placed (area, with 4 px to spare), slides, or leaves the stage. */
function sideCost(s: LabelSlot, q: number, w: number, h: number) {
  sideBox(s, q, w);
  let cost = 0;
  for (let i = 0; i < placed.length; i += 4) {
    const ox = Math.min(sb[2], placed[i + 2]) - Math.max(sb[0], placed[i]) + 4;
    const oy = Math.min(sb[3], placed[i + 3]) - Math.max(sb[1], placed[i + 1]) + 4;
    if (ox > 0 && oy > 0) cost += ox * oy;
  }
  // Under the header counts as off the stage.
  const off = Math.max(0, 64 - sb[1]) + Math.max(0, sb[3] - h);
  return cost + Math.abs(sb[4]) * 2 + off * 40;
}

/**
 * Each label on show takes a side of its dot clear of the ones placed before it (earlier parts keep their places):
 * its present side while that stays clear, else above it, toward the stage's middle, then the others.
 */
function takeSides(slots: LabelSlot[], w: number, h: number, words: readonly number[] | null) {
  placed.length = 0;
  // The words are there first.
  if (words) placed.push(words[0], words[1], words[2], words[3]);
  for (const s of slots) {
    if (!s.target) continue;
    if (s.o < 0.02) {
      s.quad = -1;
      continue;
    }
    const pref = s.x > w * 0.58 ? 1 : 0;
    let best = s.quad < 0 ? pref : s.quad;
    let least = Infinity;
    for (let n = 0; n < 5; n++) {
      const q = n === 0 ? s.quad : n === 1 ? pref : n === 2 ? pref ^ 1 : n === 3 ? pref | 2 : (pref ^ 1) | 2;
      if (q < 0 || (n > 0 && q === s.quad)) continue;
      const cost = sideCost(s, q, w, h);
      if (cost < least) {
        least = cost;
        best = q;
      }
      if (cost === 0) break;
    }
    s.quad = best;
    sideBox(s, best, w);
    s.dx = sb[4];
    placed.push(sb[0], sb[1], sb[2], sb[3]);
  }
}

/**
 * Where there was no clear side (a phone's stage is crowded while the board's chips are named), the earlier label
 * goes before the later one comes, as in giveWay.
 */
function yieldOverlaps(slots: LabelSlot[], w: number, words: readonly number[] | null) {
  for (let j = 0; j < slots.length; j++) {
    const n = slots[j];
    if (!n.target || n.quad < 0 || n.o <= 0) continue;
    sideBox(n, n.quad, w);
    const [x0, y0, x1, y1] = sb;
    // The words never give way: a label with nowhere to go but onto them stays out.
    if (words) {
      const ox = Math.min(x1, words[2]) - Math.max(x0, words[0]) + 2;
      const oy = Math.min(y1, words[3]) - Math.max(y0, words[1]) + 2;
      if (ox > 0 && oy > 0) n.o *= 1 - Math.min(1, Math.min(ox, oy) / 4);
    }
    const t = n.o;
    let wait = 0;
    for (let i = 0; i < j; i++) {
      const o = slots[i];
      if (!o.target || o.quad < 0 || o.o <= 0) continue;
      sideBox(o, o.quad, w);
      const ox = Math.min(x1, sb[2]) - Math.max(x0, sb[0]) + 2;
      const oy = Math.min(y1, sb[3]) - Math.max(y0, sb[1]) + 2;
      if (ox <= 0 || oy <= 0) continue;
      // Boxes sliding into each other hand over within a few pixels, smoothly.
      const c = Math.min(1, Math.min(ox, oy) / 4);
      wait = Math.max(wait, c * o.o);
      o.o *= 1 - c * Math.min(1, 2 * t);
    }
    n.o = t - wait * (t - Math.max(0, 2 * t - 1));
  }
}

/** The callouts while apart: dots left of the middle get the left column, the rest the right; each column keeps its
 * parts' order from top to bottom, every box as level with its dot as the boxes above it allow. */
function layoutCallouts(list: LabelSlot[], w: number, h: number) {
  if (!list.length) return;
  for (const s of list) {
    if (s.el.dataset.apart !== "1") s.el.dataset.apart = "1";
    if (!s.size && s.box) s.size = { w: s.box.offsetWidth, h: s.box.offsetHeight };
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of list) {
    lo = Math.min(lo, s.x);
    hi = Math.max(hi, s.x);
  }
  const mid = (lo + hi) / 2;
  const left = list.filter((s) => s.x < mid).sort((p, q) => p.y - q.y);
  const right = list.filter((s) => s.x >= mid).sort((p, q) => p.y - q.y);
  const widest = (col: LabelSlot[]) => col.reduce((m, s) => Math.max(m, s.size?.w ?? 0), 0);
  const gap = Math.min(48, w * 0.03);
  // The left column stays clear of the buttons over the stage's top left.
  // Each column stands clear of the laptop's body (it runs past the outermost dots), within the stage.
  placeColumn(left, "l", Math.max(16 + widest(left), Math.min(lo - gap, w * 0.26)), Math.min(h * 0.3, 230), h - 56);
  placeColumn(right, "r", Math.min(w - 16 - widest(right), Math.max(hi + gap, w * 0.795)), 84, h - 56);
}

function placeColumn(col: LabelSlot[], side: "l" | "r", edge: number, top: number, bottom: number) {
  const ys: number[] = [];
  let next = top;
  for (const s of col) {
    const bh = s.size?.h ?? 30;
    const y = Math.max(s.y - bh / 2, next);
    ys.push(y);
    next = y + bh + 7;
  }
  // Past the bottom: lift the whole column, as far as its top allows.
  const over = next - 7 - bottom;
  if (over > 0) {
    const lift = Math.min(over, Math.max(0, (ys[0] ?? top) - 84));
    for (let i = 0; i < ys.length; i++) ys[i] -= lift;
  }
  col.forEach((s, i) => {
    const bw = s.size?.w ?? 120;
    const bh = s.size?.h ?? 30;
    const bx = side === "l" ? edge - bw : edge;
    const by = ys[i];
    writeStyle(s.box!, "transform", `translate(${(bx - s.x).toFixed(1)}px, ${(by - s.y).toFixed(1)}px)`);
    // The line runs from the dot to the middle of the box's near side.
    const dx = edge - s.x;
    const dy = by + bh / 2 - s.y;
    writeStyle(s.lead!, "width", `${Math.hypot(dx, dy).toFixed(1)}px`);
    writeStyle(s.lead!, "transform", `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`);
  });
}

/* ---------------------------------------------------------------- the screen and the drawer */

type ScreenLook = { hover: -1 | 0 | 1; painted: number };

function markDirty(...ts: THREE.Texture[]) {
  for (const t of ts) t.needsUpdate = true;
}

/** Paint the split screen and mark it for upload; the dive's progress decides how many rounds it shows. */
function paintHomeScreen(parts: Prepared, fonts: DeskFonts, now: Now | null, art: HTMLImageElement | null, hover: -1 | 0 | 1, fx: NowFx) {
  const out = paintNow(pen(parts.canvases.screen), fonts, { now, art, hover, reveal: fx.reveal });
  fx.eq.x = out.eq.x;
  fx.eq.y = out.eq.y;
  markDirty(parts.textures.screen);
}

/* ---------------------------------------------------------------- what moves on the screen */

/** Seconds each Krillion round takes to sink; the record turns at 33 1/3 rpm. */
const DIVE_STEP = 0.85;
const RECORD_SPEED = (33.333 / 60) * Math.PI * 2;

/** The record's and the dive's state between frames. The helpers below change it, never a render. */
type NowFx = {
  /** How far the record has slid out of its sleeve (0 to 1), how fast it turns (0 to 1), and its angle. */
  out: number;
  spin: number;
  angle: number;
  /** The dive playing: when it started, the depth after each round, and each round's tier. */
  dive: { start: number; depths: number[]; tiers: string[] } | null;
  /** Rounds landed while the dive plays; undefined once it is done (the painting shows all of them). */
  reveal: number | undefined;
  /** Which dive was last played, so a new day's dive plays when it arrives. */
  shownKey: string;
  lastStart: number;
  /** The last round's landing: when, where, and its tier's colour. */
  pulseAt: number;
  pulseY: number;
  pulseTier: string;
  /** Where the equaliser goes, from the last painting. */
  eq: { x: number; y: number };
  /** Something on the screen is on its way (a dive, a landing, the record sliding), not just turning or bobbing. */
  busy: boolean;
};

function createNowFx(): NowFx {
  return { out: 0, spin: 0, angle: 0, dive: null, reveal: undefined, shownKey: "", lastStart: -99, pulseAt: -99, pulseY: 0, pulseTier: "", eq: { x: 0, y: 0 }, busy: false };
}

const diveKey = (k: NowKrillion | null) => (k ? `${k.dive}:${k.points}` : "");

/** A little overshoot, as a weighted hook settles on its line. */
function hookSettle(x: number) {
  const c = 1.35;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
}

/** Starts the dive: the hook sinks round by round, each round as deep as its tier scored, to the day's depth. */
function startDive(fx: NowFx, k: NowKrillion, t: number) {
  const rounds = k.rounds ?? [];
  const depths: number[] = [];
  let at = 0;
  for (const r of rounds) {
    at += roundPoints(r) * 10;
    depths.push(at);
  }
  if (!depths.length) depths.push(k.depth);
  // The log has the last word, if the share's row did not add up.
  depths[depths.length - 1] = k.depth;
  fx.dive = { start: t, depths: depths.map((d) => Math.min(7000, Math.max(0, d))), tiers: rounds.length ? [...rounds] : ["krillion"] };
  fx.reveal = rounds.length ? 0 : undefined;
  fx.shownKey = diveKey(k);
  fx.lastStart = t;
}

/** Moves the dive on; returns the hook's depth now and whether a round has just landed (the painting must catch up). */
function stepDive(fx: NowFx, k: NowKrillion, t: number): { depth: number; landed: boolean } {
  const d = fx.dive;
  if (!d) return { depth: k.depth, landed: false };
  const n = d.depths.length;
  const i = Math.floor((t - d.start) / DIVE_STEP);
  if (i >= n) {
    fx.dive = null;
    fx.reveal = undefined;
    fx.pulseAt = t;
    fx.pulseY = gaugeY(d.depths[n - 1]);
    fx.pulseTier = d.tiers[n - 1] ?? "";
    return { depth: d.depths[n - 1], landed: true };
  }
  let landed = false;
  if (fx.reveal !== undefined && i > fx.reveal) {
    fx.reveal = i;
    fx.pulseAt = t;
    fx.pulseY = gaugeY(d.depths[i - 1]);
    fx.pulseTier = d.tiers[i - 1] ?? "";
    landed = true;
  }
  const from = i === 0 ? 0 : d.depths[i - 1];
  const k01 = Math.min(1, (t - d.start - i * DIVE_STEP) / (DIVE_STEP * 0.8));
  return { depth: from + (d.depths[i] - from) * hookSettle(k01), landed };
}

/**
 * One frame of the screen's moving parts, into the shader's uniforms. `on`: the screen is lit and in view; `off`: it is
 * dark again (the dive plays afresh next time it lights). Returns whether the painting must catch up with the dive.
 */
function driveNowFx(fx: NowFx, u: Prepared["nowFx"], now: Now | null, t: number, dt: number, on: boolean, off: boolean, reduced: boolean, hoverKrillion: boolean) {
  const L = NOW_LAYOUT;
  u.uNowOn.value = 1;
  u.uNowT.value = reduced ? 0 : t;
  u.uSpCard.value.set(L.spotify.x, L.spotify.y, L.spotify.w, L.spotify.h);
  u.uSleeve.value.set(L.sleeve.x, L.sleeve.y, L.sleeve.s, 0);
  u.uKrCard.value.set(L.krillion.x, L.krillion.y, L.krillion.w, L.krillion.h);

  // The record: out and turning while a song plays, half out when paused, nearly tucked in otherwise.
  const sp = now?.spotify ?? null;
  const playing = sp?.status === "playing";
  const out = !sp ? 0.12 : playing ? 1 : sp.status === "paused" ? 0.6 : 0.35;
  fx.out = reduced ? out : fx.out + (out - fx.out) * Math.min(1, dt * 2.2);
  fx.spin = reduced ? 0 : fx.spin + ((playing ? 1 : 0) - fx.spin) * Math.min(1, dt * (playing ? 1.2 : 0.8));
  fx.angle = (fx.angle + dt * RECORD_SPEED * fx.spin) % (Math.PI * 2);
  u.uRec.value.set(L.record.tucked + fx.out * L.record.travel, L.record.cy, L.record.r, 1);
  u.uRecAngle.value = fx.angle;
  u.uEq.value.set(fx.eq.x, fx.eq.y, playing && !reduced ? 1 : 0, 0);

  // Krillion: the hook sinks through the day's rounds when the screen lights, again on a pointer's visit.
  const k = now?.krillion ?? null;
  let repaint = false;
  if (off && fx.shownKey) {
    fx.shownKey = "";
    fx.dive = null;
    if (fx.reveal !== undefined) repaint = true;
    fx.reveal = undefined;
  }
  if (k && on && !reduced && (fx.shownKey !== diveKey(k) || (hoverKrillion && !fx.dive && t - fx.lastStart > 6))) {
    startDive(fx, k, t);
    repaint = true;
  }
  const bob = reduced ? 0 : Math.sin(t * 1.6) * 2;
  let hookY = L.gauge.top + 46 + bob;
  if (k) {
    const step = stepDive(fx, k, t);
    if (step.landed) repaint = true;
    hookY = gaugeY(step.depth) + (fx.dive ? 0 : bob);
  }
  u.uHook.value.set(L.gauge.x, L.gauge.top, Math.max(L.gauge.top + 36, hookY), 1);
  const age = (t - fx.pulseAt) / 0.7;
  u.uPulse.value.set(fx.pulseY, Math.min(1, Math.max(0, age)), !reduced && age >= 0 && age < 1 ? 1 : 0, 0);
  u.uPulseColor.value.set(TIER_SHADE[fx.pulseTier] ?? "#ffffff");
  u.uBubbles.value = reduced ? 0 : 1;
  fx.busy = !!fx.dive || (age >= 0 && age < 1) || Math.abs(out - fx.out) > 0.004;
  return repaint;
}

/** The record's label takes the cover's average colour, kept light enough to read on the black vinyl. */
function labelFromArt(img: HTMLImageElement | null, out: THREE.Color) {
  out.set("#d9d4c7");
  if (!img) return;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 1, 1);
    const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
    out.setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);
    const hsl = { h: 0, s: 0, l: 0 };
    out.getHSL(hsl);
    out.setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.min(0.62, Math.max(0.34, hsl.l)));
  } catch {
    out.set("#d9d4c7");
  }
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

/** Whether an object is drawn: neither it nor anything it hangs from is hidden. */
function isShown(o: THREE.Object3D) {
  for (let at: THREE.Object3D | null = o; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** Which drawer item the pointer is on, or null. A raycaster hits hidden cards too (the ones still to fly): not those. */
function pickItem(pick: DrawerPick | null, ray: THREE.Raycaster) {
  if (!pick) return null;
  const hit = ray.intersectObjects(pick.meshes, false).find((h) => isShown(h.object));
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

/** The picture's shift (px) as last applied, so the projection is only rebuilt when it changes. */
const applied = { x: 0, y: 0 };

/** Shifts the picture by (x, y) stage pixels (right, down), a lens shift: the camera's view, not its place. */
function shiftView(cam: THREE.PerspectiveCamera, x: number, y: number, w: number, h: number) {
  if (Math.abs(x) < 0.05 && Math.abs(y) < 0.05) {
    if (cam.view?.enabled) cam.clearViewOffset();
    applied.x = applied.y = 0;
    return;
  }
  if (cam.view?.enabled && Math.abs(applied.x - x) < 0.05 && Math.abs(applied.y - y) < 0.05 && cam.view.fullWidth === w && cam.view.fullHeight === h) return;
  cam.setViewOffset(w, h, -x, -y, w, h);
  applied.x = x;
  applied.y = y;
}

/**
 * Draw every mesh once, hidden and out-of-view ones included, so each part's geometry and vertex state are on the GPU
 * before the part first flies in (otherwise that first frame uploads it: a hitch in the middle of the scroll). It runs
 * at the start of a frame whose real render then covers it, so nobody sees it.
 */
function primeGeometry(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const shown: THREE.Object3D[] = [];
  const culled: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (!o.visible) {
      o.visible = true;
      shown.push(o);
    }
    if ((o as THREE.Mesh).isMesh && o.frustumCulled) {
      o.frustumCulled = false;
      culled.push(o);
    }
  });
  // In the shadow maps too, which then hold every part: the frame draws them again.
  gl.shadowMap.needsUpdate = true;
  staleShadows(gl);
  gl.render(scene, camera);
  for (const o of shown) o.visible = false;
  for (const o of culled) o.frustumCulled = true;
}

function syncAspect(c: THREE.PerspectiveCamera, from: THREE.PerspectiveCamera) {
  c.aspect = from.aspect;
}

const corner = new THREE.Vector3();
/** The outline's corners this frame (x, y pairs in stage px), and its convex hull. */
const pts = new Float64Array(32);
const hull = new Float64Array(68);
let hullN = 0;

/** Projects the laptop's outline through `still` (the shot without the pointer's sway) into pts; returns the count. */
function projectOutline(still: THREE.PerspectiveCamera, o: { base: THREE.Box3; lid: THREE.Box3 }, model: THREE.Matrix4, hinge: THREE.Matrix4, lid: number, w: number, h: number) {
  still.updateMatrixWorld();
  const ty = Math.tan((still.fov * Math.PI) / 360);
  const tx = ty * still.aspect;
  let n = 0;
  const put = (m: THREE.Matrix4) => {
    corner.applyMatrix4(m).applyMatrix4(still.matrixWorldInverse);
    const z = Math.max(1e-3, -corner.z);
    pts[n++] = (0.5 + (0.5 * corner.x) / z / tx) * w;
    pts[n++] = (0.5 - (0.5 * corner.y) / z / ty) * h;
  };
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? o.base.max.x : o.base.min.x, i & 2 ? o.base.max.y : o.base.min.y, i & 4 ? o.base.max.z : o.base.min.z);
    put(model);
  }
  // The lid grows from its hinge as its parts land, so the outline never jumps.
  if (lid > 0) {
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? o.lid.max.x : o.lid.min.x, i & 2 ? o.lid.max.y : o.lid.min.y, i & 4 ? o.lid.max.z : o.lid.min.z).multiplyScalar(lid);
      put(hinge);
    }
  }
  return n / 2;
}

/** The convex hull of the first n points of pts, counter-clockwise, into hull (monotone chain). */
function convexHull(n: number) {
  const idx = Array.from({ length: n }, (_, i) => i).sort((p, q) => pts[2 * p] - pts[2 * q] || pts[2 * p + 1] - pts[2 * q + 1]);
  const cross = (o: number, a: number, b: number) =>
    (hull[2 * a] - hull[2 * o]) * (pts[2 * b + 1] - hull[2 * o + 1]) - (hull[2 * a + 1] - hull[2 * o + 1]) * (pts[2 * b] - hull[2 * o]);
  let k = 0;
  const push = (i: number) => {
    hull[2 * k] = pts[2 * i];
    hull[2 * k + 1] = pts[2 * i + 1];
    k++;
  };
  for (const i of idx) {
    while (k >= 2 && cross(k - 2, k - 1, i) <= 0) k--;
    push(i);
  }
  for (let j = idx.length - 2, t = k + 1; j >= 0; j--) {
    const i = idx[j];
    while (k >= t && cross(k - 2, k - 1, i) <= 0) k--;
    push(i);
  }
  hullN = Math.max(0, k - 1);
}

/** Whether the hull, scaled by s about (cx, cy) and moved by (dx, dy), overlaps the rectangle r (separating axes). */
function hullHits(s: number, cx: number, cy: number, dx: number, dy: number, r: readonly number[]) {
  const X = (i: number) => cx + (hull[2 * i] - cx) * s + dx;
  const Y = (i: number) => cy + (hull[2 * i + 1] - cy) * s + dy;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < hullN; i++) {
    x0 = Math.min(x0, X(i));
    x1 = Math.max(x1, X(i));
    y0 = Math.min(y0, Y(i));
    y1 = Math.max(y1, Y(i));
  }
  if (x1 <= r[0] || x0 >= r[2] || y1 <= r[1] || y0 >= r[3]) return false;
  for (let i = 0; i < hullN; i++) {
    const j = (i + 1) % hullN;
    const nx = Y(i) - Y(j);
    const ny = X(j) - X(i);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < hullN; k++) {
      const d = X(k) * nx + Y(k) * ny;
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    // The rectangle's corners on the same axis: its extremes are the corners picked by the axis's signs.
    const rlo = (nx >= 0 ? r[0] : r[2]) * nx + (ny >= 0 ? r[1] : r[3]) * ny;
    const rhi = (nx >= 0 ? r[2] : r[0]) * nx + (ny >= 0 ? r[3] : r[1]) * ny;
    if (hi <= rlo || lo >= rhi) return false;
  }
  return true;
}

/** The smallest move along x (right) or y (down), in px, that takes the hull off r; `max` if none will. */
function leastMove(s: number, cx: number, cy: number, r: readonly number[], alongX: boolean, max: number) {
  const at = (d: number) => hullHits(s, cx, cy, alongX ? d : 0, alongX ? 0 : d, r);
  if (!at(0)) return 0;
  if (at(max)) return max;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid)) lo = mid;
    else hi = mid;
  }
  return hi;
}

const clear = { x: 0, y: 0 };

/**
 * Keeps the laptop off the words: wherever its outline (the shot without the pointer's sway) would overlap them, the
 * picture shifts by the least that clears them (right of a column of words on the left, or below words across the
 * top), and the camera backs off if the laptop no longer fits beside them. Where nothing overlaps nothing changes, so
 * each shot is as framed. Applied to `cam` (about `look`); the shift goes in `clear`.
 */
function keepClear(cam: THREE.PerspectiveCamera, look: THREE.Vector3, still: THREE.PerspectiveCamera, o: { base: THREE.Box3; lid: THREE.Box3 }, model: THREE.Matrix4, hinge: THREE.Matrix4, lid: number, w: number, h: number, words: readonly number[] | null) {
  clear.x = clear.y = 0;
  if (!words || words[2] <= 0 || words[3] <= 0) return;
  const m = 20;
  const column = words[2] < w * 0.55;
  // The room the laptop may use, within what shows of the stage: right of the column, or under the words.
  const shown = Math.min(h, words[4] ?? h);
  const room = column ? [words[2] + m, 72, w - m, shown - m] : [m, words[3] + m, w - m, shown - m];
  if (room[2] - room[0] < w * 0.3 || room[3] - room[1] < shown * 0.3) return;
  const r = [words[0] - m, words[1] - m, words[2] + m, words[3] + m];
  convexHull(projectOutline(still, o, model, hinge, lid, w, h));
  if (hullN < 3) return;
  const cx = w / 2;
  const cy = h / 2;
  let s = 1;
  let d = 0;
  for (let pass = 0; pass < 3; pass++) {
    d = leastMove(s, cx, cy, r, column, column ? w : h);
    if (d === 0) break;
    // Moved clear, does it still fit? If not, back off (smaller about the middle) and look again.
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < hullN; i++) {
      const v = column ? cx + (hull[2 * i] - cx) * s : cy + (hull[2 * i + 1] - cy) * s;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const end = column ? room[2] : room[3];
    if (hi + d <= end + 1) break;
    const span = column ? room[2] - room[0] : room[3] - room[1];
    s *= Math.min(1, span / Math.max(1, hi - lo)) * 0.98;
  }
  if (s < 1) cam.position.sub(look).multiplyScalar(1 / s).add(look);
  if (column) clear.x = d;
  else clear.y = d;
}

/* ---------------------------------------------------------------- the world */

function World({ stage, fonts, store, onOpen, onOpenKind, now }: Props) {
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
  const cams = useMemo(
    () => ({ a: new THREE.PerspectiveCamera(), b: new THREE.PerspectiveCamera(), c: new THREE.PerspectiveCamera(), la: new THREE.Vector3(), lb: new THREE.Vector3(), lc: new THREE.Vector3() }),
    [],
  );
  /** The words' box on the stage (left, top, right, bottom, in canvas pixels; then the stage's visible height): on the
   * left of a wide one, on top of a phone's. */
  const words = useRef<number[] | null>(null);
  const shown = useRef(-1);
  const apartK = useRef(0);
  const t = useRef(0);
  const onScreen = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);
  const orbitRef = useRef({ yaw: 0, pitch: 0 });
  const later = useLater(invalidate);
  const nowRef = useRef<Now | null>(now);
  const art = useRef<HTMLImageElement | null>(null);
  const screenLook = useRef<ScreenLook>({ hover: -1, painted: -1 });
  const [nowFxState] = useState(createNowFx);
  const nowFx = useRef<NowFx>(nowFxState);
  const labels = useRef<LabelSlot[]>([]);
  const sizedAt = useRef(0);
  const rig = useRef<THREE.Group>(null);
  const [artReady, setArtReady] = useState(0);

  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useEffect(() => () => restore(pl, parts), [pl, parts]);
  // The keys have a layer of their own (no shadow passes); the build shows the insides, whatever /projects left.
  useEffect(() => {
    seeKeys(get().camera);
    showInsides(parts, true);
  }, [get, parts]);
  // The screen's moving parts are the home page's: off again when it goes (the /projects laptop shares the material).
  useEffect(() => () => void (parts.nowFx.uNowOn.value = 0), [parts]);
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

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const copy = el.querySelector<HTMLElement>(".lpc-copy");
    if (!copy) return;
    const measure = () => {
      const c = gl.domElement.getBoundingClientRect();
      const r = copy.getBoundingClientRect();
      // The stage is at least 560 px tall, so on a short screen its foot is out of sight: the fifth number is how much
      // of it shows once it is pinned at the top.
      words.current = [r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top, Math.min(c.height, innerHeight)];
      invalidate();
    };
    measure();
    // The stage's size, and the words' own (they fold away once the cards come out).
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(copy);
    return () => ro.disconnect();
  }, [stage, gl, invalidate]);

  // The album art, loaded when the track changes (it comes through the site, so the canvas can draw it).
  const artUrl = now?.spotify?.art ?? "";
  useEffect(() => {
    art.current = null;
    if (!artUrl) return;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      art.current = img;
      labelFromArt(img, parts.nowFx.uRecLabel.value);
      setArtReady((k) => k + 1);
    };
    img.src = artUrl;
    return () => {
      img.onload = null;
    };
  }, [artUrl, parts]);

  // The screen: Spotify beside Krillion, repainted when either changes.
  useEffect(() => {
    nowRef.current = now;
    if (!now?.spotify?.art) labelFromArt(null, parts.nowFx.uRecLabel.value);
    paintHomeScreen(parts, fonts, now, art.current, screenLook.current.hover, nowFx.current);
    invalidate();
    // Send the new print to the GPU in a pause, not in whatever frame first shows it (a hitch mid-scroll).
    return whenPaused(() => void sendTextures(gl, [parts.textures.screen]));
  }, [parts, fonts, now, artReady, invalidate, gl]);

  // The keys' legends, painted once per theme.
  useEffect(() => {
    paintKeys(pen(parts.canvases.keys), fonts, null, false);
    paintKeys(pen(parts.canvases.glow), fonts, null, true);
    markDirty(parts.textures.keys, parts.textures.glow);
    parts.setNight(dark);
    invalidate();
  }, [parts, fonts, dark, invalidate]);

  // A click or a tap on a card in the drawer opens its project, on a divider the list of its kind; on the screen, its
  // half's link. Never a scroll that began there (onTap).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    return onTap(el, (e) => {
      const { camera: cam, gl: renderer } = get();
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const i = pickItem(pick.current, ray);
      const it = i === null ? null : DRAWER_ITEMS[i];
      if (it) {
        if (it.kind === "card") onOpen(it.deck);
        else onOpenKind(DRAWER_KINDS[it.k].id);
        return;
      }
      const half = screenHalf(parts, ray);
      const href = half < 0 ? null : screenLink(nowRef.current, half as 0 | 1);
      if (href) window.open(href, "_blank", "noopener,noreferrer");
    });
  }, [stage, get, ndc, ray, onOpen, onOpenKind, parts]);

  // Compile everything (hidden parts included) once it is here, so nothing compiles mid-scroll; then, in the next pause,
  // draw every part once so its geometry is on the GPU before it flies in (see primeGeometry).
  const needPrime = useRef(false);
  useEffect(() => {
    let live = true;
    let cancel: (() => void) | null = null;
    const id = setTimeout(() => {
      warmUp(gl, scene, camera).then(() => {
        if (!live) return;
        invalidate();
        cancel = whenPaused(() => {
          needPrime.current = true;
          invalidate();
        });
      });
    }, 0);
    return () => {
      live = false;
      clearTimeout(id);
      cancel?.();
    };
  }, [gl, scene, camera, invalidate]);

  useFrame((state, dt) => {
    // Not while the canvas holds its frames: a scene part may still be compiling, and this draw would wait for it.
    if (needPrime.current && !framesHeld(gl)) {
      needPrime.current = false;
      primeGeometry(gl, scene, camera);
    }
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
    const orbit = orbitRef.current;
    if (turnToward(orbit, pointer.current, 0.05, 0.03, dt)) moving = true;
    syncAspect(cams.a, camera);
    syncAspect(cams.b, camera);
    placeCamera(cams.a, phone ? PHONE_SHOTS : SHOTS, p, orbit, cams.la);
    syncAspect(cams.c, camera);
    placeCamera(cams.c, phone ? PHONE_SHOTS : SHOTS, p, STILL, cams.lc);
    keepClear(cams.a, cams.la, cams.c, pl.outline, laptop.scene.matrixWorld, pl.hinge.matrixWorld, span(b, [0.71, 0.79]), state.size.width, state.size.height, words.current);
    placeCamera(cams.b, phone ? PHONE_APART_SHOT : APART_SHOT, 0, orbit, cams.lb);
    blendCamera(camera, cams.a, cams.b, cams.la, cams.lb, e, look);
    // Taken apart, the apart shot has no shift: it eases out with the blend.
    shiftView(camera, clear.x * (1 - e), clear.y * (1 - e), state.size.width, state.size.height);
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
    // The dive waits for the cards to land in the drawer, so nothing flies across it.
    const lit = onScreen.current && b >= LID.screen[1] - 1e-3 && p >= PAGE.cards[1] - 0.01;
    const caught = driveNowFx(nowFx.current, parts.nowFx, nowRef.current, t.current, dt, lit, b < LID.screen[0], reduced, half === 1);
    const due = playing && onScreen.current && b >= LID.screen[0] && t.current - L.painted > 1;
    if (half !== L.hover || due || caught) {
      L.hover = half;
      L.painted = t.current;
      paintHomeScreen(parts, fonts, nowRef.current, art.current, half, nowFx.current);
      moving = true;
    }
    setCursor(gl.domElement, hovered !== null || half >= 0 ? "pointer" : "");

    laptop.scene.updateWorldMatrix(true, true);
    if (state.size.width !== sizedAt.current) {
      sizedAt.current = state.size.width;
      measureLabels(labels.current);
    }
    placeLabels(labels.current, camera, state.size.width, state.size.height, b, e, words.current);

    parts.tickSlash(reduced ? 0.6 : t.current);
    if (moving) invalidate();
    // Its lights and its screen never rest, nor do its fans once it is apart: with nothing else moving, 60 frames a
    // second are plenty for the fans, the record and the dive, and half that for the rest.
    else if (!reduced && onScreen.current && b > pl.win.Keyboard[1] - 0.05) later(e > 0 || playing || nowFx.current.busy ? 10 : 24);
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

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useLater, useMedia, useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { placeCamera, turnToward, type Shot } from "@/components/v5/story/camera";
import { LEFT, Place, RIGHT, declutter, makeTags, measureTags, type Tag } from "@/components/v5/story/declutter";
import { onTap } from "@/components/v5/kit/on-tap";
import { setCursor } from "@/components/v5/kit/cursor";
import { Cabinet } from "./cabinet/cabinet";
import { FILE, SIZE } from "./cabinet/cabinet-data";
import { createCabinetView, drawerShots, type CabinetView, type ScreenFrame } from "./cabinet/cabinet-model";
import { FKEYS, ROWS } from "./laptop-data";
import type { LaptopStore } from "./laptop-store";
import { addNowShader, nowUniforms } from "./now/now-shader";
import { KEYS, ROW_UV, SCREEN_PX, paintKeys, paintScreen, rowAt } from "./paint";

export const LAPTOP = "/v5/models/laptop.glb";
const MOUSE = "/v5/models/mouse.glb";

/** Desk layout (cm): the laptop on the left, the filing cabinet beside its lid, the mouse in front of the cabinet. */
const LAPTOP_AT = new THREE.Vector3(-7, 0, 0);
const CABINET_AT = new THREE.Vector3(17.4, 0, -13);
const CABINET_TURN = -0.05;
const MOUSE_HOME = new THREE.Vector3(16, 0, 6.5);
const PAD = { minX: 13, maxX: 20.5, minZ: 5.6, maxZ: 11.5 } as const;
export const OPEN = THREE.MathUtils.degToRad(-112);
const OPEN_APART = THREE.MathUtils.degToRad(-96);

/** The layouts, as laptop.css has them: the words over the desk, and a phone held sideways (its drawers' buttons stand
 * right of the desk). Otherwise the words are beside the desk. */
const STACKED = "(max-width: 559.98px), (max-width: 760px) and (min-height: 521px), (max-width: 900px) and (orientation: portrait)";
const SIDEWAYS = "(min-width: 560px) and (max-height: 520px)";

/**
 * One view for the whole opener: the laptop stays as large, and as easy to click, while the cards are filed and after.
 * Each layout has the one that shows laptop, cabinet and mouse largest between the header and the drawers' buttons.
 */
const SHOT: readonly Shot[] = [{ at: 0, pos: [0.8, 39.6, 75.7], look: [-1.3, 9.1, -6], fov: 30, fit: 1.09 }];
const SHOT_STACKED: readonly Shot[] = [{ at: 0, pos: [1.2, 37.8, 82.4], look: [-1.1, 3, -6], fov: 30, fit: 1.03 }];
const SHOT_SIDEWAYS: readonly Shot[] = [{ at: 0, pos: [12.9, 45.5, 80.8], look: [10.6, 13, -6], fov: 30, fit: 1.52 }];

/** Over an open drawer: from a stage that is wide, and from one that is upright (a phone's). */
const DRAWER_WIDE = drawerShots(CABINET_AT, "wide");
const DRAWER_UPRIGHT = drawerShots(CABINET_AT, "upright");
const DRAWER_SIDEWAYS = drawerShots(CABINET_AT, "sideways");

/** Taken apart: looking down into it from above and in front, the lid standing on it whole. */
const APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-7, 99.3, 59.5], look: [-9, 21.2, -6], fov: 30, fit: 0.8 }];
const APART_STACKED: readonly Shot[] = [{ at: 0, pos: [-7.5, 98.5, 43.8], look: [-9, 18.8, -6], fov: 30, fit: 0.5 }];
/** What stands beside the laptop slides this far aside for it. A phone held sideways lists the parts there: right out. */
const ROOM = { usual: 46, sideways: 96 } as const;
const APART_SIDEWAYS: readonly Shot[] = [{ at: 0, pos: [8.5, 105.3, 66.2], look: [6.3, 25, -6], fov: 30, fit: 1 }];

/**
 * Opening a project: the camera dives into its row on the screen, or into its card, while the page is fetched. In
 * seconds; and how much of the screen's width, or of the card's height, fills the view at the end.
 */
const DIVE = 0.52;
const DIVE_SCREEN = 0.36;
const DIVE_CARD = 0.82;
const HALF_FOV = Math.tan(THREE.MathUtils.degToRad(15));

/** Where a part's words may go when their own side is taken. */
const TAG_PLACES: readonly Place[] = [Place.Left, Place.Right, Place.Above, ...LEFT, ...RIGHT, Place.AboveLeft, Place.AboveRight, Place.Below];

type Props = {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  onOpen: (row: number, from?: "screen" | "card") => void;
  /** A project is being pointed at: its page can be fetched. */
  onAim: (row: number) => void;
  onReady: () => void;
};

export default function LaptopScene(props: Props) {
  return (
    <DeskCanvas stage={props.stage} className="lp-canvas" onFirstFrame={props.onReady}>
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- helpers (mutations live here, not in hooks) */

function setPos(o: THREE.Object3D, x: number, y: number, z: number) {
  o.position.set(x, y, z);
}

function setRotX(o: THREE.Object3D, a: number) {
  o.rotation.x = a;
}

function setY(o: THREE.Object3D, y: number) {
  o.position.y = y;
}

function setRotY(o: THREE.Object3D, a: number) {
  o.rotation.y = a;
}

function offset(o: THREE.Object3D, base: THREE.Vector3, y: number, z: number) {
  o.position.set(base.x, base.y + y, base.z + z);
}

function syncAspect(c: THREE.PerspectiveCamera, from: THREE.PerspectiveCamera) {
  c.aspect = from.aspect;
}

/** The camera between two placed cameras (the opener and the taken-apart view). */
function blendCamera(
  camera: THREE.PerspectiveCamera,
  a: THREE.PerspectiveCamera,
  b: THREE.PerspectiveCamera,
  la: THREE.Vector3,
  lb: THREE.Vector3,
  e: number,
  look: THREE.Vector3,
) {
  camera.position.lerpVectors(a.position, b.position, e);
  look.lerpVectors(la, lb, e);
  camera.lookAt(look);
  const fov = a.fov + (b.fov - a.fov) * e;
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);

/** The end of the dive into the laptop's screen: square on to it, over the row, and never past the screen's edges. */
function overRow(camera: THREE.PerspectiveCamera, look: THREE.Vector3, f: ScreenFrame, row: number) {
  const wide = f.right.length();
  const high = f.up.length();
  const w = Math.min(wide * DIVE_SCREEN, high * 0.9 * camera.aspect);
  const hu = w / wide / 2;
  const hv = w / camera.aspect / high / 2;
  const u = THREE.MathUtils.clamp(ROW_UV[row].u, hu, 1 - hu);
  const v = THREE.MathUtils.clamp(ROW_UV[row].v, hv, 1 - hv);
  look.copy(f.origin).addScaledVector(f.right, u).addScaledVector(f.up, v);
  camera.position.copy(look).addScaledVector(f.normal, w / camera.aspect / 2 / HALF_FOV);
}

/** The end of the dive into a card that is up: square on to its white. */
function overCard(camera: THREE.PerspectiveCamera, look: THREE.Vector3, face: CabinetView["face"]) {
  const h = Math.min(FILE.h * DIVE_CARD, (FILE.w * 0.86) / camera.aspect) * SIZE;
  look.copy(face.at);
  camera.position.copy(look).addScaledVector(face.normal, h / 2 / HALF_FOV);
}

/** How far apart two numbered dots stay (px): one's width and a little. */
const DOT_ROOM = 21;
const dotX: number[] = [];
const dotY: number[] = [];

/** On a small stage the dots carry numbers: two that would cover each other move apart, along the line between them. */
function spreadDots() {
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < dotX.length; i++) {
      for (let j = i + 1; j < dotX.length; j++) {
        const dx = dotX[j] - dotX[i];
        const dy = dotY[j] - dotY[i];
        const d = Math.hypot(dx, dy) || 1;
        if (d >= DOT_ROOM) continue;
        const by = (DOT_ROOM - d) / 2 / d;
        dotX[i] -= dx * by;
        dotY[i] -= dy * by;
        dotX[j] += dx * by;
        dotY[j] += dy * by;
      }
    }
  }
}

/** The parts' dots, and their words beside them, for this frame. Returns whether a label still moves. */
function placeWords(
  dots: readonly HTMLElement[],
  tags: { list: Tag[]; width: number },
  anchorOf: (id: string) => THREE.Vector3 | null,
  camera: THREE.Camera,
  size: { width: number; height: number },
  shown: number,
  numbered: boolean,
) {
  if (tags.width !== size.width) {
    measureTags(tags.list);
    tags.width = size.width;
  }
  dotX.length = dotY.length = dots.length;
  for (let i = 0; i < dots.length; i++) {
    // One without a place yet waits far off the stage.
    const at = anchorOf(dots[i].dataset.part ?? "")?.project(camera);
    dotX[i] = at ? (at.x * 0.5 + 0.5) * size.width : -9999 - i * 99;
    dotY[i] = at ? (-at.y * 0.5 + 0.5) * size.height : 0;
  }
  if (numbered) spreadDots();
  for (let i = 0; i < dots.length; i++) {
    const el = dots[i];
    const id = el.dataset.part ?? "";
    const x = dotX[i];
    const y = dotY[i];
    writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    writeStyle(el, "opacity", shown.toFixed(2), "0");
    const tag = tags.list.find((t) => t.el.dataset.tag === id);
    if (tag) {
      tag.x = x;
      tag.y = y;
      tag.o = shown;
    }
  }
  return declutter(tags.list, size.width, size.height);
}

type Sim = { u: number; v: number; tx: number; tz: number };

/** Where a ray from the pointer lands: on the screen (point straight at it) or on the desk (push the mouse there). */
function aimSim(s: Sim, ray: THREE.Raycaster, screen: THREE.Object3D, desk: THREE.Plane, hit: THREE.Vector3) {
  const sh = ray.intersectObject(screen, false)[0];
  if (sh?.uv) {
    // glTF UVs run top-down; the scene keeps v pointing up the screen.
    s.u = sh.uv.x;
    s.v = 1 - sh.uv.y;
    s.tx = PAD.minX + s.u * (PAD.maxX - PAD.minX);
    s.tz = PAD.minZ + (1 - s.v) * (PAD.maxZ - PAD.minZ);
  } else if (ray.ray.intersectPlane(desk, hit)) {
    s.tx = THREE.MathUtils.clamp(hit.x, PAD.minX, PAD.maxX);
    s.tz = THREE.MathUtils.clamp(hit.z, PAD.minZ, PAD.maxZ);
    s.u = (s.tx - PAD.minX) / (PAD.maxX - PAD.minX);
    s.v = 1 - (s.tz - PAD.minZ) / (PAD.maxZ - PAD.minZ);
  }
}

function markDirty(t: THREE.Texture) {
  t.needsUpdate = true;
}

/* ---------------------------------------------------------------- the world */

function World({ stage, fonts, store, onOpen, onAim }: Props) {
  const dark = useDarkTheme();
  const reduced = useReducedMotion();
  const sideways = useMedia(SIDEWAYS);
  const stacked = useMedia(STACKED);
  const pointer = usePointer(stage);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  // The lights animate only while the laptop is on screen (and hold still for reduced motion).
  const onScreen = useRef(false);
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
  // Both at once: the home page's laptop shares this file, and has no mouse to fetch ahead.
  const [laptop, mouse] = useGLTF([LAPTOP, MOUSE], false, true);

  const parts = useMemo(() => prepare(laptop.scene, mouse.scene, get().gl), [laptop.scene, mouse.scene, get]);
  useEffect(() => {
    seeKeys(get().camera);
    // The home page's build shows the insides: leave them shown for it.
    return () => showInsides(parts, true);
  }, [get, parts]);
  // Frames are on demand: anything the page changes (scroll, a skill, taking it apart) asks for one.
  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useEffect(() => {
    // The scene is 40 to 100 cm away: a near plane of 2 cm keeps the depth precise enough for the lid's thin layers.
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 2;
    cam.far = 600;
    cam.updateProjectionMatrix();
  }, [get]);
  const { canvases, textures } = parts;
  useEffect(() => () => parts.dispose(), [parts]);

  // Repaint the screen and keys when the shared state or the theme changes.
  const painted = useRef({ version: -1, dark: !dark, hover: -2, selected: -2, skill: "" as string | null });
  const repaint = () => {
    const s = store.read();
    const p = painted.current;
    if (p.version === s.version && p.dark === dark && p.hover === s.hover && p.selected === s.selected && p.skill === s.skill) return false;
    const skillChanged = p.skill !== s.skill || p.dark !== dark;
    painted.current = { version: s.version, dark, hover: s.hover, selected: s.selected, skill: s.skill };
    const g = pen(canvases.screen);
    paintScreen(g, fonts, { hover: s.hover, selected: s.selected, skill: s.skill, dark });
    markDirty(textures.screen);
    if (skillChanged) {
      paintKeys(pen(canvases.keys), fonts, s.skill, false);
      paintKeys(pen(canvases.glow), fonts, s.skill, true);
      markDirty(textures.keys);
      markDirty(textures.glow);
      parts.setNight(dark);
    }
    return true;
  };

  // Pointer, mouse and cursor.
  const ray = useMemo(() => {
    const r = new THREE.Raycaster();
    seeKeys(r);
    return r;
  }, []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const desk = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const orbitRef = useRef({ yaw: 0, pitch: 0 });
  const later = useLater(invalidate);
  const sim = useRef({ mx: MOUSE_HOME.x, mz: MOUSE_HOME.z, tx: MOUSE_HOME.x, tz: MOUSE_HOME.z, u: 0.5, v: 0.5, press: 0, lid: 0, t: 0, apart: 0, dive: 0, row: 0, card: false });
  const cams = useMemo(
    () => ({
      a: new THREE.PerspectiveCamera(),
      b: new THREE.PerspectiveCamera(),
      c: new THREE.PerspectiveCamera(),
      d: new THREE.PerspectiveCamera(30),
      la: new THREE.Vector3(),
      lb: new THREE.Vector3(),
      lc: new THREE.Vector3(),
      ld: new THREE.Vector3(),
    }),
    [],
  );
  const { a: camA, b: camB, c: camC, d: camD, la: lookA, lb: lookB, lc: lookC, ld: lookD } = cams;
  const cabinet = useMemo(() => createCabinetView(), []);
  const apartNow = useCallback(() => sim.current.apart, []);
  const dots = useRef<HTMLElement[]>([]);
  const tags = useRef<{ list: Tag[]; width: number }>({ list: [], width: 0 });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    dots.current = [...el.querySelectorAll<HTMLElement>("[data-part]")];
    tags.current = { list: makeTags([...el.querySelectorAll<HTMLElement>("[data-tag]")], () => ({ rank: 1, gap: 12, places: TAG_PLACES })), width: 0 };
  }, [stage]);
  const pressed = useRef(new Map<string, number>());
  const mouseGroup = useRef<THREE.Group>(null);

  // Clicks and taps: a key under the pointer presses it (function keys toggle a skill); anywhere else the mouse clicks
  // at the screen's cursor, moved first to where the pointer is. Only a click or a tap acts, never a scroll (onTap).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const off = onTap(el, (e) => {
      if (store.read().dive >= 0) return;
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const keyHit = ray.intersectObjects(parts.keyMeshes, false)[0];
      if (keyHit) {
        const code = parts.codeOf.get(keyHit.object) ?? "";
        pressed.current.set(code, performance.now() + 160);
        const f = FKEYS.find((k) => k.code === code);
        if (f) store.setSkill(store.read().skill === f.skill ? null : f.skill);
        invalidate();
        return;
      }
      aimSim(sim.current, ray, parts.screen, desk, hit);
      sim.current.press = 1;
      const row = rowAt(sim.current.u, sim.current.v);
      if (row >= 0) {
        store.select(row);
        onOpen(row);
      }
      invalidate();
    });
    return () => {
      off();
      setCursor(el, "");
    };
  }, [stage, get, ndc, ray, desk, hit, parts, store, onOpen, invalidate]);

  // Typing presses the same keys on the model; arrows and Enter drive the list.
  useEffect(() => {
    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a as HTMLElement | null)?.isContentEditable;
    };
    const onScreen = () => {
      const r = stage.current?.getBoundingClientRect();
      return !!r && r.bottom > 0 && r.top < innerHeight;
    };
    const down = (e: KeyboardEvent) => {
      if (typing() || !onScreen()) return;
      pressed.current.set(e.code, Infinity);
      const s = store.read();
      if (e.code === "ArrowDown" || e.code === "ArrowUp") {
        store.select(Math.max(0, Math.min(ROWS.length - 1, (s.selected < 0 ? -1 : s.selected) + (e.code === "ArrowDown" ? 1 : -1))));
      } else if (e.code === "Enter" && s.selected >= 0 && document.activeElement === document.body) {
        onOpen(s.selected);
      }
      invalidate();
    };
    const up = (e: KeyboardEvent) => {
      if (pressed.current.has(e.code)) pressed.current.set(e.code, performance.now() + 60);
      invalidate();
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, [stage, store, onOpen, invalidate]);

  useFrame((_, dt) => {
    const { camera } = get();
    const s = sim.current;
    let moving = repaint();
    s.t += dt;

    const orbit = orbitRef.current;
    if (turnToward(orbit, pointer.current, 0.04, 0, dt)) moving = true;
    // Taking it apart: eased toward the button's state.
    const wantApart = store.read().apart ? 1 : 0;
    s.apart += (wantApart - s.apart) * Math.min(1, dt * 3.2);
    if (Math.abs(wantApart - s.apart) > 1e-3) moving = true;
    const e = s.apart * s.apart * (3 - 2 * s.apart);
    // Inside the closed case nothing shows: the insides are drawn only while it comes apart.
    showInsides(parts, e > 0.001);
    syncAspect(camA, camera as THREE.PerspectiveCamera);
    syncAspect(camB, camera as THREE.PerspectiveCamera);
    placeCamera(camA, sideways ? SHOT_SIDEWAYS : stacked ? SHOT_STACKED : SHOT, 0, orbit, lookA);
    placeCamera(camB, sideways ? APART_SIDEWAYS : stacked ? APART_STACKED : APART_SHOT, 0, orbit, lookB);
    blendCamera(camera as THREE.PerspectiveCamera, camA, camB, lookA, lookB, e, look);
    if (cabinet.near > 0) {
      syncAspect(camC, camera as THREE.PerspectiveCamera);
      placeCamera(camC, sideways ? DRAWER_SIDEWAYS : camC.aspect < 1 ? DRAWER_UPRIGHT : DRAWER_WIDE, cabinet.drawer, orbit, lookC);
      blendCamera(camera as THREE.PerspectiveCamera, camera as THREE.PerspectiveCamera, camC, look, lookC, cabinet.near, look);
    }
    // Opening a project: down into its row on the screen, or into its card (and back up, should its page never come).
    const { dive, diveFrom } = store.read();
    if (dive >= 0) {
      s.row = dive;
      s.card = diveFrom === "card";
    }
    const deeper = THREE.MathUtils.clamp(s.dive + (dive >= 0 ? dt : -dt) / DIVE, 0, 1);
    if (deeper !== s.dive) moving = true;
    s.dive = deeper;
    if (deeper > 0) {
      syncAspect(camD, camera as THREE.PerspectiveCamera);
      if (s.card) overCard(camD, lookD, cabinet.face);
      else overRow(camD, lookD, parts.screenFrame(), s.row);
      blendCamera(camera as THREE.PerspectiveCamera, camera as THREE.PerspectiveCamera, camD, look, lookD, easeInOut(deeper), look);
    }
    offset(parts.inside, parts.base.inside, 2.6 * e, 0);
    offset(parts.top, parts.base.top, 7 * e, -15 * e);
    offset(parts.hinge, parts.base.hinge, 7 * e, -15 * e);

    // The lid opens once, as the scene first shows.
    const lidWant = 1;
    s.lid += (lidWant - s.lid) * Math.min(1, dt * 2.2);
    if (Math.abs(lidWant - s.lid) > 1e-3) moving = true;
    setRotX(parts.hinge, (OPEN + (OPEN_APART - OPEN) * e) * (1 - (1 - s.lid) ** 3));

    // Where is the pointer: on the screen (point straight at it), or on the desk (push the mouse)? On the cabinet the
    // mouse is let go.
    const p = pointer.current;
    if (p.active && dive < 0 && !cabinet.over && cabinet.near < 0.5) {
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, camera);
      aimSim(s, ray, parts.screen, desk, hit);
    }
    const k = 1 - Math.exp(-dt * 14);
    const dx = s.tx - s.mx;
    const dz = s.tz - s.mz;
    s.mx += dx * k;
    s.mz += dz * k;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) moving = true;
    s.press = Math.max(0, s.press - dt * 6);
    if (s.press > 0) moving = true;
    const mg = mouseGroup.current;
    if (mg) {
      // With the camera over a drawer the mouse is in the way: it slides toward the reader, out of the picture. Taking the
      // laptop apart clears the desk of it too.
      setPos(mg, s.mx + (sideways ? ROOM.sideways : ROOM.usual) * e, -0.08 * s.press, s.mz + 18 * cabinet.near);
      setRotY(mg, -dx * 0.02);
    }

    // The cursor on the screen and the row under it.
    parts.placeCursor(s.u, s.v);
    const hover = rowAt(s.u, s.v);
    if (hover !== store.read().hover) {
      store.setHover(hover);
      if (hover >= 0) onAim(hover);
      invalidate();
    }
    if (!cabinet.over) setCursor(stage.current, hover >= 0 && cabinet.near < 0.5 ? "pointer" : "");

    // Keys going down and coming back up.
    const now = performance.now();
    for (const [code, until] of pressed.current) {
      const key = parts.keys.get(code);
      if (!key) {
        pressed.current.delete(code);
        continue;
      }
      const down = now < until;
      const want = down ? key.userData.baseY - 0.09 : key.userData.baseY;
      const y = key.position.y + (want - key.position.y) * Math.min(1, dt * 30);
      setY(key, y);
      if (Math.abs(want - y) > 1e-3) moving = true;
      else if (!down) pressed.current.delete(code);
    }

    // Words on the parts while it is apart.
    if (e > 0.01 || dots.current.some((el) => el.style.opacity && el.style.opacity !== "0")) {
      const shown = Math.max(0, (e - 0.55) / 0.45);
      if (placeWords(dots.current, tags.current, parts.anchorOf, camera, get().size, shown, stacked || sideways)) moving = true;
    }

    // The lights: the Slash pattern runs, and the keys and the wheel turn through the colour cycle together.
    parts.tickSlash(reduced ? 0.6 : s.t);
    if (moving) invalidate();
    // They never rest: with nothing else moving, some 30 frames a second are plenty for them.
    else if (!reduced && onScreen.current) later(24);
  });

  return (
    <>
      {/* Sun from the front left, so the open lid does not shade the keyboard. */}
      <DeskLights dark={dark} pointer={pointer} areaW={76} areaH={60} lampRest={() => [look.x, look.z]} sun={[-36, 78]} />
      <group position={LAPTOP_AT} rotation-y={0.05}>
        <primitive object={laptop.scene} />
      </group>
      <group ref={mouseGroup}>
        <primitive object={mouse.scene} />
      </group>
      <primitive object={parts.cursor} />
      <Cabinet stage={stage} fonts={fonts} store={store} screen={parts.screenFrame} pointer={pointer} view={cabinet} apart={apartNow} room={sideways ? ROOM.sideways : ROOM.usual} at={CABINET_AT} turn={CABINET_TURN} onOpen={onOpen} onAim={onAim} />
    </>
  );
}

/* ---------------------------------------------------------------- materials, parts and the cursor */

/** One preparation per loaded laptop: a rerun (React's dev double-render) must not add a second cursor. */
const preparedFor = new WeakMap<THREE.Group, ReturnType<typeof prepareOnce>>();

/**
 * The keys and their glow have a layer of their own: the camera draws it (both laptop scenes enable it), the shadow
 * and contact-shadow passes do not. 164 small draws a pass, for shadows inside the key wells nobody sees.
 */
export const KEY_LAYER = 1;

/** Let a camera (or raycaster) see the keys' layer. */
export function seeKeys(o: { layers: THREE.Layers }) {
  o.layers.enable(KEY_LAYER);
}

/** Whether the laptop's insides are drawn (they cannot be seen with the case closed). */
export function showInsides(parts: { inside: THREE.Object3D }, on: boolean) {
  parts.inside.visible = on;
}

/** The mouse's insides, under its shell: never seen on the page, so never drawn. */
const MOUSE_INSIDES = ["Part_Board", "Part_Battery", "Part_SideBoard", "Part_Frame"] as const;

export function prepare(laptopScene: THREE.Group, mouseScene: THREE.Group | null, gl: THREE.WebGLRenderer) {
  const cached = preparedFor.get(laptopScene);
  if (cached) return cached;
  const made = prepareOnce(laptopScene, mouseScene, gl);
  preparedFor.set(laptopScene, made);
  return made;
}

function prepareOnce(laptopScene: THREE.Group, mouseScene: THREE.Group | null, gl: THREE.WebGLRenderer) {
  // Canvases for the screen, the keycaps' legends, and the backlight (the legends, light on black).
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  // Phones show the laptop small: their screen and key prints are drawn smaller (2.5 to 4 times fewer pixels to paint
  // and to send to the GPU, which on a phone is a hitch each time).
  const small = typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches;
  const sw = small ? 1280 : SCREEN_PX.w;
  const kw = small ? 1024 : KEYS.w;
  const canvases = {
    screen: canvas(sw, Math.round((sw * SCREEN_PX.h) / SCREEN_PX.w)),
    keys: canvas(kw, Math.round((kw * KEYS.h) / KEYS.w)),
    glow: canvas(kw, Math.round((kw * KEYS.h) / KEYS.w)),
  };
  // glTF UVs run top-down: canvases painted for them must not be flipped.
  const unflipped = (c: HTMLCanvasElement) => {
    const t = printTexture(c, gl);
    t.flipY = false;
    return t;
  };
  const textures = { screen: unflipped(canvases.screen), keys: unflipped(canvases.keys), glow: unflipped(canvases.glow) };
  // The home page prints Krillion's page with nothing behind it (now-shader draws that), so its edges must stay clean.
  textures.screen.premultiplyAlpha = true;
  const keysTex = textures.keys;
  const m = {
    shell: new THREE.MeshPhysicalMaterial({ color: "#e9e9e6", metalness: 0.45, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    keycap: new THREE.MeshStandardMaterial({ map: keysTex, roughness: 0.55, emissive: new THREE.Color("#000000"), emissiveMap: textures.glow }),
    keycapSide: new THREE.MeshStandardMaterial({ color: "#e2e2de", roughness: 0.6 }),
    // The plate under the keys: no light of its own (the backlight shows only through the legends).
    well: new THREE.MeshStandardMaterial({ color: "#d6d6d1", roughness: 0.7 }),
    trackpad: new THREE.MeshPhysicalMaterial({ color: "#efefec", roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    bezel: new THREE.MeshPhysicalMaterial({ color: "#0c0c0e", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
    screen: new THREE.MeshBasicMaterial({ map: textures.screen, toneMapped: false }),
    slash: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    housing: new THREE.MeshStandardMaterial({ color: "#a7a7a4", metalness: 0.5, roughness: 0.35 }),
    grille: new THREE.MeshStandardMaterial({ color: "#d9d9d4", metalness: 0.35, roughness: 0.5 }),
    feet: new THREE.MeshStandardMaterial({ color: "#cfcfcb", roughness: 0.85 }),
    port: new THREE.MeshStandardMaterial({ color: "#19191b", roughness: 0.5 }),
    power: metal("#dcdcd8", 0.3),
    // ROG's blue solder mask, as the GA403WW's board is.
    board: new THREE.MeshStandardMaterial({ color: "#23578f", roughness: 0.5 }),
    silicon: new THREE.MeshPhysicalMaterial({ color: "#3b4048", metalness: 0.6, roughness: 0.16, clearcoat: 0.6 }),
    chip: new THREE.MeshStandardMaterial({ color: "#141416", roughness: 0.45 }),
    copper: new THREE.MeshStandardMaterial({ color: "#c47a4a", metalness: 1, roughness: 0.3 }),
    fan: new THREE.MeshStandardMaterial({ color: "#2b2c2f", roughness: 0.5 }),
    battery: new THREE.MeshStandardMaterial({ color: "#2d2f34", roughness: 0.6 }),
    label: new THREE.MeshStandardMaterial({ color: "#e9e9e4", roughness: 0.7 }),
    pcb: new THREE.MeshStandardMaterial({ color: "#1f3a2a", roughness: 0.5 }),
    mShell: new THREE.MeshPhysicalMaterial({ color: "#f3f2ef", roughness: 0.6, clearcoat: 0.15 }),
    mSeam: new THREE.MeshStandardMaterial({ color: "#b4b3ae", roughness: 0.7 }),
    mWheel: new THREE.MeshPhysicalMaterial({ color: "#eef3ff", roughness: 0.28, clearcoat: 0.6, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.9 }),
    mGap: new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.6 }),
    mRibs: new THREE.MeshStandardMaterial({ color: "#dedcd6", roughness: 0.75 }),
    // The power key's etched icon.
    powerRing: new THREE.MeshStandardMaterial({ color: "#8b8b87", roughness: 0.6 }),
    plaque: metal("#d4d4d1", 0.2),
    mRubber: new THREE.MeshStandardMaterial({ color: "#d9d8d4", roughness: 0.85 }),
    heatPipe: new THREE.MeshStandardMaterial({ color: "#1b1b1d", metalness: 0.35, roughness: 0.55 }),
    fin: new THREE.MeshStandardMaterial({ color: "#232325", metalness: 0.4, roughness: 0.5 }),
    foil: new THREE.MeshStandardMaterial({ color: "#c9a650", metalness: 1, roughness: 0.35 }),
    camera: new THREE.MeshPhysicalMaterial({ color: "#07080b", roughness: 0.05, clearcoat: 1 }),
    hinge: new THREE.MeshStandardMaterial({ color: "#202022", metalness: 0.5, roughness: 0.45 }),
    steel: new THREE.MeshStandardMaterial({ color: "#a9a9a5", metalness: 1, roughness: 0.35 }),
    flex: new THREE.MeshStandardMaterial({ color: "#b97a2a", roughness: 0.45 }),
    // The backlight's leak: a thin line round each cap, strongest at its front edge (the shader below draws it).
    keyGlow: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  };
  // The lights, as the hardware has them. Slash Lighting is white LEDs that play patterns; the keyboard's backlight
  // shows only through the legends, one colour for the whole board; the mouse wheel is one zone too. Aura Sync runs
  // the keyboard and the wheel through the same colour cycle together.
  const slashUniforms = { uTime: { value: 0 }, uLevel: { value: 1 } };
  const HUE = "vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }";
  /** One colour for the whole zone, turning slowly round the colour wheel, softened toward white so legends read. */
  const CYCLE = "vec3 cycle(float t) { return mix(hue(fract(t * 0.05)), vec3(1.0), 0.18); }";
  m.slash.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.uniforms.uLevel = slashUniforms.uLevel;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vS;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvS = uv.x;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uLevel;\nvarying float vS;")
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        // ASUS's own Slash animations, decoded frame by frame from its product videos. 68 dashes, index 0 at
        // the lid's free-edge end. Powering on, the strip fills from that end in ten steps, as ASUS's loop does; once on,
        // it plays Flow: light gathers from both ends to the middle and runs back out, then a short dark pause (1.37 s).
        [
          "float i = floor(clamp(vS, 0.0, 0.9999) * 68.0);",
          "float filled = step(i + 0.5, floor(uLevel * 10.0 + 0.0001) * 6.8);",
          "float t = mod(uTime, 1.37);",
          "float c = abs(i - 33.5) / 33.5;",
          "float r = t < 0.45 ? 1.0 - clamp((t - 0.06) / 0.39, 0.0, 1.0) : (t < 0.69 ? 0.0 : clamp((t - 0.69) / 0.19, 0.0, 1.0));",
          "float w = (t > 0.45 && t < 0.69) ? 0.5 : 0.26;",
          "float band = 1.0 - smoothstep(0.0, w, abs(c - r));",
          "float env = smoothstep(0.04, 0.19, t) * (1.0 - smoothstep(0.94, 1.08, t));",
          "float flow = band * env;",
          "float level = uLevel < 0.999 ? filled : flow;",
          "vec4 diffuseColor = vec4(mix(vec3(0.52), vec3(1.0), level), opacity);",
        ].join("\n"),
      );
  };
  // The slash needs UVs in its shader; make sure the define is on.
  m.slash.defines = { USE_UV: "" };
  // The legends glow (the emissive map is the legends, light on black), all in one colour from the cycle.
  m.keycap.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${HUE}\n${CYCLE}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= cycle(uTime);");
  };
  // Light leaking round each key cap (one glow quad per key, UV 0..1, v from the cap's front edge): it fades out
  // past the cap's edge and is strongest along the front, as the research found on the real board.
  const glowUniforms = { uGlow: { value: 0 } };
  m.keyGlow.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.uniforms.uGlow = glowUniforms.uGlow;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uGlow;\n${HUE}\n${CYCLE}`)
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        [
          "float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));",
          "float ring = smoothstep(0.0, 0.03, d);",
          "float front = mix(0.3, 1.0, 1.0 - smoothstep(0.0, 0.5, vUv.y));",
          "vec4 diffuseColor = vec4(cycle(uTime) * uGlow * ring * front, 1.0);",
        ].join("\n"),
      );
  };
  m.keyGlow.defines = { USE_UV: "" };
  // The wheel: frosted, lit from inside, in the same colour as the keys.
  m.mWheel.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${HUE}\n${CYCLE}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = emissive * cycle(uTime);");
  };

  // The home page's split screen (Spotify beside Krillion): what moves on it is drawn in this material. Off elsewhere.
  const nowFx = nowUniforms();
  addNowShader(m.screen, nowFx);

  const byName: Record<string, THREE.Material> = {
    Shell: m.shell,
    Keycap: m.keycap,
    KeycapSide: m.keycapSide,
    Well: m.well,
    Trackpad: m.trackpad,
    Bezel: m.bezel,
    Screen: m.screen,
    Slash: m.slash,
    SlashHousing: m.housing,
    Grille: m.grille,
    Feet: m.feet,
    Port: m.port,
    Power: m.power,
    PowerRing: m.powerRing,
    Plaque: m.plaque,
    Board: m.board,
    Silicon: m.silicon,
    Chip: m.chip,
    Copper: m.copper,
    Fan: m.fan,
    Battery: m.battery,
    Label: m.label,
    Pcb: m.pcb,
    HeatPipe: m.heatPipe,
    Fin: m.fin,
    Foil: m.foil,
    Camera: m.camera,
    Hinge: m.hinge,
    Steel: m.steel,
    Flex: m.flex,
    KeyGlow: m.keyGlow,
  };
  const mouseByName: Record<string, THREE.Material> = {
    Shell: m.mShell,
    Seam: m.mSeam,
    Wheel: m.mWheel,
    Rubber: m.mRubber,
    Gap: m.mGap,
    Ribs: m.mRibs,
    Port: m.port,
    Feet: m.feet,
  };

  const keys = new Map<string, THREE.Object3D>();
  const codeOf = new Map<THREE.Object3D, string>();
  const keyMeshes: THREE.Object3D[] = [];
  let screen: THREE.Mesh | null = null;
  let hinge: THREE.Object3D | null = null;
  laptopScene.traverse((o) => {
    if (o.name === "LidHinge") hinge = o;
    if (o.name.startsWith("Key_")) {
      const code = o.name.slice(4);
      keys.set(code, o);
      o.userData.baseY ??= o.position.y;
      o.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          codeOf.set(c, code);
          keyMeshes.push(c);
          c.layers.set(KEY_LAYER);
        }
      });
    }
    if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      o.material = byName[role] ?? m.shell;
      o.castShadow = role !== "Screen" && role !== "Slash" && role !== "KeyGlow";
      o.receiveShadow = role !== "KeyGlow";
      if (role === "KeyGlow") o.layers.set(KEY_LAYER);
      if (role === "Screen") screen = o;
    }
  });
  mouseScene?.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      o.material = mouseByName[role] ?? m.mShell;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  for (const name of MOUSE_INSIDES) {
    const o = mouseScene?.getObjectByName(name);
    if (o) o.visible = false;
  }
  if (!screen || !hinge) throw new Error("Laptop model is missing its screen or hinge");
  const named = (n: string) => {
    const o = laptopScene.getObjectByName(n);
    if (!o) throw new Error(`Laptop model is missing ${n}`);
    return o;
  };
  const inside = named("InsideGroup");
  const top = named("TopGroup");
  const base = { inside: inside.position.clone(), top: top.position.clone(), hinge: (hinge as THREE.Object3D).position.clone() };
  const anchorObjs = new Map<string, THREE.Object3D>();
  laptopScene.traverse((o) => {
    if (o.name.startsWith("Anchor_")) anchorObjs.set(o.name.slice(7), o);
  });
  const anchorPos = new THREE.Vector3();
  let night = false;
  let glow = 1;

  // The cursor: a small arrow just in front of the screen, placed by screen UV.
  const cursorCanvas = document.createElement("canvas");
  cursorCanvas.width = cursorCanvas.height = 64;
  const cg = pen(cursorCanvas);
  cg.fillStyle = "#131313";
  cg.strokeStyle = "#ffffff";
  cg.lineWidth = 4;
  cg.beginPath();
  cg.moveTo(8, 6);
  cg.lineTo(8, 52);
  cg.lineTo(20, 41);
  cg.lineTo(29, 58);
  cg.lineTo(37, 54);
  cg.lineTo(28, 37);
  cg.lineTo(44, 37);
  cg.closePath();
  cg.stroke();
  cg.fill();
  const cursorTex = new THREE.CanvasTexture(cursorCanvas);
  cursorTex.colorSpace = THREE.SRGBColorSpace;
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).translate(0.65, -0.65, 0), new THREE.MeshBasicMaterial({ map: cursorTex, transparent: true, toneMapped: false, depthTest: false, side: THREE.DoubleSide }));
  cursor.renderOrder = 10;
  const scr = screen as THREE.Mesh;
  // In world space, not parented to the screen: compressed models carry a non-uniform dequantization scale.
  // Bilinear map from the screen quad's UVs to its local positions.
  const sg = scr.geometry as THREE.BufferGeometry;
  const pa = sg.attributes.position;
  const ua = sg.attributes.uv;
  const corner = (u: number, v: number) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < ua.count; i++) {
      const d = (ua.getX(i) - u) ** 2 + (ua.getY(i) - v) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return new THREE.Vector3().fromBufferAttribute(pa, best);
  };
  // Corners in glTF UVs (v runs down): bottom-left, bottom-right, top-left of the screen as seen.
  const c00 = corner(0, 1);
  const c10 = corner(1, 1);
  const c01 = corner(0, 0);
  // The screen's frame in world space, refreshed each frame: its bottom-left corner, its edges and its normal.
  const frame = { origin: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), normal: new THREE.Vector3() };
  const screenFrame = () => {
    scr.updateWorldMatrix(true, false);
    frame.origin.copy(c00).applyMatrix4(scr.matrixWorld);
    frame.right.copy(c10).applyMatrix4(scr.matrixWorld).sub(frame.origin);
    frame.up.copy(c01).applyMatrix4(scr.matrixWorld).sub(frame.origin);
    frame.normal.crossVectors(frame.right, frame.up).normalize();
    return frame;
  };
  const basis = new THREE.Matrix4();
  const dir = { r: new THREE.Vector3(), u: new THREE.Vector3() };
  const placeCursor = (u: number, v: number) => {
    const f = screenFrame();
    cursor.position.copy(f.origin).addScaledVector(f.right, u).addScaledVector(f.up, v).addScaledVector(f.normal, 0.05);
    basis.makeBasis(dir.r.copy(f.right).normalize(), dir.u.copy(f.up).normalize(), f.normal);
    cursor.quaternion.setFromRotationMatrix(basis);
  };

  return {
    canvases,
    textures,
    keys,
    codeOf,
    keyMeshes,
    screen: scr,
    hinge: hinge as THREE.Object3D,
    cursor,
    placeCursor,
    screenFrame,
    inside,
    top,
    base,
    /** A part's anchor in world space (a shared vector: use it before asking for another). */
    anchorOf(id: string) {
      if (id === "Display") {
        const f = screenFrame();
        return anchorPos.copy(f.origin).addScaledVector(f.right, 0.5).addScaledVector(f.up, 0.62).addScaledVector(f.normal, 0.5);
      }
      const o = anchorObjs.get(id);
      return o ? o.getWorldPosition(anchorPos) : null;
    },
    setNight(dark: boolean) {
      // White caps either way; the backlight shows by day too, brighter at night.
      night = dark;
      m.keycap.emissive.set("#ffffff");
      m.keycap.emissiveIntensity = (dark ? 1.25 : 0.55) * glow;
      glowUniforms.uGlow.value = (dark ? 1.6 : 0.35) * glow;
    },
    /** The keyboard's backlight, 0 (off) to 1 (the home page switches it on as the last keys land). */
    setBacklight(k: number) {
      glow = k;
      m.keycap.emissiveIntensity = (night ? 1.25 : 0.55) * glow;
      glowUniforms.uGlow.value = (night ? 1.6 : 0.35) * glow;
    },
    tickSlash(t: number) {
      slashUniforms.uTime.value = t;
    },
    /** How much of the slash is lit, 0 to 1 (the home page lights it as the lid lands). */
    setSlashLevel(k: number) {
      slashUniforms.uLevel.value = k;
    },
    /** The home page's moving screen parts (now-shader); everything is off until the home page sets uNowOn. */
    nowFx,
    /** Screen brightness, 0 (off) to 1. */
    setScreenLevel(k: number) {
      m.screen.color.setScalar(k);
    },
    /** The bottom cover and its feet, for the home page's build. */
    bottom: laptopScene.getObjectByName("BottomGroup") ?? null,
    dispose() {
      for (const mat of Object.values(m)) mat.dispose();
      for (const t of Object.values(textures)) t.dispose();
      cursorTex.dispose();
      (cursor.material as THREE.Material).dispose();
      cursor.geometry.dispose();
      // No removeFromParent: R3F detaches the cursor itself, and React's dev remount would leave it detached.
      preparedFor.delete(laptopScene);
    },
  };
}

useGLTF.preload(LAPTOP, false, true);

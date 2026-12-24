"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { setCursor } from "@/components/v5/kit/cursor";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose as CameraPose, type Shot } from "@/components/v5/story/camera";
import type { StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { BREAK_EVEN, CM, EX, fmt } from "@/lib/v5/af3116";
import { Base, Beam, Front, Pans, Stand, carriageTop } from "./balance";
import { Blocks } from "./blocks";
import { Coins } from "./coins";
import { useKit } from "./kit";
import { LABELS, flexText, relText } from "./labels";
import { BZ, DIAL, DISH, PAN, PIVOT, RAIL, TOP, TRAY, blockH, xUnits, type V3 } from "./layout";
import { BLOCKS, blockLift } from "./loads";
import { usePrints, useMats } from "./look";
import { createPose, updatePose, type Pose } from "./pose";
import { FLEX_OUT, OPEN, STEP, unitsAt } from "./steps";
import { createUnitsStore, type UnitsStore } from "./store";

/* ---------------------------------------------------------------- the camera */

/** A pose round a point: dist from it, az degrees round from the front (+ toward +x), el degrees up. */
function orbit(look: V3, dist: number, az: number, el: number, fit: number): CameraPose {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.sin(a) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(a) * Math.cos(e)],
    look,
    fit,
  };
}

const WHOLE: V3 = [0, 23, 0];
const PANS: V3 = [0, 29, -5];
const SHOTS: readonly Shot[] = [
  // The whole balance: far enough that a wide frame (the finished model on a course page) holds it, side to side.
  ...hold(STEP.course, orbit(WHOLE, 158, 11, 15, 1.1), orbit(WHOLE, 158, 5, 17, 1.1), 0, 0.97),
  // Into the pans from a little higher: the block on the left, the dish, the tray and the right pan.
  ...hold(STEP.contribution, orbit([0, 14, 2], 142, -9, 23, 1.1), orbit([0, 14, 2], 142, -4, 24, 1.1)),
  ...hold(STEP.breakEven, orbit(WHOLE, 156, -6, 18, 1.1), orbit(WHOLE, 156, 0, 18, 1.1)),
  // From the front right: the right pan's stacks, the dial's reading, and the rail from the flag to the slider.
  ...hold(STEP.profit, orbit([8, 27, 1], 138, 21, 15, 1.05), orbit([8, 27, 1], 138, 15, 16, 1.05)),
  // Low and square on, so the blocks' printed fronts read.
  ...hold(STEP.relevant, orbit(PANS, 130, 2, 8, 1.15), orbit(PANS, 130, -3, 9, 1.15)),
  ...hold(STEP.budget, orbit(PANS, 130, -6, 8, 1.15), orbit(PANS, 130, -1, 9, 1.15)),
  ...hold(STEP.carried, orbit(WHOLE, 158, 13, 17, 1.1), orbit(WHOLE, 158, 8, 18, 1.1), 0.3, 0.97),
];

/* ---------------------------------------------------------------- words on the model */

type Anchors = Map<string, [number, number, number]>;

const DIAL_TOP: [number, number, number] = [0, PIVOT[1] + DIAL.r1 + 0.6, BZ];

function makeAnchors(): Anchors {
  return new Map<string, [number, number, number]>(
    ["fixed", "sale", "var", "contrib", "units", "even", "profit", "make", "buy", "rel", "budget", "actual", "flex", "units2", "result"].map(
      (id) => [id, [0, 0, 0]],
    ),
  );
}

function setAnchor(a: Anchors, id: string, x: number, y: number, z: number) {
  const v = a.get(id);
  if (!v) return;
  v[0] = x;
  v[1] = y;
  v[2] = z;
}

/** The top of what stands on a pan at t (blocks only), above its floor. */
function loadTop(side: -1 | 1, t: number) {
  let top = 0;
  for (const b of BLOCKS) if (b.side === side && blockLift(b, t) === 0) top = Math.max(top, b.under + blockH(b.value));
  return top;
}

/** Moves the anchors of the labels that ride on moving parts. */
function placeAnchors(a: Anchors, p: Pose, t: number) {
  const [lx, ly] = p.left;
  const [rx, ry] = p.right;
  const lf = ly - PAN.floor;
  const rf = ry - PAN.floor;
  setAnchor(a, "fixed", lx, lf + blockH(EX.fixed) + 0.5, BZ + 1.5);
  setAnchor(a, "sale", DISH.x, TOP + 1.5, DISH.z);
  setAnchor(a, "var", TRAY.x, TOP + TRAY.floor + 4.4 + 0.9, TRAY.z - 1.3);
  setAnchor(a, "contrib", rx, rf + 2.2 + 1.0, BZ);
  const [cx, cy, cz] = carriageTop(p.units);
  setAnchor(a, "units", cx, cy, cz);
  setAnchor(a, "units2", cx, cy, cz);
  for (const id of ["even", "profit", "rel", "flex", "result"]) setAnchor(a, id, ...DIAL_TOP);
  setAnchor(a, "make", lx, lf + loadTop(-1, t) + 1.2, BZ);
  setAnchor(a, "budget", lx, lf + loadTop(-1, t) + 1.2, BZ);
  setAnchor(a, "buy", rx, rf + loadTop(1, t) + 1.2, BZ);
  setAnchor(a, "actual", rx, rf + loadTop(1, t) + 1.2, BZ);
}

const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

/** What the balance reads with n units sold. */
export function resultText(n: number) {
  const p = n * CM - EX.fixed;
  if (p === 0) return "Break-even";
  return p > 0 ? `Profit: ${fmt(p)}` : `Loss: ${fmt(p)}`;
}

/** The words the scene writes: running counts and readings. */
function labelText(id: string, t: number, p: Pose): string | null {
  const sold = unitsAt(t);
  switch (id) {
    case "var":
      return `Variable costs: ${fmt(sold * EX.variable)}`;
    case "contrib":
      return `Contribution: ${fmt(sold * CM)}`;
    case "units":
      // Past the last sale: the units past break-even are the margin of safety.
      return sold >= EX.sold ? `${units(sold)}, ${sold - BREAK_EVEN} past break-even` : units(sold);
    case "rel":
      return relText(t);
    case "budget":
      return t < FLEX_OUT[1] ? `Budget for ${EX.planned} units` : `Budget flexed to ${EX.sold}`;
    case "flex":
      return flexText(t);
    case "units2":
      return units(p.reader ?? EX.sold);
    case "result":
      return resultText(p.reader ?? EX.sold);
    default:
      return null;
  }
}

/* ---------------------------------------------------------------- the scene */

export default function Af3116Scene({ stage, clock, onReady }: SceneProps) {
  // The canvas shows once the balance has arrived, compiled and drawn (World calls onReady), not at the desk's first frame.
  return (
    <DeskCanvas stage={stage} className="af-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock, onReady }: SceneProps) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const reduced = useReducedMotion();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const prints = usePrints(fonts, narrow);
  const mats = useMats(prints);
  const pose = useMemo(() => createPose(), []);
  const store = useMemo(() => createUnitsStore(), []);
  const anchors = useMemo(() => makeAnchors(), []);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    name: "af3116",
    warm: [fonts],
    text: (id, t) => labelText(id, t, pose),
  });

  // The balance this frame, before any part reads it (the clock moves at -1).
  useFrame((_, dt) => {
    const t = clock.shown;
    updatePose(pose, t, store, dt, reduced);
    placeAnchors(anchors, pose, t);
    if (pose.moving) invalidate();
  }, -0.5);

  useReader({ stage, clock, store, pose, get, invalidate });

  // The balance stays out of every frame until its shaders have compiled off the main thread and its prints are
  // uploaded: a frame that drew it sooner would compile each shader on first use, inside that frame.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!fonts || shown) return;
    let live = true;
    const id = window.setTimeout(() => {
      const { scene, camera } = get();
      Promise.all([warmUp(gl, scene, camera), warmShadows(gl, scene, camera, prints.base)]).then(() => {
        if (live) setShown(true);
      });
    }, 0);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [fonts, shown, gl, get, prints]);
  const announced = useRef(false);
  useEffect(() => {
    if (!shown || announced.current) return;
    let live = true;
    invalidate();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!live || announced.current) return;
        announced.current = true;
        onReady();
      }),
    );
    return () => {
      live = false;
    };
  }, [shown, invalidate, onReady]);

  return (
    <>
      {/* A high sun in front: the beam, the dial and the blocks' faces look at the camera. */}
      <DeskLights dark={dark} pointer={pointer} areaW={84} areaH={56} sun={[-34, 46]} lampRest={() => [look.x, look.z]} />
      {/* By night the lamp sits behind what it lights: a soft fill from the front keeps the faces readable. */}
      {dark ? <directionalLight position={[18, 70, 130]} intensity={0.5} color="#fff1dc" /> : null}
      <group visible={shown}>
        <Base kit={kit} mats={mats} />
        <Stand kit={kit} mats={mats} clock={clock} />
        <Beam kit={kit} mats={mats} clock={clock} pose={pose} />
        <Pans kit={kit} mats={mats} clock={clock} pose={pose} />
        <Front kit={kit} mats={mats} clock={clock} pose={pose} />
        <Coins kit={kit} clock={clock} pose={pose} face={prints.coin} />
        <Blocks clock={clock} pose={pose} atlas={prints.atlas} />
      </group>
    </>
  );
}

/**
 * The shadow pass draws casters with three's own depth material, built on first use, inside a frame. Compiles the
 * same programs ahead (a depth material for plain parts and one for printed parts, back faces, into a render target,
 * under the scene's lights) so the balance's first frame finds them ready.
 */
async function warmShadows(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, map: THREE.Texture) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mats = [new THREE.MeshDepthMaterial({ side: THREE.BackSide }), new THREE.MeshDepthMaterial({ side: THREE.BackSide, map })];
  const temp = new THREE.Scene();
  for (const m of mats) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    temp.add(mesh);
  }
  const was = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const done = gl.compileAsync(temp, camera, scene);
  gl.setRenderTarget(was);
  await done.catch(() => undefined);
  target.dispose();
  geo.dispose();
  // A program goes when its last material does: these stay until the shadow pass has taken the programs up.
  window.setTimeout(() => mats.forEach((m) => m.dispose()), 5000);
}

/* ---------------------------------------------------------------- the reader's slider */

type ReaderArgs = {
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  store: UnitsStore;
  pose: Pose;
  get: () => { camera: THREE.Camera; gl: THREE.WebGLRenderer };
  invalidate: () => void;
};

function setText(el: HTMLElement | null, text: string) {
  if (el && el.textContent !== text) el.textContent = text;
}

/** The sentence a screen reader hears after a change. */
const sentence = (n: number) => `${units(n)} sold. ${resultText(n)}.`;

/**
 * The reader's turn, in the last step: drag the slider along the rail (or anywhere on the rail), or, with the balance
 * focused, use the arrow keys (Page Up and Page Down for tens, Home and End for the ends). Each change is announced.
 */
function useReader({ stage, clock, store, pose, get, invalidate }: ReaderArgs) {
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const keys = el.querySelector<HTMLElement>("[data-af-keys]");
    const live = el.querySelector<HTMLElement>("[data-af-live]");
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.8));
    const open = () => clock.shown >= OPEN;
    /** The units under the pointer, or null when it is not on the rail. */
    const onRail = (e: { clientX: number; clientY: number }, slack: number) => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(plane, hit)) return null;
      if (Math.abs(hit.z - RAIL.z) > 3.2 + slack) return null;
      const u = xUnits(hit.x);
      return u < -4 - slack || u > EX.maxUnits + 4 + slack ? null : u;
    };
    let flip = false;
    const announce = (n: number) => {
      // A trailing space that alternates, so the same words are read again.
      flip = !flip;
      setText(live, sentence(n) + (flip ? "" : " "));
    };
    const current = () => store.units(clock.shown) ?? pose.reader ?? EX.sold;
    const set = (u: number) => {
      store.set(u, clock.shown);
      syncSlider(keys, current());
      invalidate();
    };

    /** The pointer that moves the slider. */
    let drag: number | null = null;
    /** A finger on the rail that has not moved along it yet: it may be starting a scroll (touch-action in the CSS). */
    let resting: { id: number; x: number } | null = null;
    const take = (e: PointerEvent, u: number) => {
      drag = e.pointerId;
      resting = null;
      el.setPointerCapture?.(e.pointerId);
      set(u);
      setCursor(el, "grabbing");
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !open() || (e.target as Element).closest("button, a, input")) return;
      const mouse = e.pointerType === "mouse";
      const u = onRail(e, mouse ? 0 : 1.5);
      if (u === null) return;
      if (!mouse) {
        resting = { id: e.pointerId, x: e.clientX };
        return;
      }
      e.preventDefault();
      take(e, u);
    };
    const onMove = (e: PointerEvent) => {
      if (resting?.id === e.pointerId && Math.abs(e.clientX - resting.x) > 5) {
        const u = onRail(e, 40);
        if (u !== null) take(e, u);
        return;
      }
      if (drag === null) {
        if (e.pointerType === "mouse") setCursor(el, open() && onRail(e, 0) !== null ? "grab" : "");
        return;
      }
      if (e.pointerId !== drag) return;
      const u = onRail(e, 40);
      if (u !== null) set(u);
    };
    const onUp = (e: PointerEvent) => {
      if (resting?.id === e.pointerId) {
        // A tap on the rail sends the slider there; a finger that went off to scroll (pointercancel) changes nothing.
        resting = null;
        const u = e.type === "pointerup" ? onRail(e, 1.5) : null;
        if (u === null) return;
        set(u);
        announce(current());
        return;
      }
      if (drag === null || e.pointerId !== drag) return;
      drag = null;
      el.releasePointerCapture?.(e.pointerId);
      setCursor(el, "");
      announce(current());
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !open()) return;
      const n = current();
      const step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
      let next: number | null = null;
      if (e.key in step) next = n + step[e.key];
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = EX.maxUnits;
      if (next === null) return;
      e.preventDefault();
      set(next);
      announce(current());
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    keys?.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      setCursor(el, "");
      keys?.removeEventListener("keydown", onKey);
    };
  }, [stage, clock, store, pose, get, invalidate]);

  // The hint shows once the slider is the reader's; until then the slider says it is not in use.
  useFrame(() => {
    const el = stage.current;
    const open = clock.shown >= OPEN;
    const hint = el?.querySelector<HTMLElement>("[data-af-hint]");
    if (hint) writeStyle(hint, "opacity", open ? "1" : "0", "0");
    const keys = el?.querySelector<HTMLElement>("[data-af-keys]") ?? null;
    if (keys && (keys.getAttribute("aria-disabled") === "true") === open) keys.setAttribute("aria-disabled", open ? "false" : "true");
    if (keys && open && pose.reader === null && keys.getAttribute("aria-valuenow") !== String(EX.sold)) syncSlider(keys, EX.sold);
  });
}

/** The slider's value for assistive technology. */
function syncSlider(el: HTMLElement | null, n: number) {
  if (!el) return;
  el.setAttribute("aria-valuenow", String(n));
  el.setAttribute("aria-valuetext", sentence(n));
}

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDarkTheme, useNarrow, writeStyle } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { printTexture } from "@/components/v4/desk/kit/materials";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { sendTextures } from "@/components/v4/desk/kit/send-textures";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import type { StoryClock } from "@/components/v5/story/clock";
import { START, describe, display, press, type Calc, type Display, type KeyId } from "./calculator";
import layout from "./calculator.json";
import { CALLOUTS } from "./labels";
import { BODY, LCD_H_CM, LCD_W_CM, keyBox, paintLcd, paintPrint } from "./paint";
import { PRESSES, SEQUENCES, STATES, STEP, STEP_COUNT, pressesAt } from "./steps";

const MODEL = "/v5/models/fina-calculator.glb";

/*
 * Units: centimetres on the desk. The calculator lies flat at the origin, its display end away from the camera
 * (three.js -Z), turned a little on the mat. A point on the model in calculator.json's frame (x, y toward the display,
 * z up) is (x, z, -y) here, before the turn.
 */
const YAW = 0.14;
const LCD_Y = (layout.lcd.top + layout.lcd.bottom) / 2;

/** A point in the calculator's own frame (three.js axes), turned with it on the desk. */
function rel(x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(YAW);
  const s = Math.sin(YAW);
  return [x * c + z * s, y, -x * s + z * c];
}

type V3 = readonly [number, number, number];
const shot = (at: number, pos: V3, look: V3, fit = 0, fov = 30): Shot => ({ at, pos: rel(...pos), look: rel(...look), fov, fit });

/** The whole calculator, the display readable (two sides, alternating step to step). */
const WORK_R: [V3, V3] = [[6, 28.5, 18.5], [0.4, 0.5, 0.6]];
const WORK_L: [V3, V3] = [[-5.5, 28.5, 19], [-0.3, 0.5, 0.6]];
/** Leaning in to read the answer: the display large, the top rows of keys still in view. */
const READ_LOOK: V3 = [0, 1.2, -LCD_Y + 1.6];
const READ_R: [V3, V3] = [[2.4, 22.5, 7.8], READ_LOOK];
const READ_L: [V3, V3] = [[-2.4, 22.5, 7.8], READ_LOOK];

function stepShots(step: number, side: [V3, V3], read: [V3, V3], drift: number): Shot[] {
  const [p, l] = side;
  const [rp, rl] = read;
  return [
    shot(step + 0.1, p, l, 1.05),
    shot(step + 0.7, [p[0] + drift, p[1] - 1, p[2] - 1], l, 1.05),
    shot(step + 0.84, rp, rl, 1),
    shot(step + 0.98, [rp[0] * 0.7, rp[1] - 0.8, rp[2] - 0.4], rl, 1),
  ];
}

const SHOTS: readonly Shot[] = [
  // The instrument: from up and away, down onto the calculator as it switches on.
  shot(0, [15, 44, 33], [0, 0, 0.6], 1.1),
  shot(0.3, [12, 39, 29], [0, 0, 0.6], 1.1),
  shot(0.82, WORK_R[0], WORK_R[1], 1.05),
  ...stepShots(STEP.tvm, WORK_R, READ_R, -2),
  ...stepShots(STEP.dcf, WORK_L, READ_L, 2),
  ...stepShots(STEP.bond, WORK_R, READ_R, -2),
  ...stepShots(STEP.stock, WORK_L, READ_L, 2),
  ...stepShots(STEP.budget, WORK_R, READ_R, -2),
  ...stepShots(STEP.capm, WORK_L, READ_L, 2),
  // The concepts: back to the whole instrument, ready for the reader.
  shot(STEP.concepts + 0.16, [4, 29, 18.5], [0, 0.3, 0.5], 0.9),
  shot(STEP.concepts + 0.95, [-1.5, 30, 19], [0, 0.3, 0.5], 0.9),
];

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; fonts: DeskFonts; onReady: () => void };

export default function FinaScene({ stage, clock, fonts, onReady }: Props) {
  // The canvas shows once the calculator has compiled and drawn (World calls onReady), not at the desk's first frame.
  return (
    <DeskCanvas stage={stage} className="fn-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} fonts={fonts} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- helpers (mutations live here, not in hooks) */

function writeText(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}

function writeAttr(el: Element, name: string, on: boolean) {
  if (el.hasAttribute(name) !== on) {
    if (on) el.setAttribute(name, "");
    else el.removeAttribute(name);
  }
}

/** Sets a note's text and returns half its width (measured once per text). */
const noteWidths = new Map<string, number>();
function noteHalfWidth(el: HTMLElement, text: string) {
  writeText(el, text);
  let w = noteWidths.get(text);
  if (w === undefined) {
    w = el.offsetWidth / 2;
    noteWidths.set(text, w);
  }
  return w;
}

function setCursor(el: HTMLElement, v: string) {
  if (el.style.cursor !== v) el.style.cursor = v;
}

/** How far a scripted press holds its key down at story time t (0 to 1). */
function scriptedDepth(at: number, t: number) {
  if (t < at - 0.006 || t > at + 0.016) return 0;
  if (t < at) return (t - (at - 0.006)) / 0.006;
  if (t < at + 0.006) return 1;
  return 1 - (t - (at + 0.006)) / 0.01;
}

const KEY_CODES: Record<string, KeyId> = {
  Digit0: "0", Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5", Digit6: "6", Digit7: "7", Digit8: "8", Digit9: "9",
  Numpad0: "0", Numpad1: "1", Numpad2: "2", Numpad3: "3", Numpad4: "4", Numpad5: "5", Numpad6: "6", Numpad7: "7", Numpad8: "8", Numpad9: "9",
  NumpadDecimal: "dot", NumpadAdd: "add", NumpadSubtract: "sub", NumpadMultiply: "mul", NumpadDivide: "div",
};
const KEY_CHARS: Record<string, KeyId> = {
  ".": "dot", "+": "add", "-": "sub", "*": "mul", "x": "mul", "/": "div", "=": "eq", "(": "lpar", ")": "rpar", "^": "pow", "%": "pct",
};
/** Characters the page may use for itself ("/" opens the search): they reach the calculator only when it has focus. */
const FOCUS_ONLY = new Set(["/", "^"]);

/* ---------------------------------------------------------------- the model */

type KeyPart = { id: KeyId; node: THREE.Object3D; baseY: number; meshes: { mesh: THREE.Mesh; rest: THREE.Material; lit: THREE.Material }[]; lit: boolean };

const preparedFor = new WeakMap<THREE.Group, ReturnType<typeof prepareOnce>>();

function prepare(scene: THREE.Group, gl: THREE.WebGLRenderer, narrow: boolean) {
  const cached = preparedFor.get(scene);
  if (cached) return cached;
  const made = prepareOnce(scene, gl, narrow);
  preparedFor.set(scene, made);
  return made;
}

function prepareOnce(scene: THREE.Group, gl: THREE.WebGLRenderer, narrow: boolean) {
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  // About 160 px per cm on wide screens, 100 on phones: crisp at the closest shot either way.
  const pw = narrow ? 768 : 1216;
  const print = canvas(pw, Math.round((pw * BODY.l) / BODY.w));
  const lw = narrow ? 1024 : 1536;
  const lcd = canvas(lw, Math.round((lw * LCD_H_CM) / LCD_W_CM));
  // glTF UVs run top-down: canvases painted for them are not flipped.
  const tex = (c: HTMLCanvasElement) => {
    const t = printTexture(c, gl);
    t.flipY = false;
    return t;
  };
  const textures = { print: tex(print), lcd: tex(lcd) };
  const yellow = new THREE.Color("#ffd21f");
  const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const m = {
    face: new THREE.MeshStandardMaterial({ map: textures.print, roughness: 0.6 }),
    key: new THREE.MeshStandardMaterial({ map: textures.print, roughness: 0.4 }),
    keyLit: new THREE.MeshStandardMaterial({ map: textures.print, roughness: 0.4, color: yellow, emissive: yellow, emissiveMap: textures.print, emissiveIntensity: 0.32 }),
    shell: std("#a19d97", 0.55),
    rubber: std("#2a2a2a", 0.9),
    faceSide: std("#1d1d1f", 0.45),
    panelSide: std("#8d8d8b", 0.5),
    frame: std("#dddeda", 0.42),
    lcd: new THREE.MeshPhysicalMaterial({
      map: textures.lcd,
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      emissive: new THREE.Color("#ffffff"),
      emissiveMap: textures.lcd,
      emissiveIntensity: 0.05,
    }),
    black: std("#252527", 0.44),
    white: std("#ecece9", 0.4),
    grey: std("#9d9994", 0.43),
    cream: std("#e6d6ac", 0.41),
    blackLit: std("#2b2a24", 0.44),
    whiteLit: new THREE.MeshStandardMaterial({ color: yellow, roughness: 0.4, emissive: yellow, emissiveIntensity: 0.25 }),
    greyLit: new THREE.MeshStandardMaterial({ color: "#d8b417", roughness: 0.43, emissive: yellow, emissiveIntensity: 0.18 }),
    creamLit: new THREE.MeshStandardMaterial({ color: yellow, roughness: 0.41, emissive: yellow, emissiveIntensity: 0.25 }),
  };
  const byRole: Record<string, THREE.Material> = {
    Shell: m.shell,
    Rubber: m.rubber,
    FaceSide: m.faceSide,
    PanelSide: m.panelSide,
    Frame: m.frame,
    Lcd: m.lcd,
    KeyBlack: m.black,
    KeyWhite: m.white,
    KeyGrey: m.grey,
    KeyCream: m.cream,
  };
  const litRole: Record<string, THREE.Material> = { KeyBlack: m.blackLit, KeyWhite: m.whiteLit, KeyGrey: m.greyLit, KeyCream: m.creamLit };

  const keys = new Map<KeyId, KeyPart>();
  const idOf = new Map<THREE.Object3D, KeyId>();
  const keyMeshes: THREE.Object3D[] = [];
  // A key with two materials loads as a group Key_<id> with child meshes Key_<id>_1, _2: the group is the key.
  const ids = new Set<string>(layout.keys.map((k) => k.id));
  const keyIdOf = (o: THREE.Object3D) => (o.name.startsWith("Key_") && ids.has(o.name.slice(4)) ? (o.name.slice(4) as KeyId) : null);
  scene.traverse((o) => {
    const id = keyIdOf(o);
    if (id && !keys.has(id)) keys.set(id, { id, node: o, baseY: (o.userData.baseY ??= o.position.y), meshes: [], lit: false });
  });
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
    let keyNode: THREE.Object3D | null = o;
    while (keyNode && !keyIdOf(keyNode)) keyNode = keyNode.parent;
    const key = keyNode ? keys.get(keyIdOf(keyNode)!) : undefined;
    if (key) {
      const rest = role === "Print" ? m.key : (byRole[role] ?? m.black);
      const lit = role === "Print" ? m.keyLit : (litRole[role] ?? rest);
      o.material = rest;
      key.meshes.push({ mesh: o, rest, lit });
      idOf.set(o, key.id);
      keyMeshes.push(o);
    } else {
      o.material = role === "Print" ? m.face : (byRole[role] ?? m.faceSide);
    }
    o.castShadow = role !== "Lcd";
    o.receiveShadow = true;
  });
  if (keys.size !== layout.keys.length) throw new Error(`Calculator model has ${keys.size} keys, the layout ${layout.keys.length}`);

  let lcdKey = "";
  return {
    textures,
    /** Materials no mesh wears until a key lights: compiled ahead. */
    warm: [m.keyLit, m.whiteLit, m.greyLit, m.creamLit, m.blackLit] as THREE.Material[],
    keys,
    idOf,
    keyMeshes,
    canvases: { print, lcd },
    paintPrint(fonts: DeskFonts) {
      paintPrint(pen(print), fonts);
      textures.print.needsUpdate = true;
    },
    /** Repaints the LCD when what it shows changes. Returns true if it did. */
    paintLcd(fonts: DeskFonts, d: Display, dark: boolean) {
      const k = `${JSON.stringify(d)}|${dark}`;
      if (k === lcdKey) return false;
      lcdKey = k;
      paintLcd(pen(lcd), fonts, d);
      textures.lcd.needsUpdate = true;
      // By night the desk lamp is all there is: the LCD gets a little of its own light, enough to read.
      m.lcd.emissiveIntensity = dark ? 0.2 : 0.05;
      return true;
    },
    /** Moves a key toward its pressed depth (0 to 1); returns true while it still moves. */
    driveKey(k: KeyPart, depth: number, lit: boolean, dt: number) {
      const want = k.baseY - BODY.travel * depth;
      const y = k.node.position.y + (want - k.node.position.y) * Math.min(1, dt * 40);
      k.node.position.y = Math.abs(want - y) < 1e-4 ? want : y;
      if (lit !== k.lit) {
        k.lit = lit;
        for (const p of k.meshes) p.mesh.material = lit ? p.lit : p.rest;
      }
      return Math.abs(want - k.node.position.y) > 1e-4;
    },
    dispose() {
      Object.values(m).forEach((x) => x.dispose());
      Object.values(textures).forEach((x) => x.dispose());
    },
  };
}

/* ---------------------------------------------------------------- the world */

type Sim = {
  /** The reader's own calculator, from their first key press until the story moves on. */
  live: Calc | null;
  /** Scripted presses done, and the step, when the script last moved: either changing hands it back. */
  scriptK: number;
  scriptStep: number;
  /** Keys the reader is holding or just pressed: key, until when (ms). */
  held: Map<KeyId, number>;
  /** What the chips in the copy last showed. */
  chipSig: string;
  readout: string;
  /** A note on the key the reader just pressed, until when (ms). */
  note: { text: string; key: KeyId; until: number } | null;
};

const LEGEND = new Map(layout.keys.map((k) => [k.id as KeyId, k] as const));
/** Keys this far toward the display (cm) get their note below them. */
const NOTE_BELOW_Y = 1.2;
const IDENTITY = new THREE.Matrix4();

function World({ stage, clock, fonts, onReady }: Props) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const get = useThree((s) => s.get);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const { scene } = useGLTF(MODEL, false, true);
  const parts = useMemo(() => prepare(scene, get().gl, narrow), [scene, get, narrow]);
  useEffect(() => () => parts.dispose(), [parts]);
  const group = useRef<THREE.Group>(null);
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const sim = useRef<Sim>({ live: null, scriptK: -1, scriptStep: -1, held: new Map(), chipSig: "", readout: "", note: null });
  const els = useRef<{ chips: HTMLElement[]; callout: HTMLElement | null; readout: HTMLElement | null }>({ chips: [], callout: null, readout: null });

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => {
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __fina?: unknown }).__fina = { state: get, parts, sim: sim.current };
  }, [get, parts]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 1;
    cam.far = 500;
    cam.updateProjectionMatrix();
  }, [get]);
  // Compile every material off the main thread before the calculator shows, the lit keys' too (first used mid-scroll,
  // they would otherwise compile inside a frame). The model arrives after the desk's own compile has run.
  const [shown, setShown] = useState(false);
  const announced = useRef(false);
  useEffect(() => {
    const { gl, scene: root, camera: cam } = get();
    parts.paintPrint(fonts);
    const warm = new THREE.Scene();
    const geo = (parts.keyMeshes[0] as THREE.Mesh).geometry;
    for (const mat of parts.warm) warm.add(new THREE.Mesh(geo, mat));
    let live = true;
    Promise.all([gl.compileAsync(root, cam), gl.compileAsync(warm, cam, root), sendTextures(gl, [parts.textures.print])])
      .catch(() => undefined)
      .then(() => {
        if (live) setShown(true);
        invalidate();
      });
    return () => {
      live = false;
    };
  }, [get, parts, fonts, invalidate]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    els.current = {
      chips: [...(el.closest(".sty")?.querySelectorAll<HTMLElement>("[data-chip]") ?? [])],
      callout: el.querySelector<HTMLElement>("[data-callout]"),
      readout: el.querySelector<HTMLElement>("[data-readout]"),
    };
  }, [stage]);

  // The reader's presses: the pointer on a key, or the keyboard while the calculator is on screen.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const keyAt = (e: PointerEvent): KeyId | null => {
      const { camera: cam, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObjects(parts.keyMeshes, false)[0];
      return hit ? (parts.idOf.get(hit.object) ?? null) : null;
    };
    const pressKey = (id: KeyId, holdMs = 150) => {
      const s = sim.current;
      const now = performance.now();
      s.held.set(id, now + holdMs);
      const cur = s.live ?? (s.scriptK > 0 ? STATES[s.scriptK - 1] : START);
      // A note for the finance keys, by the label the press used (2ND then FV is CLR TVM).
      const def = LEGEND.get(id);
      const used = cur.second && def?.second ? def.second : (def?.legend ?? "");
      const note = cur.on || id === "onoff" ? CALLOUTS[used] : undefined;
      s.note = note ? { text: `${used}: ${note}`, key: id, until: now + 1600 } : null;
      if (note) setTimeout(invalidate, 1650);
      s.live = press(cur, id);
      const text = describe(display(s.live));
      if (els.current.readout && text !== s.readout) {
        s.readout = text;
        writeText(els.current.readout, text);
      }
      invalidate();
    };
    let down: { id: KeyId; x: number; y: number; touch: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      // The step buttons over the canvas keep their clicks (events reach the stage: the canvas lets them through).
      if (e.button !== 0 || (e.target as Element).closest("button, a, input")) return;
      const id = keyAt(e);
      if (!id) return;
      if (e.pointerType === "mouse") {
        pressKey(id);
        el.focus({ preventScroll: true });
      } else down = { id, x: e.clientX, y: e.clientY, touch: true };
    };
    // Touch and pen press on release, so a scroll that starts on a key does not press it.
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const id = keyAt(e);
      if (moved < 10 && id === down.id) pressKey(id, 180);
      down = null;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      setCursor(get().gl.domElement, keyAt(e) ? "pointer" : "");
    };
    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || a instanceof HTMLSelectElement || (a as HTMLElement | null)?.isContentEditable;
    };
    const onScreen = () => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing() || !onScreen()) return;
      const focused = document.activeElement === el;
      // Characters first (Shift+8 is *, not 8), then the number pad by position.
      let id: KeyId | null = /^[0-9]$/.test(e.key) ? (e.key as KeyId) : focused || !FOCUS_ONLY.has(e.key) ? (KEY_CHARS[e.key] ?? null) : null;
      if (!id && e.code.startsWith("Numpad")) id = KEY_CODES[e.code] ?? null;
      if (!id && (e.key === "Enter" || e.code === "NumpadEnter")) {
        // Enter: links and buttons keep it; otherwise ENTER in a worksheet, = in standard mode.
        const a = document.activeElement;
        if (a && a !== document.body && a !== el) return;
        const cur = sim.current.live ?? (sim.current.scriptK > 0 ? STATES[sim.current.scriptK - 1] : START);
        id = cur.mode.kind === "std" ? "eq" : "enter";
      }
      if (!id && e.key === "Backspace") id = "bksp";
      if (!id && focused && (e.key === "Escape" || e.key === "Delete")) id = "clr";
      // Arrows scroll the page unless the calculator has focus.
      if (!id && focused && (e.key === "ArrowDown" || e.key === "ArrowUp")) id = e.key === "ArrowDown" ? "down" : "up";
      if (!id) return;
      if (focused || e.key === "Enter" || e.key === "Backspace") e.preventDefault();
      // With the calculator focused, "/" divides here and does not also open the site's search.
      if (focused && FOCUS_ONLY.has(e.key)) e.stopPropagation();
      pressKey(id, e.repeat ? 90 : 150);
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointermove", onMove);
    // Capture: ahead of the page's own shortcuts.
    addEventListener("keydown", onKey, { capture: true });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointermove", onMove);
      removeEventListener("keydown", onKey, { capture: true });
    };
  }, [stage, get, parts, invalidate]);

  // Where a key's note points: the key's far edge, or its near edge for the row under the display (a note above
  // those would cover the LCD).
  const keyTop = useMemo(() => {
    const out = new Map<KeyId, { at: THREE.Vector3; below: boolean }>();
    for (const k of layout.keys) {
      const b = keyBox(k);
      const below = b.y > NOTE_BELOW_Y;
      // In the calculator's own frame: the group turns it onto the desk.
      out.set(k.id as KeyId, { at: new THREE.Vector3(b.x, BODY.face + BODY.keyH + 0.05, -(b.y + (below ? -b.d / 2 : b.d / 2))), below });
    }
    return out;
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = sim.current;
    let moving = clock.advance(dt);
    const t = clock.shown;

    // A little parallax with the pointer.
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.06 : 0;
    const wantPitch = p.active ? -p.y * 0.03 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    if (Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4) moving = true;
    placeCamera(camera, SHOTS, t, orbit.current, look);
    camera.updateMatrixWorld();

    // The script owns the calculator until the reader presses a key; scrolling to another press or step hands it back.
    const k = pressesAt(t);
    const step = Math.min(STEP_COUNT - 1, Math.floor(t));
    if (k !== s.scriptK || step !== s.scriptStep) {
      s.scriptK = k;
      s.scriptStep = step;
      s.live = null;
    }
    const state = s.live ?? (k > 0 ? STATES[k - 1] : START);
    if (parts.paintLcd(fonts, display(state), dark)) moving = true;

    // Keys: the script's presses near t, and the reader's.
    const now = performance.now();
    const depth = new Map<KeyId, number>();
    let i = Math.max(0, pressesAt(t - 0.02) - 1);
    for (; i < PRESSES.length && PRESSES[i].at <= t + 0.01; i++) {
      const pr = PRESSES[i];
      const d = scriptedDepth(pr.at, t);
      if (d > (depth.get(pr.key) ?? 0)) depth.set(pr.key, d);
    }
    for (const [id, until] of s.held) {
      if (now < until) depth.set(id, 1);
      else s.held.delete(id);
    }
    if (s.held.size) moving = true;
    for (const key of parts.keys.values()) {
      const d = depth.get(key.id) ?? 0;
      if (parts.driveKey(key, d, d > 0.3, dt)) moving = true;
    }

    // The copy: the chip being pressed lights, the ones before it are done.
    const stepNow = Math.min(STEP_COUNT - 1, Math.floor(t));
    const last = k > 0 ? PRESSES[k - 1] : null;
    const lastChip = last && last.step === stepNow ? last.chip : -1;
    const onChip = last && last.step === stepNow && t - last.at < 0.05 ? last.chip : -1;
    const sig = `${stepNow}|${lastChip}|${onChip}`;
    if (sig !== s.chipSig) {
      s.chipSig = sig;
      for (const el of els.current.chips) {
        const cs = Number(el.dataset.step);
        const ci = Number(el.dataset.chip);
        writeAttr(el, "data-on", cs === stepNow && ci === onChip);
        writeAttr(el, "data-done", cs < stepNow || (cs === stepNow && ci <= lastChip));
      }
    }

    // Words on the model: what the key just pressed does (the reader's press, else the script's).
    const callout = els.current.callout;
    if (callout) {
      let text = "";
      let at: { at: THREE.Vector3; below: boolean } | undefined;
      let o = 0;
      if (s.note && now < s.note.until) {
        text = s.note.text;
        at = keyTop.get(s.note.key);
        o = Math.min(1, (s.note.until - now) / 250);
      } else if (last && last.step === stepNow && !s.live) {
        const chip = SEQUENCES[last.step][last.chip];
        const note = CALLOUTS[chip.text];
        const age = t - last.at;
        // Fresh, and not over the close-up of the display.
        if (note && age < 0.07 && t - stepNow < 0.8) {
          text = `${chip.text}: ${note}`;
          at = keyTop.get(last.key);
          o = Math.min(1, (0.07 - age) / 0.02);
        }
      }
      if (at && o > 0.01) {
        v.copy(at.at).applyMatrix4(group.current?.matrixWorld ?? IDENTITY).project(camera);
        writeAttr(callout, "data-below", at.below);
        const x = (v.x * 0.5 + 0.5) * size.width;
        const y = (-v.y * 0.5 + 0.5) * size.height;
        const half = noteHalfWidth(callout, text);
        // Inside the stage; the tick still points at the key.
        const cx = Math.min(size.width - half - 8, Math.max(half + 8, x));
        writeStyle(callout, "transform", `translate3d(${cx.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
        writeStyle(callout, "--tick", `${(x - cx).toFixed(1)}px`, "0px");
        writeStyle(callout, "opacity", o.toFixed(2), "0");
      } else writeStyle(callout, "opacity", "0", "0");
    }

    if (shown && !announced.current) {
      announced.current = true;
      // After this frame has drawn the calculator.
      requestAnimationFrame(() => onReady());
    }
    if (moving) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={46} areaH={36} lampRest={() => [look.x, look.z]} />
      <group ref={group} rotation-y={YAW} visible={shown}>
        <primitive object={scene} />
      </group>
    </>
  );
}

useGLTF.preload(MODEL, false, true);

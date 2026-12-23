"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useNarrow, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { hold, placeCamera, type Pose, type Shot } from "@/components/v5/story/camera";
import { span, type StoryClock } from "@/components/v5/story/clock";
import { ABOVE, AROUND, declutter, makeTags, measureTags, retext, type Tag, type TagSpec } from "@/components/v5/story/declutter";
import { REFEREE_STUDY as R, RAW_GAP } from "@/lib/v5/referee";
import { LABELS } from "./labels";
import { CARD, COLUMN, GAP, GAP_COUNTS, JAW, LEDGER, PIN, RULE, SHEET, TOP, axisX } from "./layout";
import type { Fonts } from "./paint";
import { Board, Cards, Ledger, RuleSet, jawLift, jawValues, paintPrints, useKit, useRoles } from "./referee-model";
import { STEP, W, bundleCount, columnCount, gapCount } from "./steps";

/*
 * Units: centimetres on the desk. The felt board is centred on the origin (its pitch at 1:250), the ledger of match
 * sheets stands to its left, the steel rule lies in front. Wide shots fit the stage's width; close-ups do not.
 */

type V3 = readonly [number, number, number];

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the desk (degrees) and its distance (cm). */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit?: number): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

/*
 * Each step's camera moves in during its first fifth and holds (drifting) to its end, so a step's finished state, the
 * one reduced motion shows, is always its own shot.
 */
const ARRIVE = 0.2;
const LEAVE = 1;

const SHOTS: readonly Shot[] = [
  // The question: the whole board, one card set down in each half.
  ...hold(STEP.question, aim([0, 0.5, 3], -17, 38, 118, 1.04), aim([0, 0.5, 3], -11, 36, 114, 1.04), 0, LEAVE),
  // The season: the ledger fills, request by request.
  ...hold(STEP.season, aim([-31, 2, -2.5], -30, 32, 66, 0.9), aim([-31, 2, -2.5], -23, 30, 64, 0.9), ARRIVE, LEAVE),
  // The raw gap: nearly square on and low, so both columns stand at the same depth and their heights compare fairly.
  ...hold(STEP.raw, aim([0, 7.6, 0.4], -8, 16, 106, 1.0), aim([0, 7.6, 0.4], -3, 18, 104, 1.0), ARRIVE, LEAVE),
  // Held equal: the gap's stack on the centre spot, between the columns.
  ...hold(STEP.held, aim([0, 5.5, 0.6], -10, 27, 78, 1.06), aim([0, 5.5, 0.6], -5, 29, 76, 1.06), ARRIVE, LEAVE),
  // The interval: on the pin, then back to the whole rule as the bracket opens across zero.
  ...hold(STEP.interval, aim([-2, 0, 26.4], -6, 56, 46, 0.8), aim([0.8, 0, 26.2], 0, 58, 72, 1.0), ARRIVE, LEAVE),
  // The answer: everything, from the ledger to the rule.
  ...hold(STEP.answer, aim([-7, 3, 5], -16, 50, 140, 1.05), aim([-7, 3, 5], -10, 48, 138, 1.05), ARRIVE, LEAVE),
];

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; fonts: Fonts; onReady: () => void };

export default function RefereeScene({ stage, clock, fonts, onReady }: Props) {
  // Ready is reported by the world itself, once its materials are compiled and the model shows.
  return (
    <DeskCanvas stage={stage} className="rf-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} fonts={fonts} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- compiling before showing */

function unhide(root: THREE.Object3D) {
  const shown: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!o.visible) {
      o.visible = true;
      shown.push(o);
    }
  });
  return shown;
}

function rehide(list: readonly THREE.Object3D[]) {
  for (const o of list) o.visible = false;
}

function reveal(o: THREE.Object3D) {
  o.visible = true;
}

function conceal(o: THREE.Object3D) {
  o.visible = false;
}

function materialsOf(root: THREE.Object3D) {
  const out = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) out.add(mat);
  });
  return out;
}

function texturesOf(materials: Iterable<THREE.Material>) {
  const out = new Set<THREE.Texture>();
  for (const mat of materials) {
    for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) out.add(v as THREE.Texture);
  }
  return out;
}

type Programs = Map<string, { isReady(): boolean }>;

/**
 * Whether any program of these materials is still compiling. compileAsync waits for one program per material, but a
 * material drawn both plain and instanced (the sheets' paper) has two, and drawing with an unfinished one stalls.
 */
function compiling(gl: THREE.WebGLRenderer, materials: Iterable<THREE.Material>) {
  for (const m of materials) {
    const programs = (gl.properties.get(m) as { programs?: Programs }).programs;
    if (programs) for (const p of programs.values()) if (!p.isReady()) return true;
  }
  return false;
}

/**
 * DeskLights' shadow catcher: the plane that prints shadows on the mat. Its shader (with the desk's soft-shadow
 * sampling) takes the longest of any here to compile, and the desk canvas compiled its scene before this world (and
 * its lights) existed, so the catcher waits hidden and compiles with the model. compile() covers hidden objects too.
 */
function shadowCatchers(scene: THREE.Scene) {
  const out: THREE.Object3D[] = [];
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as (THREE.Material & { isShadowMaterial?: boolean }) | undefined;
    if (m?.isShadowMaterial) out.push(o);
  });
  return out;
}

/**
 * The contact shadows (in DeskLights) draw the scene into their own target with a depth material set as the scene's
 * override material. Note that material as it passes, so its variant for instanced parts can be compiled ahead too.
 */
function watchOverride(scene: THREE.Scene, seen: { material: THREE.Material | null }) {
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    const m = scene.overrideMaterial;
    if (m && (m as THREE.MeshDepthMaterial).isMeshDepthMaterial) seen.material = m;
    before.apply(this, args);
  };
  return () => {
    scene.onBeforeRender = before;
  };
}

/**
 * Stand-ins for the depth passes. The shadow map draws each caster with its own depth material (turned to the back
 * side, and carrying the caster's map); the contact shadows draw everything with theirs. Each pass needs a program for
 * plain and for instanced parts, which the first shadowed frame would otherwise compile on the main thread.
 */
function depthStandIns(geometry: THREE.BufferGeometry, map: THREE.Texture | null, contact: THREE.Material | null) {
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const shadow = (withMap: boolean) => {
    const m = new THREE.MeshDepthMaterial({ side: THREE.BackSide, map: withMap ? map : null });
    materials.push(m);
    return m;
  };
  group.add(new THREE.Mesh(geometry, shadow(false)), new THREE.InstancedMesh(geometry, shadow(false), 1));
  if (map) group.add(new THREE.Mesh(geometry, shadow(true)), new THREE.InstancedMesh(geometry, shadow(true), 1));
  if (contact) group.add(new THREE.InstancedMesh(geometry, contact, 1));
  return { group, materials };
}

/**
 * The desk canvas compiles its scene once, when it mounts, but this world mounts later (it waits for the kit). So
 * the model stays hidden while its own materials (and the depth passes' variants for them) compile off the main
 * thread and its prints go up to the GPU one per task; otherwise each part would compile its shaders the first time
 * it appears, a long stall mid-scroll. Returns the stand-ins' materials, to be disposed with the scene (disposing
 * them now would drop the programs just compiled).
 */
async function prepare(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  root: THREE.Object3D,
  sample: { geometry: THREE.BufferGeometry | undefined; map: THREE.Texture | null },
  contact: THREE.Material | null,
  catchers: readonly THREE.Object3D[],
) {
  const shown = unhide(root);
  const pending = [gl.compileAsync(scene, camera)];
  rehide(shown);
  let standIns: THREE.Material[] = [];
  if (sample.geometry) {
    const stand = depthStandIns(sample.geometry, sample.map, contact);
    standIns = stand.materials;
    // Depth passes draw into render targets (no tone mapping, linear output): compile with one bound, and with the
    // scene's lights, as the passes have them.
    const target = new THREE.WebGLRenderTarget(1, 1);
    const was = gl.getRenderTarget();
    gl.setRenderTarget(target);
    pending.push(gl.compileAsync(stand.group, camera, scene));
    gl.setRenderTarget(was);
    target.dispose();
  }
  const materials = materialsOf(root);
  for (const t of texturesOf(materials)) {
    // Detail tiles still loading have no image yet; they upload when they arrive.
    if (!t.image || t.version === 0) continue;
    await yieldToMain();
    gl.initTexture(t);
  }
  await Promise.all(pending);
  const all = [...materials, ...standIns, ...(contact ? [contact] : []), ...catchers.flatMap((c) => [...materialsOf(c)])];
  for (let waited = 0; waited < 4000 && compiling(gl, all); waited += 16) await new Promise((r) => setTimeout(r, 16));
  return standIns;
}

/* ---------------------------------------------------------------- words on the model */

const stackTop = (n: number) => TOP + n * CARD.t;
const ledgerTop = (t: number) => (t >= W.leaf.to ? SHEET.t : 0) + bundleCount(t) * SHEET.t * SHEET.per;

/** Where a label stands at story time t (world cm). False: it has no place yet. */
function anchor(id: string, t: number, out: THREE.Vector3): boolean {
  switch (id) {
    // The names stand behind the single cards (clear of them), then on top of the finished columns.
    case "away":
      out.set(COLUMN.away.x, TOP + 0.3, COLUMN.away.z - CARD.d / 2 - 0.4);
      return true;
    case "home":
      out.set(COLUMN.home.x, TOP + 0.3, COLUMN.home.z - CARD.d / 2 - 0.4);
      return true;
    case "awayN":
      out.set(COLUMN.away.x, stackTop(Math.max(1, columnCount("away", t))) + 0.5, COLUMN.away.z - CARD.d / 2);
      return true;
    case "homeN":
      out.set(COLUMN.home.x, stackTop(Math.max(1, columnCount("home", t))) + 0.5, COLUMN.home.z - CARD.d / 2);
      return true;
    case "matches":
      out.set(LEDGER.x, ledgerTop(t) + 0.5, LEDGER.z - SHEET.d / 2);
      return true;
    // On the wide shot the ledger is near the stage's edge: its label leans in toward the board.
    case "season":
      out.set(LEDGER.x + SHEET.w / 2 - 1, ledgerTop(t) + 0.5, LEDGER.z - SHEET.d / 2);
      return true;
    case "requests":
      out.set(LEDGER.x, 0, LEDGER.z + SHEET.d / 2 + 0.6);
      return true;
    case "gap":
      out.set(GAP.x, stackTop(Math.max(1, gapCount(t))) + 0.4, GAP.z - CARD.d / 2);
      return true;
    case "held":
      out.set(GAP.x, TOP, GAP.z + CARD.d / 2 + 0.6);
      return true;
    // Zero is named behind the rule (over the bracket's bar); the estimate in front of it, under the pin.
    case "zero":
    case "crosses":
      out.set(axisX(0), 0.6, RULE.z - RULE.w / 2 - 0.9);
      return true;
    case "est":
      out.set(PIN.x, 0, PIN.z + 0.5);
      return true;
    // The interval's ends, in front of the jaws, in a row with the estimate.
    case "lo": {
      const { lo } = jawValues(t);
      out.set(axisX(lo) - JAW.x / 2, jawLift(t), RULE.z + JAW.y / 2 + 0.3);
      return true;
    }
    case "hi": {
      const { hi } = jawValues(t);
      out.set(axisX(hi) + JAW.x / 2, jawLift(t), RULE.z + JAW.y / 2 + 0.3);
      return true;
    }
    default:
      return false;
  }
}

const perMatch = (cards: number) => `${(cards / 100).toFixed(2)} per match`;
const cardsText = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

/**
 * A label's live value. Stacks still building count their pieces; a per-match figure shows only when the stack it
 * stands for is complete (223 cards is 2.23 per match), so nothing in between reads as a result.
 */
function value(id: string, t: number): string | null {
  switch (id) {
    case "matches":
      return `${bundleCount(t) * SHEET.per} of ${R.matches}`;
    case "requests":
      return `${(t >= W.leaf.to ? 1 : 0) + bundleCount(t)} of ${R.requests}`;
    case "awayN":
    case "homeN": {
      const which = id === "awayN" ? "away" : "home";
      const n = columnCount(which, t);
      return n === COLUMN[which].count ? perMatch(n) : cardsText(n);
    }
    case "gap": {
      const n = gapCount(t);
      const [raw, fouls, all] = GAP_COUNTS;
      const settled = (n === raw && t < W.gapFouls.from) || (n === fouls && t >= W.gapFouls.to) || (n === all && t >= W.gapRest.to);
      if (!settled) return cardsText(n);
      return n === raw ? perMatch(Math.round(RAW_GAP * 100)) : perMatch(n);
    }
    case "held":
      return t < W.gapFouls.from ? "nothing" : t < W.gapRest.from ? "fouls" : "fouls, possession, halftime score";
    default:
      return null;
  }
}

type LabelEl = { v: HTMLElement | null; def: (typeof LABELS)[number]; tag: Tag };

/** The counts keep their places; the sides' names, the pins and the parts make room. */
function specOf(kind: (typeof LABELS)[number]["kind"]): TagSpec {
  switch (kind) {
    case "count":
      return { rank: 3, places: AROUND };
    case "side":
    case "pin":
      return { rank: 2, places: ABOVE };
    default:
      return { rank: 1, places: AROUND };
  }
}

/** Each label's anchor and window this frame, and its running value; declutter places them. True while one settles. */
function placeLabels(els: readonly LabelEl[], tags: readonly Tag[], t: number, camera: THREE.Camera, w: number, h: number, v: THREE.Vector3) {
  for (const { v: val, def, tag } of els) {
    const o = Math.min(span(t, def.from - 0.05, def.from + 0.12), 1 - span(t, def.until - 0.12, def.until - 0.02));
    if (o <= 0.01 || !anchor(def.id, t, v)) {
      tag.o = 0;
      continue;
    }
    v.project(camera);
    tag.x = (v.x * 0.5 + 0.5) * w;
    tag.y = (-v.y * 0.5 + 0.5) * h;
    tag.o = v.z < 1 ? o : 0;
    if (val) {
      const text = value(def.id, t);
      if (text !== null) retext(tag, text, val);
    }
  }
  return declutter(tags, w, h);
}

/* ---------------------------------------------------------------- the world */

function World({
  stage,
  clock,
  fonts,
  onReady,
}: {
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  fonts: Fonts;
  onReady: () => void;
}) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const kit = useKit();
  const roles = useRoles();
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const els = useRef<LabelEl[]>([]);
  const tags = useRef<Tag[]>([]);
  const root = useRef<THREE.Group>(null);

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  // A layout effect: it hides what it has not compiled before the canvas can draw a frame.
  useLayoutEffect(() => {
    const g = root.current;
    if (!g) return;
    const { gl, scene, camera: cam } = get();
    let live = true;
    const alive = () => live;
    const seen = { material: null as THREE.Material | null };
    const unwatch = watchOverride(scene, seen);
    const catchers = shadowCatchers(scene);
    let standIns: THREE.Material[] = [];
    const done = () => {
      if (!live) return;
      reveal(g);
      for (const c of catchers) reveal(c);
      invalidate();
      // Ready once the frame that shows the model has been drawn.
      requestAnimationFrame(() => requestAnimationFrame(() => live && onReady()));
    };
    // Hidden while its prints are painted (a task each), its materials compile and its textures go up. The canvas
    // draws a frame meanwhile, so the contact shadows' material has been seen by the time the depth passes compile.
    conceal(g);
    rehide(catchers);
    invalidate();
    const sample = { geometry: kit.get("Proto_Card")?.[0]?.geometry, map: roles.RulePrint.map };
    paintPrints(roles, fonts, narrow, alive, yieldToMain)
      .then(async () => {
        if (!live) return;
        unwatch();
        standIns = await prepare(gl, scene, cam, g, sample, seen.material, catchers);
      })
      .then(done, done);
    return () => {
      live = false;
      unwatch();
      for (const c of catchers) reveal(c);
      // A tick later, once the parts that use their programs are gone too.
      const list = standIns;
      window.setTimeout(() => list.forEach((m) => m.dispose()), 0);
    };
  }, [get, invalidate, kit, roles, fonts, narrow, onReady]);
  useEffect(() => {
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __referee?: unknown }).__referee = get();
  }, [get]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 0.5;
    cam.far = 2000;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const found = [...el.querySelectorAll<HTMLElement>("[data-label]")].flatMap((node) => {
      const def = LABELS.find((l) => l.id === node.dataset.label);
      return def ? [{ node, def }] : [];
    });
    tags.current = makeTags(
      found.map((f) => f.node),
      (node) => specOf(LABELS.find((l) => l.id === node.dataset.label)!.kind),
    );
    els.current = found.map(({ node, def }) => ({ v: node.querySelector<HTMLElement>("[data-v]"), def, tag: tags.current.find((t) => t.el === node)! }));
  }, [stage]);
  useEffect(() => measureTags(tags.current), [size.width]);

  // Priority -1: this runs first in each frame, so every part of the model reads the story time it advances in the
  // same frame (otherwise a jump, as reduced motion makes, would leave the parts one frame behind, for good).
  useFrame((_, dt) => {
    const moving = clock.advance(Math.min(dt, 0.05));
    const t = clock.shown;

    // A little parallax with the pointer: the model turns toward it.
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.07 : 0;
    const wantPitch = p.active ? -p.y * 0.035 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    placeCamera(camera, SHOTS, t, orbit.current, look);
    camera.updateMatrixWorld();

    const sliding = placeLabels(els.current, tags.current, t, camera, size.width, size.height, v);
    if (moving || turning || sliding) invalidate();
  }, -1);

  return (
    <>
      {/* By night the lamp rests on whatever the story is looking at. */}
      <DeskLights dark={dark} pointer={pointer} areaW={96} areaH={64} lampRest={() => [look.x, look.z]} />
      {/* Hidden until its materials are compiled (see prepare). */}
      <group ref={root} visible={false}>
        <Board kit={kit} roles={roles} />
        <Cards kit={kit} roles={roles} clock={clock} />
        <Ledger kit={kit} roles={roles} clock={clock} />
        <RuleSet kit={kit} roles={roles} clock={clock} />
      </group>
    </>
  );
}

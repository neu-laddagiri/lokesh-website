"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useNarrow, useReducedMotion, writeStyle, yieldToMain } from "@/components/v4/desk/kit/hooks";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { hold, placeCamera, type Shot } from "@/components/v5/story/camera";
import { span, type StoryClock } from "@/components/v5/story/clock";
import { ABOVE, AROUND, LEFT, RIGHT, declutter, makeTags, measureTag, measureTags, type Tag, type TagSpec } from "@/components/v5/story/declutter";
import { dateText } from "@/lib/v5/shms";
import { Board, WarmUp } from "./board";
import { useRoles, useShmsKit } from "./kit";
import { LABELS, riskDrop } from "./labels";
import { BARS, BOARD, PHASES, RISK_PINS, TOTAL_DAYS, dateOf, onBoard, xAt } from "./layout";
import { Plan } from "./plan";
import { BUILD, STEP, playhead } from "./steps";

/*
 * Units: desk centimetres. The plan model (50 x 27 cm) sits behind the schedule board (54 x 18.8 cm), both centred on
 * x = 0; the board's timeline runs left to right, June 2026 to February 2027, and its risk card sits at the right end.
 * Shots are framed for the desktop stage (about square); `fit: 1` stands the camera back on a narrower one (phones).
 */

/** A camera `dist` cm from `look`, turned `yaw` degrees right of straight-on and raised `el` degrees. */
function orbitPose(look: readonly [number, number, number], dist: number, yaw: number, el: number, fit = 1) {
  const y = THREE.MathUtils.degToRad(yaw);
  const e = THREE.MathUtils.degToRad(el);
  return {
    pos: [look[0] + dist * Math.sin(y) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(y) * Math.cos(e)] as const,
    look,
    fit,
  };
}

/** The desktop stage (about square): the whole board fits across it. */
const SHOTS_WIDE: readonly Shot[] = [
  // The case: the plan model, held, then its title block.
  { at: 0, ...orbitPose([2, 1, -15], 100, -10, 54) },
  { at: 0.42, ...orbitPose([2, 1, -15], 98, -6, 55) },
  { at: 0.88, ...orbitPose([14, 1, -9], 52, 8, 50, 0) },
  // The schedule builds on the board (the plan behind it).
  ...hold(STEP.schedule, orbitPose([3, 1, 5], 116, -6, 58), orbitPose([3, 1, 5], 116, 3, 60)),
  // The critical path, along the staircase of tasks.
  ...hold(STEP.critical, orbitPose([-5, 1, 9.5], 80, -14, 55), orbitPose([5, 1, 9.5], 80, 8, 55)),
  // The risk card, low and left of the frame: the register takes the top right.
  ...hold(STEP.risks, orbitPose([25.5, 1, 4.5], 50, 16, 56, 0), orbitPose([25, 1, 4.5], 50, 6, 58, 0)),
  // The playhead through initiation and planning (it runs from x -25.2 to -15.0).
  ...hold(STEP.planning, orbitPose([-20, 1, 5.5], 56, -14, 56, 0), orbitPose([-11, 1, 6], 56, -6, 56, 0), 0.12, 0.86),
  // The devices go in: the board and the wards together.
  ...hold(STEP.wards, orbitPose([1, 1, -8], 106, -8, 58), orbitPose([3, 1, -8], 106, 4, 58)),
  // Testing, training and go-live: the wards switch on.
  ...hold(STEP.golive, orbitPose([5, 1, -6], 106, 10, 57), orbitPose([3, 1, -11], 98, 0, 62), 0.12, 0.8),
  // The finish: the whole model.
  ...hold(STEP.close, orbitPose([3, 1, -7], 132, -6, 60), orbitPose([3, 1, -7], 132, 4, 61), 0.16, 0.95),
];

/**
 * Phones (a stage about 0.85 wide for 1 tall): the board is too long to read whole, so the camera pans along it as
 * it builds, and the ward steps look at the plan.
 */
const SHOTS_NARROW: readonly Shot[] = [
  { at: 0, ...orbitPose([0, 1, -15], 136, -8, 60, 0.85) },
  { at: 0.42, ...orbitPose([0, 1, -15], 134, -4, 61, 0.85) },
  { at: 0.88, ...orbitPose([16, 1, -8.5], 42, 8, 52, 0) },
  ...hold(STEP.schedule, orbitPose([-13, 1, 5.5], 72, -10, 58, 0.85), orbitPose([9, 1, 6], 80, 6, 58, 0.85)),
  ...hold(STEP.critical, orbitPose([-13, 1, 8.5], 68, -12, 55, 0.85), orbitPose([8, 1, 11], 68, 8, 55, 0.85)),
  ...hold(STEP.risks, orbitPose([21, 1, 9.4], 46, 10, 58, 0), orbitPose([21, 1, 9.4], 46, 2, 60, 0)),
  ...hold(STEP.planning, orbitPose([-20, 1, 6], 52, -12, 57, 0), orbitPose([-12, 1, 6.5], 52, -4, 57, 0), 0.12, 0.86),
  ...hold(STEP.wards, orbitPose([-1, 1, -12], 112, -4, 62, 0.85), orbitPose([1, 1, -12], 112, 3, 62, 0.85)),
  ...hold(STEP.golive, orbitPose([1, 1, -12], 112, 4, 62, 0.85), orbitPose([0, 1, -13], 108, 0, 64, 0.85), 0.12, 0.8),
  ...hold(STEP.close, orbitPose([2, 1, -6], 150, -4, 64, 0.85), orbitPose([2, 1, -6], 150, 3, 65, 0.85), 0.16, 0.95),
];

/** The day sun, in front of the model and to its left, high: walls facing the reader are lit, shadows fall short. */
const SUN = [-34, 52] as const;

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; fonts: DeskFonts; onReady: () => void };

export default function ShmsScene({ stage, clock, fonts, onReady }: Props) {
  return (
    <DeskCanvas stage={stage} className="sh-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} fonts={fonts} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- DOM writes (kept out of the hooks) */

type LabelEl = { el: HTMLElement; text: HTMLElement | null; sub: HTMLElement | null; note: HTMLElement | null; i: number; tag: Tag | null };

type Els = {
  labels: LabelEl[];
  /** The labels kept on the stage and off each other (all but the playhead's readout, which keeps itself on the stage). */
  tags: Tag[];
  rows: HTMLElement[];
};

function writeText(el: HTMLElement | null, text: string) {
  if (!el || el.textContent === text) return false;
  el.textContent = text;
  return true;
}

function writeAttr(el: HTMLElement, name: string, on: boolean) {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

const HEAD = LABELS.findIndex((l) => l.id === "head");

/** The readout rides the top slider. */
function followPlayhead(anchors: THREE.Vector3[], day: number) {
  anchors[HEAD]?.set(...onBoard(xAt(day), BOARD.railY + 0.75, BOARD.rails[0]));
}

/**
 * The playhead's readout: the working day under it (the last one it has covered), its phase, which of the 195 it is,
 * and, for a few days after one, the milestone it has just passed. At the very end: the finish date.
 */
function readout(day: number) {
  const last = PHASES[PHASES.length - 1];
  if (day >= TOTAL_DAYS - 1e-3) return { text: dateText(last.end, "medium"), sub: `${TOTAL_DAYS} working days`, note: last.milestone };
  const i = Math.min(TOTAL_DAYS - 1, Math.max(0, Math.ceil(day - 1e-6) - 1));
  const phase = PHASES.find((p) => i >= p.s && i < p.e) ?? last;
  const passed = PHASES.find((p) => day >= p.e - 1e-3 && day < p.e + 5);
  return {
    text: dateText(dateOf(i), "medium"),
    sub: `${phase.name}, working day ${i + 1} of ${TOTAL_DAYS}`,
    note: passed ? passed.milestone : "",
  };
}

const built = (t: number, w: readonly [number, number], n: number) => Math.round(n * span(t, w[0], w[1]));

/** The counts and the wards being fitted keep their places; the phases' slips and the risks' tags make room. */
function specOf(def: (typeof LABELS)[number] | undefined): TagSpec {
  const beside = def?.side === "right" ? RIGHT : def?.side === "left" ? LEFT : null;
  switch (def?.kind) {
    case "count":
    case "crit":
      return { rank: 4, gap: beside ? 8 : 6, places: beside ?? AROUND };
    case "phase":
      return { rank: 2, gap: 8, places: beside ?? AROUND };
    case "risk":
    case "high":
      return { rank: 1, gap: 2, places: ABOVE };
    default:
      return { rank: 3, gap: beside ? 8 : 6, places: beside ?? AROUND };
  }
}

function withTags(labels: LabelEl[], tags: readonly Tag[]) {
  for (const l of labels) l.tag = tags.find((t) => t.el === l.el) ?? null;
  return labels;
}

/**
 * Each label's anchor on the stage this frame and how much it shows, and the words that change as the story runs. The
 * playhead's readout is placed here: it hangs right of the playhead near the left edge and left of it near the right
 * edge, so it never leaves the stage. The rest are placed by declutter.
 */
function aimLabels(list: readonly LabelEl[], t: number, day: number, camera: THREE.Camera, anchors: readonly THREE.Vector3[], w: number, h: number, v: THREE.Vector3) {
  for (const { el, text, sub, note, i, tag } of list) {
    const def = LABELS[i];
    if (!def) continue;
    const o = Math.min(span(t, def.from - 0.03, def.from + 0.08), 1 - span(t, def.until - 0.1, def.until - 0.02));
    v.copy(anchors[i]).project(camera);
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    const shows = o > 0.01 && v.z < 1 ? o : 0;
    if (tag) {
      tag.x = x;
      tag.y = y;
      tag.o = shows;
    } else {
      writeStyle(el, "opacity", shows ? shows.toFixed(2) : "0", "0");
      writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    }
    if (o <= 0) continue;
    let changed = false;
    if (def.kind === "head") {
      writeStyle(el, "--hang", `${(-100 * Math.min(1, Math.max(0, (x - 40) / Math.max(1, w - 80)))).toFixed(1)}%`);
      const r = readout(day);
      writeText(text, r.text);
      writeText(sub, r.sub);
      writeText(note, r.note);
    } else if (def.id === "ticks") changed = writeText(text, `${built(t, BUILD.ticks, TOTAL_DAYS)} of ${TOTAL_DAYS} working days`);
    else if (def.id === "tasks") changed = writeText(text, `${built(t, BUILD.blocks, BARS.length)} of ${BARS.length} work tasks`);
    if (changed && tag) measureTag(tag);
  }
}

function reveal(g: THREE.Object3D) {
  g.visible = true;
}

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k <= 0 ? resolve() : requestAnimationFrame(() => step(k - 1)));
    step(n);
  });

/**
 * The kit's compile gate runs before this scene's models have loaded, so the model would otherwise compile its
 * shaders on the main thread as each part first appears, mid-scroll. Instead: once the model has mounted, compile all
 * of it off the main thread (hidden parts included), send its printed textures to the GPU one per task, then show it.
 */
function useWarmUp(root: RefObject<THREE.Group | null>, onReady: () => void) {
  const get = useThree((s) => s.get);
  // The latest callback, without restarting the warm-up when the page passes a new one.
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });
  useEffect(() => {
    const g = root.current;
    if (!g) return;
    const { gl, scene, camera } = get();
    const textures = new Set<THREE.Texture>();
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of m ? (Array.isArray(m) ? m : [m]) : []) {
        for (const value of Object.values(mat)) if ((value as THREE.Texture | null)?.isTexture) textures.add(value as THREE.Texture);
      }
    });
    let live = true;
    (async () => {
      try {
        await gl.compileAsync(g, camera, scene);
      } catch {
        // A failed compile shows up on first draw instead; nothing to do here.
      }
      for (const t of textures) {
        if (!live) return;
        await yieldToMain();
        if (t.image) gl.initTexture(t);
      }
      // The depth shaders, one kind per frame (see WarmUp), then the model.
      for (const name of ["shms-warm-0", "shms-warm-1", "shms-warm-2"]) {
        const o = scene.getObjectByName(name);
        if (!live) return;
        if (!o) continue;
        reveal(o);
        get().invalidate();
        await frames(2);
      }
      if (!live) return;
      reveal(g);
      get().invalidate();
      requestAnimationFrame(() => requestAnimationFrame(() => live && ready.current()));
    })();
    return () => {
      live = false;
    };
  }, [get, root]);
}

function World({ stage, clock, fonts, onReady }: Props) {
  const root = useRef<THREE.Group>(null);
  useWarmUp(root, onReady);
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const reduced = useReducedMotion();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const kit = useShmsKit();
  const roles = useRoles();
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const anchors = useMemo(() => LABELS.map((l) => new THREE.Vector3(...l.at)), []);
  const els = useRef<Els>({ labels: [], tags: [], rows: [] });

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => {
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __shms?: unknown }).__shms = get();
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
    const labels = [...el.querySelectorAll<HTMLElement>("[data-label]")].map(
      (node): LabelEl => ({
        el: node,
        text: node.querySelector<HTMLElement>(".sh-label__text"),
        sub: node.querySelector<HTMLElement>(".sh-label__sub"),
        note: node.querySelector<HTMLElement>(".sh-label__note"),
        i: LABELS.findIndex((l) => l.id === node.dataset.label),
        tag: null,
      }),
    );
    const kept = labels.filter((l) => LABELS[l.i]?.kind !== "head");
    const tags = makeTags(
      kept.map((l) => l.el),
      (node) => specOf(LABELS.find((l) => l.id === node.dataset.label)),
    );
    els.current = { labels: withTags(labels, tags), tags, rows: [...el.querySelectorAll<HTMLElement>("[data-risk-row]")] };
  }, [stage]);
  useEffect(() => measureTags(els.current.tags), [size.width]);

  // The clock moves first (priority -1), so every part reads the same story time in the same frame. A jump (reduced
  // motion, a far step button) would otherwise leave the parts one frame behind with no frame after to catch up.
  const moving = useRef(false);
  useFrame((_, dt) => {
    moving.current = clock.advance(Math.min(dt, 0.05));
  }, -1);

  useFrame(() => {
    const t = clock.shown;

    // A little parallax with the pointer: the model turns toward it.
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.06 : 0;
    const wantPitch = p.active ? -p.y * 0.03 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    // Reduced motion shows each step finished: the camera stays on that step's own shot, not partway to the next.
    placeCamera(camera, narrow ? SHOTS_NARROW : SHOTS_WIDE, reduced ? Math.floor(t) + 0.86 : t, orbit.current, look);
    camera.updateMatrixWorld();

    const day = playhead(t);
    followPlayhead(anchors, day);

    // Words on the model, kept on the stage and off each other.
    aimLabels(els.current.labels, t, day, camera, anchors, size.width, size.height, v);
    const sliding = declutter(els.current.tags, size.width, size.height);

    // The register beside the risk card: a row lights as its pin lands; the newest is marked.
    let newest = -1;
    RISK_PINS.forEach((r, i) => {
      if (t >= riskDrop(r.order) + 0.05) newest = i;
    });
    els.current.rows.forEach((row, i) => {
      writeAttr(row, "data-on", i <= newest);
      writeAttr(row, "data-now", i === newest);
    });

    if (moving.current || turning || sliding) invalidate();
  });

  return (
    <>
      {/* By night the lamp rests on whatever the story is looking at. */}
      <DeskLights dark={dark} pointer={pointer} areaW={62} areaH={56} lampRest={() => [look.x, look.z]} sun={SUN} />
      <WarmUp />
      <group ref={root} visible={false}>
        <Plan clock={clock} kit={kit} roles={roles} fonts={fonts} dark={dark} narrow={narrow} />
        <Board clock={clock} kit={kit} roles={roles} fonts={fonts} narrow={narrow} />
      </group>
    </>
  );
}

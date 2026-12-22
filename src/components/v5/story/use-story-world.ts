import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { writeStyle } from "@/components/v4/desk/kit/hooks";
import { usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { placeCamera, type Shot } from "./camera";
import { span, type StoryClock } from "./clock";
import type { ModelLabel } from "./model-stage";

type V3 = readonly [number, number, number];

/**
 * The frame loop every story scene shares: eases the story clock, places the camera on its shots with a little
 * pointer parallax, and pins each label (HTML over the canvas) to its anchor, fading it in and out with its window.
 * `text` may rewrite a label's words each frame (a running count); return null to leave them.
 * Returns the pointer (for the lights) and the point the camera looks at (where the night lamp rests).
 */
export function useStoryWorld({
  stage,
  clock,
  shots,
  labels,
  anchors,
  text,
  near = 1,
  far = 900,
  name,
  warm = [],
}: {
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  shots: readonly Shot[];
  labels: readonly ModelLabel[];
  anchors: ReadonlyMap<string, V3>;
  text?: (id: string, t: number) => string | null;
  near?: number;
  far?: number;
  /** Dev only: exposes the R3F state as window.__<name> for test scripts. */
  name?: string;
  /** Values that bring late parts into the scene (fonts, a second model): the scene warms up again when they change. */
  warm?: readonly unknown[];
}) {
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const els = useRef<HTMLElement[]>([]);
  const halves = useRef(new Map<HTMLElement, number>());
  const moving = useRef(false);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const warmKey = warm.map((w) => (w ? 1 : 0)).join("");

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => {
    if (name && process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>)[`__${name}`] = get();
  }, [get, name]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = near;
    cam.far = far;
    cam.updateProjectionMatrix();
  }, [get, near, far]);
  useEffect(() => {
    els.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-label]") ?? [])];
  }, [stage]);
  useEffect(() => {
    for (const el of els.current) halves.current.set(el, el.offsetWidth / 2);
  }, [size.width]);
  // Compile everything now that the world (and any late part) is here, so nothing compiles mid-scroll.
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
  }, [gl, scene, camera, invalidate, warmKey]);

  // The clock moves first, so every part reads this frame's story time (not last frame's: after a jump, a part that
  // read the old time would stay one step behind, with nothing left to redraw it).
  useFrame((_, dt) => {
    moving.current = clock.advance(Math.min(dt, 0.05));
  }, -1);

  useFrame(() => {
    const t = clock.shown;
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.07 : 0;
    const wantPitch = p.active ? -p.y * 0.035 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    placeCamera(camera, shots, t, orbit.current, look);
    camera.updateMatrixWorld();

    for (const el of els.current) {
      const id = el.dataset.label!;
      const def = labels.find((l) => l.id === id);
      const at = anchors.get(id);
      if (!def || !at) continue;
      const o = Math.min(span(t, def.from - 0.05, def.from + 0.2), 1 - span(t, def.until - 0.25, def.until - 0.05));
      if (o > 0 && text) {
        const words = text(id, t);
        if (words !== null && writeText(el, words)) halves.current.set(el, el.offsetWidth / 2);
      }
      v.set(at[0], at[1], at[2]).project(camera);
      const half = halves.current.get(el) ?? 0;
      const x = Math.min(Math.max((v.x * 0.5 + 0.5) * size.width, half + 6), size.width - half - 6);
      const y = (-v.y * 0.5 + 0.5) * size.height;
      writeStyle(el, "opacity", o > 0.01 && v.z < 1 ? o.toFixed(2) : "0", "0");
      writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    }

    if (moving.current || turning) invalidate();
  });

  return { pointer, look };
}

/** Sets a label's words if they changed; true when they did. */
function writeText(el: HTMLElement, words: string) {
  if (el.textContent === words) return false;
  el.textContent = words;
  return true;
}

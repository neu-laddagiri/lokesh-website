import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { placeCamera, type Shot } from "./camera";
import { span, type StoryClock } from "./clock";
import { ABOVE, AROUND, declutter, makeTags, measureTag, measureTags, type Tag, type TagSpec } from "./declutter";
import type { ModelLabel } from "./model-stage";

type V3 = readonly [number, number, number];

/**
 * The frame loop every story scene shares: eases the story clock, places the camera on its shots with a little
 * pointer parallax, and pins each label (HTML over the canvas) to its anchor, fading it in and out with its window,
 * kept on the stage and off the other labels (declutter).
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
  const tags = useRef<Tag[]>([]);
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
    tags.current = makeTags([...(stage.current?.querySelectorAll<HTMLElement>("[data-label]") ?? [])], specOf);
  }, [stage]);
  useEffect(() => measureTags(tags.current), [size.width]);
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

    aimTags(tags.current, labels, anchors, t, camera, size.width, size.height, v, text);
    const sliding = declutter(tags.current, size.width, size.height);

    if (moving.current || turning || sliding) invalidate();
  });

  return { pointer, look };
}

/** Running counts keep their places; pins and parts make room. */
function specOf(el: HTMLElement): TagSpec {
  switch (el.dataset.kind) {
    case "count":
      return { rank: 3, places: AROUND };
    case "pin":
      return { rank: 2, gap: 8, places: ABOVE };
    default:
      return { rank: 1, places: AROUND };
  }
}

/** Each label's anchor on the stage this frame and how much it shows (in its window), and any words that change. */
function aimTags(
  tags: readonly Tag[],
  labels: readonly ModelLabel[],
  anchors: ReadonlyMap<string, V3>,
  t: number,
  camera: THREE.Camera,
  w: number,
  h: number,
  v: THREE.Vector3,
  text: ((id: string, t: number) => string | null) | undefined,
) {
  for (const tag of tags) {
    const id = tag.el.dataset.label!;
    const def = labels.find((l) => l.id === id);
    const at = anchors.get(id);
    if (!def || !at) {
      tag.o = 0;
      continue;
    }
    const o = Math.min(span(t, def.from - 0.05, def.from + 0.2), 1 - span(t, def.until - 0.25, def.until - 0.05));
    if (o > 0 && text) {
      const words = text(id, t);
      if (words !== null && writeText(tag.el, words)) measureTag(tag);
    }
    v.set(at[0], at[1], at[2]).project(camera);
    tag.x = (v.x * 0.5 + 0.5) * w;
    tag.y = (-v.y * 0.5 + 0.5) * h;
    tag.o = o > 0.01 && v.z < 1 ? o : 0;
  }
}

/** Sets a label's words if they changed; true when they did. */
function writeText(el: HTMLElement, words: string) {
  if (el.textContent === words) return false;
  el.textContent = words;
  return true;
}

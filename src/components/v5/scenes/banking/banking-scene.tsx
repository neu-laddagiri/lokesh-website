"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import { span, type StoryClock } from "@/components/v5/story/clock";
import { AROUND, declutter, makeTags, measureTag, measureTags, type Tag, type TagSpec } from "@/components/v5/story/declutter";
import { BANKING, PER_SLIP, fmt } from "@/lib/v5/banking";
import { buildArchive, inDrawer, lease, poseArchive, warmArchive, type Kit, type Part } from "./archive";
import { BOX_BOT, CAB, COUNTS, FRONT_Z, N, PENALTY_Z, SLIP, TD, WF, filled, runZ } from "./archive-layout";
import { LABELS } from "./labels";
import { paintGrain, paintLabel, paintPenaltyTab, paintPly } from "./print";
import { SHOTS_TALL, SHOTS_WIDE } from "./shots";

export const KIT = "/v5/models/banking-kit.glb";

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; fonts: DeskFonts; onReady: () => void };

export default function BankingScene({ stage, clock, fonts, onReady }: Props) {
  return (
    // The canvas shows once the archive is warm (World says so), not on the canvas's first frame: the kit loads
    // inside Suspense, after the canvas's own compile pass has run on an empty scene.
    <DeskCanvas stage={stage} className="bk-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} fonts={fonts} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- the kit */

/**
 * A copy of a geometry with plain float attributes. The compressed kit stores positions as normalized 16-bit
 * integers; baking its node transform into those would clamp them.
 */
function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const kit = useMemo(() => {
    const out: Kit = new Map();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A multi-material part loads as a group Proto_X with children Proto_X_1, Proto_X_2...
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      const list: Part = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => lease(kit, () => kit.forEach((part) => part.forEach((p) => p.geometry.dispose()))), [kit]);
  return kit;
}

/* ---------------------------------------------------------------- words on the model */

const TOP = BOX_BOT + SLIP.h;
const LABEL_BY_ID = new Map(LABELS.map((l) => [l.id, l]));
const sections = [COUNTS.td.checking, COUNTS.td.card, COUNTS.td.reports];
const midOf = (k: number) => sections.slice(0, k).reduce((s, n) => s + n, 0) + sections[k] / 2;

/** Where a label hangs at story time t; false if it has no anchor. `tall`: the stage looks along the row. */
function anchorOf(id: string, t: number, tall: boolean, out: THREE.Vector3): boolean {
  const n = Number(id.slice(id.lastIndexOf("-") + 1));
  if (id.startsWith("bank-")) {
    // Beside the drawer's front on a tall stage, under it on a wide one.
    if (tall) inDrawer(n, t, 0, 4.6, 0.4, out);
    else inDrawer(n, t, 0, -0.4, 1.2, out);
    return true;
  }
  if (id.startsWith("pct-")) {
    inDrawer(n, t, 0, TOP + 0.6, runZ(COUNTS.checking[n] / 2), out);
    return true;
  }
  if (id.startsWith("prod-")) {
    // Over a drawer each section fills (all but a sliver, for checking or savings on a tall stage, where the first
    // drawer's top is the summary's).
    inDrawer((tall ? [1, 2, 4, 6] : [0, 2, 4, 6])[n], t, 0, TOP + 1.6, runZ(500), out);
    return true;
  }
  switch (id) {
    case "count":
    case "sum":
      // Over the cabinet's top; on a tall stage (where the key sits at the foot), past Wells Fargo's end of the row,
      // which is the top of the screen.
      if (tall) out.set(-66, 6, 24);
      else out.set(0, CAB.h + (id === "sum" ? 2.5 : 3), FRONT_Z - (id === "sum" ? 12 : 8));
      return true;
    case "wf":
      inDrawer(WF, t, 0, TOP + 3.4 + 0.6, runZ(COUNTS.checking[WF] / 2), out);
      return true;
    case "td-checking":
      inDrawer(TD, t, 0, TOP + 0.6, runZ(midOf(0)), out);
      return true;
    case "td-card":
      inDrawer(TD, t, 0, TOP + 0.6, runZ(midOf(1)), out);
      return true;
    case "td-reports":
      inDrawer(TD, t, 0, TOP + 0.6, runZ(midOf(2)), out);
      return true;
    case "penalty":
      // Over the tab; on a tall stage, up the screen from it, clear of the section labels.
      inDrawer(TD, t, tall ? -10 : 3.4, TOP + 2.4, PENALTY_Z + (tall ? 4 : 0), out);
      return true;
  }
  return false;
}

function writeText(el: HTMLElement, text: string) {
  if (el.textContent === text) return false;
  el.textContent = text;
  return true;
}

/** The running count and the figures keep their places; the banks' names and the notes make room. */
function specOf(el: HTMLElement): TagSpec {
  switch (el.dataset.kind) {
    case "count":
      return { rank: 3, places: AROUND };
    case "pct":
    case "sum":
      return { rank: 2, places: AROUND };
    case "bank":
      return { rank: 0 };
    default:
      return { rank: 1, places: AROUND };
  }
}

type Els = { tags: Tag[]; root: HTMLElement | null; layout: string; width: number };

/**
 * Each label's anchor and window this frame (declutter places them). The labels are measured again when the stage's
 * width or layout changes (a tall stage shows their short words).
 */
function aimLabels(els: Els, t: number, tall: boolean, camera: THREE.Camera, w: number, h: number, v: THREE.Vector3) {
  const layout = tall ? "tall" : "wide";
  if (els.root) writeAttr(els.root, "data-layout", layout);
  if (els.layout !== layout || els.width !== w) {
    els.layout = layout;
    els.width = w;
    measureTags(els.tags);
  }
  for (const tag of els.tags) {
    const id = tag.el.dataset.label!;
    const def = LABEL_BY_ID.get(id);
    const from = def && !tall && def.wideFrom !== undefined ? def.wideFrom : (def?.from ?? 0);
    const o = def ? Math.min(span(t, from, from + 0.12), 1 - span(t, def.until - 0.12, def.until)) : 0;
    if (o <= 0.01 || !anchorOf(id, t, tall, v)) {
      tag.o = 0;
      continue;
    }
    v.project(camera);
    tag.x = (v.x * 0.5 + 0.5) * w;
    tag.y = (-v.y * 0.5 + 0.5) * h;
    tag.o = v.z < 1 ? o : 0;
    if (id === "count" && writeText(tag.el, `${fmt(pulled(t))} of ${fmt(BANKING.total)} complaints`)) measureTag(tag);
  }
}

function writeAttr(el: HTMLElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** The pull's running count: complaints in so far, five to a slip. */
function pulled(t: number) {
  let n = 0;
  for (let d = 0; d < N; d++) n += filled(d, t).n;
  return Math.min(BANKING.total, n * PER_SLIP);
}

/* ---------------------------------------------------------------- the world */

function World({ stage, clock, fonts, onReady }: Props) {
  const dark = useDarkTheme();
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const kit = useKit();
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const els = useRef<Els>({ tags: [], root: null, layout: "", width: 0 });

  const archive = useMemo(() => {
    const prints = {
      labels: BANKING.bankList.map((b) => paintLabel(b.name, fonts)),
      penalty: paintPenaltyTab(BANKING.td.penalty, BANKING.td.date, fonts),
      ply: paintPly(),
      grain: paintGrain(),
    };
    return buildArchive(kit, prints, gl);
  }, [kit, fonts, gl]);
  useEffect(() => lease(archive, () => archive.dispose()), [archive]);

  // Compile and upload everything before the archive first shows; then tell the stage, on the next frame.
  const warm = useRef<"cold" | "warm" | "shown">("cold");
  useEffect(() => {
    let live = true;
    warm.current = "cold";
    warmArchive(gl, get().scene, get().camera, archive).then(() => {
      if (!live) return;
      warm.current = "warm";
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [archive, gl, get, invalidate]);

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => {
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __banking?: unknown }).__banking = get();
  }, [get]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 1;
    cam.far = 2000;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    els.current = { tags: makeTags([...el.querySelectorAll<HTMLElement>("[data-label]")], specOf), root: el, layout: "", width: 0 };
  }, [stage]);

  useFrame((_, dt) => {
    if (warm.current === "cold") return;
    if (warm.current === "warm") {
      warm.current = "shown";
      onReady();
    }
    const moving = clock.advance(Math.min(dt, 0.05));
    const t = clock.shown;

    // A little parallax with the pointer: the model turns toward it.
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.06 : 0;
    const wantPitch = p.active ? -p.y * 0.03 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;

    // Phones and tall stages look along the row from its right end: the drawers stack down the screen like bars.
    const tall = camera.aspect < 0.95;
    const shots: readonly Shot[] = tall ? SHOTS_TALL : SHOTS_WIDE;
    placeCamera(camera, shots, t, orbit.current, look);
    camera.updateMatrixWorld();
    poseArchive(archive, t);

    // Words on the model, kept on the stage and off each other.
    aimLabels(els.current, t, tall, camera, size.width, size.height, v);
    const sliding = declutter(els.current.tags, size.width, size.height);

    if (moving || turning || sliding) invalidate();
  });

  return (
    <>
      {/* By night the lamp rests on whatever the story is looking at (a little forward: it hangs behind the cabinet,
          so aimed at the look point its cone would stop on the cabinet's top). */}
      <DeskLights dark={dark} pointer={pointer} areaW={128} areaH={84} sun={[-95, 80]} lampRest={() => [look.x, look.z + 12]} />
      <primitive object={archive.root} />
    </>
  );
}

useGLTF.preload(KIT, false, true);

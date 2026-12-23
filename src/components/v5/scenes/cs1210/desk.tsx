"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { StoryClock } from "@/components/v5/story/clock";
import { SHEET, draftPose, letterPose, page2Offset, revisedPose, sheetPose, type SheetPose } from "./layout";
import { BAR, COUNTS, WORDS, cutState, flowState } from "./letter";
import type { Mats } from "./look";
import { RESUME_BANDS } from "./paint";
import { disposeAll, pageGeometry, setPage, useLease } from "./parts";
import { LETTER, RESUME } from "./steps";

type Props = { mats: Mats; clock: StoryClock };

/** A sheet of US letter paper, its underside at y = 0. */
function sheetGeometry() {
  const g = new THREE.BoxGeometry(SHEET.w, SHEET.t, SHEET.d);
  g.translate(0, SHEET.t / 2, 0);
  return g;
}

function applySheet(g: THREE.Object3D | null, p: SheetPose) {
  if (!g) return;
  g.visible = p.on;
  g.position.set(p.x, p.y, p.z);
  g.rotation.set(p.tilt, p.yaw, p.roll, "YXZ");
}

/* ---------------------------------------------------------------- the resume */

/**
 * How much of the draft has printed at t (0 to 1 down the page): band by band (the heading, then each section), each
 * in time with its height, a short pause between.
 */
export function printed(t: number) {
  const [a, b] = RESUME.print;
  const bands = RESUME_BANDS;
  const n = bands.length - 1;
  const pause = 0.018;
  const total = b - a - pause * (n - 1);
  const height = bands[n] - bands[0];
  let at = a;
  for (let k = 0; k < n; k++) {
    const d = (total * (bands[k + 1] - bands[k])) / height;
    if (t < at + d) return (bands[k] + (bands[k + 1] - bands[k]) * Math.max(0, (t - at) / d)) / SHEET.d;
    at += d;
    if (k < n - 1) {
      if (t < at + pause) return bands[k + 1] / SHEET.d;
      at += pause;
    }
  }
  return 1;
}

function placeResume(draft: THREE.Group | null, revised: THREE.Group | null, page: THREE.BufferGeometry, p: SheetPose, t: number) {
  applySheet(draft, draftPose(t, p));
  setPage(page, printed(t));
  applySheet(revised, revisedPose(t, p));
}

/** The resume: the draft falls and prints, one band at a time; the revision falls on top of it. */
export function Resume({ mats, clock }: Props) {
  const draft = useRef<THREE.Group>(null);
  const revised = useRef<THREE.Group>(null);
  const geo = useMemo(
    () => ({ sheet: sheetGeometry(), draft: pageGeometry(SHEET.w, SHEET.d, SHEET.t + 0.002), full: pageGeometry(SHEET.w, SHEET.d, SHEET.t + 0.002) }),
    [],
  );
  useLease(geo);
  const p = useMemo(() => sheetPose(), []);
  useFrame(() => placeResume(draft.current, revised.current, geo.draft, p, clock.shown));
  return (
    <>
      <group ref={draft} visible={false}>
        <mesh geometry={geo.sheet} material={mats.Paper} castShadow receiveShadow />
        <mesh geometry={geo.draft} material={mats.ResumeInk} renderOrder={2} />
      </group>
      <group ref={revised} visible={false}>
        <mesh geometry={geo.sheet} material={mats.Paper} castShadow receiveShadow />
        <mesh geometry={geo.full} material={mats.ResumeInk} renderOrder={2} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the cover letter */

const m4 = new THREE.Matrix4();
const q0 = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const v = new THREE.Vector3();
const s = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Word bars stand this proud of the paper, and the highlights under them a little less. */
const INK_Y = 0.004;
const MARK_Y = 0.002;

/** The letter's frame is the first page's: its underside at 0, its face at SHEET.t; the second page's face is at 0. */
const faceY = (page: number) => (page ? 0 : SHEET.t);

/** The last story time the words were placed for, to skip the work once they are settled either side of the step. */
const placedAt = new WeakMap<THREE.InstancedMesh, number>();
const settledSide = (t: number) => (t < LETTER.fall[0] ? -1 : t > LETTER.away[1] + 0.02 ? 1 : 0);

function placeWords(words: THREE.InstancedMesh, marks: THREE.InstancedMesh, t: number) {
  const last = placedAt.get(words);
  if (last !== undefined && settledSide(last) !== 0 && settledSide(last) === settledSide(t)) return;
  placedAt.set(words, t);
  for (let i = 0; i < WORDS.length; i++) {
    const w = WORDS[i];
    const y0 = faceY(w.page) + INK_Y;
    if (w.cut) {
      const c = cutState(w.order, t);
      const k = 1 - c.lift;
      const rise = c.lift * 0.9;
      q0.setFromAxisAngle(UP, w.r0);
      words.setMatrixAt(i, k <= 0.001 ? HIDDEN : m4.compose(v.set(w.x0, y0 + rise, w.z0), q0, s.set(w.w * k, 0.004, BAR.h * k)));
      // The highlight: drawn left to right under the word, then gone with it.
      const mw = (w.w + 0.16) * c.mark * k;
      // Drawn from the word's left end (along the bar, which may lie askew on the second page).
      const off = -(w.w + 0.16) / 2 + mw / 2;
      marks.setMatrixAt(
        w.order,
        mw <= 0.001
          ? HIDDEN
          : m4.compose(v.set(w.x0 + off * Math.cos(w.r0), faceY(w.page) + MARK_Y + rise, w.z0 - off * Math.sin(w.r0)), q0, s.set(mw, 0.002, 0.42 * k)),
      );
      continue;
    }
    const f = flowState(w.order, t);
    const y1 = faceY(0) + INK_Y;
    const arc = Math.sin(f * Math.PI) * (w.page ? 0.5 : 0.2);
    q0.setFromAxisAngle(UP, w.r0 * (1 - f));
    words.setMatrixAt(i, m4.compose(v.set(w.x0 + (w.x1 - w.x0) * f, y0 + (y1 - y0) * f + arc, w.z0 + (w.z1 - w.z0) * f), q0, s.set(w.w, 0.004, BAR.h)));
  }
  words.instanceMatrix.needsUpdate = true;
  marks.instanceMatrix.needsUpdate = true;
}

function makeBars(mat: THREE.Material, n: number) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.frustumCulled = false;
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, HIDDEN);
  return mesh;
}

function disposeBars(v: object) {
  const m = v as { words: THREE.InstancedMesh; marks: THREE.InstancedMesh };
  for (const mesh of [m.words, m.marks]) {
    mesh.geometry.dispose();
    mesh.dispose();
  }
}

function placeLetter(g: THREE.Group | null, page2: THREE.Mesh | null, bars: { words: THREE.InstancedMesh; marks: THREE.InstancedMesh }, p: SheetPose, t: number) {
  applySheet(g, letterPose(t, p));
  if (page2) {
    const o = page2Offset(t);
    page2.visible = o.on;
    page2.position.set(o.dx, o.y, o.dz);
    page2.rotation.set(o.tilt, o.yaw, 0, "YXZ");
  }
  placeWords(bars.words, bars.marks, t);
}

/** The cover letter: two pages of word bars; the cuts are marked, lifted off, and the rest close up onto one page. */
export function Letter({ mats, clock }: Props) {
  const group = useRef<THREE.Group>(null);
  const page2 = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => ({ sheet: sheetGeometry() }), []);
  useLease(geo, disposeAll);
  const bars = useMemo(() => ({ words: makeBars(mats.Word, WORDS.length), marks: makeBars(mats.Mark, COUNTS.cut) }), [mats]);
  useLease(bars, disposeBars);
  const p = useMemo(() => sheetPose(), []);
  useFrame(() => placeLetter(group.current, page2.current, bars, p, clock.shown));
  return (
    <group ref={group} visible={false}>
      <mesh geometry={geo.sheet} material={mats.Paper} castShadow receiveShadow />
      <mesh ref={page2} geometry={geo.sheet} material={mats.Paper} receiveShadow />
      <primitive object={bars.words} />
      <primitive object={bars.marks} />
    </group>
  );
}

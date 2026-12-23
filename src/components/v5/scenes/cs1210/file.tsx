"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { span, type StoryClock } from "@/components/v5/story/clock";
import { SEARCH } from "@/lib/v5/cs1210";
import { partGeometry, type Kit } from "./kit";
import { matFor, type Mats } from "./look";
import {
  CARD,
  CARD_TONES,
  CLIPPED,
  CLIP_X,
  FLOOR,
  GUIDE_THICK,
  STAND,
  TAB_X,
  TRAY,
  VERISK_CARD,
  cardPose,
  clipDrop,
  coursePose,
  followerZ,
  guidePose,
  pose,
  standDrop,
  veriskPose,
  type Pose,
} from "./layout";
import { COURSE_LINES, VERISK_LINES } from "./paint";
import { setTyping, typedGeometry, useLease } from "./parts";
import { COURSE, VERISK } from "./steps";

type PartsProps = { kit: Kit; mats: Mats };
type Moving = PartsProps & { clock: StoryClock };

const N = SEARCH.applications;

/* ---------------------------------------------------------------- shared posing (mutations live here, not in hooks) */

const m4 = new THREE.Matrix4();
const local = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const ps = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Cards turn about the vertical first (the stand's turn), then lean about their own width. */
function poseMatrix(p: Pose, out: THREE.Matrix4) {
  return out.compose(ps.set(p.x, p.y, p.z), qt.setFromEuler(eu.set(p.rx, p.ry, p.rz, "YXZ")), one);
}

function applyPose(o: THREE.Object3D | null, p: Pose) {
  if (!o) return;
  o.visible = p.on;
  o.position.set(p.x, p.y, p.z);
  o.rotation.set(p.rx, p.ry, p.rz, "YXZ");
}

/** A typed line's progress over a window shared evenly by n lines (each takes most of its share). */
function typed(t: number, [a, b]: readonly [number, number], i: number, n: number) {
  const d = (b - a) / n;
  return span(t, a + i * d, a + i * d + d * 0.9);
}

export const courseTyped = (t: number, i: number) => typed(t, COURSE.type, i, COURSE_LINES.length);
export const veriskTyped = (t: number, i: number) => typed(t, VERISK.type, i, VERISK_LINES.length);

/** Every mesh of a kit part, with its role's material. */
function PartMeshes({ kit, mats, name, cast = true }: PartsProps & { name: string; cast?: boolean }) {
  const part = kit.get(name) ?? [];
  return (
    <>
      {part.map((p, k) => (
        <mesh key={k} geometry={p.geometry} material={matFor(mats, p.role)} castShadow={cast} receiveShadow />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the tray, the follower, the stand */

export function Tray({ kit, mats }: PartsProps) {
  return (
    <group position={[TRAY.x, 0, TRAY.z]}>
      <PartMeshes kit={kit} mats={mats} name="Proto_Tray" />
      <PartMeshes kit={kit} mats={mats} name="Proto_Holder" cast={false} />
    </group>
  );
}

function placeFollower(g: THREE.Group | null, t: number) {
  if (g) g.position.z = followerZ(t);
}

export function Follower({ kit, mats, clock }: Moving) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => placeFollower(ref.current, clock.shown));
  return (
    <group ref={ref} position={[TRAY.x, FLOOR, followerZ(0)]}>
      <PartMeshes kit={kit} mats={mats} name="Proto_Follower" />
    </group>
  );
}

function placeStand(g: THREE.Group | null, t: number) {
  if (!g) return;
  const s = standDrop(t);
  g.visible = s.on;
  g.position.y = s.up * 9;
  g.rotation.z = s.up * s.up * 0.25;
}

/** The stand drops onto the desk as the offer comes, ahead of the card it holds. */
export function Stand({ kit, mats, clock }: Moving) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => placeStand(ref.current, clock.shown));
  return (
    <group position={[STAND.x, 0, STAND.z]} rotation={[0, STAND.yaw, 0]}>
      <group ref={ref} visible={false}>
        <PartMeshes kit={kit} mats={mats} name="Proto_Stand" />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- the course's card and the month guides */

/** A guide card: the card's body (pressboard is thicker), and its tab at one of four places along the top. */
function GuideBody({ kit, mats, tab, body }: PartsProps & { tab: number; body: THREE.Material }) {
  const card = partGeometry(kit, "Proto_Card");
  const tabParts = kit.get("Proto_Tab") ?? [];
  return (
    <>
      <mesh geometry={card} material={body} scale={[1, 1, GUIDE_THICK]} castShadow receiveShadow />
      <group position={[TAB_X[tab], CARD.h, 0]}>
        {tabParts.map((p, k) => (
          <mesh key={k} geometry={p.geometry} material={p.role === "TabFace" ? mats.TabFaces[tab] : mats.Board} castShadow receiveShadow />
        ))}
      </group>
    </>
  );
}

function placeCourse(g: THREE.Group | null, geo: THREE.BufferGeometry, p: Pose, t: number) {
  applyPose(g, coursePose(t, p));
  setTyping(geo, (i) => courseTyped(t, i));
}

/** The course's own card at the front of the file: an index card with a tab, its title and topics typed on. */
export function CourseCard({ kit, mats, clock }: Moving) {
  const ref = useRef<THREE.Group>(null);
  const p = useMemo(() => pose(), []);
  const ink = useMemo(() => typedGeometry(COURSE_LINES, CARD.w, CARD.h, (CARD.t * GUIDE_THICK) / 2 + 0.004), []);
  useLease(ink, disposeGeometry);
  useFrame(() => placeCourse(ref.current, ink, p, clock.shown));
  return (
    <group ref={ref} visible={false}>
      <GuideBody kit={kit} mats={mats} tab={0} body={mats.Card} />
      <mesh geometry={ink} material={mats.CourseInk} renderOrder={2} />
    </group>
  );
}

function placeGuides(gs: (THREE.Group | null)[], p: Pose, t: number) {
  gs.forEach((g, k) => applyPose(g, guidePose(k, t, p)));
}

/** The month guides: Sep, Oct and Nov, each with its count on its tab. */
export function Guides({ kit, mats, clock }: Moving) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const p = useMemo(() => pose(), []);
  useFrame(() => placeGuides(refs.current, p, clock.shown));
  return (
    <>
      {SEARCH.months.map((m, k) => (
        <group
          key={m.key}
          ref={(g) => {
            refs.current[k] = g;
          }}
          visible={false}
        >
          <GuideBody kit={kit} mats={mats} tab={k + 1} body={mats.Board} />
        </group>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the applications, a card each */

function makeCards(geo: THREE.BufferGeometry, mat: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  // The cards shade the tray and the desk, not one another: 132 shadows in a row turn white stock grey.
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    mesh.setMatrixAt(i, HIDDEN);
    // Index stock: warm white, each card a shade off its neighbours so their edges read.
    const k = CARD_TONES[i];
    mesh.setColorAt(i, c.setRGB(0.99 * k, 0.975 * k, 0.945 * k, THREE.SRGBColorSpace));
  }
  return mesh;
}

function placeCards(mesh: THREE.InstancedMesh, p: Pose, t: number) {
  for (let i = 0; i < N; i++) {
    if (i === VERISK_CARD) {
      mesh.setMatrixAt(i, HIDDEN);
      continue;
    }
    cardPose(i, t, p);
    mesh.setMatrixAt(i, p.on ? poseMatrix(p, m4) : HIDDEN);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export function Cards({ kit, mats, clock }: Moving) {
  const mesh = useMemo(() => makeCards(partGeometry(kit, "Proto_Card"), mats.CardInst), [kit, mats]);
  useLease(mesh, disposeInstances);
  const p = useMemo(() => pose(), []);
  useFrame(() => placeCards(mesh, p, clock.shown));
  return <primitive object={mesh} />;
}

/* ---------------------------------------------------------------- Verisk's card */

function placeVerisk(g: THREE.Group | null, geo: THREE.BufferGeometry, p: Pose, t: number) {
  applyPose(g, veriskPose(t, p));
  setTyping(geo, (i) => veriskTyped(t, i));
}

/** One card of the file: filed like the rest, then lifted out, typed, and set in the stand. */
export function VeriskCard({ kit, mats, clock }: Moving) {
  const ref = useRef<THREE.Group>(null);
  const p = useMemo(() => pose(), []);
  const ink = useMemo(() => typedGeometry(VERISK_LINES, CARD.w, CARD.h, CARD.t / 2 + 0.004), []);
  useLease(ink, disposeGeometry);
  useFrame(() => placeVerisk(ref.current, ink, p, clock.shown));
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={partGeometry(kit, "Proto_Card")} material={mats.Card} castShadow receiveShadow />
      <mesh geometry={ink} material={mats.VeriskInk} renderOrder={2} />
    </group>
  );
}

/* ---------------------------------------------------------------- the clips */

function makeClips(geo: THREE.BufferGeometry, mat: THREE.Material) {
  const mesh = new THREE.InstancedMesh(geo, mat, CLIPPED.length);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  for (let c = 0; c < CLIPPED.length; c++) mesh.setMatrixAt(c, HIDDEN);
  return mesh;
}

/** Each clip rides its card's top edge, CLIP_X along it; while it drops it is that much higher. */
function placeClips(mesh: THREE.InstancedMesh, p: Pose, t: number) {
  local.makeTranslation(CLIP_X, CARD.h, 0);
  CLIPPED.forEach((k, c) => {
    const d = clipDrop(c, t);
    if (!d.on) {
      mesh.setMatrixAt(c, HIDDEN);
      return;
    }
    if (k === VERISK_CARD) veriskPose(t, p);
    else cardPose(k, t, p);
    poseMatrix(p, m4).multiply(local);
    m4.elements[13] += d.up * 5;
    mesh.setMatrixAt(c, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

export function Clips({ kit, mats, clock }: Moving) {
  const mesh = useMemo(() => makeClips(partGeometry(kit, "Proto_Clip"), mats.Accent), [kit, mats]);
  useLease(mesh, disposeInstances);
  const p = useMemo(() => pose(), []);
  useFrame(() => placeClips(mesh, p, clock.shown));
  return <primitive object={mesh} />;
}

/* ---------------------------------------------------------------- disposal */

function disposeGeometry(v: object) {
  (v as THREE.BufferGeometry).dispose();
}

/** An instanced mesh owns only its instance buffers here (the kit owns the geometry, the materials are shared). */
function disposeInstances(v: object) {
  (v as THREE.InstancedMesh).dispose();
}

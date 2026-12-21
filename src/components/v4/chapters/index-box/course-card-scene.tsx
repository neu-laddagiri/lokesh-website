"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { DeskFonts } from "../../desk/paint";
import { DeskCanvas, DeskLights, usePointer, useTopDownCamera } from "../../desk/kit/stage";
import { useCoursePair, type ItemObject } from "./index-objects";
import { CARD, GUIDE } from "./index-data";

/** Where the mat is inside the canvas: px per cm, and its centre in table cm. */
export type CardLayout = { scale: number; x: number; z: number };

export type CourseCardSceneProps = {
  /** The card's block on the page: pointer events come from it. */
  stageRef: RefObject<HTMLElement | null>;
  readLayout(): CardLayout | null;
  course: number;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  onReady(): void;
};

const DEG = Math.PI / 180;
const CARD_H = CARD.h + CARD.tab.h;
const GUIDE_H = GUIDE.h + GUIDE.tab.h;

/*
 * The pair as it lies on the mat: the term's divider underneath, its top edge
 * BAND cm above the card's and SIDE cm further right, so a band of its colour
 * and its printed tab show; the course card on top. BAND lifts the tab's print
 * clear of the card's own tab whichever third that tab is cut at.
 * Centimetres, table plane, +z toward the bottom of the screen.
 */
const BAND = 0.9;
const SIDE = 0.7;
/** Divider centre relative to the card's: its body top BAND above the card's body top. */
const GUIDE_DZ = CARD_H / 2 - CARD.h - (GUIDE_H / 2 - GUIDE.h) - BAND;
/** Centre the pair, from the divider's tab to the card's bottom edge, on the mat. */
const PAIR_DZ = -(GUIDE_DZ - GUIDE_H / 2 + CARD_H / 2) / 2;
const GUIDE_AT = { x: SIDE / 2, z: PAIR_DZ + GUIDE_DZ, yaw: -2.4 } as const;
const CARD_AT = { x: -SIDE / 2, z: PAIR_DZ, yaw: 1.2 } as const;

/** Lay an upright item (base edge on y = 0, print toward -z) face up, top toward the top of the screen, centred. */
function FlatItem({ obj, height, onRendered }: { obj: ItemObject; height: number; onRendered?: () => void }) {
  return (
    <mesh
      geometry={obj.geometry}
      material={obj.materials}
      rotation={[Math.PI / 2, Math.PI, 0, "YXZ"]}
      position={[0, 0, height / 2]}
      castShadow
      receiveShadow
      {...(onRendered
        ? {
            onAfterRender: (renderer: THREE.WebGLRenderer) => {
              // The first frame on screen: not a shadow or contact-shadow pass.
              if (renderer.getRenderTarget() === null) onRendered();
            },
          }
        : {})}
    />
  );
}

type Spring = { x: number; v: number };

function step(s: Spring, target: number, w: number, z: number, dt: number) {
  s.v += (-2 * z * w * s.v - w * w * (s.x - target)) * dt;
  s.x += s.v * dt;
}

/** Bounce off a floor at 0, losing most of the speed. */
function floor(s: Spring, restitution: number) {
  if (s.x < 0) {
    s.x = -s.x * restitution;
    s.v = Math.abs(s.v) * restitution;
  }
}

/*
 * The arrival: the card comes up as if just pulled from the box, tipped up
 * and lifted, then lies down on its divider and bounces once. Values are the
 * targets at each moment; springs supply the motion between them.
 */
const START = { lift: 2.2, tilt: 64, yaw: -11, dz: 2.6 } as const;
const PULLED = { lift: 4.6, tilt: 30, yaw: -5, dz: 0.6 } as const;
const PULL_TIME = 0.34;

function World(props: CourseCardSceneProps) {
  const { stageRef, readLayout, course, fonts, dark, reduced, onReady } = props;
  const pair = useCoursePair(course, fonts);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const pointer = usePointer(stageRef);
  const place = useRef<THREE.Group>(null);
  const lean = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const fade = useRef(0);
  const shown = useRef<number | null>(null);
  const readySent = useRef(false);
  const st = useRef({
    lift: { x: reduced ? 0 : START.lift, v: 0 },
    tilt: { x: reduced ? 0 : START.tilt, v: 0 },
    yaw: { x: reduced ? 0 : START.yaw, v: 0 },
    dz: { x: reduced ? 0 : START.dz, v: 0 },
    hover: { x: 0, v: 0 },
    lx: { x: 0, v: 0 },
    lz: { x: 0, v: 0 },
  });

  const layout = useMemo(() => readLayout() ?? { scale: 19, x: 0, z: 0 }, [readLayout, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(layout.scale);

  useEffect(() => {
    invalidate();
  }, [dark, reduced, layout, invalidate]);

  // Dev only: frames drawn, for the tests.
  useFrame(() => {
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __ccFrames?: number };
      w.__ccFrames = (w.__ccFrames ?? 0) + 1;
    }
  });

  const firstFrame = () => {
    if (shown.current !== null) return;
    shown.current = performance.now();
    if (!readySent.current) {
      readySent.current = true;
      requestAnimationFrame(() => onReady());
    }
    invalidate();
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const s = st.current;
    let moving = false;

    // Where the arrival is: hold the first pose until a frame has been shown.
    const t = shown.current === null ? -1 : (performance.now() - shown.current) / 1000;
    const pulling = !reduced && t < PULL_TIME;
    const target = pulling ? PULLED : { lift: 0, tilt: 0, yaw: 0, dz: 0 };

    // The pointer over the mat lifts the card and leans it toward the hand.
    const p = pointer.current;
    const W = size.width / layout.scale / 2;
    const H = size.height / layout.scale / 2;
    const px = p.x * W - layout.x - CARD_AT.x;
    const pz = -p.y * H - layout.z - CARD_AT.z;
    const over = !reduced && p.active && t > PULL_TIME && Math.abs(px) < 8.2 && Math.abs(pz) < 6.4;

    if (reduced) {
      s.lift.x = s.tilt.x = s.yaw.x = s.dz.x = s.hover.x = s.lx.x = s.lz.x = 0;
      s.lift.v = s.tilt.v = s.yaw.v = s.dz.v = s.hover.v = s.lx.v = s.lz.v = 0;
    } else if (t >= 0) {
      step(s.lift, target.lift + (over ? 1.1 : 0), 11, pulling ? 0.9 : 0.36, dt);
      floor(s.lift, 0.34);
      step(s.tilt, target.tilt, 12, pulling ? 0.9 : 0.42, dt);
      floor(s.tilt, 0.28);
      step(s.yaw, target.yaw, 9, 0.85, dt);
      step(s.dz, target.dz, 9, 0.85, dt);
      step(s.hover, over ? 1 : 0, 12, 0.75, dt);
      step(s.lx, over ? THREE.MathUtils.clamp(-pz / 4.5, -1, 1) * 6 : 0, 11, 0.7, dt);
      step(s.lz, over ? THREE.MathUtils.clamp(px / 6.5, -1, 1) * 7 : 0, 11, 0.7, dt);
      const springs = [s.lift, s.tilt, s.yaw, s.dz, s.hover, s.lx, s.lz];
      const targets = [target.lift + (over ? 1.1 : 0), target.tilt, target.yaw, target.dz, over ? 1 : 0];
      moving =
        pulling ||
        springs.some((sp) => Math.abs(sp.v) > 0.004) ||
        springs.slice(0, 5).some((sp, i) => Math.abs(sp.x - targets[i]) > 0.003);
    } else moving = false;

    // Apply: place (position, yaw), lean (hover tilt about the centre), pivot (arrival tilt about the bottom edge).
    const lift = Math.max(0, s.lift.x);
    // A leaning card rests on its lowest corner, never through the divider under it.
    const corner = (CARD_H / 2) * Math.sin(Math.abs(s.lx.x) * DEG) + (CARD.w / 2) * Math.sin(Math.abs(s.lz.x) * DEG);
    if (place.current) {
      place.current.position.set(CARD_AT.x, GUIDE.t + 0.004 + lift + corner, CARD_AT.z + s.dz.x);
      place.current.rotation.set(0, (CARD_AT.yaw + s.yaw.x) * DEG, 0);
    }
    if (lean.current) lean.current.rotation.set(s.lx.x * DEG, 0, s.lz.x * DEG);
    if (pivot.current) pivot.current.rotation.set(Math.max(0, s.tilt.x) * DEG, 0, 0);
    fade.current = Math.min(1, lift / 7);

    if (moving) invalidate();
  });

  const lampRest = () => [layout.x + CARD_AT.x, layout.z + CARD_AT.z] as const;

  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={size.width / layout.scale}
        areaH={size.height / layout.scale}
        lampRest={lampRest}
        fade={fade}
      />
      <group position={[layout.x, 0, layout.z]}>
        <group position={[GUIDE_AT.x, GUIDE.t / 2, GUIDE_AT.z]} rotation-y={GUIDE_AT.yaw * DEG}>
          <FlatItem obj={pair.guide} height={GUIDE_H} />
        </group>
        <group ref={place}>
          <group ref={lean}>
            {/* The arrival tips the card up about its bottom edge, the edge nearest you. */}
            <group position={[0, 0, CARD_H / 2]}>
              <group ref={pivot}>
                <group position={[0, CARD.t / 2, -CARD_H / 2]}>
                  <FlatItem obj={pair.card} height={CARD_H} onRendered={firstFrame} />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}

export default function CourseCardScene(props: CourseCardSceneProps) {
  return (
    <DeskCanvas stage={props.stageRef} className="crs-card-canvas">
      <World {...props} />
    </DeskCanvas>
  );
}

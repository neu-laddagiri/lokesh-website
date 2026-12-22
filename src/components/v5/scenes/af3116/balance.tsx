"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ease, settle, type StoryClock } from "@/components/v5/story/clock";
import { BREAK_EVEN } from "@/lib/v5/af3116";
import type { Kit } from "./kit";
import { BZ, CARD, CARRIAGE, COLUMN, DISH, FLAG, PIVOT, RAIL, TOP, TRAY, cardPoint, cardRowS, unitX } from "./layout";
import { matFor, type Mats } from "./look";
import type { Pose } from "./pose";
import { useLease } from "./parts";
import { BUILD, FLAG_UP, TAB_ROW } from "./steps";
import { stepOf } from "./store";

/** One kit part, every role on its own material. */
function Part({ kit, name, mats, shadow = true }: { kit: Kit; name: string; mats: Mats; shadow?: boolean }) {
  return (
    <>
      {(kit.get(name) ?? []).map((p) => (
        <mesh key={p.role} geometry={p.geometry} material={matFor(mats, p.role)} castShadow={shadow} receiveShadow />
      ))}
    </>
  );
}

/** How far above its place a part still is while the balance comes together (0 once it has landed). */
const arriving = (t: number, at: number, height: number) => height * (1 - settle(t, at, at + BUILD.span));

function drop(g: THREE.Object3D | null, t: number, at: number, height: number, y: number) {
  if (!g) return;
  g.visible = t >= at;
  g.position.y = y + arriving(t, at, height);
}

/* ---------------------------------------------------------------- the base and the stand */

export function Base({ kit, mats }: { kit: Kit; mats: Mats }) {
  return (
    <group>
      <Part kit={kit} name="Proto_Base" mats={mats} />
    </group>
  );
}

export function Stand({ kit, mats, clock }: { kit: Kit; mats: Mats; clock: StoryClock }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => drop(ref.current, clock.shown, BUILD.column, 44, TOP));
  return (
    <group ref={ref} position={[0, TOP, BZ - COLUMN.axleZ]}>
      <Part kit={kit} name="Proto_Column" mats={mats} />
    </group>
  );
}

/* ---------------------------------------------------------------- the beam and the pans */

export function Beam({ kit, mats, clock, pose }: { kit: Kit; mats: Mats; clock: StoryClock; pose: Pose }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    drop(g, clock.shown, BUILD.beam, 16, PIVOT[1]);
    g.rotation.z = pose.tilt;
  });
  return (
    <group ref={ref} position={PIVOT}>
      <Part kit={kit} name="Proto_Beam" mats={mats} />
    </group>
  );
}

export function Pans({ kit, mats, clock, pose }: { kit: Kit; mats: Mats; clock: StoryClock; pose: Pose }) {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.shown;
    hangPan(left.current, pose.left, t, BUILD.panL);
    hangPan(right.current, pose.right, t, BUILD.panR);
  });
  return (
    <>
      <group ref={left} position={[-26, PIVOT[1], BZ]}>
        <Part kit={kit} name="Proto_Pan" mats={mats} />
      </group>
      <group ref={right} position={[26, PIVOT[1], BZ]}>
        <Part kit={kit} name="Proto_Pan" mats={mats} />
      </group>
    </>
  );
}

function hangPan(g: THREE.Group | null, at: readonly [number, number], t: number, from: number) {
  if (!g) return;
  g.position.x = at[0];
  drop(g, t, from, 18, at[1]);
}

/* ---------------------------------------------------------------- along the front */

const TAB = { w: 1.1, h: 0.5, t: 0.1 } as const;
const TILT = (CARD.tilt * Math.PI) / 180;

/** The yellow tab on the syllabus card at t: which row (as s up the card) and how far out from behind it (0 to 1). */
function tabAt(t: number) {
  const i = stepOf(t);
  const row = TAB_ROW[i];
  const prev = i > 0 ? TAB_ROW[i - 1] : -1;
  const k = ease(t, i + 0.02, i + 0.16);
  if (row < 0) return { s: cardRowS(0), out: 0 };
  if (prev < 0) return { s: cardRowS(row), out: k };
  return { s: cardRowS(prev) + (cardRowS(row) - cardRowS(prev)) * k, out: 1 };
}

export function Front({ kit, mats, clock, pose }: { kit: Kit; mats: Mats; clock: StoryClock; pose: Pose }) {
  const tray = useRef<THREE.Group>(null);
  const dish = useRef<THREE.Group>(null);
  const rail = useRef<THREE.Group>(null);
  const carriage = useRef<THREE.Group>(null);
  const flag = useRef<THREE.Group>(null);
  const card = useRef<THREE.Group>(null);
  const tab = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => ({ tab: new RoundedBoxGeometry(TAB.w, TAB.h, TAB.t, 2, 0.04) }), []);
  useLease(parts);
  useFrame(() => {
    const t = clock.shown;
    drop(tray.current, t, BUILD.front, 10, TOP);
    drop(dish.current, t, BUILD.front + 0.03, 10, TOP);
    drop(rail.current, t, BUILD.front + 0.05, 10, TOP);
    drop(card.current, t, BUILD.card, 12, TOP);
    slide(carriage.current, pose.units);
    raiseFlag(flag.current, t, pose.reader !== null);
    placeTab(tab.current, t);
  });
  return (
    <>
      <group ref={tray} position={[TRAY.x, TOP, TRAY.z]}>
        <Part kit={kit} name="Proto_Tray" mats={mats} />
      </group>
      <group ref={dish} position={[DISH.x, TOP, DISH.z]}>
        <Part kit={kit} name="Proto_Dish" mats={mats} />
      </group>
      <group ref={rail} position={[0, TOP, RAIL.z]}>
        <Part kit={kit} name="Proto_Rail" mats={mats} />
        <group ref={carriage} position={[unitX(0), RAIL.t, 0]}>
          <Part kit={kit} name="Proto_Carriage" mats={mats} />
        </group>
      </group>
      <group ref={flag} position={[unitX(BREAK_EVEN), TOP, FLAG.z]} visible={false}>
        <Part kit={kit} name="Proto_Flag" mats={mats} />
      </group>
      <group ref={card} position={[CARD.x, TOP, CARD.z]}>
        <Part kit={kit} name="Proto_Card" mats={mats} />
      </group>
      <mesh ref={tab} geometry={parts.tab} material={mats.Accent} rotation-x={-TILT} castShadow visible={false} />
    </>
  );
}

function slide(g: THREE.Group | null, units: number) {
  if (g) g.position.x = unitX(units);
}

function raiseFlag(g: THREE.Group | null, t: number, reader: boolean) {
  if (!g) return;
  const k = reader ? 1 : settle(t, FLAG_UP[0], FLAG_UP[1]);
  g.visible = k > 0.001;
  // Up out of a hole in the base.
  g.position.y = TOP - FLAG.h * (1 - k);
}

const tabAt3 = new THREE.Vector3();

function placeTab(m: THREE.Mesh | null, t: number) {
  if (!m) return;
  const { s, out } = tabAt(t);
  m.visible = out > 0.001;
  // Behind the card: only the part past its left edge shows.
  const [x, y, z] = cardPoint(-CARD.w / 2 + 0.55 - 0.75 * out, s, -0.13);
  m.position.copy(tabAt3.set(x, y, z));
}

/** The carriage's top, for its label. */
export const carriageTop = (units: number): [number, number, number] => [unitX(units), TOP + RAIL.t + CARRIAGE.y + 0.3, RAIL.z];

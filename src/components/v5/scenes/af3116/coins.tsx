"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { span, type StoryClock } from "@/components/v5/story/clock";
import { EX } from "@/lib/v5/af3116";
import { partGeometry, type Kit } from "./kit";
import { BZ, COIN, DISH, PAN, TOP, TRAY, trayStack } from "./layout";
import { BACK_DROP, backAt, panCoin, trayCoin } from "./loads";
import { useLease } from "./parts";
import type { Pose } from "./pose";
import { CVP_BACK, CVP_OUT, SALES } from "./steps";

/*
 * A sale is five coins of 10: three (steel) pay its variable cost and go to the tray, two (yellow) are its contribution
 * and go to the right pan. Every coin the rail's 100 units could need is an instance; the story shows its 80 sales, the
 * reader's slider any number up to 100.
 */

const YELLOW_PER = (EX.price - EX.variable) / EX.coin;
const STEEL_PER = EX.variable / EX.coin;
const N = EX.maxUnits;
const OUT_STAGGER = 0.004;
/** How long a coin the reader adds takes to drop onto its stack, ms. */
const SETTLE_MS = 220;

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const one = new THREE.Vector3(1, 1, 1);
const pos = new THREE.Vector3();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Each coin's small, fixed misalignment on its stack: x, z and a turn about its axis. */
function jitter(seed: number, n: number) {
  let s = seed;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
  return Array.from({ length: n }, () => [r() * 0.07, r() * 0.07, r() * 0.7] as const);
}
const JIT_Y = jitter(20, N * YELLOW_PER);
const JIT_S = jitter(30, N * STEEL_PER);

/** Where coin `k` of a kind rests (`yellow`: on the right pan, which moves; else in the tray). */
function rest(yellow: boolean, k: number, pose: Pose, out: THREE.Vector3) {
  if (yellow) {
    const { level, at } = panCoin(k);
    const [jx, jz] = JIT_Y[k];
    return out.set(pose.right[0] + at[0] + jx, pose.right[1] - PAN.floor + level * COIN.t, BZ + at[1] + jz);
  }
  const { stack, level } = trayCoin(k);
  const [x, z] = trayStack(stack);
  const [jx, jz] = JIT_S[k];
  return out.set(x + jx, TOP + TRAY.floor + level * COIN.t, z + jz);
}

const stackOf = (yellow: boolean, k: number) => (yellow ? panCoin(k).stack : trayCoin(k).stack);

/**
 * A coin in the story at t: sets the matrix and returns true, or false when it is not there. `j` is its place in its
 * sale (0 to 1 yellow, 0 to 2 steel), `u` the sale.
 */
function storyCoin(yellow: boolean, u: number, j: number, t: number, pose: Pose, spin: number) {
  if (u >= SALES.length) return false;
  const k = yellow ? u * YELLOW_PER + j : u * STEEL_PER + j;
  if (t >= CVP_OUT[0]) {
    const s = stackOf(yellow, k);
    rest(yellow, k, pose, pos);
    if (t < CVP_BACK[0]) {
      // Lifted off with the rest of the sales' loads, a stack at a time.
      if (t >= CVP_OUT[1]) return false;
      pos.y += 34 * span(t, CVP_OUT[0] + s * OUT_STAGGER, CVP_OUT[1]) ** 2;
    } else {
      // Back for the last step: each stack drops in.
      const at = backAt(s) + (yellow ? 0 : 0.002);
      if (t < at) return false;
      pos.y += 26 * (1 - span(t, at, at + BACK_DROP) ** 2);
    }
    m4.compose(pos, q.setFromEuler(e3.set(0, spin, 0)), one);
    return true;
  }
  const sale = SALES[u];
  if (t < sale.drop) return false;
  // In the dish, the variable cost at the bottom, the contribution on top.
  const level = yellow ? STEEL_PER + j : j;
  from.set(DISH.x, TOP + DISH.floor + level * COIN.t, DISH.z);
  if (t < sale.land) {
    pos.copy(from);
    pos.y += 9 * (1 - span(t, sale.drop, sale.land) ** 2);
    m4.compose(pos, q.setFromEuler(e3.set(0, spin, 0)), one);
    return true;
  }
  // Off the top first: the two yellow, then the three steel.
  const order = yellow ? YELLOW_PER - 1 - j : YELLOW_PER + STEEL_PER - 1 - j;
  const d = sale.done - sale.fly;
  const f0 = sale.fly + order * 0.12 * d;
  const f1 = f0 + 0.52 * d;
  if (t < f0) {
    m4.compose(from, q.setFromEuler(e3.set(0, spin, 0)), one);
    return true;
  }
  rest(yellow, k, pose, to);
  if (t >= f1) {
    m4.compose(to, q.setFromEuler(e3.set(0, spin, 0)), one);
    return true;
  }
  // A short throw: a parabola from the dish to its place, turning over once on the way.
  const x = span(t, f0, f1);
  const s = 0.5 * (x + x * x * (3 - 2 * x));
  const peak = Math.max(from.y, to.y) + (yellow ? 4.5 : 3);
  const cy = 2 * peak - (from.y + to.y) / 2;
  const a = (1 - s) * (1 - s);
  const b = 2 * s * (1 - s);
  const c = s * s;
  pos.set(a * from.x + b * ((from.x + to.x) / 2) + c * to.x, a * from.y + b * cy + c * to.y, a * from.z + b * ((from.z + to.z) / 2) + c * to.z);
  const dir = to.x >= from.x ? -1 : 1;
  m4.compose(pos, q.setFromEuler(e3.set(0, spin, dir * Math.PI * 2 * s)), one);
  return true;
}

export function Coins({ kit, clock, pose, face }: { kit: Kit; clock: StoryClock; pose: Pose; face: THREE.Texture }) {
  const invalidate = useThree((s) => s.invalidate);
  const yFace = useRef<THREE.InstancedMesh>(null);
  const yEdge = useRef<THREE.InstancedMesh>(null);
  const sFace = useRef<THREE.InstancedMesh>(null);
  const sEdge = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(
    () => ({
      yellowFace: new THREE.MeshPhysicalMaterial({ map: face, color: "#ffd21f", roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
      yellowEdge: new THREE.MeshPhysicalMaterial({ color: "#f0c419", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
      steelFace: new THREE.MeshPhysicalMaterial({ map: face, color: "#d3d6d9", metalness: 0.55, roughness: 0.34 }),
      steelEdge: new THREE.MeshPhysicalMaterial({ color: "#c4c7cb", metalness: 0.55, roughness: 0.4 }),
    }),
    [face],
  );
  useLease(parts);
  // When each of the reader's units arrived (ms), so its coins drop onto their stacks; and how many there were.
  const born = useMemo(() => ({ at: new Float64Array(N), had: -1 }), []);
  const faceGeo = partGeometry(kit, "Proto_Coin", "CoinFace");
  const edgeGeo = partGeometry(kit, "Proto_Coin", "CoinEdge");
  useFrame(() => {
    const t = clock.shown;
    const now = performance.now();
    const busy = placeCoins([yFace.current, yEdge.current], [sFace.current, sEdge.current], t, pose, born, now);
    if (busy) invalidate();
  });
  return (
    <>
      <instancedMesh ref={yFace} args={[faceGeo, parts.yellowFace, N * YELLOW_PER]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={yEdge} args={[edgeGeo, parts.yellowEdge, N * YELLOW_PER]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={sFace} args={[faceGeo, parts.steelFace, N * STEEL_PER]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={sEdge} args={[edgeGeo, parts.steelEdge, N * STEEL_PER]} castShadow receiveShadow frustumCulled={false} />
    </>
  );
}

type Pair = readonly (THREE.InstancedMesh | null)[];

/** Writes every coin for this frame; true while a coin the reader added is still dropping. */
function placeCoins(yellow: Pair, steel: Pair, t: number, pose: Pose, born: { at: Float64Array; had: number }, now: number) {
  const [yf, ye] = yellow;
  const [sf, se] = steel;
  if (!yf || !ye || !sf || !se) return false;
  const reader = pose.reader;
  if (reader === null) born.had = -1;
  else {
    if (born.had < 0) born.had = SALES.length;
    for (let u = born.had; u < reader; u++) born.at[u] = now;
    born.had = reader;
  }
  let busy = false;
  for (let u = 0; u < N; u++) {
    let drop = 0;
    if (reader !== null && u < reader) {
      const k = Math.min(1, (now - born.at[u]) / SETTLE_MS);
      if (k < 1) busy = true;
      drop = 3.2 * (1 - k * k);
    }
    for (let j = 0; j < YELLOW_PER; j++) {
      const k = u * YELLOW_PER + j;
      const spin = JIT_Y[k][2];
      let shown: boolean;
      if (reader === null) shown = storyCoin(true, u, j, t, pose, spin);
      else if ((shown = u < reader)) {
        rest(true, k, pose, pos);
        pos.y += drop;
        m4.compose(pos, q.setFromEuler(e3.set(0, spin, 0)), one);
      }
      yf.setMatrixAt(k, shown ? m4 : HIDDEN);
      ye.setMatrixAt(k, shown ? m4 : HIDDEN);
    }
    for (let j = 0; j < STEEL_PER; j++) {
      const k = u * STEEL_PER + j;
      const spin = JIT_S[k][2];
      let shown: boolean;
      if (reader === null) shown = storyCoin(false, u, j, t, pose, spin);
      else if ((shown = u < reader)) {
        rest(false, k, pose, pos);
        pos.y += drop;
        m4.compose(pos, q.setFromEuler(e3.set(0, spin, 0)), one);
      }
      sf.setMatrixAt(k, shown ? m4 : HIDDEN);
      se.setMatrixAt(k, shown ? m4 : HIDDEN);
    }
  }
  for (const m of [yf, ye, sf, se]) m.instanceMatrix.needsUpdate = true;
  return busy;
}

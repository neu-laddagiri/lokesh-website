"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { StoryClock } from "@/components/v5/story/clock";
import { BLOCK, BZ, PAN, blockH } from "./layout";
import { BLOCKS, blockLift, type Block } from "./loads";
import { ATLAS, GRAPHITE, PRINTS, WHITE } from "./paint";
import { decal, useLease } from "./parts";
import type { Pose } from "./pose";

/*
 * Lump sums as blocks on the pans, a centimetre tall per 500: fixed costs and overhead in graphite, the rest white.
 * Each wears its name and amount on its front (the atlas paints each print on the block's own colour).
 */

type Built = { block: Block; geo: THREE.BufferGeometry; print: THREE.BufferGeometry; h: number };

export function Blocks({ clock, pose, atlas }: { clock: StoryClock; pose: Pose; atlas: THREE.Texture }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const built: Built[] = BLOCKS.map((block) => {
      const h = blockH(block.value);
      const p = PRINTS[block.print];
      // A slab is thin: a smaller rounding, so its edges stay crisp in a stack.
      const r = h < 1 ? 0.06 : 0.14;
      return {
        block,
        h,
        geo: new RoundedBoxGeometry(BLOCK.w, h, BLOCK.w, 2, r).translate(0, h / 2, 0),
        print: decal(p.w, p.h, p.cell, ATLAS.w, ATLAS.h),
      };
    });
    return {
      built,
      dark: new THREE.MeshStandardMaterial({ color: GRAPHITE, roughness: 0.55 }),
      white: new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.62 }),
      darkInk: new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      whiteInk: new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    };
  }, [atlas]);
  useLease(parts, disposeBlocks);
  useFrame(() => {
    const t = clock.shown;
    parts.built.forEach((b, i) => placeBlock(refs.current[i], b.block, t, pose));
  });
  return (
    <>
      {parts.built.map((b, i) => (
        <group
          key={b.block.id}
          ref={(g) => {
            refs.current[i] = g;
          }}
          visible={false}
        >
          <mesh geometry={b.geo} material={b.block.dark ? parts.dark : parts.white} castShadow receiveShadow />
          <mesh
            geometry={b.print}
            material={b.block.dark ? parts.darkInk : parts.whiteInk}
            // The print's top sits 0.2 below the block's top (a slab's is centred).
            position={[0, b.h < 1 ? b.h / 2 : b.h - 0.2 - PRINTS[b.block.print].h / 2, BLOCK.w / 2 + 0.003]}
          />
        </group>
      ))}
    </>
  );
}

function disposeBlocks(v: object) {
  const p = v as { built: Built[]; dark: THREE.Material; white: THREE.Material; darkInk: THREE.Material; whiteInk: THREE.Material };
  for (const b of p.built) {
    b.geo.dispose();
    b.print.dispose();
  }
  for (const m of [p.dark, p.white, p.darkInk, p.whiteInk]) m.dispose();
}

function placeBlock(g: THREE.Group | null, b: Block, t: number, pose: Pose) {
  if (!g) return;
  const lift = blockLift(b, t);
  g.visible = lift !== null;
  if (lift === null) return;
  const [x, y] = b.side < 0 ? pose.left : pose.right;
  g.position.set(x, y - PAN.floor + b.under + lift, BZ);
}

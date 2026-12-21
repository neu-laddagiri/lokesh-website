"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, type RefObject } from "react";
import type { DeskFonts } from "../../desk/paint";
import { rectSlab, roundedRect, slab } from "../../desk/kit/geometry";
import { DESK_COLORS, matte, metal, plastic, printTexture } from "../../desk/kit/materials";
import { LAUNCH, TESTS } from "./funnel-data";
import { BOARD_D, BOARD_W, DIMS, holeLocal, pocketLocal } from "./funnel-layout";
import * as P from "./funnel-paint";

/**
 * Every three.js geometry and material in "The funnel" is built here and nowhere else.
 *
 * The scene only moves things: it never looks inside them. Each object is one of two shapes:
 * - `Asset` (one geometry, one material) for the many-of-a-kind objects drawn with InstancedMesh:
 *   the 195 counters, the 6 stickers, and the 51 solid and 3 hollow pegs.
 * - `Part[]` (meshes with a local offset) for the single objects whose group the scene positions:
 *   the steel rule, the tray, the peg board, and the score strip.
 *
 * To swap in a Blender model, return the same shape from `useFunnelKit`, for example
 * `token: { geometry: nodes.Token.geometry, material: materials.Cream }` from useGLTF, or a
 * `tray: Part[]` made from the GLB's meshes. Keep the sizes and origins in DIMS
 * (funnel-layout.ts): the physics, the HTML labels, and the peg holes are laid out from them.
 */

export type Asset = { geometry: THREE.BufferGeometry; material: THREE.Material };
export type Part = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  position?: readonly [number, number, number];
  rotation?: readonly [number, number, number];
};
export type FunnelKit = {
  token: Asset;
  sticker: Asset;
  pegSolid: Asset;
  pegHollow: Asset;
  rule: Part[];
  strip: Part[];
  tray: Part[];
  board: Part[];
};

/* ---------- geometry ---------- */

const v2 = (pts: [number, number][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));

/** A moulded game counter: rounded rim, a shallow dish, one ring in the dish. Bottom at y = 0. */
function tokenGeometry() {
  const { r, h } = DIMS.token;
  const k = h / 0.425;
  const pts: [number, number][] = [
    [0, 0],
    [0.9, 0],
    [0.955, 0.012],
    [0.988, 0.045],
    [1.0, 0.1],
    [1.0, 0.3],
    [0.99, 0.355],
    [0.965, 0.395],
    [0.925, 0.418],
    [0.875, 0.425],
    [0.825, 0.418],
    [0.785, 0.396],
    [0.75, 0.366],
    [0.715, 0.352],
    [0.53, 0.35],
    [0.5, 0.36],
    [0.47, 0.35],
    [0.0001, 0.35],
  ];
  return new THREE.LatheGeometry(v2(pts.map(([x, y]) => [x * r, y * k])), 64);
}

/** A peg with a domed head on the plate and a shaft into its hole. Plate top at y = 0. */
function pegGeometry() {
  const { headR, headH, shaftR, shaftL } = DIMS.peg;
  const pts: [number, number][] = [
    [0.0001, -shaftL],
    [shaftR, -shaftL],
    [shaftR, 0],
    [headR - 0.03, 0],
    [headR, 0.04],
    [headR, headH * 0.38],
    [headR * 0.9, headH * 0.7],
    [headR * 0.66, headH * 0.92],
    [headR * 0.34, headH],
    [0.0001, headH + 0.004],
  ];
  return new THREE.LatheGeometry(v2(pts), 40);
}

/** A hollow peg: a ring, open in the middle, so the dark hole shows through. Plate top at y = 0. */
function ringGeometry() {
  const { headR, headH, ringInner } = DIMS.peg;
  const pts: [number, number][] = [
    [ringInner, -0.05],
    [headR - 0.03, -0.05],
    [headR, 0.0],
    [headR, headH * 0.6],
    [headR * 0.92, headH * 0.92],
    [(headR + ringInner) / 2, headH],
    [ringInner + 0.04, headH * 0.92],
    [ringInner, headH * 0.6],
    [ringInner, -0.05],
  ];
  return new THREE.LatheGeometry(v2(pts), 40);
}

/** The tray's three walls as one U, open at the front where the low lip is. */
function trayWalls() {
  const { w, d, wall, height, lipT } = DIMS.tray;
  const s = new THREE.Shape();
  const x0 = -w / 2;
  const x1 = w / 2;
  // Shape y is world -z: the front of the tray (toward the grid) is +y here.
  const front = d / 2;
  const back = -d / 2;
  const rc = 0.9;
  s.moveTo(x0, front);
  s.lineTo(x0, back + rc);
  s.quadraticCurveTo(x0, back, x0 + rc, back);
  s.lineTo(x1 - rc, back);
  s.quadraticCurveTo(x1, back, x1, back + rc);
  s.lineTo(x1, front);
  s.lineTo(x1 - wall, front);
  s.lineTo(x1 - wall, back + wall);
  s.lineTo(x0 + wall, back + wall);
  s.lineTo(x0 + wall, front);
  s.closePath();
  void lipT;
  return slab(s, w, d, height, 0.12);
}

/* ---------- the kit ---------- */

function useProcedural(fonts: DeskFonts): FunnelKit {
  const gl = useThree((s) => s.gl);
  return useMemo(() => {
    const tex = (c: HTMLCanvasElement) => printTexture(c, gl);

    const cream = plastic("#ffffff");
    cream.roughness = 0.36;
    cream.clearcoat = 0.6;
    cream.clearcoatRoughness = 0.22;

    const yellowPaper = new THREE.MeshPhysicalMaterial({
      color: DESK_COLORS.yellow,
      roughness: 0.46,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
    });

    // Steel rule: printed top, bare steel edges, a hanging hole near the left end.
    const ruleShape = roundedRect(DIMS.rule.length, DIMS.rule.width, 0.3);
    const hole = new THREE.Path();
    hole.absarc(-DIMS.rule.length / 2 + 1.1, 0, 0.3, 0, Math.PI * 2, true);
    ruleShape.holes.push(hole);
    const ruleGeo = slab(ruleShape, DIMS.rule.length, DIMS.rule.width, DIMS.rule.thickness, 0.05);
    const ruleFace = new THREE.MeshPhysicalMaterial({ map: tex(P.paintRule(fonts)), metalness: 0.55, roughness: 0.34 });
    const ruleEdge = metal("#b8bdc2", 0.26);

    // Score strip: printed card.
    const stripGeo = rectSlab(DIMS.strip.length, DIMS.strip.width, DIMS.strip.thickness, 0.12);
    const stripFace = new THREE.MeshStandardMaterial({ map: tex(P.paintStrip(fonts)), roughness: 0.7 });
    const stripEdge = matte("#1b1b1c", 0.8);

    // Tray: moulded graphite plastic, satin walls that catch the light, a darker floor, a low front lip.
    const { w, d, wall, lipT, lipH, floor } = DIMS.tray;
    const trayMat = new THREE.MeshPhysicalMaterial({
      color: "#4a4b4f",
      roughness: 0.42,
      clearcoat: 0.55,
      clearcoatRoughness: 0.3,
    });
    const trayFloorMat = new THREE.MeshPhysicalMaterial({ color: "#3c3d41", roughness: 0.72 });
    const trayFloor = rectSlab(w, d, floor, 0.9, 0.04);
    const lip = rectSlab(w - 2 * wall + 0.02, lipT, lipH - floor + 0.02, 0.08, 0.04);

    // Peg board: a walnut base, a top plate with pockets and holes, engraved.
    const B = DIMS.board;
    const plate = roundedRect(BOARD_W, BOARD_D, 0.55);
    for (let s = 0; s < LAUNCH; s++) {
      const [px, pz] = pocketLocal(s);
      const p = new THREE.Path();
      p.absarc(px, -pz, B.pocketR, 0, Math.PI * 2, true);
      plate.holes.push(p);
      for (let t = 0; t < TESTS; t++) {
        const [hx, hz] = holeLocal(s, t);
        const hp = new THREE.Path();
        hp.absarc(hx, -hz, B.holeR, 0, Math.PI * 2, true);
        plate.holes.push(hp);
      }
    }
    const plateGeo = slab(plate, BOARD_W, BOARD_D, B.plate, 0.03);
    const baseGeo = rectSlab(BOARD_W, BOARD_D, B.base, 0.55, 0.06);
    const walnutTex = tex(P.paintWalnut());
    walnutTex.wrapS = walnutTex.wrapT = THREE.RepeatWrapping;
    walnutTex.repeat.set(2, 1.3);
    const plateFace = new THREE.MeshStandardMaterial({ map: tex(P.paintBoard(fonts)), roughness: 0.62 });
    const walnutFace = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.7 });
    const walnutEdge = matte("#4b3323", 0.66);

    return {
      token: { geometry: tokenGeometry(), material: cream },
      sticker: {
        geometry: new THREE.CylinderGeometry(DIMS.sticker.r, DIMS.sticker.r, DIMS.sticker.h, 48).translate(0, DIMS.sticker.h / 2, 0),
        material: yellowPaper,
      },
      pegSolid: { geometry: pegGeometry(), material: plastic(DESK_COLORS.yellow) },
      pegHollow: { geometry: ringGeometry(), material: plastic("#f1ede4") },
      rule: [{ geometry: ruleGeo, material: [ruleFace, ruleEdge] }],
      strip: [{ geometry: stripGeo, material: [stripFace, stripEdge] }],
      tray: [
        { geometry: trayFloor, material: [trayFloorMat, trayMat] },
        { geometry: trayWalls(), material: [trayMat, trayMat], position: [0, floor - 0.02, 0] },
        { geometry: lip, material: [trayMat, trayMat], position: [0, floor - 0.02, -d / 2 + lipT / 2] },
      ],
      board: [
        { geometry: baseGeo, material: [walnutFace, walnutEdge] },
        { geometry: plateGeo, material: [plateFace, walnutEdge], position: [0, B.base - 0.002, 0] },
      ],
    };
  }, [gl, fonts]);
}

/** The objects for one canvas. Replace the body to load Blender models instead (see above). */
export function useFunnelKit(fonts: DeskFonts): FunnelKit {
  const kit = useProcedural(fonts);
  useEffect(
    () => () => {
      const seen = new Set<object>();
      const drop = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
        if (!seen.has(g)) {
          seen.add(g);
          g.dispose();
        }
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (seen.has(mat)) continue;
          seen.add(mat);
          const map = (mat as THREE.MeshStandardMaterial).map;
          if (map) map.dispose();
          mat.dispose();
        }
      };
      for (const a of [kit.token, kit.sticker, kit.pegSolid, kit.pegHollow]) drop(a.geometry, a.material);
      for (const parts of [kit.rule, kit.strip, kit.tray, kit.board]) for (const p of parts) drop(p.geometry, p.material);
    },
    [kit],
  );
  // The tray is modelled in Blender (tools/blender/build_tray.py): walnut walls and a felt floor
  // with baked grain and occlusion, built to DIMS.tray.
  const trayModel = useGLTF("/v4/models/tray.glb", false);
  return useMemo(() => {
    const tray: Part[] = [];
    trayModel.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) tray.push({ geometry: m.geometry, material: m.material });
    });
    return { ...kit, tray: tray.length ? tray : kit.tray };
  }, [kit, trayModel]);
}

useGLTF.preload("/v4/models/tray.glb", false);

/* ---------- renderers ---------- */

/** Meshes of one object, at its origin; the scene moves the group around them. */
export function Parts({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <mesh
          key={i}
          geometry={p.geometry}
          material={p.material}
          position={p.position as [number, number, number] | undefined}
          rotation={p.rotation as [number, number, number] | undefined}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}

/**
 * Many copies of one asset. The scene writes the instance matrices; `tint` gives each copy a
 * slightly different cream, the way moulded plastic varies from batch to batch.
 */
export function Instanced({
  asset,
  count,
  meshRef,
  tint = false,
}: {
  asset: Asset;
  count: number;
  meshRef: RefObject<THREE.InstancedMesh | null>;
  tint?: boolean;
}) {
  useEffect(() => {
    const m = meshRef.current;
    if (!m) return;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) m.setMatrixAt(i, hide);
    m.instanceMatrix.needsUpdate = true;
    if (!tint) return;
    let s = 0x5eed;
    const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      c.setHSL(0.118 + (rand() - 0.5) * 0.01, 0.66 + (rand() - 0.5) * 0.08, 0.885 + (rand() - 0.5) * 0.02);
      m.setColorAt(i, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [meshRef, count, tint, asset]);
  return (
    <instancedMesh
      ref={meshRef}
      args={[asset.geometry, asset.material, count]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  );
}

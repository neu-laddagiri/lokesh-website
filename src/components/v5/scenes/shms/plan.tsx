"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { printTexture } from "@/components/v4/desk/kit/materials";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { settle, span, type StoryClock } from "@/components/v5/story/clock";
import { roleOf, type Part, type Roles } from "./kit";
import { INSTALL_SPANS, PLACE, PLAN, WARD_ROOMS } from "./layout";
import { paintFloor, paintTitle } from "./print";
import { BUILD, GO_LIVE_DAY, playhead } from "./steps";

/*
 * The plan model: a birch ply base, a white floor plate with the wards printed on it, foam-board walls cut 2 cm high,
 * glazed windows, and the title block that says the hospital is fictional. Plan coordinates: the kit's parts are
 * already there; the group sits behind the board.
 */

const N = WARD_ROOMS.length;

type WardUniforms = {
  uRect: { value: THREE.Vector4[] };
  uDoorHi: { value: number[] };
  uFill: { value: number[] };
  uLive: { value: number };
  uGlow: { value: number };
};

/**
 * The printed floor, with each ward able to light up: as the plan installs a ward's devices its floor fills with pale
 * yellow from the door inward (the install's progress), and at go-live every installed ward turns full yellow (and
 * glows a little under the night lamp).
 */
function wardFloor(map: THREE.Texture, u: WardUniforms) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.86 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPlan;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlan = position.xz;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec4 uRect[${N}];
        uniform float uDoorHi[${N}];
        uniform float uFill[${N}];
        uniform float uLive;
        uniform float uGlow;
        varying vec2 vPlan;
        float wardLit() {
          float lit = 0.0;
          for (int i = 0; i < ${N}; i++) {
            vec4 r = uRect[i];
            if (vPlan.x >= r.x && vPlan.x <= r.z && vPlan.y >= r.y && vPlan.y <= r.w) {
              float q = uDoorHi[i] > 0.5 ? (r.w - vPlan.y) / (r.w - r.y) : (vPlan.y - r.y) / (r.w - r.y);
              float f = uFill[i] * 1.12;
              lit = 1.0 - smoothstep(f - 0.08, f, q);
            }
          }
          return lit;
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float wardLight = wardLit();
        vec3 wardTint = mix(vec3(1.0, 0.91, 0.6), vec3(1.0, 0.76, 0.13), uLive);
        diffuseColor.rgb *= mix(vec3(1.0), wardTint, wardLight);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += wardLight * mix(0.14, 1.0, uLive) * uGlow * vec3(1.0, 0.66, 0.06);`,
      );
  };
  m.customProgramCacheKey = () => "shms-wards";
  return m;
}

/** Each ward's fill from the playhead (working days), and go-live. */
function lightWards(u: WardUniforms, day: number, glow: number) {
  for (const w of INSTALL_SPANS) {
    const f = span(day, w.s, w.e);
    for (const ward of w.wards) u.uFill.value[ward - 1] = f;
  }
  u.uLive.value = span(day, GO_LIVE_DAY - 0.6, GO_LIVE_DAY);
  u.uGlow.value = glow;
}

/** The walls and windows rise from the plate as the story opens. */
function raise(g: THREE.Object3D | null, k: number) {
  if (!g) return;
  g.visible = k > 0;
  g.scale.set(1, Math.max(0.001, k), 1);
}

function Meshes({ part, roles, shadows = true }: { part: Part | undefined; roles: Roles; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={roleOf(roles, p.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

export function Plan({
  clock,
  kit,
  roles,
  fonts,
  dark,
  narrow,
}: {
  clock: StoryClock;
  kit: Map<string, Part>;
  roles: Roles;
  fonts: DeskFonts;
  dark: boolean;
  narrow: boolean;
}) {
  const gl = useThree((s) => s.gl);
  const walls = useRef<THREE.Group>(null);

  // Walls and glass, shifted so the group's origin is the floor: they scale up from it.
  const upright = useMemo(() => {
    const lift = (part: Part | undefined) => (part ?? []).map((p) => ({ geometry: p.geometry.clone().translate(0, -PLAN.floor, 0), role: p.role }));
    return { walls: lift(kit.get("Proto_Walls")), glass: lift(kit.get("Proto_Glass")) };
  }, [kit]);
  useEffect(() => () => [...upright.walls, ...upright.glass].forEach((p) => p.geometry.dispose()), [upright]);

  const prints = useMemo(() => {
    const unflipped = (c: HTMLCanvasElement) => {
      const t = printTexture(c, gl);
      t.flipY = false;
      return t;
    };
    const floor = unflipped(paintFloor(fonts, narrow ? 34 : 52));
    const title = unflipped(paintTitle(fonts, narrow ? 80 : 120));
    const uniforms: WardUniforms = {
      uRect: { value: WARD_ROOMS.map((w) => new THREE.Vector4(w.x0, w.z0, w.x1, w.z1)) },
      uDoorHi: { value: WARD_ROOMS.map((w) => (w.door === w.z1 ? 1 : 0)) },
      uFill: { value: WARD_ROOMS.map(() => 0) },
      uLive: { value: 0 },
      uGlow: { value: 0 },
    };
    return {
      floor,
      title,
      uniforms,
      floorMat: wardFloor(floor, uniforms),
      titleMat: new THREE.MeshStandardMaterial({ map: title, roughness: 0.8 }),
    };
  }, [fonts, gl, narrow]);
  useEffect(
    () => () => {
      prints.floor.dispose();
      prints.title.dispose();
      prints.floorMat.dispose();
      prints.titleMat.dispose();
    },
    [prints],
  );

  useFrame(() => {
    const t = clock.shown;
    raise(walls.current, settle(t, BUILD.walls[0], BUILD.walls[1]));
    lightWards(prints.uniforms, playhead(t), dark ? 1.7 : 0.22);
  });

  const floorPrint = kit.get("Print_Floor")?.[0];
  const titlePrint = kit.get("Print_Title")?.[0];
  return (
    <group position={[0, 0, PLACE.planZ]}>
      <Meshes part={kit.get("Proto_PlanBase")} roles={roles} />
      <Meshes part={kit.get("Proto_PlanPlate")} roles={roles} />
      <Meshes part={kit.get("Proto_TitleBoard")} roles={roles} />
      {floorPrint ? <mesh geometry={floorPrint.geometry} material={prints.floorMat} receiveShadow /> : null}
      {titlePrint ? <mesh geometry={titlePrint.geometry} material={prints.titleMat} receiveShadow /> : null}
      <group ref={walls} position={[0, PLAN.floor, 0]} visible={false}>
        <Meshes part={upright.walls} roles={roles} />
        <Meshes part={upright.glass} roles={roles} shadows={false} />
      </group>
    </group>
  );
}

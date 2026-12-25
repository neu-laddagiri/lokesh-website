"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { BakedEnvironment } from "@/components/v4/desk/kit/baked-env";
import { useDarkTheme, useDeskFonts, useNarrow, useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, usePointer } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { turnToward } from "@/components/v5/story/camera";
import { aimPins, gatherPins, type Pinned } from "./pin-tags";
import { PLACE_IDS, REGION_IDS } from "./places-data";
import { flyRig } from "./rig";
import { layTable, matGrid } from "./table";

/*
 * Four card reliefs on one table, cut from real elevation (tools/v5/geo/terrain.mjs, tools/blender/v5/build_terrain.py).
 * Units: desk centimetres, y = 0 on the sea, +x east, +z south. The land goes up once, then the camera flies to the pick.
 */

const MODELS = REGION_IDS.map((id) => `/v5/models/${id}-terrain.glb`);
useGLTF.preload(MODELS, false, true);

export type PlacesSceneProps = { stage: RefObject<HTMLDivElement | null>; pick: number; /** Stand back and show the whole table. */ all: boolean; onReady: () => void };

export default function PlacesScene({ stage, pick, all, onReady }: PlacesSceneProps) {
  return (
    <DeskCanvas stage={stage} className="sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} pick={pick} all={all} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, pick, all }: Omit<PlacesSceneProps, "onReady">) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const still = useReducedMotion();
  const fonts = useDeskFonts(stage);
  const gltfs = useGLTF(MODELS, false, true);
  const table = useMemo(() => layTable(gltfs.map((g) => g.scene)), [gltfs]);
  const rig = useMemo(() => flyRig(), []);
  const pointer = usePointer(stage);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const pins = useRef<Pinned>({ tags: [], taken: [] });
  const seen = useRef(false);
  const { gl, scene, get, invalidate } = useThree();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  useEffect(() => () => table.dispose(), [table]);
  useEffect(() => {
    if (!fonts) return;
    table.print(fonts.display);
    invalidate();
  }, [table, fonts, invalidate]);
  useEffect(() => {
    table.ink(dark ? "#efece5" : "#131313");
    invalidate();
  }, [table, dark, invalidate]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__places = get();
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.fov = 30;
    cam.near = 2;
    cam.far = 500;
    cam.updateProjectionMatrix();
  }, [get]);
  // Read again after a pick: the button's words, and so its width, change with it.
  useEffect(() => {
    pins.current = gatherPins(stage.current);
    invalidate();
  }, [stage, size.width, fonts, pick, all, invalidate]);
  useEffect(() => invalidate(), [still, invalidate]);
  // The land waits until a good part of the table is on screen.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const watch = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        seen.current = true;
        watch.disconnect();
        invalidate();
      },
      { threshold: 0.45 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [stage, invalidate]);
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => warmUp(gl, scene, camera).then(() => live && invalidate()), 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [gl, scene, camera, invalidate]);

  useFrame((_, dt) => {
    const step = Math.min(dt, 1 / 24);
    const to = !all && (still || table.risen()) ? pick : 0;
    const turning = turnToward(orbit.current, pointer.current, 0.09, 0.05, dt);
    const flying = rig.fly(camera, to, orbit.current, step, still);
    const rising = table.update(seen.current ? step : 0, PLACE_IDS[pick - 1] ?? null, still, rig.near());
    aimPins(pins.current, to, still || table.risen(), rig.near(), camera, size.width, size.height);
    if (turning || flying || rising) invalidate();
  });

  return (
    <>
      <Light dark={dark} narrow={narrow} />
      <primitive object={table.root} />
    </>
  );
}

function Light({ dark, narrow }: { dark: boolean; narrow: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const c = sun.current?.shadow.camera as THREE.OrthographicCamera | undefined;
    if (!c) return;
    c.left = -36;
    c.right = 36;
    c.top = 34;
    c.bottom = -34;
    c.near = 30;
    c.far = 160;
    c.updateProjectionMatrix();
  }, []);
  const map: [number, number] = narrow ? [1024, 1024] : [2048, 2048];
  const grid = useMemo(() => matGrid(), []);
  useEffect(() => () => grid.dispose(), [grid]);
  return (
    <>
      <BakedEnvironment intensity={dark ? 0.12 : 0.22} />
      <hemisphereLight args={["#9fb6f0", "#ccb8a4", dark ? 0.32 : 0.7]} />
      {/* The last sun of the day, low from the west-north-west: gold on the slopes, long blue shadows behind them. */}
      <directionalLight ref={sun} position={[-66, 50, -46]} intensity={dark ? 2.3 : 4.6} color="#ffdfb0" castShadow shadow-mapSize={map} shadow-bias={-0.0004} shadow-normalBias={0.03} />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.3, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <shadowMaterial transparent opacity={dark ? 0.5 : 0.3} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.295, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshBasicMaterial map={grid} color={dark ? "#efece5" : "#131313"} transparent opacity={dark ? 0.13 : 0.15} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { use, useEffect, useLayoutEffect, useMemo } from "react";

/*
 * The desk's studio environment, baked (tools/v4/env-bake). It used to be
 * built at runtime on every canvas: drei's <Environment> rendered four
 * Lightformers into a cube camera inside React's commit, then three filtered
 * it into a PMREM, compiling its filter shaders on the spot (100 ms or more of
 * main thread on the first canvas, several times that on a slow phone). The
 * bake keeps the PMREM's 32, 16 and 8 px levels (64 KB): the diffuse light
 * (the 8 px level) is the same, and the softer sharp end does not show from
 * the camera's height.
 */

const URL = "/v4/env/desk-env.bin";
const SIZES = [32, 16, 8] as const;

let pending: Promise<Uint16Array> | null = null;

/** The baked levels as RGBA half floats: level-major, then the six cube faces. */
function loadEnvironment(): Promise<Uint16Array> {
  pending ??= fetch(URL)
    .then((r) => {
      if (!r.ok) throw new Error(`desk environment: ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => new Uint16Array(b));
  return pending;
}

/** Starts the download early, e.g. while the scene's own chunk is loading. */
export function preloadDeskEnvironment() {
  if (typeof window !== "undefined") void loadEnvironment().catch(() => {});
}

function environmentTexture(data: Uint16Array) {
  const faces = Array.from({ length: 6 }, () => ({
    width: SIZES[0],
    height: SIZES[0],
    mipmaps: [] as { data: Uint16Array; width: number; height: number }[],
  }));
  let o = 0;
  for (const size of SIZES) {
    for (const face of faces) {
      const n = size * size * 4;
      face.mipmaps.push({ data: data.subarray(o, o + n), width: size, height: size });
      o += n;
    }
  }
  // Uncompressed RGBA in three's compressed-cube path: each face carries its own
  // mip chain, which is the layout a PMREM texture's program reads its size from.
  const texture = new THREE.CompressedCubeTexture(
    faces as unknown as THREE.CompressedTexture[],
    THREE.RGBAFormat as unknown as THREE.CompressedPixelFormat,
    THREE.HalfFloatType,
  );
  texture.isPMREMTexture = true;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Sets the baked environment on this canvas's scene. Suspends until the file
 * has loaded, so the canvas compiles its materials with the environment in
 * place and never recompiles when it arrives.
 */
export function BakedEnvironment({ intensity }: { intensity: number }) {
  const data = use(loadEnvironment());
  const get = useThree((s) => s.get);
  const texture = useMemo(() => environmentTexture(data), [data]);

  useLayoutEffect(() => {
    const { scene } = get();
    scene.environment = texture;
    return () => {
      if (scene.environment === texture) scene.environment = null;
    };
  }, [get, texture]);

  useLayoutEffect(() => {
    get().scene.environmentIntensity = intensity;
    get().invalidate();
  }, [get, intensity]);

  useEffect(() => () => texture.dispose(), [texture]);
  return null;
}

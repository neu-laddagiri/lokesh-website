"use client";

import { use } from "react";
import { useThree } from "@react-three/fiber";
import { yieldToMain } from "./hooks";

/** Runs one piece of a build after giving the browser a turn. */
export type Step = <R>(make: () => R) => Promise<R>;

const step: Step = async (make) => {
  await yieldToMain();
  return make();
};

const built = new WeakMap<object, Map<string, Promise<unknown>>>();

/**
 * A scene's heavy parts (printed canvases, extruded shapes), built as a run of short tasks, with
 * the scene suspended until they are ready. Built inside one render they were single tasks of a
 * second or more on a phone, long enough to hold up taps and scrolling.
 *
 * The result is kept per canvas (per WebGL renderer) under `key`, so re-renders and remounts in
 * the same canvas reuse it, and it is dropped with the canvas. `key` must name every input the
 * build reads (fonts, density, data).
 */
export function useStepped<T>(key: string, build: (step: Step) => Promise<T>): T {
  const gl = useThree((s) => s.gl);
  let byKey = built.get(gl);
  if (!byKey) built.set(gl, (byKey = new Map()));
  let pending = byKey.get(key) as Promise<T> | undefined;
  if (!pending) byKey.set(key, (pending = build(step)));
  return use(pending);
}

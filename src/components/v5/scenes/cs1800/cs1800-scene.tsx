"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useDarkTheme, useDeskFonts } from "@/components/v4/desk/kit/hooks";
import { printTexture } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { PEG_COUNT, createGraphStore, edgesOf, graphLabel, graphStats, scriptedBands, type GraphStore } from "./graph";
import { useKit } from "./kit";
import { LABELS } from "./labels";
import { HOOPS, HOOP, PEGS, TOP, type V3 } from "./layout";
import { atlasCanvas, paintAtlas, type Fonts } from "./paint";
import { useLease } from "./parts";
import { Pegs } from "./pegs";
import { Board, Dominoes, Growth, Rack, Venn, countA, countB, nAt, type Anchors } from "./stations";
import { STEP } from "./steps";

/* ---------------------------------------------------------------- the camera */

/** A pose round a point: dist from it, az degrees round from the front (+ toward +x), el degrees up. */
function orbit(look: V3, dist: number, az: number, el: number, fit: number): Pose {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.sin(a) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(a) * Math.cos(e)],
    look,
    fit,
  };
}

const WHOLE: V3 = [0, 3.5, -0.5];
const DOMINOES: V3 = [24, 2, 15];
const WIRES: V3 = [23, 8.5, -12.5];
const SHOTS: readonly Shot[] = [
  // The whole board: far enough that a wide frame (the finished model on a course page) holds its height, with fit
  // standing back further on the story's squarer stage and on phones.
  ...hold(STEP.course, orbit(WHOLE, 126, 5, 47, 1.19), orbit(WHOLE, 126, -2, 46, 1.19), 0, 0.97),
  ...hold(STEP.logic, orbit([-25, 8, -14.5], 50, 20, 24, 1.0), orbit([-25, 8, -14.5], 50, 13, 25, 1.0)),
  ...hold(STEP.sets, orbit([-24.5, 2, 13.8], 48, -5, 50, 1.2), orbit([-24.5, 2, 13.8], 48, 2, 52, 1.2)),
  // From the front left and above: the fallen dominoes show their numbers.
  ...hold(STEP.induction, orbit(DOMINOES, 39, -24, 33, 1.25), orbit(DOMINOES, 39, -17, 35, 1.25)),
  ...hold(STEP.graph, orbit([0, 2.5, -1.2], 50, 7, 50, 1.0), orbit([0, 2.5, -1.2], 50, -1, 52, 1.0)),
  // From the front right: the wires rise left to right with their depths apart, and the pegs stay out of the frame.
  ...hold(STEP.growth, orbit(WIRES, 54, 24, 15, 1.2), orbit(WIRES, 54, 17, 17, 1.2)),
  ...hold(STEP.board, orbit(WHOLE, 126, -6, 48, 1.2), orbit(WHOLE, 126, -12, 47, 1.2), 0.3, 0.97),
];

/* ---------------------------------------------------------------- words on the model */

/** Where each label is pinned. The moving parts rewrite theirs every frame (the arrays are the scene's own). */
function makeAnchors(): Anchors {
  const [ax, az] = HOOPS[0];
  const [bx, bz] = HOOPS[1];
  const mid = (ax + bx) / 2;
  const capTop = TOP + 3.6 + 0.9;
  return new Map<string, [number, number, number]>([
    ["topics", [PEGS[1][0], capTop, PEGS[1][1]]],
    ["same", [0, 0, 0]],
    ["setA", [ax - HOOP.R * 0.55, TOP + 1.4, az - HOOP.R * 0.75]],
    ["setB", [bx + HOOP.R * 0.55, TOP + 1.4, bz - HOOP.R * 0.75]],
    ["both", [mid, TOP + 0.4, az + 4.9]],
    ["union", [mid, TOP + 1.2, az - HOOP.R - 0.4]],
    ["base", [0, 0, 0]],
    ["inductive", [0, 0, 0]],
    ["graph", [PEGS[1][0], capTop, PEGS[1][1]]],
    ["graph2", [PEGS[1][0], capTop, PEGS[1][1]]],
    ["n", [0, 0, 0]],
    ["c-log", [0, 0, 0]],
    ["c-lin", [0, 0, 0]],
    ["c-nlogn", [0, 0, 0]],
    ["c-sq", [0, 0, 0]],
    ["c-exp", [0, 0, 0]],
  ]);
}

/** The words the scene writes: running counts, and the graph's answer. */
function labelText(id: string, t: number, store: GraphStore): string | null {
  switch (id) {
    case "topics": {
      const reached = graphStats(edgesOf(scriptedBands(t))).depth.filter((d) => d >= 0).length;
      return reached >= PEG_COUNT ? "All 9 topics, in order" : `${reached} of 9 topics`;
    }
    case "setA":
      return `A: ${countA(t)}`;
    case "setB":
      return `B: ${countB(t)}`;
    case "graph":
    case "graph2":
      return graphLabel(graphStats(edgesOf(store.bands(t))));
    case "n":
      return `n = ${Math.round(nAt(t))}`;
    default:
      return null;
  }
}

/* ---------------------------------------------------------------- the scene */

export default function Cs1800Scene({ stage, clock, onReady }: SceneProps) {
  // The canvas shows once the board has arrived, compiled and drawn (World calls onReady), not at the desk's first frame.
  return (
    <DeskCanvas stage={stage} className="c18-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock, onReady }: SceneProps) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const store = useMemo(() => createGraphStore(), []);
  const anchors = useMemo(() => makeAnchors(), []);
  const atlas = useMemo(() => {
    const canvas = atlasCanvas();
    return { canvas, texture: printTexture(canvas, gl) };
  }, [gl]);
  useLease(atlas);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    name: "cs1800",
    warm: [fonts],
    text: (id, t) => labelText(id, t, store),
  });

  // The small prints, once the faces have loaded.
  useEffect(() => {
    if (!fonts) return;
    paintPrints(atlas, fonts);
    invalidate();
  }, [fonts, atlas, invalidate]);

  // The board stays out of every frame until its shaders have compiled off the main thread and its prints are
  // uploaded: a frame that drew it sooner would compile each shader on first use, inside that frame (most of a second).
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!fonts || shown) return;
    let live = true;
    const id = window.setTimeout(() => {
      const { scene, camera } = get();
      Promise.all([warmUp(gl, scene, camera), warmShadows(gl, scene, camera, atlas.texture)]).then(() => {
        if (live) setShown(true);
      });
    }, 0);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [fonts, shown, gl, get, atlas]);
  // Then the canvas shows, once a frame has drawn the board.
  const announced = useRef(false);
  useEffect(() => {
    if (!shown || announced.current) return;
    let live = true;
    invalidate();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!live || announced.current) return;
        announced.current = true;
        onReady();
      }),
    );
    return () => {
      live = false;
    };
  }, [shown, invalidate, onReady]);

  return (
    <>
      {/* A high sun in front: the stand and the wires face the camera, and a sun from behind would leave them dark. */}
      <DeskLights dark={dark} pointer={pointer} areaW={80} areaH={56} sun={[-38, 42]} lampRest={() => [look.x, look.z]} />
      <group visible={shown}>
        <Board kit={kit} fonts={fonts} />
        <Pegs kit={kit} atlas={atlas.texture} clock={clock} store={store} stage={stage} />
        <Rack kit={kit} atlas={atlas.texture} clock={clock} anchors={anchors} />
        <Venn kit={kit} clock={clock} />
        <Dominoes kit={kit} atlas={atlas.texture} clock={clock} anchors={anchors} />
        <Growth kit={kit} clock={clock} anchors={anchors} />
      </group>
    </>
  );
}

/**
 * The shadow pass draws casters with three's own depth material, built on first use, inside a frame. Compiles the
 * same programs ahead (a depth material for plain parts and one for printed parts, back faces, into a render target,
 * under the scene's lights) so the board's first frame finds them ready.
 */
async function warmShadows(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, map: THREE.Texture) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mats = [new THREE.MeshDepthMaterial({ side: THREE.BackSide }), new THREE.MeshDepthMaterial({ side: THREE.BackSide, map })];
  const temp = new THREE.Scene();
  for (const m of mats) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    temp.add(mesh);
  }
  const was = gl.getRenderTarget();
  gl.setRenderTarget(target);
  // Parameters are read now, with the target bound; the compile then finishes off the main thread.
  const done = gl.compileAsync(temp, camera, scene);
  gl.setRenderTarget(was);
  await done.catch(() => undefined);
  target.dispose();
  geo.dispose();
  // A program goes when its last material does: these stay until the shadow pass has taken the programs up.
  window.setTimeout(() => mats.forEach((m) => m.dispose()), 5000);
}

function paintPrints(atlas: { canvas: HTMLCanvasElement; texture: THREE.Texture }, fonts: Fonts) {
  paintAtlas(atlas.canvas, fonts);
  atlas.texture.needsUpdate = true;
}

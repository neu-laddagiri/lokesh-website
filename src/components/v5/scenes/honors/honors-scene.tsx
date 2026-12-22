"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo } from "react";
import { useDarkTheme } from "@/components/v4/desk/kit/hooks";
import { metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { hold, type Shot } from "@/components/v5/story/camera";
import { settle, span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { LABELS, LABEL_AT } from "./labels";
import { BASE, BEYOND_PINS, MINE, ORG_PINS, PIN, SIZE, STRINGS, STRING_CM, anchorOf } from "./layout";
import { paintGrain, paintPly } from "./paint";
import { PIN_AT, PIN_FALL, STEP, STRING_FROM, STRING_SPEED, settleWindow } from "./steps";

const MAP = "/v5/models/honors-map.glb";
const PIN_GLB = "/v5/models/map-pin.glb";

/*
 * Units: centimetres on the desk. The map is 71.9 x 55.3 cm (1 cm = 1.35 km) on a birch base with a 4 cm margin;
 * north is -Z, so a camera to the south (+Z) reads it the right way up. Wide shots are framed for the desktop stage
 * (about square): `fit` 1 keeps the whole table inside narrower stages.
 */
const SHOTS: readonly Shot[] = [
  ...hold(STEP.project, { pos: [12.7, 126, 103.6], look: [2, 1.5, 3], fit: 1 }, { pos: [5.2, 122, 109], look: [2, 1.5, 3], fit: 1 }, 0, 0.97),
  ...hold(STEP.me, { pos: [-19.8, 65.4, 52.6], look: [-10.8, 2, -12.8], fit: 1 }, { pos: [-14.5, 64.5, 55.2], look: [-10.8, 2, -12.8], fit: 1 }),
  ...hold(STEP.issue, { pos: [5.1, 65.5, 63.5], look: [-10.8, 2, -11.3], fit: 1 }, { pos: [-0.9, 64.6, 66.3], look: [-10.8, 2, -11.3], fit: 1 }),
  ...hold(STEP.orgs, { pos: [-16.7, 118, 108], look: [2, 1.5, 0], fit: 1 }, { pos: [-8.4, 115, 112], look: [2, 1.5, 0], fit: 1 }),
  ...hold(STEP.beyond, { pos: [-21, 44, 98], look: [-5, 1.5, 22], fit: 1 }, { pos: [-13, 42, 100], look: [-5, 1.5, 22], fit: 1 }),
  ...hold(STEP.next, { pos: [7.4, 128, 104.7], look: [2, 1.5, 3], fit: 1 }, { pos: [-1.2, 124, 109], look: [2, 1.5, 3], fit: 1 }, 0.3, 0.97),
];

export default function HonorsScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="hn-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: Pick<SceneProps, "stage" | "clock">) {
  const dark = useDarkTheme();
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: LABEL_AT,
    near: 2,
    far: 900,
    name: "honors",
  });
  return (
    <>
      {/* A sun in front, to the south-west: the cut edges of the cards face the camera and catch it, so each step up reads
          as a thin lit edge, and the shadows fall away behind the land instead of drawing a dark line under every contour. */}
      <DeskLights dark={dark} pointer={pointer} areaW={BASE.w} areaH={BASE.h} sun={[-46, 72]} lampRest={() => [look.x, look.z]} />
      <MapTable clock={clock} />
      <Pins clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- the map table */

type Layer = { obj: THREE.Object3D; k: number; y: number };

/** The cards are laid on the sea board one by one, the coast first: each drops in flat and stops. */
function settleLayers(layers: readonly Layer[], t: number) {
  for (const l of layers) {
    const w = settleWindow(l.k);
    const s = span(t, w.from, w.to);
    l.obj.visible = t >= w.from;
    l.obj.position.y = l.y + (1 - s * s) * 24;
  }
}

/** The card stock, from the coast up (one per 30 m). */
const LAND_TINTS = ["#f5f1e9", "#efe8d9", "#e8dec9", "#e0d2b7", "#d7c5a5", "#cdb893", "#c3ab82"] as const;

/** Which contour card a mesh belongs to (its node is "Layer_0k"), or null. */
function layerOf(o: THREE.Object3D) {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) {
    const m = /^Layer_(\d+)/.exec(n.name);
    if (m) return Number(m[1]);
  }
  return null;
}

function setUniform(u: { value: number }, v: number) {
  u.value = v;
}

function showWhen(o: THREE.Object3D | null, on: boolean) {
  if (o) o.visible = on;
}

/** A thread that runs out from its hometown: fragments past `uDraw` (0 to 1 along it) are not drawn yet. */
function threadMaterial(draw: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ color: "#cf3d2d", roughness: 0.72 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDraw = draw;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aRun;\nvarying float vRun;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRun = aRun;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uDraw;\nvarying float vRun;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vRun > uDraw) discard;");
  };
  m.customProgramCacheKey = () => "honors-thread";
  return m;
}

function MapTable({ clock }: { clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const gltf = useGLTF(MAP, false, true);

  const parts = useMemo(() => {
    // A copy per canvas: the story and the finished model can share a page, and each settles its own cards.
    const scene = gltf.scene.clone(true);
    // Card a shade darker for each 30 m up, as a layered model is built from card stock: the coast lightest.
    const cards = LAND_TINTS.map((c) => withFibres(new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 }), SIZE.w, SIZE.h, 0.3));
    const edges = LAND_TINTS.map((c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.92), roughness: 0.9 }));
    const cardEdge = edges[0];
    const sea = withFibres(new THREE.MeshStandardMaterial({ color: "#a7bac5", roughness: 0.8 }), SIZE.w, SIZE.h, 0.25);
    const grainMap = printTexture(paintGrain(), gl);
    grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping;
    grainMap.repeat.set(BASE.w / 20, BASE.h / 20);
    const ply = new THREE.MeshStandardMaterial({ color: "#e6d8bf", map: grainMap, roughness: 0.62 });
    const plyMap = printTexture(paintPly(), gl);
    plyMap.wrapS = plyMap.wrapT = THREE.RepeatWrapping;
    // Eight plies up the 1.2 cm edge, two to a tile.
    plyMap.repeat.set(1, 4);
    const plyEdge = new THREE.MeshStandardMaterial({ map: plyMap, roughness: 0.74 });
    const draws = STRINGS.map(() => ({ value: 0 }));
    const threads = draws.map((d) => threadMaterial(d));

    const layers: Layer[] = [];
    const strings: (THREE.Object3D | null)[] = STRINGS.map(() => null);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      // The role is the Blender material's name, kept on first sight (the swap below would hide it on a rerun).
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      if (role === "Thread") {
        let n: THREE.Object3D | null = o;
        while (n && !n.name.startsWith("String_")) n = n.parent;
        const k = STRINGS.indexOf((n?.name.slice(7) ?? "") as (typeof STRINGS)[number]);
        if (k < 0) return;
        const uv = g.attributes.uv;
        const run = new Float32Array(uv.count);
        for (let i = 0; i < uv.count; i++) run[i] = uv.getX(i);
        g.setAttribute("aRun", new THREE.BufferAttribute(run, 1));
        o.material = threads[k];
        strings[k] = o;
        return;
      }
      const k = layerOf(o);
      if (role === "Card") o.material = cards[Math.min(k ?? 0, cards.length - 1)];
      else if (role === "CardEdge") o.material = k === null ? cardEdge : edges[Math.min(k, edges.length - 1)];
      else o.material = role === "Sea" ? sea : role === "Ply" ? ply : plyEdge;
      o.castShadow = role !== "Ply" && role !== "Sea";
      o.receiveShadow = true;
    });
    for (const c of scene.children) {
      const m = /^Layer_(\d+)/.exec(c.name);
      if (m) layers.push({ obj: c, k: Number(m[1]), y: (c.userData.baseY ??= c.position.y) });
    }
    return { scene, layers, strings, draws, maps: [grainMap, plyMap], mats: [...cards, ...edges, sea, ply, plyEdge, ...threads] };
  }, [gltf, gl]);

  useEffect(
    () => () => {
      for (const m of parts.mats) m.dispose();
      for (const t of parts.maps) t.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const t = clock.shown;
    settleLayers(parts.layers, t);
    STRINGS.forEach((id, k) => {
      const d = span(t, STRING_FROM, STRING_FROM + STRING_CM[id] / STRING_SPEED);
      setUniform(parts.draws[k], d);
      showWhen(parts.strings[k], d > 0);
    });
  });

  return <primitive object={parts.scene} />;
}

/* ---------------------------------------------------------------- the pins */

/** Real pins never stand quite straight: a small fixed lean each (radians, about x and z). */
const LEAN: Readonly<Record<string, readonly [number, number]>> = {
  weymouth: [0.03, -0.04],
  milford: [-0.04, 0.02],
  northeastern: [0.05, -0.05],
  bch: [-0.04, -0.06],
  // Pushed in beside the hospital's: leans away from it.
  dwl: [0.07, 0.12],
  mym: [0.02, 0.05],
  home: [-0.03, -0.02],
  jed: [0.03, 0.06],
  ctl: [-0.02, -0.05],
};

function placePin(g: THREE.Object3D, id: string, t: number) {
  const at = PIN_AT[id];
  const [x, y, z] = anchorOf(id);
  g.visible = t >= at;
  if (!g.visible) return;
  // Falls, lands on its point, then goes in.
  const s = span(t, at, at + PIN_FALL);
  const fall = (1 - s) * (1 - s) * 16;
  const press = settle(t, at + PIN_FALL, at + PIN_FALL + 0.05);
  g.position.set(x, y + fall - PIN.push * press, z);
  const [lx, lz] = LEAN[id] ?? [0, 0];
  g.rotation.set(lx * press, 0, lz * press);
}

function Pins({ clock }: { clock: StoryClock }) {
  const { scene } = useGLTF(PIN_GLB, false, true);
  const pins = useMemo(() => {
    const mats = { mine: plastic("#ffd21f"), org: plastic("#4b50b8"), needle: metal("#c9ccd0", 0.25) };
    const make = (id: string, head: THREE.Material) => {
      const c = scene.clone(true);
      c.scale.setScalar(PIN.scale);
      c.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
          o.material = role === "Metal" ? mats.needle : head;
          o.castShadow = true;
        }
      });
      const g = new THREE.Group();
      g.add(c);
      g.visible = false;
      return { id, g };
    };
    const list = [
      ...MINE.map((id) => make(id, mats.mine)),
      ...ORG_PINS.map((id) => make(id, mats.org)),
      ...BEYOND_PINS.map((id) => make(id, mats.org)),
    ];
    return { list, mats };
  }, [scene]);
  useEffect(() => () => Object.values(pins.mats).forEach((m) => m.dispose()), [pins]);
  useFrame(() => {
    const t = clock.shown;
    for (const p of pins.list) placePin(p.g, p.id, t);
  });
  return (
    <>
      {pins.list.map((p) => (
        <primitive key={p.id} object={p.g} />
      ))}
    </>
  );
}

useGLTF.preload(MAP, false, true);
useGLTF.preload(PIN_GLB, false, true);

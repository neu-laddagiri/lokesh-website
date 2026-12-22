"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { paintProjectCard, type DeskFonts } from "../../desk/paint";
import { rectSlab, roundedRect } from "../../desk/kit/geometry";
import { coatedCard, matte, printTexture } from "../../desk/kit/materials";
import { useStepped } from "../../desk/kit/stepped";
import { CARD } from "./deck-layout";
import type { CardPrint } from "./deck-data";

/**
 * Every three.js geometry, material, and texture in the deck chapter is built
 * here, behind one hook. The scene only places and lights what this returns.
 *
 * Swapping in a modelled card body: replace `makeCardBody`. It receives the
 * card's printed face as a texture and returns an Object3D in this frame:
 * - centimetres; footprint CARD.w x CARD.d (6.3 x 8.8) centred on the origin,
 *   x across the face, z down it (the printed top edge toward -z);
 * - the bottom on y = 0 and the print surface at y = CARD.t;
 * - `face` mapped 0..1 over the print surface, canvas top toward -z.
 * A GLB version would clone its scene, find the print surface by name, set
 * that mesh's material map to `face`, and turn on shadows. The sheen overlay
 * floats just above y = CARD.t and keeps working if the outline stays.
 */

export type SheenState = {
  /** Band direction in card space (unit), its offset from the centre (-1..1), strength 0..1. */
  bandX: number;
  bandZ: number;
  offset: number;
  amount: number;
  /** Pointer hotspot in card space (-1..1) and its strength. */
  hotX: number;
  hotZ: number;
  hot: number;
};

export type DeckObjects = {
  /** One body per print, in print order. Place each inside the card's group. */
  bodies: readonly THREE.Object3D[];
  /** One sheen overlay per card, already sitting on the print surface. */
  sheens: readonly THREE.Object3D[];
  setSheen(i: number, s: SheenState): void;
  /** Overall sheen gain: lower at night, when only the lamp lights the desk. */
  setSheenGain(g: number): void;
};

type Shared = { geometry: THREE.BufferGeometry; edge: THREE.Material };

/** The seam for a Blender card: one body with `face` printed on top. */
function makeCardBody(shared: Shared, face: THREE.Texture): THREE.Object3D {
  const body = new THREE.Mesh(shared.geometry, [coatedCard(face), shared.edge]);
  body.name = "card-body";
  body.castShadow = true;
  body.receiveShadow = true;
  return body;
}

const ASPECT = (CARD.w / CARD.d).toFixed(4);

const SHEEN_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = vec2(position.x / ${(CARD.w / 2).toFixed(4)}, position.z / ${(CARD.d / 2).toFixed(4)});
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// A soft band of light with a thin bright edge, plus a glow under the pointer.
// Added on top of the print, the way gloss lifts black ink and whitens yellow.
const SHEEN_FRAG = /* glsl */ `
uniform vec4 uBand;
uniform vec4 uHot;
uniform float uGain;
varying vec2 vP;
void main() {
  vec2 p = vP * vec2(${ASPECT}, 1.0);
  float d = dot(p, uBand.xy) - uBand.z;
  float band = exp(-d * d * 12.0) * 0.32 + exp(-(d + 0.26) * (d + 0.26) * 140.0) * 0.22;
  vec2 h = (vP - uHot.xy) * vec2(${ASPECT}, 1.0);
  float hot = exp(-dot(h, h) * 3.2) * uHot.z * 0.13;
  float a = (band * uBand.w + hot) * uGain;
  gl_FragColor = vec4(vec3(1.0, 0.975, 0.93) * a, 1.0);
}`;

function makeSheen(geometry: THREE.BufferGeometry, gain: { value: number }) {
  const material = new THREE.ShaderMaterial({
    vertexShader: SHEEN_VERT,
    fragmentShader: SHEEN_FRAG,
    uniforms: {
      uBand: { value: new THREE.Vector4(0.6, -0.8, 0, 0) },
      uHot: { value: new THREE.Vector4(0, 0, 0, 0) },
      uGain: gain,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "card-sheen";
  mesh.position.y = CARD.t + 0.004;
  mesh.renderOrder = 2;
  mesh.visible = false;
  // Light only: never picked by the pointer.
  mesh.raycast = () => {};
  return { mesh, material };
}

type DeckParts = { canvases: HTMLCanvasElement[]; geometry: THREE.BufferGeometry; sheenGeometry: THREE.BufferGeometry };

const cardShape = () => rectSlab(CARD.w, CARD.d, CARD.t, CARD.r, 0.008);
const sheenShape = () => {
  const g = new THREE.ShapeGeometry(roundedRect(CARD.w, CARD.d, CARD.r), 6);
  g.rotateX(-Math.PI / 2);
  return g;
};

/** The printed faces and the card shapes, made one per task (see useStepped). */
function useDeckParts(fonts: DeskFonts, prints: readonly CardPrint[]): DeckParts {
  const key = `deck:${fonts.display}|${fonts.mono}|${prints.map((p) => [p.kicker, p.title, p.value, p.unit].join("/")).join("|")}`;
  return useStepped(key, async (step) => {
    const canvases: HTMLCanvasElement[] = [];
    for (const p of prints) canvases.push(await step(() => paintProjectCard(fonts, p)));
    return { canvases, geometry: await step(cardShape), sheenGeometry: await step(sheenShape) };
  });
}

/** Builds the deck's objects and the handles the scene drives them by. */
function buildDeck(gl: THREE.WebGLRenderer, parts: DeckParts, prints: readonly CardPrint[]) {
  const shared: Shared = {
    geometry: parts.geometry,
    // The white core of a printed card, as on the hero's deck.
    edge: matte("#efece4", 0.7),
  };
  const sheenGeometry = parts.sheenGeometry;
  const gain = { value: 1 };
  const canvases = parts.canvases;
  const faces = canvases.map((c) => printTexture(c, gl));
  const bodies = faces.map((face) => makeCardBody(shared, face));
  const sheens = prints.map(() => makeSheen(sheenGeometry, gain));

  const objects: DeckObjects = {
    bodies,
    sheens: sheens.map((s) => s.mesh),
    setSheen(i, s) {
      const sh = sheens[i];
      if (!sh) return;
      const on = s.amount > 0.002 || s.hot > 0.002;
      sh.mesh.visible = on;
      if (!on) return;
      (sh.material.uniforms.uBand.value as THREE.Vector4).set(s.bandX, s.bandZ, s.offset, s.amount);
      (sh.material.uniforms.uHot.value as THREE.Vector4).set(s.hotX, s.hotZ, s.hot, 0);
    },
    setSheenGain(g) {
      gain.value = g;
    },
  };

  const dispose = () => {
    for (const b of bodies) {
      b.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        for (const x of Array.isArray(m) ? m : [m]) if (x !== shared.edge) x.dispose();
      });
    }
    for (const s of sheens) s.material.dispose();
    for (const f of faces) f.dispose();
    shared.geometry.dispose();
    shared.edge.dispose();
    sheenGeometry.dispose();
  };

  return { objects, canvases, dispose };
}

/**
 * Disposal waits a tick. React runs an effect's cleanup and then the effect
 * again when it re-checks a component (StrictMode in development); freeing
 * the materials in between would delete shader programs the kit is still
 * compiling off the main thread. A real unmount lets the timer run.
 */
const pendingDispose = new WeakMap<object, number>();

/** The deck's ten cards, made in steps. */
export function useDeckObjects(fonts: DeskFonts, prints: readonly CardPrint[]): DeckObjects {
  const gl = useThree((s) => s.gl);
  const parts = useDeckParts(fonts, prints);
  const built = useMemo(() => buildDeck(gl, parts, prints), [gl, parts, prints]);
  return useKept(built);
}

/**
 * One card (the case pages), made in this render: a single print is a short task, and
 * suspending the scene to make it in steps cost more than it saved.
 */
export function useCardObjects(fonts: DeskFonts, prints: readonly CardPrint[]): DeckObjects {
  const gl = useThree((s) => s.gl);
  const parts = useMemo(
    () => ({ canvases: prints.map((p) => paintProjectCard(fonts, p)), geometry: cardShape(), sheenGeometry: sheenShape() }),
    [fonts, prints],
  );
  const built = useMemo(() => buildDeck(gl, parts, prints), [gl, parts, prints]);
  return useKept(built);
}

/** Keeps a build for as long as the component lives (see pendingDispose). */
function useKept(built: ReturnType<typeof buildDeck>): DeckObjects {
  useEffect(() => {
    const timer = pendingDispose.get(built);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      pendingDispose.delete(built);
    }
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __deckFaces?: HTMLCanvasElement[] }).__deckFaces = built.canvases;
    }
    return () => {
      pendingDispose.set(
        built,
        window.setTimeout(() => {
          pendingDispose.delete(built);
          built.dispose();
        }, 0),
      );
    };
  }, [built]);

  return built.objects;
}

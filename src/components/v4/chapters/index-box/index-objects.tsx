"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import type { DeskFonts } from "../../desk/paint";
import { rectSlab, roundedRect } from "../../desk/kit/geometry";
import { DESK_COLORS, metal, printTexture } from "../../desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { useStepped } from "../../desk/kit/stepped";
import { BOX, BOX_OUTER, CARD, GUIDE, IX_COURSES, IX_ITEMS, IX_TERMS, LABEL, itemZ, type IxItem } from "./index-data";
import { paintCard, paintGuide, paintLabel, paintPeel } from "./index-paint";

/*
 * Every three.js geometry and material of the index box lives in this file,
 * behind a few exports, so modelled parts can replace the procedural ones:
 *
 * - useItemObjects(fonts): one ItemObject per card and divider, front to
 *   back. A modelled card body can replace `itemGeometry` if it keeps the
 *   contract below; the printed canvases stay as they are.
 *     - Base edge on y = 0, centred on x and z, printed face toward -z.
 *     - The front face's UVs run 0..1 over the whole front including the tab,
 *       u from left to right as you face it, v from the bottom edge up.
 *     - Material slots: 0 = printed front, 1 = edges, 2 = back.
 * - <CardFileBox fonts>: the box. Front at -z, floor bottom at y = 0,
 *   centred. A modelled box must keep BOX's inside width, floor height, and
 *   inside length (BOX_INNER_L), because the cards stand at itemZ(i).
 * - <MatGrid>: the cutting mat's grid, drawn in perspective.
 * - <Pencil>: a prop for scale.
 * - useCoursePair(course, fonts): one card and its term's divider, for the
 *   course pages.
 */

/** The box's finish: satin black powder coat on steel. */
const COAT = { color: "#1e1f23", roughness: 0.46, clearcoat: 0.75, clearcoatRoughness: 0.24, envMapIntensity: 1.6 } as const;
const STOCK_BACK = "#f4f0e6";
const STOCK_EDGE = "#e9e3d5";

/* ------------------------------------------------------------------ */
/* Cards and dividers                                                  */
/* ------------------------------------------------------------------ */

type ItemSpec = typeof CARD | typeof GUIDE;

export type ItemObject = {
  geometry: THREE.BufferGeometry;
  /** [printed front, edges, back] */
  materials: THREE.Material[];
  /** Top of the tab above the base edge, cm. */
  height: number;
  /** The tab's centre in the object's own x (mirrored from the printed layout), cm. */
  tabX: number;
  /** 0 = as printed, 1 = dimmed by a subject filter. */
  setDim(amount: number): void;
};

/** The outline of a card or divider with its tab, in the XY plane, base on y = 0. */
function itemShape(spec: ItemSpec, tabCentre: number) {
  const { w, h, r } = spec;
  const { w: tw, h: th, shoulder: sh, r: tr } = spec.tab;
  const s = new THREE.Shape();
  const xL = -w / 2;
  const xR = w / 2;
  // The printed front faces -z, where +x is on your left: mirror the tab.
  const c = -tabCentre;
  const t0 = c - tw / 2;
  const t1 = c + tw / 2;
  s.moveTo(xL + r, 0);
  s.lineTo(xR - r, 0);
  s.absarc(xR - r, r, r, -Math.PI / 2, 0, false);
  s.lineTo(xR, h - r);
  s.absarc(xR - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(Math.min(xR - r - 0.001, t1 + sh), h);
  s.lineTo(t1, h + th - tr);
  s.quadraticCurveTo(t1, h + th, t1 - tr, h + th);
  s.lineTo(t0 + tr, h + th);
  s.quadraticCurveTo(t0, h + th, t0, h + th - tr);
  s.lineTo(Math.max(xL + r + 0.001, t0 - sh), h);
  s.lineTo(xL + r, h);
  s.absarc(xL + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(xL, r);
  s.absarc(xL + r, r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const geometryCache = new Map<string, THREE.BufferGeometry>();

/** A card or divider body: a thin extrusion of its outline with separate front and back faces. */
export function itemGeometry(spec: ItemSpec, tabCentre: number) {
  const key = `${spec.t}:${tabCentre}`;
  const hit = geometryCache.get(key);
  if (hit) return hit;
  const H = spec.h + spec.tab.h;
  const geo = new THREE.ExtrudeGeometry(itemShape(spec, tabCentre), {
    depth: spec.t,
    bevelEnabled: false,
    curveSegments: 6,
    UVGenerator: {
      generateTopUV(_g, v, a, b, c) {
        return [a, b, c].map((i) => new THREE.Vector2((spec.w / 2 - v[i * 3]) / spec.w, v[i * 3 + 1] / H));
      },
      generateSideWallUV() {
        return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
      },
    },
  });
  // ExtrudeGeometry puts both lids in group 0, the bottom lid (facing -z, the
  // printed front) first. Split them so the back is not a mirrored print.
  const [lids, sides] = geo.groups;
  geo.clearGroups();
  geo.addGroup(lids.start, lids.count / 2, 0);
  geo.addGroup(lids.start + lids.count / 2, lids.count / 2, 2);
  geo.addGroup(sides.start, sides.count, 1);
  geo.translate(0, 0, -spec.t / 2);
  geometryCache.set(key, geo);
  return geo;
}

/** An item's printed front: a course card, or a divider (with its face, or only its tab). */
function paintItem(item: IxItem, fonts: DeskFonts, guideFace = true) {
  if (item.kind === "card") {
    const c = IX_COURSES[item.course];
    return paintCard(fonts, c, IX_TERMS[c.term]);
  }
  return paintGuide(fonts, IX_TERMS[item.term], IX_TERMS.length, guideFace);
}

/** The shared outline an item is extruded from (built once per shape, see itemGeometry). */
function geometryOf(item: IxItem) {
  return item.kind === "card" ? itemGeometry(CARD, IX_COURSES[item.course].tab) : itemGeometry(GUIDE, IX_TERMS[item.term].tab);
}

function makeItem(item: IxItem, face: HTMLCanvasElement, gl: THREE.WebGLRenderer, backMap: THREE.Texture): ItemObject {
  let spec: ItemSpec;
  let tab: number;
  let front: THREE.MeshStandardMaterial;
  let edge: THREE.MeshStandardMaterial;
  let back: THREE.MeshStandardMaterial;
  if (item.kind === "card") {
    const c = IX_COURSES[item.course];
    spec = CARD;
    tab = c.tab;
    front = new THREE.MeshStandardMaterial({ map: printTexture(face, gl), roughness: 0.86 });
    edge = new THREE.MeshStandardMaterial({ color: STOCK_EDGE, roughness: 0.92 });
    back = new THREE.MeshStandardMaterial({ map: backMap, roughness: 0.88 });
  } else {
    const t = IX_TERMS[item.term];
    spec = GUIDE;
    tab = t.tab;
    front = new THREE.MeshStandardMaterial({
      map: printTexture(face, gl),
      roughness: 0.7,
    });
    const base = new THREE.Color(t.color);
    edge = new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.82), roughness: 0.8 });
    back = new THREE.MeshStandardMaterial({ color: base, roughness: 0.74 });
  }
  const edgeBase = edge.color.clone();
  const backBase = back.color.clone();
  return {
    geometry: itemGeometry(spec, tab),
    materials: [front, edge, back],
    height: spec.h + spec.tab.h,
    tabX: -tab,
    setDim(amount) {
      const f = 1 - 0.5 * amount;
      front.color.setScalar(f);
      edge.color.copy(edgeBase).multiplyScalar(f);
      back.color.copy(backBase).multiplyScalar(f);
    },
  };
}

/** The plain back of a card. */
export function backMapFor(gl: THREE.WebGLRenderer) {
  const backCanvas = document.createElement("canvas");
  backCanvas.width = 256;
  backCanvas.height = 160;
  const g = pen(backCanvas);
  g.fillStyle = STOCK_BACK;
  g.fillRect(0, 0, 256, 160);
  return printTexture(backCanvas, gl);
}

/**
 * Cards and dividers, front to back, with their printed faces. The 24 faces and their shapes are
 * made one per task (see useStepped): built in one render they were about half a second of
 * main thread on a phone.
 */
export function useItemObjects(fonts: DeskFonts): readonly ItemObject[] {
  const gl = useThree((s) => s.gl);
  const faces = useStepped(`ix-items:${fonts.display}|${fonts.mono}`, async (step) => {
    const out: HTMLCanvasElement[] = [];
    for (const it of IX_ITEMS) {
      out.push(await step(() => paintItem(it, fonts)));
      await step(() => geometryOf(it));
    }
    return out;
  });
  return useMemo(() => {
    if (process.env.NODE_ENV !== "production" && DESK_COLORS.tabs.some((c, i) => c !== IX_TERMS[i]?.color)) {
      console.warn("index box: divider colours no longer match DESK_COLORS.tabs");
    }
    const backMap = backMapFor(gl);
    return IX_ITEMS.map((it, i) => makeItem(it, faces[i], gl, backMap));
  }, [faces, gl]);
}

/** Free an object's printed textures and materials (geometry is shared and cached). */
function releaseItem(o: ItemObject) {
  for (const m of o.materials) {
    const sm = m as THREE.MeshStandardMaterial;
    sm.map?.dispose();
    sm.dispose();
  }
}

/**
 * One course's card, printed exactly as the box prints it, and its term's
 * divider with only its tab printed (just its edge shows under the card), for
 * the course pages. Freed when the canvas unmounts.
 */
export function useCoursePair(course: number, fonts: DeskFonts): { card: ItemObject; guide: ItemObject } {
  const gl = useThree((s) => s.gl);
  const c = IX_COURSES[course];
  const cardItem = IX_ITEMS[c.item];
  const guideItem = IX_ITEMS[IX_TERMS[c.term].item];
  // Two prints are a short task: made in this render (steps would suspend the scene for nothing).
  const pair = useMemo(() => {
    const backMap = backMapFor(gl);
    return {
      card: makeItem(cardItem, paintItem(cardItem, fonts), gl, backMap),
      guide: makeItem(guideItem, paintItem(guideItem, fonts, false), gl, backMap),
    };
  }, [cardItem, guideItem, fonts, gl]);
  useEffect(() => {
    // A remount straight after an unmount (React's development double run)
    // keeps the pair; only a real unmount frees it.
    clearTimeout(pendingRelease.get(pair));
    return () => {
      pendingRelease.set(
        pair,
        setTimeout(() => {
          releaseItem(pair.card);
          releaseItem(pair.guide);
        }, 0),
      );
    };
  }, [pair]);
  return pair;
}

const pendingRelease = new WeakMap<object, ReturnType<typeof setTimeout>>();

/* ------------------------------------------------------------------ */
/* The box                                                             */
/* ------------------------------------------------------------------ */

type Part = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  position?: [number, number, number];
  rotation?: [number, number, number];
  cast?: boolean;
};

/** Extrude a flat outline into a plate along +z, edges softly rounded. */
function plate(shape: THREE.Shape, depth: number, bevel = 0.03) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 16,
  }).translate(0, 0, bevel);
}

/** A round bar from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(r, r, len, 20, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  geo.applyQuaternion(q);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

const NOTCH = { half: 1.55, depth: 0.78 } as const;
const RIM = 0.15;

/** What the box's front label says. */
export type BoxLabel = { title: string; span: string };

/**
 * The box's parts; with the shell, `shellCount` of them (first) are the shell. `count` is how many cards and dividers
 * stand in it (the follower stands behind the last).
 */
function buildBox(
  fonts: DeskFonts,
  gl: THREE.WebGLRenderer,
  withShell = true,
  boxLabel: BoxLabel = LABEL,
  count: number = IX_ITEMS.length,
): { parts: Part[]; shellCount: number } {
  const peel = printTexture(paintPeel(), gl, false);
  peel.wrapS = peel.wrapT = THREE.RepeatWrapping;
  const coat = new THREE.MeshPhysicalMaterial({ ...COAT, bumpMap: peel, bumpScale: 0.35 });
  const nickel = metal("#c7c9cc", 0.22);
  const W = BOX_OUTER.w;
  const L = BOX_OUTER.l;
  const T = BOX.wall;
  const parts: Part[] = [];

  if (withShell) {
  // Floor.
  parts.push({ geometry: rectSlab(W, L, BOX.floor, 0.22, 0.04), material: [coat, coat] });

  // Side walls slope from the low front to the high back.
  const side = new THREE.Shape();
  side.moveTo(-L / 2, 0);
  side.lineTo(L / 2, 0);
  side.lineTo(L / 2, BOX.backH);
  side.lineTo(-L / 2, BOX.frontH);
  side.closePath();
  for (const s of [1, -1]) {
    const geo = plate(side, T, 0.02).rotateY(-Math.PI / 2);
    // After the turn the plate spans x in [-T, 0]; move it to its side.
    geo.translate(s > 0 ? W / 2 : -W / 2 + T, 0, 0);
    parts.push({ geometry: geo, material: coat, cast: true });
  }

  // Front wall with a thumb notch, and the back wall.
  const xi = W / 2 - T;
  const r = (NOTCH.half ** 2 + NOTCH.depth ** 2) / (2 * NOTCH.depth);
  const cy = BOX.frontH - NOTCH.depth + r;
  const a0 = Math.atan2(BOX.frontH - cy, NOTCH.half);
  const a1 = Math.atan2(BOX.frontH - cy, -NOTCH.half);
  const front = new THREE.Shape();
  front.moveTo(-xi, 0);
  front.lineTo(xi, 0);
  front.lineTo(xi, BOX.frontH);
  front.lineTo(NOTCH.half, BOX.frontH);
  front.absarc(0, cy, r, a0, a1, true);
  front.lineTo(-xi, BOX.frontH);
  front.closePath();
  parts.push({ geometry: plate(front, T, 0.02), material: coat, position: [0, 0, -L / 2], cast: true });
  const back = new THREE.Shape();
  back.moveTo(-xi, 0);
  back.lineTo(xi, 0);
  back.lineTo(xi, BOX.backH);
  back.lineTo(-xi, BOX.backH);
  back.closePath();
  parts.push({ geometry: plate(back, T, 0.02), material: coat, position: [0, 0, L / 2 - T], cast: true });

  // Rolled rims along every top edge, as on pressed steel.
  const xr = W / 2 - T / 2;
  const zf = -L / 2 + T / 2;
  const zb = L / 2 - T / 2;
  const yf = BOX.frontH - 0.04;
  const yb = BOX.backH - 0.04;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const rimPath: THREE.Vector3[] = [];
  const steps = 18;
  for (let i = 0; i <= 6; i++) rimPath.push(V(xr - ((xr - NOTCH.half) * i) / 6, yf, zf));
  for (let i = 1; i < steps; i++) {
    const t = a0 + ((a1 - a0) * i) / steps;
    rimPath.push(V(Math.cos(t) * r, cy + Math.sin(t) * r - 0.04, zf));
  }
  for (let i = 0; i <= 6; i++) rimPath.push(V(-NOTCH.half - ((xr - NOTCH.half) * i) / 6, yf, zf));
  const rimCurve = new THREE.CatmullRomCurve3(rimPath, false, "centripetal");
  parts.push({ geometry: new THREE.TubeGeometry(rimCurve, 160, RIM, 14, false), material: coat, cast: true });
  parts.push({ geometry: rod(V(-xr, yb, zb), V(xr, yb, zb), RIM), material: coat, cast: true });
  for (const x of [xr, -xr]) parts.push({ geometry: rod(V(x, yf, zf), V(x, yb, zb), RIM), material: coat, cast: true });
  const knuckle = new THREE.SphereGeometry(RIM, 16, 12);
  for (const [x, y, z] of [
    [xr, yf, zf],
    [-xr, yf, zf],
    [xr, yb, zb],
    [-xr, yb, zb],
  ] as const) {
    parts.push({ geometry: knuckle, material: coat, position: [x, y, z], cast: true });
  }
  }

  const shellCount = parts.length;

  // Label holder on the front: a nickel frame, a printed card, two rivets.
  const LW = 5.6;
  const LH = 1.7;
  const ly = 1.36;
  const frame = roundedRect(LW, LH, 0.16);
  frame.holes.push(roundedRect(LW - 0.56, LH - 0.5, 0.08));
  parts.push({ geometry: plate(frame, 0.05, 0.015), material: nickel, position: [0, ly, -L / 2 - 0.06], cast: true });
  const labelTex = printTexture(paintLabel(fonts, boxLabel.title, boxLabel.span, LW - 0.5, LH - 0.44), gl);
  const label = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.8 });
  parts.push({
    geometry: new THREE.PlaneGeometry(LW - 0.5, LH - 0.44),
    material: label,
    position: [0, ly, -L / 2 - 0.014],
    rotation: [0, Math.PI, 0],
  });
  const rivet = new THREE.SphereGeometry(0.1, 16, 10);
  for (const x of [-(LW / 2 - 0.16), LW / 2 - 0.16]) {
    parts.push({ geometry: rivet, material: nickel, position: [x, ly, -L / 2 - 0.07] });
  }

  // The follower: an L of the same steel that keeps the last card upright.
  const fw = BOX.innerW - 0.5;
  const fz = itemZ(count - 1) + 0.78;
  // Leans back, away from the cards.
  const lean = THREE.MathUtils.degToRad(10);
  const upright = plate(roundedRect(fw, 4.9, 0.25), 0.12, 0.03).translate(0, 4.9 / 2, 0);
  upright.rotateX(lean);
  upright.translate(0, BOX.floor, fz);
  parts.push({ geometry: upright, material: coat, cast: true });
  const footD = Math.min(1.5, L / 2 - T - fz - 0.1);
  parts.push({
    geometry: rectSlab(fw, footD, 0.12, 0.2, 0.03),
    material: [coat, coat],
    position: [0, BOX.floor, fz + footD / 2],
    cast: true,
  });
  return { parts, shellCount };
}

/** The card-file box, procedural for now. */
/** The shell modelled in Blender (tools/blender/build_cardbox.py), with baked occlusion. */
function ModelShell() {
  const { scene } = useGLTF("/v4/models/cardbox.glb", false);
  const shell = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        // Graphite powder coat: light enough for the fillets, rim, and baked shading to read.
        const mat = (m.material as THREE.MeshPhysicalMaterial).clone();
        mat.color.set("#4a4e56");
        mat.roughness = 0.48;
        mat.aoMapIntensity = 1;
        m.material = mat;
      }
    });
    return c;
  }, [scene]);
  return <primitive object={shell} />;
}

/** The procedural shell, shown while the model loads. */
function ProceduralShell({ fonts }: { fonts: DeskFonts }) {
  const gl = useThree((s) => s.gl);
  const shell = useMemo(() => {
    const { parts, shellCount } = buildBox(fonts, gl);
    return parts.slice(0, shellCount);
  }, [fonts, gl]);
  return (
    <group>
      {shell.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={p.material} position={p.position} rotation={p.rotation} receiveShadow />
      ))}
    </group>
  );
}

export function CardFileBox({ fonts, label = LABEL, count = IX_ITEMS.length }: { fonts: DeskFonts; label?: BoxLabel; count?: number }) {
  const gl = useThree((s) => s.gl);
  // The label holder, rivets, and follower stay procedural; the shell comes from Blender.
  const parts = useMemo(() => buildBox(fonts, gl, false, label, count).parts, [fonts, gl, label, count]);
  return (
    <group>
      <Suspense fallback={<ProceduralShell fonts={fonts} />}>
        <ModelShell />
      </Suspense>
      {parts.map((p, i) => (
        <mesh
          key={i}
          geometry={p.geometry}
          material={p.material}
          position={p.position}
          rotation={p.rotation}
          castShadow={p.cast ?? false}
          receiveShadow
        />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* The cutting mat, in perspective                                     */
/* ------------------------------------------------------------------ */

export type GlowState = { x: number; z: number; on: number };

const matVertex = /* glsl */ `
varying vec2 vP;
void main() {
  vP = vec2(position.x, -position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const matFragment = /* glsl */ `
uniform vec3 uInk;
uniform float uMinor;
uniform float uMajor;
uniform vec2 uOffset;
uniform vec2 uCentre;
uniform vec2 uFade;
uniform vec3 uGlowColor;
uniform vec2 uGlowPos;
uniform float uGlow;
uniform float uGlowR;
varying vec2 vP;

float grid(vec2 p, float cell) {
  vec2 q = p / cell;
  vec2 w = fwidth(q);
  vec2 d = abs(fract(q - 0.5) - 0.5) / max(w, vec2(1e-5));
  float line = 1.0 - min(min(d.x, d.y), 1.0);
  // Lines closer together than a few pixels would shimmer: let them go.
  return line * (1.0 - smoothstep(0.18, 0.42, max(w.x, w.y)));
}

void main() {
  vec2 p = vP + uOffset;
  float a = max(grid(p, 1.0) * uMinor, grid(p, 5.0) * uMajor);
  a *= 1.0 - smoothstep(uFade.x, uFade.y, length(vP - uCentre));
  float g = uGlow * pow(1.0 - smoothstep(0.0, uGlowR, length(vP - uGlowPos)), 1.6);
  float alpha = a + g * (1.0 - a);
  vec3 col = alpha > 0.0 ? (uInk * a + uGlowColor * g * (1.0 - a)) / alpha : uInk;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

/** The mat's centimetre grid, laid square to the box, fading with distance. */
export function MatGrid({ dark, glow }: { dark: boolean; glow: RefObject<GlowState> }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          uInk: { value: new THREE.Color() },
          uMinor: { value: 0 },
          uMajor: { value: 0 },
          // Put the box's front corner on a line crossing.
          uOffset: { value: new THREE.Vector2(BOX_OUTER.w / 2, BOX_OUTER.l / 2) },
          uCentre: { value: new THREE.Vector2(0, 0) },
          uFade: { value: new THREE.Vector2(34, 96) },
          uGlowColor: { value: new THREE.Color("#ffecc8") },
          uGlowPos: { value: new THREE.Vector2() },
          uGlow: { value: 0 },
          uGlowR: { value: 26 },
        },
        vertexShader: matVertex,
        fragmentShader: matFragment,
      }),
    [],
  );
  const geometry = useMemo(() => new THREE.PlaneGeometry(600, 600), []);
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = mesh.current?.material as THREE.ShaderMaterial | undefined;
    if (!m) return;
    const u = m.uniforms;
    // Same line colours as the CSS mat in v4.css.
    u.uInk.value.set(dark ? "#ffffff" : "#131313");
    u.uMinor.value = dark ? 0.035 : 0.045;
    u.uMajor.value = dark ? 0.07 : 0.09;
    const gs = glow.current;
    if (gs) {
      u.uGlowPos.value.set(gs.x, gs.z);
      u.uGlow.value = dark ? 0.11 * gs.on : 0;
    }
  });
  return (
    <mesh ref={mesh} geometry={geometry} material={material} rotation-x={-Math.PI / 2} position-y={-0.01} renderOrder={-2} />
  );
}

/* ------------------------------------------------------------------ */
/* A pencil for scale                                                  */
/* ------------------------------------------------------------------ */

/** The hero's pencil, 17.6 cm, lying on a flat. */
export function Pencil(props: { position: [number, number, number]; yaw: number }) {
  const parts = useMemo(() => {
    const along = (geo: THREE.BufferGeometry, z: number) => geo.rotateZ(z);
    const paint = new THREE.MeshPhysicalMaterial({
      color: DESK_COLORS.pencil,
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    });
    const wood = new THREE.MeshStandardMaterial({ color: "#e2c08f", roughness: 0.8 });
    const graphite = new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.4, metalness: 0.35 });
    const eraser = new THREE.MeshStandardMaterial({ color: "#e78c93", roughness: 0.9 });
    return [
      { g: along(new THREE.CylinderGeometry(0.36, 0.36, 13.4, 6, 1), Math.PI / 2), m: paint, x: 0.2 },
      { g: along(new THREE.CylinderGeometry(0.375, 0.375, 1.0, 32, 4), Math.PI / 2), m: metal("#c9c2b2"), x: -7.0 },
      { g: along(new THREE.CapsuleGeometry(0.34, 0.5, 6, 24), Math.PI / 2), m: eraser, x: -7.75 },
      { g: along(new THREE.ConeGeometry(0.36, 1.9, 6, 1), -Math.PI / 2), m: wood, x: 7.85 },
      { g: along(new THREE.ConeGeometry(0.12, 0.48, 16, 1), -Math.PI / 2), m: graphite, x: 8.62 },
    ];
  }, []);
  return (
    <group position={props.position} rotation-y={props.yaw}>
      <group position-y={0.312}>
        {parts.map((p, i) => (
          <mesh key={i} geometry={p.g} material={p.m} position-x={p.x} castShadow receiveShadow />
        ))}
      </group>
    </group>
  );
}

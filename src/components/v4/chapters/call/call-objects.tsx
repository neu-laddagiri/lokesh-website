"use client";

/**
 * Every three.js geometry and material for "The call" lives here, behind a
 * small interface, so modelled assets (GLB) can replace them without touching
 * the scene. The scene only places what this module returns.
 *
 * Contract for a replacement:
 * - useCardKit(): one geometry and its material(s) for the yellow card, drawn
 *   with InstancedMesh. The card lies flat, centred on the origin in x and z,
 *   bottom face at y = 0, CARD.w across x, CARD.d along z, CARD.t thick (cm).
 *   Several hundred instances are drawn, so keep it light.
 * - <GaugeModel>: the steel gauge. Root origin at the beam's centre, bottom at
 *   y = 0, the beam GAUGE.length along x and GAUGE.width along z. The printed
 *   axis must follow axisX() from call-data.ts (the HTML labels use it). It
 *   fills `handlesRef` with three groups the scene animates: `root` (slides in),
 *   `clamp` (drops onto the beam; its local origin stays at the beam's centre,
 *   so the scene only moves it in y) and `marker` (the estimate's cursor).
 * - <ZeroThread>: two map pins and a red thread marking zero across the desk
 *   in the verdict. Handles: `root`, `pinA`, `pinB`, `thread`.
 * - <MatSurface>: the cutting mat in 3D (it tilts with the camera, which a
 *   CSS background cannot). Matches the CSS mat in v4.css line for line.
 * - <PileHitArea>: an invisible box over a pile, for pointer events.
 * - <CallLights>: the kit's DeskLights, copied and adapted for a camera that
 *   travels and tilts (see its comment).
 */

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { PointerState } from "../../desk/kit/stage";
import { roundedRect } from "../../desk/kit/geometry";
import { DESK_COLORS, metal, plastic, printTexture } from "../../desk/kit/materials";
import type { DeskFonts } from "../../desk/paint";
import { CARD, FACTS, GAUGE, axisX } from "./call-data";
import { paintClampRail, paintGaugeScale, paintMarkerTop } from "./call-paint";

/* ---------- geometry helpers ---------- */

/**
 * The kit's slab() with fewer segments (copied, so the kit stays untouched):
 * hundreds of cards are drawn at once. Top face UV-mapped 0..1 over the
 * footprint; bottom at y = 0; groups 0 = faces, 1 = edges.
 */
function lowSlab(shape: THREE.Shape, w: number, d: number, t: number, bevel = 0, curve = 5, bevelSegs = 2) {
  const bt = Math.min(bevel, t / 2 - 0.0005);
  const depth = Math.max(0.0005, t - 2 * Math.max(bt, 0));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bt > 0,
    bevelThickness: Math.max(bt, 0),
    bevelSize: Math.max(bt, 0),
    bevelSegments: bevelSegs,
    curveSegments: curve,
    UVGenerator: {
      generateTopUV(_g, v, a, b, c) {
        return [a, b, c].map((i) => new THREE.Vector2((v[i * 3] + w / 2) / w, (v[i * 3 + 1] + d / 2) / d));
      },
      generateSideWallUV() {
        return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
      },
    },
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, Math.max(bt, 0), 0);
  geo.computeVertexNormals();
  return geo;
}

function box(w: number, d: number, t: number, r: number, bevel: number, curve = 4) {
  return lowSlab(roundedRect(w - 2 * bevel, d - 2 * bevel, Math.max(0.01, r - bevel)), w, d, t, bevel, curve, 2);
}

/* ---------- the yellow card ---------- */

export type CardKit = { geometry: THREE.BufferGeometry; materials: THREE.Material[] };

/** Geometry and materials for the referee card, shared by the rain and the toys. */
export function useCardKit(): CardKit {
  return useMemo(() => {
    const geometry = box(CARD.w, CARD.d, CARD.t, CARD.r, CARD.bevel, 5);
    // Faces: the kit's glossy moulded plastic. Edges: the cut edge is a little
    // darker and less glossy, which is what makes a pile read as a pile.
    const face = plastic(DESK_COLORS.yellow);
    const edge = new THREE.MeshPhysicalMaterial({
      color: "#f4c000",
      roughness: 0.46,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    });
    return { geometry, materials: [face, edge] };
  }, []);
}

/* ---------- the gauge ---------- */

export type GaugeHandles = {
  root: THREE.Group | null;
  clamp: THREE.Group | null;
  marker: THREE.Group | null;
};

export function GaugeModel({ fonts, handlesRef }: { fonts: DeskFonts; handlesRef: MutableRefObject<GaugeHandles> }) {
  const gl = useThree((s) => s.gl);
  const a = useMemo(() => {
    const { length, width, height, marker, clamp } = GAUGE;
    const lo = axisX(FACTS.lo);
    const hi = axisX(FACTS.hi);
    const span = hi - lo;
    const outer = width + 2 * (0.06 + clamp.rail);
    const steelEdge = metal("#b8bdc2", 0.28);
    // Black anodised aluminium: a little metal under a satin coat, so bevels catch the light.
    const anodised = new THREE.MeshPhysicalMaterial({
      color: "#22252a",
      metalness: 0.5,
      roughness: 0.36,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    return {
      lo,
      hi,
      span,
      outer,
      beam: box(length, width, height, 0.12, 0.05, 6),
      // Satin stainless with the scale printed on it; low enough metalness that the print reads.
      beamFace: new THREE.MeshPhysicalMaterial({
        map: printTexture(paintGaugeScale(fonts), gl),
        metalness: 0.32,
        roughness: 0.4,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      }),
      steelEdge,
      marker: box(marker.w, marker.d, marker.t, 0.18, 0.03),
      markerFace: plastic(DESK_COLORS.yellow, printTexture(paintMarkerTop(), gl)),
      markerEdge: plastic(DESK_COLORS.yellow),
      jaw: box(clamp.jaw, outer, clamp.jawH, 0.12, 0.07),
      rail: box(span, clamp.rail, clamp.railH, 0.08, 0.05),
      railFace: new THREE.MeshPhysicalMaterial({
        map: printTexture(paintClampRail(fonts, span, clamp.rail), gl),
        metalness: 0.5,
        roughness: 0.36,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
      }),
      anodised,
      knob: new THREE.CylinderGeometry(0.46, 0.46, 0.5, 28, 1),
      neck: new THREE.CylinderGeometry(0.2, 0.2, 0.25, 16, 1),
      knurl: metal("#c3c6ca", 0.4),
    };
  }, [fonts, gl]);

  const shadow = { castShadow: true, receiveShadow: true };
  const { clamp, height } = GAUGE;
  const railZ = GAUGE.width / 2 + 0.06 + clamp.rail / 2;
  const mid = (a.lo + a.hi) / 2;

  return (
    <group
      ref={(g) => {
        handlesRef.current.root = g;
      }}
    >
      <mesh geometry={a.beam} material={[a.beamFace, a.steelEdge]} {...shadow} />
      <group
        ref={(g) => {
          handlesRef.current.marker = g;
        }}
        position={[axisX(FACTS.estimate), height, 0]}
      >
        <mesh geometry={a.marker} material={[a.markerFace, a.markerEdge]} {...shadow} />
      </group>
      <group
        ref={(g) => {
          handlesRef.current.clamp = g;
        }}
      >
        <mesh geometry={a.jaw} material={a.anodised} position={[a.lo - clamp.jaw / 2, 0, 0]} {...shadow} />
        <mesh geometry={a.jaw} material={a.anodised} position={[a.hi + clamp.jaw / 2, 0, 0]} {...shadow} />
        <mesh geometry={a.rail} material={[a.railFace, a.anodised]} position={[mid, 0, railZ]} {...shadow} />
        <mesh geometry={a.rail} material={a.anodised} position={[mid, 0, -railZ]} {...shadow} />
        <group position={[a.lo - clamp.jaw / 2, clamp.jawH, 0]}>
          <mesh geometry={a.neck} material={a.knurl} position={[0, 0.12, 0]} {...shadow} />
          <mesh geometry={a.knob} material={a.knurl} position={[0, 0.48, 0]} {...shadow} />
        </group>
      </group>
    </group>
  );
}

/* ---------- the zero line, made physical ---------- */

/** A red thread pinned across the desk at zero; it runs along z through the clamp's window. */
export const THREAD = { half: 9.5, y: 0.98, needle: 1.0, head: 0.36 } as const;

export type ThreadHandles = {
  root: THREE.Group | null;
  pinA: THREE.Group | null;
  pinB: THREE.Group | null;
  thread: THREE.Mesh | null;
};

/**
 * Two map pins and a taut red thread between them. Root origin on the zero
 * line, at the gauge's centre line. The thread is a unit-length cylinder along
 * z; the scene scales and slides it to draw it from pin A to pin B.
 */
export function ZeroThread({ handlesRef }: { handlesRef: MutableRefObject<ThreadHandles> }) {
  const a = useMemo(
    () => ({
      thread: new THREE.CylinderGeometry(0.03, 0.03, 1, 6, 1),
      threadMat: new THREE.MeshStandardMaterial({ color: "#c81d17", roughness: 0.75 }),
      needle: new THREE.CylinderGeometry(0.045, 0.028, THREAD.needle, 10, 1),
      needleMat: metal("#cfd2d6", 0.22),
      head: new THREE.SphereGeometry(THREAD.head, 28, 18),
      headMat: plastic(DESK_COLORS.red),
    }),
    [],
  );
  const pin = (key: "pinA" | "pinB", z: number) => (
    <group
      ref={(g) => {
        handlesRef.current[key] = g;
      }}
      position={[0, 0, z]}
    >
      <mesh geometry={a.needle} material={a.needleMat} position={[0, THREAD.needle / 2, 0]} castShadow />
      <mesh geometry={a.head} material={a.headMat} position={[0, THREAD.needle + THREAD.head * 0.82, 0]} castShadow receiveShadow />
    </group>
  );
  return (
    <group
      ref={(g) => {
        handlesRef.current.root = g;
      }}
      visible={false}
    >
      {pin("pinA", -THREAD.half)}
      {pin("pinB", THREAD.half)}
      <mesh
        ref={(m) => {
          handlesRef.current.thread = m;
        }}
        geometry={a.thread}
        material={a.threadMat}
        rotation-x={Math.PI / 2}
        position={[0, THREAD.y, 0]}
        castShadow
      />
    </group>
  );
}

/* ---------- the cutting mat ---------- */

export type MatUniforms = {
  uPhase: { value: THREE.Vector2 };
  uGlowPos: { value: THREE.Vector2 };
  uRes: { value: THREE.Vector2 };
  uDpr: { value: number };
};

const MAT_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// Written in sRGB on purpose, like CSS: the mat must match v4.css exactly,
// so there is no tone mapping and no colour-space conversion here.
const MAT_FRAG = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uLine;
uniform float uMinorA;
uniform float uMajorA;
uniform vec2 uPhase;
uniform vec3 uGlow;
uniform float uGlowA;
uniform vec2 uGlowPos;
uniform float uGlowR;
uniform vec2 uRes;
uniform float uDpr;
uniform float uVigA;
uniform float uVigStart;
varying vec3 vW;

float lineCov(float q, float widthPx) {
  float fw = max(fwidth(q), 1e-5);
  float d = abs(fract(q + 0.5) - 0.5) / fw;
  // Fade lines out where cells get too small to draw cleanly.
  float fade = clamp((1.0 / fw - 3.0) / 5.0, 0.0, 1.0);
  return clamp(widthPx * 0.5 - d + 0.5, 0.0, 1.0) * fade;
}

void main() {
  vec2 p = vW.xz + uPhase;
  vec3 col = uBase;
  float w = uDpr;
  col = mix(col, uLine, uMinorA * lineCov(p.y, w));
  col = mix(col, uLine, uMinorA * lineCov(p.x, w));
  col = mix(col, uLine, uMajorA * lineCov(p.y / 5.0, w));
  col = mix(col, uLine, uMajorA * lineCov(p.x / 5.0, w));
  // The CSS vignette: ellipse 80% x 70% at 62% 45%.
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  float e = length((uv - vec2(0.62, 0.45)) / vec2(0.8, 0.7));
  col *= 1.0 - uVigA * clamp((e - uVigStart) / (1.0 - uVigStart), 0.0, 1.0);
  // The night lamp's warm pool on the mat.
  float g = 1.0 - clamp(distance(vW.xz, uGlowPos) / uGlowR, 0.0, 1.0);
  col = mix(col, uGlow, uGlowA * g);
  gl_FragColor = vec4(col, 1.0);
}
`;

function srgb(hex: string) {
  const c = new THREE.Color();
  c.setHex(parseInt(hex.slice(1), 16), THREE.LinearSRGBColorSpace);
  return new THREE.Vector3(c.r, c.g, c.b);
}

/** The cutting mat, drawn in 3D so it tilts with the camera. */
export function MatSurface({ dark, uniformsRef }: { dark: boolean; uniformsRef: MutableRefObject<MatUniforms | null> }) {
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      vertexShader: MAT_VERT,
      fragmentShader: MAT_FRAG,
      uniforms: {
        uBase: { value: srgb(dark ? "#111214" : "#e8e6df") },
        uLine: { value: srgb(dark ? "#ffffff" : "#131313") },
        uMinorA: { value: dark ? 0.035 : 0.045 },
        uMajorA: { value: dark ? 0.07 : 0.09 },
        uPhase: { value: new THREE.Vector2() },
        uGlow: { value: srgb("#ffecc8") },
        uGlowA: { value: dark ? 0.11 : 0 },
        uGlowPos: { value: new THREE.Vector2(0, 0) },
        uGlowR: { value: 22 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uDpr: { value: 1 },
        uVigA: { value: dark ? 0.5 : 0.07 },
        uVigStart: { value: dark ? 0.5 : 0.55 },
      },
      depthWrite: true,
    });
    return m;
  }, [dark]);

  useLayoutEffect(() => {
    uniformsRef.current = material.uniforms as unknown as MatUniforms;
    return () => {
      uniformsRef.current = null;
      material.dispose();
    };
  }, [material, uniformsRef]);

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.04, 0]} material={material} renderOrder={-1}>
      <planeGeometry args={[1400, 1400]} />
    </mesh>
  );
}

/* ---------- pointer targets ---------- */

const HIT_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });
const HIT_BOX = new THREE.BoxGeometry(1, 1, 1);

/** An invisible box over a pile; the scene sizes it to the pile. */
export function PileHitArea({
  position,
  size,
  onOver,
  onOut,
  onClick,
  children,
}: {
  position: [number, number, number];
  size: [number, number, number];
  onOver: (e: ThreeEvent<PointerEvent>) => void;
  onOut: (e: ThreeEvent<PointerEvent>) => void;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  children?: ReactNode;
}) {
  return (
    <mesh
      geometry={HIT_BOX}
      material={HIT_MATERIAL}
      position={position}
      scale={size}
      onPointerOver={onOver}
      onPointerOut={onOut}
      onClick={onClick}
    >
      {children}
    </mesh>
  );
}

/* ---------- lights ---------- */

/**
 * The kit's DeskLights (desk/kit/stage.tsx), copied rather than edited, and
 * changed in two ways because this camera travels across the desk and tilts:
 * 1. The sun's shadow box and the contact shadows follow `focus` (where the
 *    camera looks), so the gauge, far from the piles, still casts shadows. The
 *    kit centres them on the world origin.
 * 2. The night lamp points at `aim`, the pointer's real spot on the table
 *    (the scene raycasts through its camera and eases it once, and paints the
 *    mat's warm pool at the same point). The kit maps the pointer as if the
 *    camera were top-down over the origin.
 * Lights, intensities, environment, and shadow settings are the kit's.
 */
export function CallLights({
  dark,
  pointer,
  areaW,
  areaH,
  focus,
  aim,
}: {
  dark: boolean;
  pointer: RefObject<PointerState>;
  /** Table area the sun's shadow box must cover, cm. */
  areaW: number;
  areaH: number;
  /** Where the camera looks on the table. */
  focus: () => readonly [number, number];
  /** Where the lamp points on the table. */
  aim: () => readonly [number, number];
}) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const lamp = useRef<THREE.SpotLight>(null);
  const contact = useRef<THREE.Group>(null);
  const lean = useRef({ x: -80, z: -95 });
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const light = sun.current;
    if (!light) return;
    const ext = Math.max(areaW, areaH) * 0.65 + 12;
    const sc = light.shadow.camera as THREE.OrthographicCamera;
    sc.left = -ext;
    sc.right = ext;
    sc.top = ext;
    sc.bottom = -ext;
    sc.near = 1;
    sc.far = 600;
    sc.updateProjectionMatrix();
    invalidate();
  }, [areaW, areaH, invalidate]);

  useFrame(() => {
    let moving = false;
    const [fx, fz] = focus();
    const p = pointer.current;
    const px = p?.active ? p.x : 0;
    const py = p?.active ? p.y : 0;
    // By day the sun leans a little with the pointer, as in the kit.
    const tx = -80 + px * 18;
    const tz = -95 - py * 14;
    const l = lean.current;
    l.x += (tx - l.x) * 0.12;
    l.z += (tz - l.z) * 0.12;
    if (Math.abs(tx - l.x) > 0.05 || Math.abs(tz - l.z) > 0.05) moving = true;
    const s = sun.current;
    if (s) {
      s.position.set(fx + l.x, 85, fz + l.z);
      s.target.position.set(fx, 0, fz);
      s.target.updateMatrixWorld();
    }
    const lp = lamp.current;
    if (lp) {
      const [ax, az] = aim();
      lp.target.position.set(ax, 0, az);
      lp.target.updateMatrixWorld();
      // Off to the side so glossy surfaces don't flash it back at the camera.
      lp.position.set(ax - 55, 95, az - 45);
    }
    contact.current?.position.set(fx, 0.004, fz);
    if (moving) invalidate();
  });

  return (
    <>
      <Environment resolution={256} frames={1} environmentIntensity={dark ? 0.3 : 0.6}>
        <Lightformer form="rect" intensity={1.3} position={[0, 80, 0]} rotation-x={Math.PI / 2} scale={[120, 80, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[-90, 30, -20]} rotation-y={Math.PI / 2} scale={[100, 24, 1]} />
        <Lightformer form="rect" intensity={0.9} position={[90, 40, 20]} rotation-y={-Math.PI / 2} scale={[100, 30, 1]} />
        <Lightformer form="ring" intensity={1.2} position={[30, 60, -60]} scale={18} />
      </Environment>
      <hemisphereLight args={["#ffffff", "#d6cfc0", dark ? 0.08 : 0.3]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[-80, 85, -95]}
        intensity={dark ? 0.18 : 2.1}
        color="#fff3e2"
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {dark && (
        <spotLight
          ref={lamp}
          castShadow
          position={[-55, 95, -45]}
          angle={0.3}
          penumbra={1}
          intensity={2.6}
          decay={0}
          color="#fff0d2"
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
      )}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[2400, 2400]} />
        <shadowMaterial transparent opacity={dark ? 0.55 : 0.34} />
      </mesh>
      <group ref={contact}>
        <ContactShadows
          scale={[areaW + 4, areaH + 4]}
          resolution={1024}
          blur={2.2}
          far={3.5}
          opacity={dark ? 0.75 : 0.5}
          color="#1d1a14"
        />
      </group>
    </>
  );
}

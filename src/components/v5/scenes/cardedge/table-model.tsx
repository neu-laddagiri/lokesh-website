"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { useNarrow, useReducedMotion, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { matte, metal, plastic, printTexture } from "@/components/v4/desk/kit/materials";
import type { PointerState } from "@/components/v4/desk/kit/stage";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { placeCamera, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import { declutter, makeTags, measureTag, measureTags, type Tag } from "@/components/v5/story/declutter";
import { FLOP, HOLE, MAX_DEALS, MC_EXACT, MC_SPOT, UNSEEN, faceIndex, reading, theRun } from "@/lib/v5/cardedge";
import type { DealStore } from "./deal-store";
import { LABELS } from "./labels";
import * as L from "./layout";
import { ATLAS, paintAtlas, paintBack, paintFelt, paintInlay, paintRule } from "./paint";
import { findReadout, writeReadout, type ReadoutEls } from "./readout";
import { FIRST, STEP, TEACH, dealsAt, landed } from "./steps";

export const KIT = "/v5/models/cardedge-kit.glb";

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];

/**
 * A copy of a geometry with plain float attributes. The compressed kit stores positions as normalized 16-bit
 * integers and dequantizes through each node's transform; baking that transform needs floats.
 */
function floatCopy(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

/** Every Proto_ part as its primitives, each at true size at the origin, with the role its material is named for. */
function useKit() {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out = new Map<string, Part>();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name || "Graphite");
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

/* ---------------------------------------------------------------- prints and materials */

type Textures = { atlas: THREE.Texture; back: THREE.Texture; felt: THREE.Texture; rule: THREE.Texture; inlay: THREE.Texture };

/** The prints, painted a piece per task (the card faces a suit per task), then handed over all at once. */
function useTextures(fonts: DeskFonts): Textures | null {
  const gl = useThree((s) => s.gl);
  const narrow = useNarrow();
  const [tex, setTex] = useState<Textures | null>(null);
  useEffect(() => {
    let live = true;
    const made: THREE.Texture[] = [];
    const make = (c: HTMLCanvasElement) => {
      const t = printTexture(c, gl);
      // The kit's UVs run from the top of each print (glTF), so the canvases go up the right way round unflipped.
      t.flipY = false;
      made.push(t);
      return t;
    };
    (async () => {
      const d = narrow ? 0.62 : 1;
      const atlas = make(await paintAtlas(fonts, d, yieldToMain));
      await yieldToMain();
      const felt = make(paintFelt(narrow ? 0.6 : 1));
      await yieldToMain();
      const rule = make(paintRule(fonts, d));
      await yieldToMain();
      const back = make(paintBack(d));
      const inlay = make(paintInlay(fonts, narrow ? 160 : 256));
      if (live) setTex({ atlas, back, felt, rule, inlay });
    })();
    return () => {
      live = false;
      for (const t of made) t.dispose();
    };
  }, [fonts, gl, narrow]);
  return tex;
}


/** The card faces: one atlas, each instance picking its card by an `aFace` attribute (0 to 51; 52 is the back). */
function atlasMaterial(atlas: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.42 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aFace;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
        vMapUv = vec2((mod(aFace, ${ATLAS.cols}.0) + vMapUv.x) / ${ATLAS.cols}.0, (floor(aFace / ${ATLAS.cols}.0 + 0.001) + vMapUv.y) / ${ATLAS.rows}.0);`,
      );
  };
  m.customProgramCacheKey = () => "cardedge-atlas";
  return m;
}

function useMaterials(tex: Textures) {
  const mats = useMemo(() => {
    const felt = new THREE.MeshPhysicalMaterial({
      map: tex.felt,
      roughness: 0.92,
      sheen: 1,
      sheenColor: new THREE.Color("#6fae8e"),
      sheenRoughness: 0.5,
    });
    return {
      Felt: felt,
      Wood: new THREE.MeshPhysicalMaterial({ color: "#6b4022", roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
      Rail: new THREE.MeshPhysicalMaterial({ color: "#2a2624", roughness: 0.46, clearcoat: 0.55, clearcoatRoughness: 0.35 }),
      Base: matte("#2a2521", 0.6),
      Rubber: matte("#232427", 0.9),
      Shoe: new THREE.MeshPhysicalMaterial({ color: "#101012", roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 }),
      Metal: metal("#c4c7cb", 0.3),
      Graphite: new THREE.MeshStandardMaterial({ color: "#3d4148", roughness: 0.42, metalness: 0.4 }),
      Pages: matte("#f1eee6", 0.75),
      Back: new THREE.MeshStandardMaterial({ map: tex.back, roughness: 0.48 }),
      // The shoe's front card: its own material, so the instanced cards' program never has to switch.
      ShoeBack: new THREE.MeshStandardMaterial({ map: tex.back, roughness: 0.5 }),
      Face: atlasMaterial(tex.atlas),
      Edge: matte("#eeebe3", 0.6),
      Clay: new THREE.MeshPhysicalMaterial({ color: "#b3241d", roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
      Spot: new THREE.MeshPhysicalMaterial({ color: "#f2efe6", roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
      Inlay: new THREE.MeshPhysicalMaterial({ map: tex.inlay, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
      Steel: metal("#c9ccd0", 0.32),
      Print: new THREE.MeshStandardMaterial({ map: tex.rule, metalness: 0.5, roughness: 0.36 }),
      Accent: plastic("#ffd21f"),
      Needle: plastic("#e2302a"),
      FlagInk: plastic("#17171a"),
      FlagWhite: plastic("#f4f2ec"),
    };
  }, [tex]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}
type Mats = ReturnType<typeof useMaterials>;
type Role = keyof Mats;

/* ---------------------------------------------------------------- the camera */

/**
 * A camera key from where it looks, how far back it stands (cm), its elevation and its azimuth (degrees; 0 is from
 * the player's side, positive from the right). `fit`: the stage aspect the shot was framed for (wide shots only).
 */
function key(at: number, look: readonly [number, number, number], d: number, el: number, az = 0, fit = 0): Shot {
  const e = el * L.DEG;
  const a = az * L.DEG;
  const pos = [look[0] + d * Math.sin(a) * Math.cos(e), look[1] + d * Math.sin(e), look[2] + d * Math.cos(a) * Math.cos(e)] as const;
  return { at, pos, look, fov: 30, fit };
}

const W = 1.05; // the stage's aspect on a laptop: wide shots keep this much table across on narrower stages
/** Story camera: a key per step (held while the step plays). The table sits low on the stage, under the readout. */
const SHOTS: readonly Shot[] = [
  // Each step's camera holds to the step's very end (reduced motion shows every step at its end) and moves on over
  // the first fifth of the next step.
  // The table on the desk, then in to the cards as they are dealt.
  key(0, [-4, 2, -4], 200, 60, 0, W),
  key(0.32, [0, 2.5, 3], 104, 56, -4),
  key(0.97, [0, 2.5, 3], 100, 57, 3),
  // The spread, from higher up.
  key(STEP.outs + 0.2, [-3, 2.5, 3], 98, 64, 0),
  key(STEP.outs + 0.97, [-3, 2.5, 3], 96, 65, 3),
  // The pot and the call, then along to the rule as the break-even flag finds 25%.
  key(STEP.price + 0.2, [-2, 2.5, 9], 100, 58, -5),
  key(STEP.price + 0.5, [-4, 2.5, 10], 102, 58, -6),
  key(STEP.price + 0.97, [-9, 2.8, 13], 104, 58, -8),
  // The exact answer: the two cards still to come (each misses), then the rule, where 35.0% goes in.
  key(STEP.exact + 0.2, [9, 2.5, -6], 84, 60, 4),
  key(STEP.exact + 0.42, [9, 2.5, -5], 82, 61, 6),
  key(STEP.exact + 0.6, [-12, 3, 17], 70, 70, -6),
  key(STEP.exact + 0.97, [-11, 3, 17], 68, 71, -3),
  // The whole table while the first deals are dealt.
  key(STEP.deal + 0.2, [-6, 2.5, -6], 168, 60, 0, W),
  key(STEP.deal + 0.97, [-6, 2.5, -5], 164, 61, 4, W),
  // The shoe streaming, then in on the gauge as the interval narrows.
  key(STEP.converge + 0.2, [-6, 3, -2], 158, 61, -3, W),
  key(STEP.converge + 0.5, [-7, 3, 6], 128, 62, -5, W),
  key(STEP.converge + 0.97, [-14, 3, 15], 92, 66, -6),
  // The call goes in; then a little closer, the gauge in front and the shoe still in frame for more deals.
  key(STEP.call + 0.2, [-6, 2.5, 4], 130, 60, -5, W),
  key(STEP.call + 0.55, [-5, 3, 7], 114, 62, -3, W),
  key(STEP.call + 0.97, [-5, 3, 7], 112, 62, 2, W),
];

/* ---------------------------------------------------------------- the rig: everything the frame loop moves */

const CARD_CAP = 52 + 2 * 64;
const CHIPS = 8; // six in the pot, two to call

type Rig = {
  cards: (THREE.InstancedMesh | null)[];
  chips: (THREE.InstancedMesh | null)[];
  cardM: THREE.InstancedBufferAttribute;
  chipM: THREE.InstancedBufferAttribute;
  faces: THREE.InstancedBufferAttribute;
  /**
   * The shadow pass's depth material for the instanced meshes. three.js renders every caster with one shared depth
   * material, and switching it between instanced and plain meshes re-resolves its shader program each time.
   */
  depth: THREE.MeshDepthMaterial;
  parts: Partial<Record<"jawLo" | "jawHi" | "band" | "needle" | "flagBE" | "flagEx" | "root", THREE.Object3D>>;
  gauge: { lo: number; hi: number; p: number; show: number };
  anchors: Map<string, THREE.Vector3>;
  orbit: { yaw: number; pitch: number };
  /** The words on the model (kept on the stage and off each other), the stage width they were measured at, the readout. */
  els: { tags: Tag[]; width: number; readout: ReadoutEls | null };
  ready: boolean;
};

function makeRig(): Rig {
  return {
    cards: [],
    chips: [],
    cardM: new THREE.InstancedBufferAttribute(new Float32Array(CARD_CAP * 16), 16).setUsage(THREE.DynamicDrawUsage),
    chipM: new THREE.InstancedBufferAttribute(new Float32Array(CHIPS * 16), 16).setUsage(THREE.DynamicDrawUsage),
    faces: new THREE.InstancedBufferAttribute(new Float32Array(CARD_CAP), 1).setUsage(THREE.DynamicDrawUsage),
    depth: new THREE.MeshDepthMaterial(),
    parts: {},
    gauge: { lo: 0, hi: 1, p: 0.5, show: 0 },
    anchors: new Map(),
    orbit: { yaw: 0, pitch: 0 },
    els: { tags: [], width: 0, readout: null },
    ready: false,
  };
}

/** Ref callbacks write into the rig through these (mutations live outside the component). */
function holdCards(rig: Rig, k: number, im: THREE.InstancedMesh | null) {
  rig.cards[k] = im;
  if (!im) return;
  im.instanceMatrix = rig.cardM;
  im.customDepthMaterial = rig.depth;
  im.count = 0;
}
function holdChips(rig: Rig, k: number, im: THREE.InstancedMesh | null) {
  rig.chips[k] = im;
  if (!im) return;
  im.instanceMatrix = rig.chipM;
  im.customDepthMaterial = rig.depth;
  im.count = CHIPS;
}
function holdPart(rig: Rig, key: keyof Rig["parts"], o: THREE.Object3D | null) {
  if (o) rig.parts[key] = o;
  else delete rig.parts[key];
}
function setReady(rig: Rig) {
  rig.ready = true;
  if (rig.parts.root) rig.parts.root.visible = true;
}
/** The card's face primitive carries the per-instance face index. */
function attachFaces(geo: THREE.BufferGeometry | undefined, rig: Rig) {
  if (geo) geo.setAttribute("aFace", rig.faces);
}
function findEls(rig: Rig, stage: HTMLElement) {
  rig.els = { tags: makeTags([...stage.querySelectorAll<HTMLElement>("[data-label]")], () => ({ rank: 1 })), width: 0, readout: findReadout(stage) };
}

/* ---------------------------------------------------------------- the frame */

const M = new THREE.Matrix4();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const pa: L.CardPose = { x: 0, y: 0, z: 0, yaw: 0, flip: 0, tilt: 0 };
const pb: L.CardPose = { ...pa };
const V = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S1 = new THREE.Vector3(1, 1, 1);

function putCard(rig: Rig, i: number, pose: L.CardPose | null, face = 0) {
  if (pose) L.cardMatrix(pose, M).toArray(rig.cardM.array, i * 16);
  else HIDE.toArray(rig.cardM.array, i * 16);
  rig.faces.array[i] = face;
}

/** A card dealt from the shoe to `dest` face down over [a, a + dur], then turned face up over [up, up + 0.1]. */
function dealt(t: number, a: number, dur: number, dest: L.CardPose, up: number, out: L.CardPose) {
  if (t <= a) return null;
  L.slide(L.inShoe(), dest, (t - a) / dur, 1.4, out, 2);
  const f = ease(t, up, up + 0.1);
  out.flip = Math.PI * (1 - f);
  out.y += Math.sin(Math.PI * f) * 1.1;
  return out;
}

/** The two cards of the hand, the flop, the spread of the 47 and the deals in play: every card instance, every frame. */
function placeCards(rig: Rig, t: number, D: number, extraTarget: number) {
  // The hand: dealt face down, then turned up.
  for (let h = 0; h < 2; h++) {
    const c = L.HOLE[h];
    const pose = dealt(t, 0.04 + h * 0.07, 0.16, L.flat(c.x, c.z, c.ry, false, h * 0.004), 0.3 + h * 0.03, pa);
    putCard(rig, h, pose, faceIndex(HOLE[h]));
  }
  // The flop.
  for (let j = 0; j < 3; j++) {
    const pose = dealt(t, 0.3 + j * 0.045, 0.16, L.flat(L.BOARD.x[j], L.BOARD.z, 0, false), 0.52 + j * 0.045, pa);
    putCard(rig, 2 + j, pose, faceIndex(FLOP[j]));
  }
  // The 47 unseen cards in a ribbon spread; the nine outs turn up and slide toward the player, then all go back.
  const O = STEP.outs;
  for (let j = 0; j < MC_SPOT.unseen; j++) {
    const u = L.SPREAD_ORDER[j];
    const start = O + 0.06 + j * 0.0068;
    // Gathered back at the start of the next step, so the spread stands complete to the end of its own.
    const back = STEP.price + 0.04 + (MC_SPOT.unseen - 1 - j) * 0.0028;
    if (t <= start || t >= back + 0.1) {
      putCard(rig, 5 + j, null);
      continue;
    }
    const dest = L.flat(L.SPREAD.x0 + L.SPREAD.dx * j, L.SPREAD.z, 0, false, j * 0.0016);
    if (t > back) L.slide(dest, L.inShoe(), (t - back) / 0.1, 0.6, pa, 2);
    else L.slide(L.inShoe(), dest, (t - start) / 0.13, 0.9, pa, 2);
    if (u < MC_SPOT.outs) {
      const o = ease(t, O + 0.5 + j * 0.002, O + 0.6 + j * 0.002) * (1 - ease(t, STEP.price, STEP.price + 0.05));
      pa.z += L.SPREAD.jog * o;
      pa.flip = Math.PI * (1 - o);
      pa.y += Math.sin(Math.PI * o) * 1.4 + (o > 0 ? 0.08 : 0);
    }
    putCard(rig, 5 + j, pa, faceIndex(UNSEEN[u]));
  }
  // Deals.
  let used = 52;
  if (D > 0) {
    const run = theRun();
    const last = Math.min(Math.ceil(D), MAX_DEALS);
    for (let k = L.firstInPlay(D); k <= last && used < CARD_CAP - 1; k++) {
      if (k > TEACH) {
        const until = k <= FIRST ? FIRST : k <= MC_SPOT.deals ? MC_SPOT.deals : MC_SPOT.deals + extraTarget;
        if (!L.drawn(k, until)) continue;
      }
      if (!L.dealPose(k, D, pa, pb)) continue;
      putCard(rig, used++, pa, faceIndex(UNSEEN[run.turn[k]]));
      putCard(rig, used++, pb, faceIndex(UNSEEN[run.river[k]]));
    }
  }
  for (const im of rig.cards) if (im) im.count = used;
  rig.cardM.needsUpdate = true;
  rig.faces.needsUpdate = true;
}

/** Small fixed offsets, so a stack looks stacked by hand. */
const JIT = [
  [0.05, -0.04, 0.3],
  [-0.06, 0.03, 1.4],
  [0.03, 0.06, 2.2],
  [-0.04, -0.05, 0.9],
  [0.07, 0.02, 2.9],
  [-0.02, -0.07, 0.12],
  [0.04, 0.05, 0.6],
  [-0.05, -0.03, -0.1],
] as const;

function placeChips(rig: Rig, t: number) {
  for (let c = 0; c < CHIPS; c++) {
    const [jx, jz, ry] = JIT[c];
    let x: number;
    let y: number;
    let z: number;
    let on: boolean;
    if (c < 6) {
      // The pot: six $5 chips drop onto the felt, one on another.
      const a = STEP.price + 0.24 + c * 0.04;
      const k = settle(t, a, a + 0.12);
      on = t > a;
      x = L.POT.x + jx;
      z = L.POT.z + jz;
      y = L.Y.felt + c * L.CHIP.h + (1 - k) * 7;
    } else {
      // The call: two $5 chips slide in from the player's stack; at the call they go into the pot.
      const j = c - 6;
      const a = STEP.price + 0.42 + j * 0.05;
      const s = ease(t, a, a + 0.18);
      const m = ease(t, STEP.call + 0.1 + j * 0.06, STEP.call + 0.34 + j * 0.06);
      on = t > a;
      x = THREE.MathUtils.lerp(THREE.MathUtils.lerp(L.CALL.from.x, L.CALL.at.x, s), L.POT.x, m) + jx;
      z = THREE.MathUtils.lerp(THREE.MathUtils.lerp(L.CALL.from.z, L.CALL.at.z, s), L.POT.z, m) + jz;
      y = L.Y.felt + THREE.MathUtils.lerp(j, 6 + j, m) * L.CHIP.h + Math.sin(Math.PI * m) * 2.2;
      if (j === 0) rig.anchors.get("call")?.set(x, y + 2 * L.CHIP.h + 0.6, z);
    }
    if (on) M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S1);
    (on ? M : HIDE).toArray(rig.chipM.array, c * 16);
  }
  rig.chipM.needsUpdate = true;
}

function place(o: THREE.Object3D | undefined, x: number, y: number, z: number, visible = true) {
  if (!o) return;
  o.visible = visible;
  o.position.set(x, y, z);
}

/** The gauge: the interval's band and jaws and the estimate's needle ease toward the run's reading; the flags. */
function placeGauge(rig: Rig, t: number, n: number, dt: number, snap: boolean): boolean {
  const g = rig.gauge;
  const r = n >= 1 ? reading(n) : null;
  const want = r ? { lo: r.lo, hi: r.hi, p: r.p, show: 1 } : { lo: 0, hi: 1, p: g.p, show: 0 };
  const k = snap ? 1 : 1 - Math.exp(-dt * 10);
  let moving = false;
  for (const key of ["lo", "hi", "p", "show"] as const) {
    const d = want[key] - g[key];
    if (Math.abs(d) > 1e-4) {
      g[key] += d * k;
      moving = true;
    } else g[key] = want[key];
  }
  const { parts } = rig;
  const top = L.Y.rule;
  const xl = L.ruleX(g.lo);
  const xh = L.ruleX(g.hi);
  place(parts.jawLo, xl, top, L.RULE.z);
  place(parts.jawHi, xh, top, L.RULE.z);
  const band = parts.band;
  if (band) {
    band.visible = g.show > 0.01;
    band.position.set((xl + xh) / 2, top, L.RULE.z);
    band.scale.set(Math.max(0.01, xh - xl), Math.max(0.01, g.show), 1);
  }
  const needle = parts.needle;
  if (needle) {
    needle.visible = g.show > 0.01;
    needle.position.set(L.ruleX(g.p), top, L.RULE.z);
    needle.scale.set(1, Math.max(0.01, g.show), 1);
  }
  rig.anchors.get("interval")?.set((xl + xh) / 2, top, L.RULE.z + 1.7);

  // Break-even: the flag comes up at 0% and slides to 25% as the price is worked out.
  const be = parts.flagBE;
  if (be) {
    const up = ease(t, STEP.price + 0.58, STEP.price + 0.65);
    const go = ease(t, STEP.price + 0.65, STEP.price + 0.9);
    const x = L.ruleX(0.25 * go);
    place(be, x, L.Y.track, L.FLAG_Z, up > 0.001);
    be.scale.set(1, Math.max(0.01, up), 1);
    rig.anchors.get("breakeven")?.set(x - 0.15, L.Y.track + FLAG_TOP * up, L.FLAG_Z);
  }
  // Exact: once the miss fractions are shown, the flag is pinned in at 35.0%, with a small bounce.
  const ex = parts.flagEx;
  if (ex) {
    const a = STEP.exact + 0.5;
    const fall = 1 - settle(t, a, a + 0.18);
    const bounce = Math.sin(span(t, a + 0.18, a + 0.28) * Math.PI) * 0.6 * (t > a + 0.18 ? 1 : 0);
    place(ex, L.ruleX(MC_EXACT), L.Y.track + fall * 14 + bounce, L.FLAG_Z, t > a);
  }
  return moving;
}

const lerp = THREE.MathUtils.lerp;

/** Each label's anchor and window this frame; declutter places them. Returns true while one is still settling. */
function placeLabels(rig: Rig, t: number, camera: THREE.Camera, w: number, h: number, n: number) {
  const tags = rig.els.tags;
  if (rig.els.width !== w) {
    rig.els.width = w;
    measureTags(tags);
  }
  for (const tag of tags) {
    const el = tag.el;
    const id = el.dataset.label!;
    const def = LABELS.find((l) => l.id === id);
    const at = rig.anchors.get(id);
    if (!def || !at) {
      tag.o = 0;
      continue;
    }
    let o = Math.min(span(t, def.from - 0.04, def.from + 0.12), 1 - span(t, def.until - 0.16, def.until - 0.02));
    if (id === "deal") {
      // Which deal is on the board, and whether it made the flush.
      const k = Math.min(n, TEACH);
      if (k >= 1) {
        const run = theRun();
        const hit = run.cum[k] - run.cum[k - 1] === 1;
        // The exhibit's legend words: "made the flush", "missed".
        const text = `Deal ${k}: ${hit ? "made the flush" : "missed"}`;
        if (el.textContent !== text) {
          el.textContent = text;
          measureTag(tag);
        }
        if (el.dataset.hit !== String(hit)) el.dataset.hit = String(hit);
      } else o = 0;
    }
    if (id === "interval") o *= rig.gauge.show;
    V.copy(at).project(camera);
    tag.x = (V.x * 0.5 + 0.5) * w;
    tag.y = (-V.y * 0.5 + 0.5) * h;
    tag.o = o > 0.01 && V.z < 1 ? o : 0;
  }
  return declutter(tags, w, h);
}

/** Height of the marker flags' tops above the racetrack (the kit's Proto_Flag). */
const FLAG_TOP = 4.3;

/** Fixed anchors for the words on the model. */
function setAnchors(rig: Rig) {
  const a = rig.anchors;
  const { felt } = L.Y;
  a.set("hand", new THREE.Vector3(0.1, felt, L.HOLE[0].z + L.CARD.h / 2 + 0.6));
  a.set("flop", new THREE.Vector3(L.BOARD.x[1], felt, L.BOARD.z - L.CARD.h / 2 - 0.5));
  // Under the spread's left end, on the empty cloth left of the hand.
  a.set("unseen", new THREE.Vector3(L.SPREAD.x0 - L.CARD.w / 2 + 0.3, felt, L.SPREAD.z + L.CARD.h / 2 + 0.5));
  a.set("outs", new THREE.Vector3(L.SPREAD.x0 - L.CARD.w / 2 + 0.3, felt, L.SPREAD.z + L.CARD.h / 2 + 0.5));
  a.set("turnMiss", new THREE.Vector3(L.BOARD.x[L.TURN], felt, L.BOARD.z - L.CARD.h / 2 - 0.5));
  a.set("riverMiss", new THREE.Vector3(L.BOARD.x[L.RIVER], felt, L.BOARD.z + L.CARD.h / 2 + 0.5));
  a.set("turn", new THREE.Vector3(L.BOARD.x[L.TURN], felt, L.BOARD.z - L.CARD.h / 2 - 0.5));
  a.set("river", new THREE.Vector3(L.BOARD.x[L.RIVER], felt, L.BOARD.z - L.CARD.h / 2 - 0.5));
  a.set("pot", new THREE.Vector3(L.POT.x, felt + 6 * L.CHIP.h + 0.8, L.POT.z));
  a.set("tocall", new THREE.Vector3(L.CALL.at.x, felt, L.CALL.at.z + L.CHIP.r + 0.6));
  a.set("breakeven", new THREE.Vector3(L.ruleX(0.25), L.Y.track + FLAG_TOP, L.FLAG_Z));
  a.set("exact", new THREE.Vector3(L.ruleX(MC_EXACT) + 0.15, L.Y.track + FLAG_TOP, L.FLAG_Z));
  a.set("deal", new THREE.Vector3(lerp(L.BOARD.x[L.TURN], L.BOARD.x[L.RIVER], 0.5), felt, L.BOARD.z - L.CARD.h / 2 - 0.6));
  a.set("interval", new THREE.Vector3(0, L.Y.rule, L.RULE.z + 1.7));
  a.set("call", new THREE.Vector3(L.CALL.at.x, felt + 1.5, L.CALL.at.z));
}

type FrameCtx = {
  clock: StoryClock;
  store: DealStore;
  pointer: RefObject<PointerState>;
  camera: THREE.PerspectiveCamera;
  size: { width: number; height: number };
  reduced: boolean;
  /** Where the camera looks (the night lamp rests there). */
  look: THREE.Vector3;
};

/** One frame of the story. Returns whether anything is still moving. */
function frame(rig: Rig, c: FrameCtx, dt: number): boolean {
  let moving = c.clock.advance(dt);
  const t = c.clock.shown;

  // Deals the reader added with the button, dealt over about a second and a half.
  const want = c.store.read().extra;
  let extra = c.store.shown();
  if (extra !== want) {
    const d = want - extra;
    extra = c.reduced || Math.abs(d) < 0.5 ? want : extra + Math.sign(d) * Math.max(Math.abs(d) * (1 - Math.exp(-dt * 2.4)), Math.min(Math.abs(d), dt * 150));
    c.store.setShown(extra);
    moving = true;
  }
  const base = dealsAt(t);
  const D = base >= MC_SPOT.deals ? base + extra : base;
  const n = Math.min(MAX_DEALS, landed(D));

  // The camera, with a little parallax toward the pointer.
  const p = c.pointer.current;
  const wantYaw = p?.active ? p.x * 0.06 : 0;
  const wantPitch = p?.active ? -p.y * 0.03 : 0;
  rig.orbit.yaw += (wantYaw - rig.orbit.yaw) * 0.08;
  rig.orbit.pitch += (wantPitch - rig.orbit.pitch) * 0.08;
  if (Math.abs(wantYaw - rig.orbit.yaw) > 1e-4 || Math.abs(wantPitch - rig.orbit.pitch) > 1e-4) moving = true;
  placeCamera(c.camera, SHOTS, t, rig.orbit, c.look);
  c.camera.updateMatrixWorld();

  placeCards(rig, t, D, want);
  placeChips(rig, t);
  if (placeGauge(rig, t, n, dt, c.reduced)) moving = true;
  if (placeLabels(rig, t, c.camera, c.size.width, c.size.height, n)) moving = true;
  if (rig.els.readout) writeReadout(rig.els.readout, n);
  return moving;
}

/* ---------------------------------------------------------------- the model */

type TableProps = {
  fonts: DeskFonts;
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  store: DealStore;
  pointer: RefObject<PointerState>;
  /** Written every frame: where the camera looks. */
  look: THREE.Vector3;
  onReady: () => void;
};

/** The table, once its kit has loaded and its prints are painted. */
export function Table(props: TableProps) {
  const kit = useKit();
  const tex = useTextures(props.fonts);
  return tex ? <Model {...props} kit={kit} tex={tex} /> : null;
}

function Model({ stage, clock, store, pointer, look, onReady, kit, tex }: TableProps & { kit: Map<string, Part>; tex: Textures }) {
  const mats = useMaterials(tex);
  const reduced = useReducedMotion();
  const [rig] = useState(makeRig);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  const card = kit.get("Proto_Card");
  const chip = kit.get("Proto_Chip");
  const faceGeo = card?.find((p) => p.role === "Face")?.geometry;
  useEffect(() => attachFaces(faceGeo, rig), [faceGeo, rig]);

  useEffect(() => {
    setAnchors(rig);
    const el = stage.current;
    if (el) findEls(rig, el);
  }, [rig, stage]);

  useEffect(() => () => rig.depth.dispose(), [rig]);
  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);

  // Send the prints to the GPU one per task and compile every material off the main thread, then show the model.
  useEffect(() => {
    let live = true;
    const { gl, scene, camera: cam } = get();
    (async () => {
      for (const t of Object.values(tex)) {
        await yieldToMain();
        if (!live) return;
        gl.initTexture(t);
      }
      const shown: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          o.visible = true;
          shown.push(o);
        }
      });
      const pending = gl.compileAsync(scene, cam);
      for (const o of shown) o.visible = false;
      await pending.catch(() => undefined);
      if (!live) return;
      setReady(rig);
      invalidate();
      requestAnimationFrame(() => {
        if (live) onReady();
      });
    })();
    return () => {
      live = false;
    };
  }, [get, tex, mats, rig, invalidate, onReady]);

  useFrame((_, delta) => {
    if (!rig.ready) return;
    if (frame(rig, { clock, store, pointer, camera, size, reduced, look }, Math.min(delta, 0.05))) invalidate();
  }, -1);

  const mesh = (part: Part | undefined, key: string, cast = true, roleFor?: (role: string) => string) =>
    part?.map((p, i) => (
      <mesh key={`${key}${i}`} geometry={p.geometry} material={mats[(roleFor ? roleFor(p.role) : p.role) as Role] ?? mats.Graphite} castShadow={cast} receiveShadow />
    ));

  return (
    <group ref={(o) => holdPart(rig, "root", o)} visible={false}>
      {mesh(kit.get("Proto_Table"), "t")}
      <group position={[L.SHOE.x, L.Y.felt, L.SHOE.z]} rotation-y={L.SHOE.ry}>
        {mesh(kit.get("Proto_Shoe"), "s", true, (r) => (r === "Back" ? "ShoeBack" : r))}
      </group>
      <group position={[0, L.Y.track, L.RULE.z]}>{mesh(kit.get("Proto_Rule"), "r", false)}</group>
      <group ref={(o) => holdPart(rig, "jawLo", o)}>{mesh(kit.get("Proto_Jaw"), "jl")}</group>
      <group ref={(o) => holdPart(rig, "jawHi", o)}>{mesh(kit.get("Proto_Jaw"), "jh")}</group>
      <group ref={(o) => holdPart(rig, "band", o)} visible={false}>
        {mesh(kit.get("Proto_Band"), "b")}
      </group>
      <group ref={(o) => holdPart(rig, "needle", o)} visible={false}>
        {mesh(kit.get("Proto_Needle"), "n", true, (r) => (r === "Flag" ? "Needle" : r))}
      </group>
      <group ref={(o) => holdPart(rig, "flagBE", o)} visible={false}>
        {mesh(kit.get("Proto_Flag"), "fb", true, (r) => (r === "Flag" ? "FlagInk" : r))}
      </group>
      <group ref={(o) => holdPart(rig, "flagEx", o)} visible={false}>
        {mesh(kit.get("Proto_Flag"), "fe", true, (r) => (r === "Flag" ? "FlagWhite" : r))}
      </group>
      {card?.map((p, i) => (
        <instancedMesh
          key={`c${i}`}
          ref={(im) => holdCards(rig, i, im)}
          args={[p.geometry, mats[p.role as Role] ?? mats.Edge, CARD_CAP]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
      {chip?.map((p, i) => (
        <instancedMesh
          key={`h${i}`}
          ref={(im) => holdChips(rig, i, im)}
          args={[p.geometry, mats[p.role as Role] ?? mats.Clay, CHIPS]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

useGLTF.preload(KIT, false, true);

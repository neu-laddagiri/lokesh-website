import * as THREE from "three";
import { span } from "@/components/v5/story/clock";
import { marble, marbleDials, type MarbleDials } from "./marble";
import { BLAST_SECONDS, phaseOf, poseAt, setStones, type Set } from "./pose";
import { WHEN } from "./steps";
import { buildTemple, type Kind } from "./temple";

/*
 * All the blocks on the graphics card: one instanced mesh for each kind of stone, so the whole temple is under twenty
 * draws. Each frame the story moves, the blocks' places are worked out from story time and sent over together.
 */

export type Kit = ReadonlyMap<string, THREE.BufferGeometry>;

type Pile = { mesh: THREE.InstancedMesh; sets: Set[] };

export type Stones = { root: THREE.Group; dials: MarbleDials; update: (t: number) => void; dispose: () => void };

const FRESH = new THREE.Color("#fdf9f0");
const HONEY = [new THREE.Color("#ead9b6"), new THREE.Color("#dcc69c"), new THREE.Color("#f2e6cb"), new THREE.Color("#e2cda6")] as const;
const NEW = new THREE.Color("#ffffff");
const c1 = new THREE.Color();
const c2 = new THREE.Color();
const m = new THREE.Matrix4();

function toneOf(p: Set, age: number, repaired: boolean) {
  const s = p.stone.seed;
  if (repaired && p.stone.fate === "new") return c1.copy(NEW).multiplyScalar(0.97 + 0.03 * s);
  const i = Math.floor(s * 997) % HONEY.length;
  c2.copy(HONEY[i]).lerp(HONEY[(i + 1) % HONEY.length], (s * 31) % 1);
  return c1
    .copy(FRESH)
    .multiplyScalar(0.95 + 0.05 * ((s * 17) % 1))
    .lerp(c2, age);
}

export function layStones(kit: Kit, phone: boolean): Stones {
  const dials = marbleDials();
  const material = marble(dials);
  const root = new THREE.Group();
  const piles: Pile[] = [];
  const byKind = new Map<Kind, Set[]>();
  for (const p of setStones(buildTemple())) {
    const list = byKind.get(p.stone.kind) ?? [];
    list.push(p);
    byKind.set(p.stone.kind, list);
  }
  for (const [kind, sets] of byKind) {
    const g = kit.get(phone && kind === "Drum" ? "DrumLow" : kind);
    if (!g) continue;
    const mesh = new THREE.InstancedMesh(g, material, sets.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(sets.length * 3).fill(1), 3);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = kind;
    root.add(mesh);
    piles.push({ mesh, sets });
  }

  let phase = Number.NaN;
  let tone = Number.NaN;
  const update = (t: number) => {
    const now = phaseOf(t);
    if (now !== phase) {
      phase = now;
      for (const { mesh, sets } of piles) {
        for (let i = 0; i < sets.length; i++) mesh.setMatrixAt(i, poseAt(sets[i], t, m));
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // The marble turns to honey over two thousand years, and new marble is white.
    const age = Math.round(span(t, WHEN.age[0], WHEN.age[1]) * 24) / 24;
    const repaired = t > WHEN.repair[0] - 0.02;
    const key = age + (repaired ? 2 : 0);
    if (key !== tone) {
      tone = key;
      for (const { mesh, sets } of piles) {
        for (let i = 0; i < sets.length; i++) mesh.setColorAt(i, toneOf(sets[i], age, repaired));
        mesh.instanceColor!.needsUpdate = true;
      }
    }
    // The powder goes up: a flash through the roof, gone in a second.
    const sec = span(t, WHEN.blast[0], WHEN.blast[1]) * BLAST_SECONDS;
    dials.flash.value = sec > 0 && sec < 1.6 ? Math.min(1, sec / 0.06) * Math.exp(-sec * 3.2) : 0;
  };

  return {
    root,
    dials,
    update,
    dispose() {
      for (const { mesh } of piles) mesh.dispose();
      material.dispose();
    },
  };
}

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { useNarrow } from "@/components/v4/desk/kit/hooks";
import { metal } from "@/components/v4/desk/kit/materials";
import { ease, span, type StoryClock } from "@/components/v5/story/clock";
import { dominoAngles, dominoTop } from "./dominoes";
import { partGeometry, type Kit } from "./kit";
import {
  BEADS,
  CURVES,
  DOMINO,
  GROWTH,
  HOOPS,
  RACK,
  TILE,
  TOP,
  TRUTH_ROWS,
  curveY,
  dominoX,
  nX,
  rackPoint,
  type V3,
} from "./layout";
import { boardCanvas, dominoCell, headCell, paintBoard, truthCell, type Fonts } from "./paint";
import { YELLOW, decal, glTFPrint, inkMaterial, tint, useLease } from "./parts";
import { COUNT, STEP, SWEEP, TRUTH } from "./steps";

/** Words pinned to moving parts: the scene's anchors, rewritten in place each frame. */
export type Anchors = Map<string, [number, number, number]>;

function setAnchor(anchors: Anchors, id: string, x: number, y: number, z: number) {
  const a = anchors.get(id);
  if (!a) return;
  a[0] = x;
  a[1] = y;
  a[2] = z;
}

/* ---------------------------------------------------------------- the board */

export function Board({ kit, fonts }: { kit: Kit; fonts: Fonts | null }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const narrow = useNarrow();
  const parts = useMemo(() => {
    // About 40 px a centimetre on wide screens, 24 on phones: crisp in the close-ups either way.
    const ppc = narrow ? 24 : 40;
    const canvas = paintBoard(boardCanvas(ppc), null, ppc);
    const print = glTFPrint(canvas, gl);
    return {
      ppc,
      canvas,
      print,
      top: new THREE.MeshStandardMaterial({ map: print, roughness: 0.74 }),
      ply: new THREE.MeshStandardMaterial({ color: "#dfc597", roughness: 0.78 }),
      plyDark: new THREE.MeshStandardMaterial({ color: "#bf9c6a", roughness: 0.8 }),
    };
  }, [gl, narrow]);
  useLease(parts);
  useEffect(() => {
    if (!fonts) return;
    repaint(parts.canvas, parts.print, fonts, parts.ppc);
    invalidate();
  }, [fonts, parts, invalidate]);
  const byRole: Record<string, THREE.Material> = { BoardPrint: parts.top, Ply: parts.ply, PlyDark: parts.plyDark };
  return (
    <group>
      {(kit.get("Proto_Board") ?? []).map((p) => (
        <mesh key={p.role} geometry={p.geometry} material={byRole[p.role] ?? parts.ply} castShadow receiveShadow />
      ))}
    </group>
  );
}

function repaint(c: HTMLCanvasElement, t: THREE.Texture, fonts: Fonts, ppc: number) {
  paintBoard(c, fonts, ppc);
  t.needsUpdate = true;
}

/* ---------------------------------------------------------------- logic: the truth-table stand */

const TILE_FACE = new THREE.Color("#f1ebdc");

type TilePart = { col: number; tier: number; body: THREE.MeshStandardMaterial; ink: THREE.MeshStandardMaterial; geo: THREE.BufferGeometry };

/** Where tile (tier, col) stands: its foot on the ledge, its back to the panel; tier 4 is the top (the headers). */
function tileFoot(tier: number, col: number): V3 {
  const [y, z] = rackPoint(RACK.ledge0 + RACK.pitch * tier, TILE.t / 2);
  return [RACK.x + (col - 1.5) * RACK.col, TOP + y, RACK.z + z];
}
const LEAN = -(Math.PI / 2 - RACK.alpha);

/** A value tile's flip (0: its blank back shows, 1: its face) at story time t; row 0 is the top row of values. */
function flipOf(col: number, row: number, t: number) {
  const t0 = STEP.logic + TRUTH.cols[col] + row * TRUTH.row;
  return ease(t, t0, t0 + TRUTH.flip);
}

/** How lit a tile is: the two matching columns light top to bottom once both are filled. */
function litOf(col: number, tier: number, t: number) {
  if (col < 2) return 0;
  const t0 = STEP.logic + TRUTH.lit + (4 - tier) * 0.02;
  return ease(t, t0, t0 + 0.05);
}

export function Rack({ kit, atlas, clock, anchors }: { kit: Kit; atlas: THREE.Texture; clock: StoryClock; anchors: Anchors }) {
  const flips = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const wood = new THREE.MeshStandardMaterial({ color: "#e6d0a4", roughness: 0.7 });
    const tiles: TilePart[] = [];
    for (let tier = 4; tier >= 0; tier--) {
      for (let col = 0; col < 4; col++) {
        const cell = tier === 4 ? headCell(col) : truthCell(TRUTH_ROWS[4 - 1 - tier][col]);
        tiles.push({
          col,
          tier,
          body: new THREE.MeshPhysicalMaterial({ color: TILE_FACE, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.15 }),
          ink: inkMaterial(atlas, "#f1ebdc", 0.4),
          geo: decal(2.0, 1.94, cell),
        });
      }
    }
    return { wood, tiles };
  }, [atlas]);
  useLease(parts, disposeRack);
  const tileGeo = partGeometry(kit, "Proto_Tile");
  const rackParts = kit.get("Proto_Rack") ?? [];
  useFrame(() => {
    const t = clock.shown;
    parts.tiles.forEach((tile, i) => poseTile(flips.current[i], tile, t));
    const [y, z] = rackPoint(RACK.ledge0 + RACK.pitch * 4 + TILE.h + 0.5, 0.4);
    setAnchor(anchors, "same", RACK.x + RACK.col, TOP + y, RACK.z + z);
  });
  return (
    <group>
      <group position={[RACK.x, TOP, RACK.z]}>
        {rackParts.map((p) => (
          <mesh key={p.role} geometry={p.geometry} material={parts.wood} castShadow receiveShadow />
        ))}
      </group>
      {parts.tiles.map((tile, i) => (
        <group key={`${tile.tier}-${tile.col}`} position={tileFoot(tile.tier, tile.col)} rotation-x={LEAN}>
          <group
            ref={(g) => {
              flips.current[i] = g;
            }}
          >
            <mesh geometry={tileGeo} material={tile.body} castShadow receiveShadow />
            {/* The print sits low on the face: the ledge's lip covers the bottom of the tile. */}
            <mesh geometry={tile.geo} material={tile.ink} position={[0, TILE.h / 2 + 0.19, TILE.t / 2 + 0.004]} />
          </group>
        </group>
      ))}
    </group>
  );
}

function disposeRack(v: object) {
  const p = v as { wood: THREE.Material; tiles: TilePart[] };
  p.wood.dispose();
  for (const t of p.tiles) {
    t.body.dispose();
    t.ink.dispose();
    t.geo.dispose();
  }
}

function poseTile(g: THREE.Group | null, tile: TilePart, t: number) {
  if (!g) return;
  const k = tile.tier === 4 ? 1 : flipOf(tile.col, 3 - tile.tier, t);
  // Lifted forward off the ledge to turn, then set back down.
  const lift = Math.sin(Math.PI * k);
  g.position.set(0, lift * 0.5, lift * 1.3);
  g.rotation.y = Math.PI * (1 - k);
  const lit = litOf(tile.col, tile.tier, t);
  tint(tile.body, TILE_FACE, YELLOW, lit, 0.12);
  tint(tile.ink, TILE_FACE, YELLOW, lit, 0.12);
}

/* ---------------------------------------------------------------- sets: two rings of beads */

const BIRCH = new THREE.Color("#dfc28f");

/** The beads in ring A in counting order, then ring B's. */
const A_ORDER = BEADS.flatMap((b, i) => (b.a ? [i] : []));
const B_ORDER = BEADS.flatMap((b, i) => (b.b ? [i] : []));

/** How far into its hop bead i is at t (0 at rest), across both counts. */
function hopOf(i: number, t: number) {
  let h = 0;
  const a = A_ORDER.indexOf(i);
  const b = B_ORDER.indexOf(i);
  for (const [k, at] of [
    [a, COUNT.a],
    [b, COUNT.b],
  ] as const) {
    if (k < 0) continue;
    const t0 = STEP.sets + at + k * COUNT.each;
    h = Math.max(h, Math.sin(Math.PI * span(t, t0, t0 + COUNT.hop)));
  }
  return h;
}

/** Beads counted so far in a count that starts at `at`. */
export function counted(order: readonly number[], at: number, t: number) {
  let n = 0;
  for (let k = 0; k < order.length; k++) if (t >= STEP.sets + at + k * COUNT.each + COUNT.hop * 0.5) n = k + 1;
  return n;
}
export const countA = (t: number) => counted(A_ORDER, COUNT.a, t);
export const countB = (t: number) => counted(B_ORDER, COUNT.b, t);

export function Venn({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(
    () => ({
      steel: metal("#c3c7cb", 0.28),
      beads: BEADS.map(() => new THREE.MeshStandardMaterial({ color: BIRCH, roughness: 0.58 })),
    }),
    [],
  );
  useLease(parts);
  const hoop = partGeometry(kit, "Proto_Hoop");
  const bead = partGeometry(kit, "Proto_Bead");
  useFrame(() => {
    const t = clock.shown;
    BEADS.forEach((b, i) => poseBead(refs.current[i], parts.beads[i], i, b.a && b.b, t));
  });
  return (
    <group>
      {HOOPS.map(([x, z]) => (
        <mesh key={x} geometry={hoop} material={parts.steel} position={[x, TOP, z]} castShadow receiveShadow />
      ))}
      {BEADS.map((b, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={bead}
          material={parts.beads[i]}
          position={[b.at[0], TOP, b.at[1]]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
}

function poseBead(m: THREE.Mesh | null, mat: THREE.MeshStandardMaterial, i: number, both: boolean, t: number) {
  if (!m) return;
  const h = hopOf(i, t);
  m.position.y = TOP + h * 1.5;
  // A bead lights as it is counted; the two in both rings stay lit once counted the second time.
  const second = B_ORDER.indexOf(i);
  const kept = both ? span(t, STEP.sets + COUNT.b + second * COUNT.each + COUNT.hop * 0.5, STEP.sets + COUNT.b + second * COUNT.each + COUNT.hop) : 0;
  tint(mat, BIRCH, YELLOW, Math.max(h, kept), 0.1);
}

/* ---------------------------------------------------------------- induction: seven dominoes */

export function Dominoes({ kit, atlas, clock, anchors }: { kit: Kit; atlas: THREE.Texture; clock: StoryClock; anchors: Anchors }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const angles = useMemo(() => new Array<number>(DOMINO.n).fill(0), []);
  const parts = useMemo(
    () => ({
      white: new THREE.MeshPhysicalMaterial({ color: "#f4f2ec", roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
      ink: inkMaterial(atlas, "#f4f2ec", 0.42),
      prints: Array.from({ length: DOMINO.n }, (_, i) => decal(DOMINO.w - 0.5, DOMINO.h - 0.6, dominoCell(i)).rotateY(-Math.PI / 2)),
    }),
    [atlas],
  );
  useLease(parts);
  const geo = partGeometry(kit, "Proto_Domino");
  useFrame(() => {
    dominoAngles(clock.shown, angles);
    for (let i = 0; i < DOMINO.n; i++) tipDomino(refs.current[i], angles[i]);
    const [bx, by] = dominoTop(0, angles[0]);
    setAnchor(anchors, "base", bx - DOMINO.t / 2, TOP + by + 0.4, DOMINO.z);
    const [ix, iy] = dominoTop(3, angles[3]);
    setAnchor(anchors, "inductive", ix - DOMINO.t / 2, TOP + iy + 0.4, DOMINO.z);
  });
  return (
    <group>
      {Array.from({ length: DOMINO.n }, (_, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
          position={[dominoX(i) + DOMINO.t / 2, TOP, DOMINO.z]}
        >
          <group position={[-DOMINO.t / 2, 0, 0]}>
            <mesh geometry={geo} material={parts.white} castShadow receiveShadow />
            <mesh geometry={parts.prints[i]} material={parts.ink} position={[-DOMINO.t / 2 - 0.004, DOMINO.h / 2, 0]} />
          </group>
        </group>
      ))}
    </group>
  );
}

function tipDomino(g: THREE.Group | null, a: number) {
  if (!g) return;
  g.rotation.z = -a;
}

/* ---------------------------------------------------------------- growth: five wires over an n rail */

/** The n the rail's carriage stands at, at story time t. */
export const nAt = (t: number) => 1 + (GROWTH.nMax - 1) * ease(t, SWEEP.from, SWEEP.to);

/** A polyline as a curve, by arc length (so a tube along it can be cut at any point). */
class Polyline extends THREE.Curve<THREE.Vector3> {
  readonly lengths: number[];
  constructor(readonly pts: THREE.Vector3[]) {
    super();
    this.lengths = [0];
    for (let i = 1; i < pts.length; i++) this.lengths.push(this.lengths[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  get total() {
    return this.lengths[this.lengths.length - 1];
  }
  getPoint(u: number, out = new THREE.Vector3()) {
    const d = u * this.total;
    let i = 1;
    while (i < this.pts.length - 1 && this.lengths[i] < d) i++;
    const seg = this.lengths[i] - this.lengths[i - 1] || 1;
    return out.copy(this.pts[i - 1]).lerp(this.pts[i], (d - this.lengths[i - 1]) / seg);
  }
}

const TUBE = { seg: 220, radial: 8 } as const;

type Wire = { id: string; geo: THREE.TubeGeometry; path: Polyline; ns: number[]; ends: number };

/**
 * A growth wire: up out of its ferrule, then along f(n) from n = 1, stopping at the top of its run (2^n leaves the
 * board's height near n = 6.6). `ns` maps each sample to its n, for cutting the tube at the carriage.
 */
function buildWire(c: (typeof CURVES)[number]): Wire {
  const pts: THREE.Vector3[] = [];
  const ns: number[] = [];
  const x0 = nX(1);
  const top = TOP + GROWTH.lift + GROWTH.cap;
  pts.push(new THREE.Vector3(x0, TOP + 0.05, c.z));
  ns.push(1);
  const samples = 160;
  for (let k = 0; k <= samples; k++) {
    const n = 1 + ((GROWTH.nMax - 1) * k) / samples;
    const y = curveY(c.f, n);
    if (y > top) {
      // The last point: where the curve meets the top, found by bisection.
      let lo = ns[ns.length - 1];
      let hi = n;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (curveY(c.f, mid) > top) hi = mid;
        else lo = mid;
      }
      pts.push(new THREE.Vector3(nX(lo), top, c.z));
      ns.push(lo);
      break;
    }
    pts.push(new THREE.Vector3(nX(n), y, c.z));
    ns.push(n);
  }
  const path = new Polyline(pts);
  const geo = new THREE.TubeGeometry(path, TUBE.seg, GROWTH.wire, TUBE.radial, false);
  return { id: c.id, geo, path, ns, ends: ns[ns.length - 1] };
}

/** The fraction of a wire's length up to n. */
function lengthTo(w: Wire, n: number) {
  if (n >= w.ends) return 1;
  let i = 1;
  while (i < w.ns.length - 1 && w.ns[i] < n) i++;
  const k = (n - w.ns[i - 1]) / (w.ns[i] - w.ns[i - 1] || 1);
  return (w.path.lengths[i - 1] + k * (w.path.lengths[i] - w.path.lengths[i - 1])) / w.path.total;
}

const tip = new THREE.Vector3();

export function Growth({ kit, clock, anchors }: { kit: Kit; clock: StoryClock; anchors: Anchors }) {
  const wires = useRef<(THREE.Mesh | null)[]>([]);
  const tips = useRef<(THREE.Mesh | null)[]>([]);
  const carriage = useRef<THREE.Group>(null);
  const rod = useRef<THREE.Mesh>(null);
  const parts = useMemo(
    () => ({
      steel: metal("#c3c7cb", 0.28),
      wireSteel: metal("#cdd0d4", 0.24),
      accent: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      wires: CURVES.map(buildWire),
      ball: new THREE.SphereGeometry(GROWTH.wire * 2, 16, 10),
      rod: new THREE.CylinderGeometry(0.08, 0.08, GROWTH.rod, 12).translate(0, GROWTH.rod / 2, 0),
    }),
    [],
  );
  useLease(parts, disposeGrowth);
  const ferrule = partGeometry(kit, "Proto_Ferrule");
  const rail = partGeometry(kit, "Proto_Rail");
  const carriageParts = kit.get("Proto_Carriage") ?? [];
  const byRole: Record<string, THREE.Material> = { Accent: parts.accent, Steel: parts.steel };
  useFrame(() => {
    const t = clock.shown;
    const n = nAt(t);
    const shown = t >= SWEEP.from;
    parts.wires.forEach((w, i) => {
      cutWire(wires.current[i], tips.current[i], w, shown ? n : 0);
      setAnchor(anchors, `c-${w.id}`, tip.x + 0.5, tip.y + 0.35, tip.z);
    });
    slideCarriage(carriage.current, n);
    // The carriage's rod rises out of it as the step begins.
    const up = ease(t, STEP.growth + 0.02, SWEEP.from);
    raiseRod(rod.current, up);
    setAnchor(anchors, "n", nX(n), TOP + GROWTH.rail.t + GROWTH.carriage + GROWTH.rod * up + 0.3, GROWTH.rail.z);
  });
  return (
    <group>
      {CURVES.map((c) => (
        <mesh key={c.id} geometry={ferrule} material={parts.steel} position={[nX(1), TOP, c.z]} castShadow receiveShadow />
      ))}
      <mesh geometry={rail} material={parts.steel} position={[GROWTH.rail.x, TOP, GROWTH.rail.z]} castShadow receiveShadow />
      <group ref={carriage} position={[nX(1), TOP + GROWTH.rail.t, GROWTH.rail.z]}>
        {carriageParts.map((p) => (
          <mesh key={p.role} geometry={p.geometry} material={byRole[p.role] ?? parts.steel} castShadow receiveShadow />
        ))}
        <mesh ref={rod} geometry={parts.rod} material={parts.steel} position={[0, GROWTH.carriage, 0]} visible={false} castShadow />
      </group>
      {parts.wires.map((w, i) => (
        <group key={w.id}>
          <mesh
            ref={(m) => {
              wires.current[i] = m;
            }}
            geometry={w.geo}
            material={parts.wireSteel}
            castShadow
            receiveShadow
          />
          <mesh
            ref={(m) => {
              tips.current[i] = m;
            }}
            geometry={parts.ball}
            material={parts.wireSteel}
            castShadow
          />
        </group>
      ))}
    </group>
  );
}

function disposeGrowth(v: object) {
  const p = v as { steel: THREE.Material; wireSteel: THREE.Material; accent: THREE.Material; wires: Wire[]; ball: THREE.BufferGeometry; rod: THREE.BufferGeometry };
  for (const m of [p.steel, p.wireSteel, p.accent]) m.dispose();
  for (const w of p.wires) w.geo.dispose();
  p.ball.dispose();
  p.rod.dispose();
}

/** Shows a wire up to n (0: hidden) and puts its ball on the end; leaves the end in `tip`. */
function cutWire(m: THREE.Mesh | null, ball: THREE.Mesh | null, w: Wire, n: number) {
  if (!m || !ball) return;
  const geo = m.geometry as THREE.BufferGeometry;
  if (n <= 0) {
    m.visible = false;
    ball.visible = false;
    w.path.getPoint(0, tip);
    return;
  }
  const f = lengthTo(w, n);
  const seg = Math.max(1, Math.round(f * TUBE.seg));
  m.visible = true;
  geo.setDrawRange(0, seg * TUBE.radial * 6);
  w.path.getPoint(Math.min(1, seg / TUBE.seg), tip);
  ball.visible = true;
  ball.position.copy(tip);
}

function slideCarriage(g: THREE.Group | null, n: number) {
  if (!g) return;
  g.position.x = nX(n);
}

function raiseRod(m: THREE.Mesh | null, up: number) {
  if (!m) return;
  m.visible = up > 0.002;
  m.scale.y = Math.max(0.002, up);
}

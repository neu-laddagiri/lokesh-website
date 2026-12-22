"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import { metal } from "@/components/v4/desk/kit/materials";
import type { StoryClock } from "@/components/v5/story/clock";
import { bandGeometry, writeBand } from "./bands";
import { PEG_COUNT, bandHeight, edgesOf, graphSentence, graphStats, type BandPose, type Drag, type Edge, type GraphStore } from "./graph";
import { partGeometry, type Kit } from "./kit";
import { BAND, BOARD, CAP, PEG, PEGS, TOP, type XZ } from "./layout";
import { OPEN } from "./labels";
import { capCell } from "./paint";
import { YELLOW, inkMaterial, roundDecal, tint, useLease } from "./parts";

const CAP_WHITE = new THREE.Color("#f4f2ec");
/** The plane the caps' tops are in: the reader aims at caps there. */
const CAP_TOP = TOP + PEG.h + CAP.h;

/* ---------------------------------------------------------------- reach from peg 1, lit as a wave */

type Lit = { level: number[]; target: number[]; at: number[]; reach: boolean[]; depth: number[]; ready: boolean };

const makeLit = (): Lit => ({
  level: new Array(PEG_COUNT).fill(0),
  target: new Array(PEG_COUNT).fill(0),
  at: new Array(PEG_COUNT).fill(0),
  reach: new Array(PEG_COUNT).fill(false),
  depth: new Array(PEG_COUNT).fill(0),
  ready: false,
});

/**
 * Caps are yellow on every peg that peg 1 can reach along bands. When the reach changes, the change spreads out as a
 * breadth-first search does, a band's length at a time, from the pegs nearest the change. Returns true while moving.
 */
function relight(l: Lit, depth: readonly number[], now: number, dt: number, instant: boolean) {
  const changed: number[] = [];
  for (let i = 0; i < PEG_COUNT; i++) if (depth[i] >= 0 !== l.reach[i] || !l.ready) changed.push(i);
  if (changed.length) {
    const d = (i: number) => (depth[i] >= 0 ? depth[i] : l.depth[i]);
    const base = Math.min(...changed.map(d));
    for (const i of changed) {
      l.reach[i] = depth[i] >= 0;
      l.target[i] = l.reach[i] ? 1 : 0;
      l.at[i] = now + (instant || !l.ready ? 0 : (d(i) - base) * 90);
      if (!l.ready) l.level[i] = l.target[i];
    }
    l.ready = true;
  }
  for (let i = 0; i < PEG_COUNT; i++) if (depth[i] >= 0) l.depth[i] = depth[i];
  let moving = false;
  for (let i = 0; i < PEG_COUNT; i++) {
    if (now < l.at[i]) {
      moving = true;
      continue;
    }
    const want = l.target[i];
    const cur = l.level[i];
    if (instant || Math.abs(want - cur) < 0.004) l.level[i] = want;
    else {
      l.level[i] = cur + (want - cur) * (1 - Math.exp(-dt * 16));
      moving = true;
    }
  }
  return moving;
}

/* ---------------------------------------------------------------- the bands */

/** A height slot for each band, so two bands on one peg sit one above the other. */
function bandSlots(bands: readonly BandPose[], out: number[]) {
  for (let i = 0; i < bands.length; i++) {
    const used = new Set<number>();
    for (let j = 0; j < i; j++) {
      const shares = bands[j].a === bands[i].a || bands[j].a === bands[i].b || (!bands[j].to && (bands[j].b === bands[i].a || bands[j].b === bands[i].b));
      if (shares) used.add(out[j]);
    }
    let s = 0;
    while (used.has(s) && s < 2) s++;
    out[i] = s;
  }
  return out;
}

type BandMesh = { mesh: THREE.Mesh | null; geo: THREE.BufferGeometry; sig: string };

function placeBand(b: BandMesh, pose: BandPose | undefined, slot: number, rubber: THREE.Material, carried: THREE.Material) {
  const m = b.mesh;
  if (!m) return;
  if (!pose) {
    m.visible = false;
    return;
  }
  m.visible = true;
  m.material = pose.moving ? carried : rubber;
  const to = pose.to ?? PEGS[pose.b];
  const sig = `${pose.a}|${to[0].toFixed(3)}|${to[1].toFixed(3)}|${pose.to ? 1 : 0}|${slot}`;
  if (sig === b.sig) return;
  b.sig = sig;
  writeBand(b.geo, PEGS[pose.a], BAND.wrap, to, pose.to ? BAND.finger : BAND.wrap, bandHeight(slot));
}

/* ---------------------------------------------------------------- the reader's hands */

const dist = (p: XZ, q: XZ) => Math.hypot(p[0] - q[0], p[1] - q[1]);

function segDist(p: XZ, a: XZ, b: XZ) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - (a[0] + dx * k), p[1] - (a[1] + dz * k));
}

function nearestPeg(p: XZ, within: number, ok: (i: number) => boolean = () => true) {
  let best = -1;
  let bestD = within;
  PEGS.forEach((q, i) => {
    const d = dist(p, q);
    if (d < bestD && ok(i)) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * What a press takes hold of: on a cap, a new band from that peg; on a band, the band, by its end nearer the press
 * (that end comes off its peg, the other stays). `cap` is the press on the caps' plane, `band` on the bands'.
 */
function grabAt(cap: XZ, band: XZ, edges: readonly Edge[], touch: boolean): NonNullable<Drag> | null {
  const peg = nearestPeg(cap, touch ? 1.15 : CAP.r + 0.1);
  if (peg >= 0) return edges.length < BAND.max ? { band: -1, fixed: peg, from: peg, to: band, touch } : null;
  let best = -1;
  let bestD = touch ? 1.4 : 0.85;
  edges.forEach(([a, b], i) => {
    const d = segDist(band, PEGS[a], PEGS[b]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  if (best < 0) return null;
  const [a, b] = edges[best];
  const near = dist(band, PEGS[a]) <= dist(band, PEGS[b]) ? a : b;
  return { band: best, fixed: near === a ? b : a, from: near, to: band, touch };
}

const clampToBoard = (p: XZ): XZ => [Math.max(-BOARD.w / 2 + 1, Math.min(BOARD.w / 2 - 1, p[0])), Math.max(-BOARD.d / 2 + 1, Math.min(BOARD.d / 2 - 1, p[1]))];

/* ---------------------------------------------------------------- the pegs */

type Props = { kit: Kit; atlas: THREE.Texture; clock: StoryClock; store: GraphStore; stage: RefObject<HTMLDivElement | null> };

export function Pegs({ kit, atlas, clock, store, stage }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const get = useThree((s) => s.get);
  const reduced = useReducedMotion();
  const capRefs = useRef<(THREE.Group | null)[]>([]);
  const lit = useMemo(() => makeLit(), []);
  const slots = useMemo(() => new Array<number>(BAND.max).fill(0), []);
  const parts = useMemo(
    () => ({
      // Satin steel: a mirror finish would show the dark of the studio and read as black posts.
      steel: metal("#d8dbde", 0.42),
      caps: PEGS.map(() => new THREE.MeshPhysicalMaterial({ color: CAP_WHITE, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.1 })),
      inks: PEGS.map(() => inkMaterial(atlas, "#f4f2ec", 0.36)),
      prints: PEGS.map((_, i) => roundDecal(CAP.flat, capCell(i))),
      rubber: new THREE.MeshStandardMaterial({ color: "#2b2b2e", roughness: 0.55 }),
      carried: new THREE.MeshStandardMaterial({ color: "#ffd21f", roughness: 0.6, emissive: "#ffd21f", emissiveIntensity: 0.08 }),
      geos: Array.from({ length: BAND.max }, bandGeometry),
    }),
    [atlas],
  );
  useLease(parts);
  const bands = useMemo<BandMesh[]>(() => parts.geos.map((geo) => ({ mesh: null, geo, sig: "" })), [parts]);
  const peg = partGeometry(kit, "Proto_Peg");
  const cap = partGeometry(kit, "Proto_Cap");

  useFrame((_, dt) => {
    const t = clock.shown;
    const poses = store.bands(t);
    bandSlots(poses, slots);
    for (let i = 0; i < BAND.max; i++) placeBand(bands[i], poses[i], slots[i], parts.rubber, parts.carried);
    const stats = graphStats(edgesOf(poses));
    const moving = relight(lit, stats.depth, performance.now(), Math.min(dt, 0.05), reduced);
    const s = store.state;
    for (let i = 0; i < PEG_COUNT; i++) poseCap(capRefs.current[i], parts.caps[i], parts.inks[i], lit.level[i], i === s.over || i === s.picked);
    if (moving) invalidate();
  });

  useReader({ stage, clock, store, get, invalidate });

  return (
    <group>
      {PEGS.map(([x, z], i) => (
        <group key={i} position={[x, TOP, z]}>
          <mesh geometry={peg} material={parts.steel} castShadow receiveShadow />
          <group
            ref={(g) => {
              capRefs.current[i] = g;
            }}
            position={[0, PEG.h, 0]}
          >
            <mesh geometry={cap} material={parts.caps[i]} castShadow receiveShadow />
            <mesh geometry={parts.prints[i]} material={parts.inks[i]} position={[0, CAP.h + 0.004, 0]} />
          </group>
        </group>
      ))}
      {bands.map((b, i) => (
        <mesh
          key={i}
          ref={(m) => {
            b.mesh = m;
          }}
          geometry={b.geo}
          // Both rubbers start on a band, so both compile before the first band is carried.
          material={i === 0 ? parts.carried : parts.rubber}
          castShadow
          receiveShadow
          visible={false}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

function poseCap(g: THREE.Group | null, body: THREE.MeshPhysicalMaterial, ink: THREE.MeshStandardMaterial, k: number, raised: boolean) {
  if (!g) return;
  tint(body, CAP_WHITE, YELLOW, k, 0.06);
  tint(ink, CAP_WHITE, YELLOW, k, 0.06);
  g.position.y = PEG.h + (raised ? 0.35 : 0);
}

/* ---------------------------------------------------------------- pointer, touch and keys */

type ReaderArgs = {
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  store: GraphStore;
  get: () => { camera: THREE.Camera; gl: THREE.WebGLRenderer };
  invalidate: () => void;
};

function setText(el: HTMLElement | null, text: string) {
  if (el && el.textContent !== text) el.textContent = text;
}

function setCursor(el: HTMLElement, v: string) {
  if (el.style.cursor !== v) el.style.cursor = v;
}

/**
 * The reader's turn, from the graph step on: drag a band's end to another peg (or off the pegs, to take it off), drag
 * from a cap to stretch a new band, or, with the board focused, type two peg numbers to add or take off the band
 * between them. Every change is announced with the graph's answer.
 */
function useReader({ stage, clock, store, get, invalidate }: ReaderArgs) {
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const keys = el.querySelector<HTMLElement>("[data-c18-keys]");
    const live = el.querySelector<HTMLElement>("[data-c18-live]");
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    const planeAt = (y: number) => new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const capPlane = planeAt(CAP_TOP);
    const bandPlane = planeAt(BAND.y + 0.27);
    const onBoard = (e: { clientX: number; clientY: number }, plane: THREE.Plane): XZ | null => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : null;
    };
    const open = () => clock.shown >= OPEN;
    const edgesNow = () => store.state.edges ?? edgesOf(store.bands(clock.shown));
    let flip = false;
    const announce = (text: string) => {
      // A trailing space that alternates, so the same words are read again.
      flip = !flip;
      setText(live, text + (flip ? "" : " "));
    };
    const take = (e: { clientX: number; clientY: number }, touch: boolean) => {
      if (!open()) return null;
      const c = onBoard(e, capPlane);
      const b = onBoard(e, bandPlane);
      return c && b ? grabAt(c, b, edgesNow(), touch) : null;
    };

    let pending: { drag: NonNullable<Drag>; x: number; y: number; id: number; live: boolean } | null = null;
    /** The peg under the pointer while a band is carried (not the band's own fixed end), or -1. */
    const under = (e: { clientX: number; clientY: number }, d: NonNullable<Drag>) => {
      const c = onBoard(e, capPlane);
      return c ? nearestPeg(c, d.touch ? 2.0 : 1.4, (i) => i !== d.fixed) : -1;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest("button, a, input")) return;
      const d = take(e, e.pointerType !== "mouse");
      if (!d) return;
      pending = { drag: d, x: e.clientX, y: e.clientY, id: e.pointerId, live: false };
      el.setPointerCapture?.(e.pointerId);
      // No text selection while dragging. The board takes no focus here: the keys are for the keyboard's own way in.
      if (e.pointerType === "mouse") e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      if (!pending) {
        if (e.pointerType === "mouse") setCursor(get().gl.domElement, take(e, false) ? "grab" : "");
        return;
      }
      if (e.pointerId !== pending.id) return;
      if (!pending.live) {
        if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) < (pending.drag.touch ? 6 : 3)) return;
        pending.live = true;
        store.own(clock.shown);
        store.state.drag = pending.drag;
      }
      const b = onBoard(e, bandPlane);
      if (b) store.state.drag = { ...pending.drag, to: clampToBoard(b) };
      // A peg lifts to take the band only where the band may go.
      const k = under(e, pending.drag);
      store.state.over = k >= 0 && store.canJoin(pending.drag.fixed, k, pending.drag.band) ? k : -1;
      setCursor(get().gl.domElement, "grabbing");
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (!pending || e.pointerId !== pending.id) return;
      const p = pending;
      pending = null;
      el.releasePointerCapture?.(e.pointerId);
      const s = store.state;
      s.over = -1;
      s.drag = null;
      setCursor(get().gl.domElement, "");
      if (!p.live || !s.edges) return invalidate();
      const d = p.drag;
      const near = e.type === "pointercancel" ? -1 : under(e, d);
      // Let go over a peg it may not go to (already joined, or a peg in the way): it springs back, and says why.
      const no = near >= 0 && !(d.band >= 0 && near === d.from) ? store.refuse(d.fixed, near, d.band) : null;
      if (no) {
        announce(no);
        return invalidate();
      }
      const to = near;
      const edges = s.edges.slice();
      let said = "";
      if (d.band >= 0 && to === d.from) {
        // Put back where it was.
      } else if (d.band >= 0 && to >= 0) {
        edges[d.band] = [d.fixed, to];
        said = `The band from ${d.fixed + 1} now goes to ${to + 1} instead of ${d.from + 1}.`;
      } else if (d.band >= 0) {
        edges.splice(d.band, 1);
        said = `The band between ${d.fixed + 1} and ${d.from + 1} is off.`;
      } else if (to >= 0) {
        edges.push([d.fixed, to]);
        said = `A new band joins ${d.fixed + 1} and ${to + 1}.`;
      }
      if (said) {
        store.set(edges);
        announce(`${said} ${graphSentence(graphStats(edges))}`);
      }
      invalidate();
    };
    // A touch that starts on a band or a cap drags it instead of scrolling the page.
    const onTouch = (e: TouchEvent) => {
      const tt = e.touches[0];
      if (e.touches.length === 1 && tt && take(tt, true)) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !open()) return;
      const s = store.state;
      if (e.key === "Escape" && s.picked >= 0) {
        s.picked = -1;
        announce("No peg picked.");
        invalidate();
        return;
      }
      if (!/^[1-9]$/.test(e.key)) return;
      e.preventDefault();
      const peg = Number(e.key) - 1;
      if (s.picked < 0) {
        store.own(clock.shown);
        s.picked = peg;
        announce(`Peg ${peg + 1} picked. Type another peg's number.`);
        return invalidate();
      }
      const a = s.picked;
      s.picked = -1;
      const edges = store.own(clock.shown).slice();
      const i = edges.findIndex(([x, y]) => (x === a && y === peg) || (x === peg && y === a));
      const no = i >= 0 ? null : store.refuse(a, peg);
      if (no) {
        announce(no);
      } else if (i >= 0) {
        edges.splice(i, 1);
        store.set(edges);
        announce(`The band between ${a + 1} and ${peg + 1} is off. ${graphSentence(graphStats(edges))}`);
      } else if (edges.length >= BAND.max) {
        announce(`All ${BAND.max} bands are on the board. Take one off first.`);
      } else {
        edges.push([a, peg]);
        store.set(edges);
        announce(`A new band joins ${a + 1} and ${peg + 1}. ${graphSentence(graphStats(edges))}`);
      }
      invalidate();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("touchstart", onTouch, { passive: false });
    keys?.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("touchstart", onTouch);
      keys?.removeEventListener("keydown", onKey);
    };
  }, [stage, clock, store, get, invalidate]);

  // The hint shows once the bands are the reader's.
  useFrame(() => {
    const hint = stage.current?.querySelector<HTMLElement>("[data-c18-hint]");
    if (hint) writeStyle(hint, "opacity", clock.shown >= OPEN ? "1" : "0", "0");
  });
}

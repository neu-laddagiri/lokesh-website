"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useEffectEvent, useMemo, useRef, type MutableRefObject, type RefObject } from "react";
import type { DeskFonts } from "../../desk/paint";
import { DeskCanvas, DeskLights, usePointer, useTopDownCamera } from "../../desk/kit/stage";
import { LAUNCH, RANKED, SCHOOLS, TESTS, seatHeld } from "./funnel-data";
import { DIMS, PLATE_TOP, holeLocal } from "./funnel-layout";
import { Instanced, Parts, useFunnelKit } from "./funnel-objects";
import { FunnelSim, type World } from "./funnel-sim";

export type FunnelLayout = {
  /** CSS pixels per centimetre. */
  scale: number;
  /** The stage (and canvas) in CSS pixels. */
  width: number;
  height: number;
  /** The region's top-left corner, in CSS pixels from the stage's top-left. */
  regionLeft: number;
  regionTop: number;
};

export type FunnelApi = { bump(): void };

export type FunnelSceneProps = {
  stage: RefObject<HTMLElement | null>;
  readLayout: () => FunnelLayout | null;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  /** The state the page is on (0 to 4). */
  state: number;
  /** The drop-in has not played yet, and should when `play` turns true. */
  introPending: boolean;
  play: boolean;
  apiRef: MutableRefObject<FunnelApi | null>;
  onSettled(state: number): void;
  onCount(onDesk: number): void;
  onIntroDone(): void;
};

function World(props: FunnelSceneProps) {
  const { stage, readLayout, fonts, dark, reduced, state, introPending, play, apiRef } = props;
  const kit = useFunnelKit(fonts);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const pointer = usePointer(stage);

  // The page's layout, read from the DOM whenever the canvas changes size.
  const layout = useMemo(() => readLayout(), [readLayout, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  const scale = layout?.scale ?? 19;
  useTopDownCamera(scale);

  const world = useMemo<World | null>(() => {
    if (!layout) return null;
    const S = layout.scale;
    const W = layout.width / S;
    const H = layout.height / S;
    return {
      ox: layout.regionLeft / S - W / 2,
      oz: layout.regionTop / S - H / 2,
      minX: -W / 2,
      maxX: W / 2,
      minZ: -H / 2,
      maxZ: H / 2,
    };
  }, [layout]);

  const simRef = useRef<FunnelSim | null>(null);
  const tokens = useRef<THREE.InstancedMesh | null>(null);
  const stickers = useRef<THREE.InstancedMesh | null>(null);
  const pegSolid = useRef<THREE.InstancedMesh | null>(null);
  const pegHollow = useRef<THREE.InstancedMesh | null>(null);
  const rule = useRef<THREE.Group>(null);
  const strip = useRef<THREE.Group>(null);
  const tray = useRef<THREE.Group>(null);
  const board = useRef<THREE.Group>(null);

  const settled = useEffectEvent((k: number) => props.onSettled(k));
  const counted = useEffectEvent((n: number) => props.onCount(n));
  const introDone = useEffectEvent(() => props.onIntroDone());
  const initial = useEffectEvent(() => ({ state, introPending, reduced }));
  const reducedNow = useEffectEvent(() => reduced);

  // One simulation per canvas; a resize only shifts it.
  useEffect(() => {
    if (!world) return;
    const existing = simRef.current;
    if (existing) {
      existing.setWorld(world);
      invalidate();
      return;
    }
    const sim = new FunnelSim(world);
    sim.onSettle = (k) => settled(k);
    sim.onCount = (n) => counted(n);
    const init = initial();
    sim.snap(init.state);
    if (init.introPending && init.state === 0 && !init.reduced) sim.hideForIntro();
    simRef.current = sim;
    settled(init.state);
    invalidate();
  }, [world, invalidate]);

  // The page moved to another state.
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    if (reduced) {
      sim.snap(state);
      settled(state);
    } else sim.go(state);
    invalidate();
  }, [state, reduced, invalidate]);

  // The drop-in, the first time the chapter is on screen.
  useEffect(() => {
    const sim = simRef.current;
    if (!sim || !introPending) return;
    if (reduced || sim.state !== 0 || sim.target !== 0) {
      sim.showAll();
      introDone();
    } else if (play) {
      sim.intro();
      introDone();
    }
    invalidate();
  }, [introPending, play, reduced, world, invalidate]);

  // The toy button.
  useEffect(() => {
    apiRef.current = {
      bump() {
        simRef.current?.bump();
        invalidate();
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, invalidate]);

  // Hover lifts a counter; a counter on the desk can be picked up, dragged, and thrown.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();
    const toDesk = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? ([hit.x, hit.z] as const) : null;
    };
    const interactive = (t: EventTarget | null) =>
      t instanceof Element && t.closest("a, button, input, select, textarea, label") !== null;
    const setCursor = (c: string) => {
      el.style.cursor = c;
    };

    const hover = (e: PointerEvent) => {
      const sim = simRef.current;
      if (!sim || sim.dragging || e.pointerType !== "mouse") return;
      const p = toDesk(e.clientX, e.clientY);
      const i = p && !interactive(e.target) ? sim.pick(p[0], p[1]) : -1;
      if (i !== sim.hovered) {
        sim.hover(i);
        setCursor(i >= 0 && sim.canGrab(i) ? "grab" : "");
        invalidate();
      }
    };
    const leave = () => {
      const sim = simRef.current;
      if (!sim || sim.dragging) return;
      sim.hover(-1);
      setCursor("");
      invalidate();
    };
    const down = (e: PointerEvent) => {
      const sim = simRef.current;
      if (!sim || e.button !== 0 || interactive(e.target)) return;
      const p = toDesk(e.clientX, e.clientY);
      if (!p) return;
      const i = sim.pick(p[0], p[1]);
      if (i < 0 || !sim.grab(i, p[0], p[1])) return;
      sim.hover(-1);
      setCursor("grabbing");
      invalidate();
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        const q = toDesk(ev.clientX, ev.clientY);
        if (q) sim.dragTo(q[0], q[1]);
        invalidate();
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        sim.release();
        if (reducedNow()) sim.snap(sim.state);
        setCursor("");
        invalidate();
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", hover);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", down);
    return () => {
      el.removeEventListener("pointermove", hover);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", down);
    };
  }, [stage, camera, invalidate]);

  // Dev only: the simulation, for tests.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __funnel?: () => FunnelSim | null }).__funnel = () => simRef.current;
  });

  const tmp = useMemo(
    () => ({
      o: new THREE.Object3D(),
      m: new THREE.Matrix4(),
      local: new THREE.Matrix4(),
      e: new THREE.Euler(),
      q: new THREE.Quaternion(),
      zero: new THREE.Matrix4().makeScale(0, 0, 0),
    }),
    [],
  );

  // Peg instance slots: solid and hollow pegs live in two meshes.
  const pegSlots = useMemo(() => {
    const solid: number[] = [];
    const hollow: number[] = [];
    let s = 0;
    let h = 0;
    for (let t = 0; t < TESTS; t++) {
      for (let r = 0; r < LAUNCH; r++) {
        // Mirrors the order FunnelSim builds its pegs in.
        if (!seatHeld(r, t)) hollow.push(h++);
        else solid.push(s++);
      }
    }
    return { solid, hollow, solidCount: s, hollowCount: h };
  }, []);

  useFrame((_, delta) => {
    const sim = simRef.current;
    if (!sim) return;
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __funnelFrames?: number };
      w.__funnelFrames = (w.__funnelFrames ?? 0) + 1;
    }
    const moving = sim.step(delta);
    const { o, m, local, e, q, zero } = tmp;

    const tm = tokens.current;
    if (tm) {
      for (const b of sim.toks) {
        if (!b.visible) {
          tm.setMatrixAt(b.i, zero);
          continue;
        }
        o.position.set(b.x, b.y + b.ride + b.liftNow, b.z);
        o.rotation.set(b.tiltX, b.yaw, b.tiltZ, "YXZ");
        o.scale.setScalar(1);
        o.updateMatrix();
        tm.setMatrixAt(b.i, o.matrix);
      }
      tm.instanceMatrix.needsUpdate = true;
    }

    const sm = stickers.current;
    if (sm) {
      sim.stickers.forEach((s, k) => {
        if (s.mode === "off" || s.mode === "wait") {
          sm.setMatrixAt(k, zero);
          return;
        }
        if (s.mode === "peel") {
          o.position.set(s.x, s.py, s.z);
          o.rotation.set(s.yaw * 0.6, s.yaw, s.yaw * 0.3, "YXZ");
          o.updateMatrix();
          sm.setMatrixAt(k, o.matrix);
          return;
        }
        const b = sim.toks[RANKED[k]];
        e.set(b.tiltX, b.yaw, b.tiltZ, "YXZ");
        q.setFromEuler(e);
        m.compose(o.position.set(b.x, b.y + b.ride + b.liftNow, b.z), q, o.scale.setScalar(1));
        local.makeRotationY(s.yaw).setPosition(0, DIMS.token.dishY + 0.002 + s.y, 0);
        m.multiply(local);
        sm.setMatrixAt(k, m);
      });
      sm.instanceMatrix.needsUpdate = true;
    }

    const ps = pegSolid.current;
    const ph = pegHollow.current;
    if (ps && ph) {
      let si = 0;
      let hi = 0;
      for (const p of sim.pegs) {
        const target = p.hollow ? ph : ps;
        const idx = p.hollow ? hi++ : si++;
        if (p.mode === "off" || p.mode === "wait") {
          target.setMatrixAt(idx, zero);
          continue;
        }
        const [lx, lz] = holeLocal(p.row, p.test);
        o.position.set(lx, PLATE_TOP + p.y, lz);
        o.rotation.set(0, (p.row * 1.7 + p.test * 0.9) % 6.28, 0);
        o.updateMatrix();
        target.setMatrixAt(idx, o.matrix);
      }
      ps.instanceMatrix.needsUpdate = true;
      ph.instanceMatrix.needsUpdate = true;
    }

    const r = rule.current;
    if (r) {
      const p = sim.rule;
      r.visible = p.visible;
      r.position.set(p.x, p.y + p.jump + (DIMS.rule.width / 2) * Math.abs(Math.sin(p.tilt)), p.z);
      r.rotation.set(p.tilt, 0, 0);
    }
    const st = strip.current;
    if (st) {
      const p = sim.strip;
      st.visible = p.visible;
      st.position.set(p.x, p.y + p.jump, p.z);
    }
    const bd = board.current;
    if (bd) {
      const p = sim.board;
      bd.visible = p.visible;
      bd.position.set(p.x, p.y + p.jump, p.z);
    }
    const tr = tray.current;
    if (tr) {
      tr.visible = sim.tray.visible;
      tr.position.set(sim.tray.x + sim.shake.dx, sim.tray.y, sim.tray.z);
    }

    if (moving) invalidate();
  });

  const lampRest = () => simRef.current?.focus() ?? ([0, 0] as const);

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={size.width / scale} areaH={size.height / scale} lampRest={lampRest} />
      <Instanced asset={kit.token} count={SCHOOLS} meshRef={tokens} tint />
      <Instanced asset={kit.sticker} count={LAUNCH} meshRef={stickers} />
      <group ref={tray} visible={false}>
        <Parts parts={kit.tray} />
      </group>
      <group ref={rule}>
        <Parts parts={kit.rule} />
      </group>
      <group ref={strip} visible={false}>
        <Parts parts={kit.strip} />
      </group>
      <group ref={board} visible={false}>
        <Parts parts={kit.board} />
        <Instanced asset={kit.pegSolid} count={pegSlots.solidCount} meshRef={pegSolid} />
        <Instanced asset={kit.pegHollow} count={pegSlots.hollowCount} meshRef={pegHollow} />
      </group>
    </>
  );
}

export default function FunnelScene(props: FunnelSceneProps) {
  return (
    <DeskCanvas stage={props.stage} className="fn-canvas">
      <World {...props} />
    </DeskCanvas>
  );
}

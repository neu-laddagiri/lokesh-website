"use client";

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { DeskCanvas, DeskLights, toNdc, useTopDownCamera, type PointerState } from "../../desk/kit/stage";
import { useBadgeKit } from "./badge-models";
import { ROLES } from "./badge-data";
import { gliding } from "@/components/v4/shell/scroll-place";
import type * as M from "./badge-motion";
import type { Fonts } from "./badge-paint";
import { BadgeModel, Rule, dropY } from "./badge-scene";

/*
 * The home page's work history on its own: the steel rule and a card per role, the newest the Verisk co-op badge.
 * The cards drop onto the rule the first time it comes into view; one lifts under the pointer, and a click shows
 * what I did there. The same pieces as the full co-op chapter (badge-scene.tsx), without the search.
 */

export type WorkSceneProps = {
  section: RefObject<HTMLElement | null>;
  work: RefObject<HTMLElement | null>;
  fonts: Fonts;
  dark: boolean;
  reduced: boolean;
  activeRole: string | null;
  onHoverRole(id: string | null): void;
  onPickRole(id: string): void;
  /** The cards have dropped before: a scene set up again (it lets go far away) finds them on the rule. */
  landed: boolean;
  onLand(): void;
};

type WorkLayout = { S: number; rule: M.Rect; ruleVertical: boolean; cards: M.Rect[] };

const ZERO: M.Rect = { x: 0, z: 0, w: 1, d: 1 };
const COOP_INDEX = ROLES.findIndex((r) => r.isCoop);

/** The rule's and the cards' boxes, in centimetres from the work block's corner (CSS lays them out). */
function readWork(root: HTMLElement, work: HTMLElement): WorkLayout {
  const probe = root.querySelector<HTMLElement>("[data-bdg-probe]");
  const S = Math.max(4, probe ? probe.getBoundingClientRect().width / 10 : 19);
  const a = work.getBoundingClientRect();
  const rel = (name: string): M.Rect => {
    const el = root.querySelector<HTMLElement>(`[data-bdg-slot="${name}"]`);
    if (!el) return ZERO;
    const r = el.getBoundingClientRect();
    return { x: (r.left - a.left) / S, z: (r.top - a.top) / S, w: r.width / S, d: r.height / S };
  };
  const rule = rel("rule");
  return { S, rule, ruleVertical: rule.d > rule.w, cards: ROLES.map((r) => rel(`card-${r.id}`)) };
}

type Sim = { seen: boolean; dropT0: number; lift: number[]; hovered: number; lastT: number; /** Rows were on their way in the last frame. */ glided: boolean };

function setCursor(el: HTMLElement | null, c: string) {
  if (el && el.style.cursor !== c) el.style.cursor = c;
}

/** Place the cards for this frame; returns true while anything still moves. */
function placeCards(sim: Sim, groups: (THREE.Group | null)[], Lt: WorkLayout, active: string | null, now: number, dt: number) {
  let moving = false;
  ROLES.forEach((role, i) => {
    const want = sim.hovered === i || active === role.id ? 1.3 : 0;
    const dl = want - sim.lift[i];
    if (Math.abs(dl) > 0.004) {
      sim.lift[i] += dl * (1 - Math.exp(-dt * 14));
      moving = true;
    } else sim.lift[i] = want;
    const g = groups[i];
    if (!g) return;
    const slot = Lt.cards[i] ?? ZERO;
    let y = sim.lift[i];
    let vis = sim.seen;
    if (sim.dropT0 > 0) {
      const t = now - sim.dropT0 - i * 0.09;
      vis = t >= 0;
      if (t < 1.4) moving = true;
      if (t >= 0) y += dropY(t, 26);
    }
    g.visible = vis;
    g.position.set(slot.x + slot.w / 2, y, slot.z + slot.d / 2);
  });
  return moving;
}

function World({ section, work, fonts, dark, reduced, activeRole, onHoverRole, onPickRole, landed, onLand }: WorkSceneProps) {
  const kit = useBadgeKit(fonts);
  const { invalidate, get, setEvents, size } = useThree();
  const [layout, setLayout] = useState<WorkLayout | null>(null);
  const lay = useRef<WorkLayout | null>(null);
  useTopDownCamera(layout?.S ?? 19);
  const workG = useRef<THREE.Group>(null);
  const ruleG = useRef<THREE.Group>(null);
  const cardGs = useRef<(THREE.Group | null)[]>([]);
  const sim = useRef<Sim>({ seen: landed, dropT0: 0, lift: ROLES.map(() => 0), hovered: -1, lastT: 0, glided: false });
  const cb = useRef({ activeRole, onHoverRole, onPickRole, onLand, reduced });
  useEffect(() => {
    cb.current = { activeRole, onHoverRole, onPickRole, onLand, reduced };
  });

  // The canvas is sticky inside the section, so pointer rays use the canvas's own box.
  useEffect(() => {
    setEvents({
      compute(event, state) {
        const r = state.gl.domElement.getBoundingClientRect();
        state.pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
      },
    });
  }, [setEvents]);

  // Layout: slots from CSS, read again whenever the section changes size.
  useEffect(() => {
    const root = section.current;
    if (!root) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      if (!work.current) return;
      const next = readWork(root, work.current);
      lay.current = next;
      setLayout(next);
      invalidate();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    const ro = new ResizeObserver(queue);
    ro.observe(root);
    addEventListener("resize", queue);
    return () => {
      ro.disconnect();
      removeEventListener("resize", queue);
      cancelAnimationFrame(raf);
    };
  }, [section, work, invalidate]);

  // Scroll moves the block under the sticky canvas: draw a frame, and re-check what the pointer is over.
  const pointer = useRef<PointerState & { cx: number; cy: number }>({ x: 0, y: 0, active: false, cx: -1, cy: -1 });
  useEffect(() => {
    const root = section.current;
    const place = () => toNdc(pointer.current, pointer.current.cx, pointer.current.cy, get().gl.domElement.getBoundingClientRect());
    const onScroll = () => {
      if (pointer.current.active) place();
      invalidate();
      get().events.update?.();
    };
    const move = (e: PointerEvent) => {
      const p = pointer.current;
      p.cx = e.clientX;
      p.cy = e.clientY;
      p.active = e.pointerType === "mouse" || e.pointerType === "pen";
      place();
      invalidate();
    };
    const leave = () => {
      pointer.current.active = false;
      invalidate();
    };
    addEventListener("scroll", onScroll, { passive: true });
    root?.addEventListener("pointermove", move);
    root?.addEventListener("pointerleave", leave);
    return () => {
      removeEventListener("scroll", onScroll);
      root?.removeEventListener("pointermove", move);
      root?.removeEventListener("pointerleave", leave);
    };
  }, [section, invalidate, get]);

  useEffect(() => {
    invalidate();
  }, [activeRole, reduced, dark, invalidate]);

  useFrame(() => {
    // Rows on their way to new places take the cards and the rule along: read every frame, and once more when they stand.
    const glides = gliding();
    if ((glides || sim.current.glided) && section.current && work.current) lay.current = readWork(section.current, work.current);
    const again = glides || sim.current.glided;
    sim.current.glided = glides;
    const Lt = lay.current;
    const wg = workG.current;
    const wk = work.current;
    if (!Lt || !wg || !wk) return;
    const s = sim.current;
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, s.lastT ? now - s.lastT : 1 / 60);
    s.lastT = now;
    let moving = kit.settleMaps() || again;
    ruleG.current?.position.set(0, 0, layout ? Lt.rule.z - layout.rule.z : 0);
    const cr = get().gl.domElement.getBoundingClientRect();
    const wr = wk.getBoundingClientRect();
    wg.position.set((wr.left - cr.left - cr.width / 2) / Lt.S, 0, (wr.top - cr.top - cr.height / 2) / Lt.S);
    const vh = cr.height || innerHeight;
    wg.visible = wr.bottom > cr.top - vh * 0.6 && wr.top < cr.bottom + vh * 0.6;
    // The cards drop onto the rule the first time it comes into view (reduced motion: they are simply there).
    if (!s.seen && wg.visible && wr.top < vh * 0.85) {
      s.seen = true;
      s.dropT0 = cb.current.reduced ? 0 : now;
      cb.current.onLand();
    }
    if (placeCards(s, cardGs.current, Lt, cb.current.activeRole, now, dt)) moving = true;
    if (moving) invalidate();
  });

  const hover = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    sim.current.hovered = i;
    setCursor(section.current, "pointer");
    cb.current.onHoverRole(ROLES[i].id);
    invalidate();
  };
  const unhover = (i: number) => () => {
    if (sim.current.hovered === i) sim.current.hovered = -1;
    setCursor(section.current, "");
    cb.current.onHoverRole(null);
    invalidate();
  };
  const pick = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    cb.current.onPickRole(ROLES[i].id);
  };
  const lampRest = useCallback(() => [0, 0] as const, []);
  const S = layout?.S ?? 19;

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={size.width / S} areaH={size.height / S} lampRest={lampRest} />
      <group ref={workG}>
        <group ref={ruleG}>{layout && <Rule kit={kit} rect={layout.rule} vertical={layout.ruleVertical} />}</group>
        {ROLES.map((role, i) => (
          <group
            key={role.id}
            ref={(g) => {
              cardGs.current[i] = g;
            }}
            visible={false}
            onPointerOver={hover(i)}
            onPointerOut={unhover(i)}
            onClick={pick(i)}
          >
            {i === COOP_INDEX ? (
              <BadgeModel kit={kit} />
            ) : (
              <>
                <mesh geometry={kit.g.card} material={[kit.m.cardFaces[i]!, kit.m.cardEdge]} castShadow receiveShadow />
                <mesh geometry={kit.g.clip} material={kit.m.clip} position={[0, 0.16, -4.15]} castShadow />
              </>
            )}
          </group>
        ))}
      </group>
    </>
  );
}

export default function WorkScene(props: WorkSceneProps) {
  return (
    <DeskCanvas stage={props.section} className="bdg-gl">
      {/* The kit builds a print per task; nothing shows until it is done. */}
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}

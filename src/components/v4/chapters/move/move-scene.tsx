"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { rectSlab } from "../../desk/kit/geometry";
import { metal, paper, printTexture } from "../../desk/kit/materials";
import { pen } from "@/components/v4/desk/kit/pen";
import { DeskCanvas, DeskLights, cssToDesk, useCompiled, usePointer, useTopDownCamera } from "../../desk/kit/stage";
import { useStepped } from "../../desk/kit/stepped";
import * as P from "./move-paint";

export type MoveSlot = { cx: number; cy: number };
export type MoveLayout = {
  scale: number;
  width: number;
  height: number;
  envelope: MoveSlot;
  stamp: MoveSlot;
  card: MoveSlot;
};

export type MoveSceneProps = {
  stage: RefObject<HTMLElement | null>;
  readLayout: () => MoveLayout | null;
  fonts: P.Fonts;
  dark: boolean;
  reduced: boolean;
  role: string;
  season: string;
  /** Changes every time the visitor picks a role; each change stamps once. */
  stampKey: number;
  onEnvelope(): void;
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t: number) => t * t * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Where the impression sits on the envelope, relative to its centre (cm). */
const IMPRESSION: readonly [number, number] = [-3.4, -0.1];

/** Which role and season an envelope print carries. */
const inkKey = (role: string, season: string) => `${role}|${season}`;

/**
 * The prints and shapes, one per task, the scene waiting in Suspense meanwhile (painted inside one render they were a
 * long task as the section set up mid-scroll). The envelope is printed with the role shown when it is built (`first`);
 * the key leaves the role out on purpose, as later picks re-ink the same print (inkEnvelope).
 */
function useAssets(fonts: P.Fonts, first: { role: string; season: string }) {
  const gl = useThree((s) => s.gl);
  return useStepped(`move:${fonts.display}|${fonts.mono}`, async (step) => {
    const envCanvas = await step(() => P.paintEnvelope(fonts, first, first.role.length * 7 + 3));
    const envTex = printTexture(envCanvas, gl);
    const woodPrint = await step(() => printTexture(P.paintStampTop(fonts), gl));
    const frontPrint = await step(() => printTexture(P.paintCardFront(fonts), gl));
    const backPrint = await step(() => printTexture(P.paintCardBack(fonts), gl));
    await step(() => undefined);
    const wood = new THREE.MeshStandardMaterial({ map: woodPrint, roughness: 0.7 });
    const woodSide = new THREE.MeshStandardMaterial({ color: "#b98f5c", roughness: 0.72 });
    const knob = new THREE.MeshPhysicalMaterial({ color: "#151515", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
    const rubber = new THREE.MeshStandardMaterial({ color: "#5a1410", roughness: 0.9 });
    const cardFront = new THREE.MeshPhysicalMaterial({
      map: frontPrint,
      roughness: 0.55,
      clearcoat: 0.3,
    });
    const cardBack = new THREE.MeshPhysicalMaterial({
      map: backPrint,
      roughness: 0.45,
      clearcoat: 0.5,
    });

    // The stamp's handle: a turned profile, neck up to a round knob.
    const profile = [
      [0, 0],
      [0.95, 0],
      [0.85, 0.3],
      [0.7, 1.0],
      [0.72, 1.6],
      [1.1, 2.0],
      [1.55, 2.5],
      [1.65, 3.0],
      [1.45, 3.45],
      [0.9, 3.75],
      [0, 3.82],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const handle = new THREE.LatheGeometry(profile, 48);
    return {
      envCanvas,
      envTex,
      /** What the envelope print carries now. */
      inked: inkKey(first.role, first.season),
      envFace: paper(envTex),
      envEdge: paper(),
      wood,
      woodSide,
      knob,
      rubber,
      cardFront,
      cardBack,
      cardEdge: new THREE.MeshStandardMaterial({ color: "#f3f1ea", roughness: 0.6 }),
      dot: metal("#d9b100", 0.35),
      g: {
        envelope: rectSlab(16.2, 11.4, 0.06, 0.25),
        block: rectSlab(6.4, 3.0, 1.5, 0.35, 0.12),
        pad: rectSlab(6.2, 2.8, 0.35, 0.3, 0.05),
        handle,
        cardHalf: rectSlab(8.9, 5.1, 0.022, 0.3),
        dot: new THREE.CylinderGeometry(0.42, 0.42, 0.05, 32),
      },
    };
  });
}

type StampRun = { start: number; from: [number, number]; to: [number, number]; inked: boolean };
type Assets = ReturnType<typeof useAssets>;

/** Re-print the envelope with the chosen role stamped on it (outside render). */
function inkEnvelope(a: Assets, fonts: P.Fonts, role: string, season: string) {
  const c = P.paintEnvelope(fonts, { role, season }, role.length * 7 + 3);
  const g = pen(a.envCanvas);
  g.clearRect(0, 0, a.envCanvas.width, a.envCanvas.height);
  g.drawImage(c, 0, 0);
  a.envTex.needsUpdate = true;
  a.inked = inkKey(role, season);
}

function setCursor(el: HTMLElement | null, cursor: string) {
  if (el) el.style.cursor = cursor;
}

function World(props: MoveSceneProps) {
  const { stage, readLayout, fonts, dark, reduced, role, season, stampKey, onEnvelope } = props;
  const a = useAssets(fonts, { role, season });
  const { size, invalidate } = useThree();
  const pointer = usePointer(stage);
  const scale = useMemo(() => readLayout()?.scale ?? 19, [readLayout, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(scale);

  const compiled = useCompiled();
  const root = useRef<THREE.Group>(null);
  const envelope = useRef<THREE.Group>(null);
  const stamp = useRef<THREE.Group>(null);
  const card = useRef<THREE.Group>(null);
  const pos = useRef({ env: [0, 0] as [number, number], stamp: [10, -4] as [number, number], card: [10, 5] as [number, number] });
  const run = useRef<StampRun | null>(null);
  const flip = useRef({ target: 0, now: 0 });
  const hover = useRef<string | null>(null);
  const lifts = useRef<Record<string, number>>({ env: 0, stamp: 0, card: 0 });
  const roleRef = useRef({ role, season });
  const lastKey = useRef(stampKey);
  const thud = useRef(0);

  useEffect(() => {
    roleRef.current = { role, season };
  }, [role, season]);

  const repaint = () => inkEnvelope(a, fonts, roleRef.current.role, roleRef.current.season);

  // Layout: slots from CSS.
  useEffect(() => {
    const l = readLayout();
    if (!l) return;
    const w = (s: MoveSlot) => cssToDesk(s.cx, s.cy, size.width, size.height, l.scale) as unknown as [number, number];
    pos.current = { env: [...w(l.envelope)], stamp: [...w(l.stamp)], card: [...w(l.card)] };
    invalidate();
  }, [readLayout, size.width, size.height, invalidate]);

  // First paint shows the current role already stamped (the build printed the role of its time; a pick made while
  // it built is inked here).
  useEffect(() => {
    if (a.inked !== inkKey(roleRef.current.role, roleRef.current.season)) repaint();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fonts]);

  // Each role pick: run the stamp (or just ink it, for reduced motion).
  useEffect(() => {
    if (stampKey === lastKey.current) return;
    lastKey.current = stampKey;
    if (reduced) {
      repaint();
      invalidate();
      return;
    }
    const [ex, ez] = pos.current.env;
    run.current = {
      start: performance.now() / 1000,
      from: [...pos.current.stamp],
      to: [ex + IMPRESSION[0], ez + IMPRESSION[1]],
      inked: false,
    };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stampKey, reduced]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __mv?: unknown }).__mv = { run, lastKey, stampKey, pos };
  });

  useFrame(() => {
    if (root.current) root.current.visible = compiled.current;
    if (!compiled.current) return;
    let moving = false;
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __mvFrames?: number };
      w.__mvFrames = (w.__mvFrames ?? 0) + 1;
    }
    const now = performance.now() / 1000;
    const [ex, ez] = pos.current.env;
    const [sx, sz] = pos.current.stamp;
    const [cx, cz] = pos.current.card;

    // Hover lifts ease toward their targets.
    for (const k of ["env", "stamp", "card"] as const) {
      const target = hover.current === k ? (k === "stamp" ? 0.6 : 1) : 0;
      const d = target - lifts.current[k];
      if (Math.abs(d) > 0.004) {
        lifts.current[k] += d * 0.2;
        moving = true;
      } else lifts.current[k] = target;
    }

    // Stamp run: lift, travel, slam, hold, lift, return.
    let px = sx;
    let pz = sz;
    let py = lifts.current.stamp;
    let tilt = 0;
    const r = run.current;
    if (r) {
      const t = now - r.start;
      const [fx, fz] = r.from;
      const [tx, tz] = r.to;
      if (t < 0.2) {
        py = 9 * ease(t / 0.2);
        tilt = 0.12 * ease(t / 0.2);
      } else if (t < 0.6) {
        const k = ease((t - 0.2) / 0.4);
        px = fx + (tx - fx) * k;
        pz = fz + (tz - fz) * k;
        py = 9 - 3 * k;
        tilt = 0.12 * (1 - k);
      } else if (t < 0.68) {
        px = tx;
        pz = tz;
        py = 6 - 5.94 * easeIn(clamp01((t - 0.6) / 0.08));
      } else if (t < 0.84) {
        px = tx;
        pz = tz;
        py = 0.06;
        if (!r.inked) {
          r.inked = true;
          repaint();
          thud.current = 1;
        }
      } else if (t < 1.04) {
        px = tx;
        pz = tz;
        py = 0.06 + 7 * ease((t - 0.84) / 0.2);
      } else if (t < 1.5) {
        const k = ease((t - 1.04) / 0.46);
        px = tx + (fx - tx) * k;
        pz = tz + (fz - tz) * k;
        py = 7 * (1 - k);
      } else {
        run.current = null;
      }
      moving = true;
    }
    if (stamp.current) {
      stamp.current.position.set(px, py, pz);
      stamp.current.rotation.set(0, 0, -tilt);
    }

    // The envelope gives a little under the stamp.
    if (thud.current > 0.001) {
      thud.current *= 0.82;
      moving = true;
    } else thud.current = 0;
    if (envelope.current) {
      envelope.current.position.set(ex, lifts.current.env, ez);
      const s = 1 - 0.006 * thud.current;
      envelope.current.scale.set(s, 1, s);
    }

    // Card flip around its long axis, lifting as it turns.
    const f = flip.current;
    const df = f.target - f.now;
    if (Math.abs(df) > 0.002) {
      f.now += df * 0.12;
      moving = true;
    } else f.now = f.target;
    if (card.current) {
      const turn = f.now * Math.PI;
      const arc = Math.sin(Math.min(1, Math.abs(f.now % 1)) * Math.PI) * 3;
      card.current.position.set(cx, lifts.current.card + arc + 0.045, cz);
      card.current.rotation.set(turn, 0, 0);
    }

    if (moving) invalidate();
  });

  const setHover = (k: string | null) => {
    hover.current = k;
    setCursor(stage.current, k ? "pointer" : "");
    invalidate();
  };

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={size.width / scale} areaH={size.height / scale} lampRest={() => pos.current.env} />
      <group ref={root} visible={false}>
      <group
        ref={envelope}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover("env");
        }}
        onPointerOut={() => setHover(null)}
        onClick={(e) => {
          e.stopPropagation();
          onEnvelope();
        }}
      >
        <mesh geometry={a.g.envelope} material={[a.envFace, a.envEdge]} castShadow receiveShadow />
      </group>
      <group
        ref={stamp}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover("stamp");
        }}
        onPointerOut={() => setHover(null)}
      >
        <mesh geometry={a.g.pad} material={[a.rubber, a.rubber]} castShadow receiveShadow />
        <mesh geometry={a.g.block} material={[a.wood, a.woodSide]} position={[0, 0.35, 0]} castShadow receiveShadow />
        <mesh geometry={a.g.handle} material={a.knob} position={[0, 1.85, 0]} castShadow receiveShadow />
        <mesh geometry={a.g.dot} material={a.dot} position={[0, 1.85 + 3.83, 0]} />
      </group>
      <group
        ref={card}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover("card");
        }}
        onPointerOut={() => setHover(null)}
        onClick={(e) => {
          e.stopPropagation();
          flip.current.target = flip.current.target >= 1 ? 0 : 1;
          invalidate();
        }}
      >
        {/* Two halves back to back so each face has its own print. */}
        <mesh geometry={a.g.cardHalf} material={[a.cardFront, a.cardEdge]} castShadow receiveShadow />
        <mesh geometry={a.g.cardHalf} material={[a.cardBack, a.cardEdge]} rotation={[Math.PI, 0, 0]} castShadow receiveShadow />
      </group>
      </group>
    </>
  );
}

export default function MoveScene(props: MoveSceneProps) {
  return (
    <DeskCanvas stage={props.stage}>
      {/* The prints build one per task; nothing shows until they are done. */}
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}

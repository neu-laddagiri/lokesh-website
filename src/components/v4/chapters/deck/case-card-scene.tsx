"use client";

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { DeskCanvas, DeskLights, usePointer, useTopDownCamera } from "../../desk/kit/stage";
import type { DeskFonts } from "../../desk/paint";
import type { CardPrint } from "./deck-data";
import { CARD } from "./deck-layout";
import { useCardObjects } from "./deck-objects";
import { sheenOf } from "./deck-sheen";

/** Where the card rests on its piece of mat, measured from the page. */
export type CaseCardGeometry = {
  /** CSS px per cm. */
  scale: number;
  /** Canvas size, CSS px. */
  width: number;
  height: number;
  /** The card's resting centre on the canvas, CSS px. */
  cx: number;
  cy: number;
};

export type CaseCardSceneProps = {
  /** The card's block on the page: pointer events come from here. */
  root: RefObject<HTMLElement | null>;
  readGeometry(): CaseCardGeometry | null;
  print: CardPrint;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  /** After the first frame that shows the card (a flat stand-in can go then). */
  onReady?: () => void;
};

/** Set down by hand, not squared to the page: about three degrees. */
const REST_YAW = -0.052;
/** Hover, as on the home deck: lift in cm, tilt at the card's edge in radians. */
const LIFT = 1.6;
const TILT = 0.13;
/** The drop, from just above and to one side of the resting place. */
const DROP = { h: 8.5, dx: 1.3, dz: -2.0, yaw: -0.3, tiltX: 0.15, tiltZ: -0.11, T: 0.72 };
/** Share of the drop spent in the air; the rest is the touchdown. */
const AIR = 0.7;

type CardState = {
  phase: "wait" | "drop" | "rest";
  t: number;
  /** Offset from the resting place, cm, and height off the mat. */
  x: number;
  z: number;
  y: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
  liftNow: number;
  aimX: number;
  aimZ: number;
  sheen: number;
  hovered: boolean;
};

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** The drop at progress u (0..1): falls, flattens, touches down with a small hop, rocks flat. */
function dropPose(s: CardState, u: number) {
  const e = 1 - (1 - u) ** 2.6;
  s.x = DROP.dx * (1 - e);
  s.z = DROP.dz * (1 - e);
  s.yaw = REST_YAW + DROP.yaw * (1 - e);
  if (u < AIR) {
    const v = u / AIR;
    // Gathers speed on the way down, and the air flattens it.
    s.y = DROP.h * (1 - v ** 1.9);
    const tip = 1 - 0.7 * v ** 1.3;
    s.tiltX = DROP.tiltX * tip;
    s.tiltZ = DROP.tiltZ * tip;
  } else {
    // One edge lands first, a small hop, and the card slaps flat.
    const w = (u - AIR) / (1 - AIR);
    s.y = w < 0.35 ? 0.22 * Math.sin((Math.PI * w) / 0.35) : 0;
    const rock = Math.exp(-9 * w) * Math.cos(16 * w);
    s.tiltX = DROP.tiltX * 0.3 * rock;
    s.tiltZ = DROP.tiltZ * 0.3 * rock;
  }
}

/** Calls `done` once, after the first frame drawn to the screen with `camera`. Returns a cleanup. */
function onFirstFrame(scene: THREE.Scene, camera: THREE.Camera, done: () => void) {
  const before = scene.onAfterRender;
  let fired = false;
  scene.onAfterRender = (renderer, _scene, cam) => {
    // ContactShadows renders the same scene into a target; only the visible frame counts.
    if (fired || cam !== camera || renderer.getRenderTarget() !== null) return;
    fired = true;
    done();
  };
  return () => {
    scene.onAfterRender = before;
  };
}

function Card(props: CaseCardSceneProps) {
  const { root, readGeometry, print, fonts, dark, reduced } = props;
  const prints = useMemo(() => [print], [print]);
  const kit = useCardObjects(fonts, prints);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const pointer = usePointer(root);
  const group = useRef<THREE.Group>(null);
  const geo = useRef<CaseCardGeometry | null>(null);
  // Starts where the drop starts, or at rest when motion is reduced.
  const st = useRef<CardState>({
    phase: "wait",
    t: 0,
    x: DROP.dx,
    z: DROP.dz,
    y: DROP.h,
    yaw: REST_YAW + DROP.yaw,
    tiltX: DROP.tiltX,
    tiltZ: DROP.tiltZ,
    liftNow: 0,
    aimX: 0,
    aimZ: 0,
    sheen: 0,
    hovered: false,
  });
  // The kit holds frames until the shaders compile; the drop starts on the first frame drawn.
  const shown = useRef(false);

  const scale = useMemo(() => readGeometry()?.scale ?? 19, [readGeometry, width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(scale);

  useEffect(() => {
    geo.current = readGeometry();
    invalidate();
  }, [readGeometry, width, height, invalidate]);

  useEffect(
    () =>
      onFirstFrame(scene, camera, () => {
        shown.current = true;
        invalidate();
      }),
    [scene, camera, invalidate],
  );

  useEffect(() => {
    kit.setSheenGain(dark ? 0.5 : 1);
    invalidate();
  }, [kit, dark, invalidate]);

  // Dev only: expose the card's state and count frames, so tests can catch the drop and check it idles at zero.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __caseCard?: CardState }).__caseCard = st.current;
  }, []);
  useFrame(() => {
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __caseCardFrames?: number };
      w.__caseCardFrames = (w.__caseCardFrames ?? 0) + 1;
    }
  });

  useFrame((_, delta) => {
    const s = st.current;
    const g = geo.current;
    const grp = group.current;
    if (!g || !grp) return;
    const dt = Math.min(delta, 1 / 30);
    let moving = false;

    if (s.phase === "wait") {
      if (reduced) {
        s.phase = "rest";
        s.x = s.z = s.y = s.tiltX = s.tiltZ = 0;
        s.yaw = REST_YAW;
      } else if (shown.current) {
        s.phase = "drop";
        s.t = 0;
        moving = true;
      }
    }
    if (s.phase === "drop") {
      s.t += dt;
      const u = Math.min(1, s.t / DROP.T);
      dropPose(s, u);
      s.sheen = Math.min(1, (Math.abs(s.tiltX) + Math.abs(s.tiltZ)) * 5) * 0.6;
      moving = true;
      if (u >= 1) {
        s.phase = "rest";
        s.x = s.z = s.y = s.tiltX = s.tiltZ = s.sheen = 0;
        s.yaw = REST_YAW;
      }
    } else if (s.phase === "rest") {
      // The pointer lifts it and tilts it toward the cursor, the side under the pointer going down.
      const liftT = s.hovered ? LIFT : 0;
      const tx = s.hovered && !reduced ? s.aimZ * TILT : 0;
      const tz = s.hovered && !reduced ? -s.aimX * TILT : 0;
      const sheenT = s.hovered ? 1 : 0;
      const k = reduced ? 1 : ease(15, dt);
      if (Math.abs(liftT - s.liftNow) > 0.002) {
        s.liftNow += (liftT - s.liftNow) * k;
        moving = true;
      } else s.liftNow = liftT;
      if (Math.abs(tx - s.tiltX) > 0.0004 || Math.abs(tz - s.tiltZ) > 0.0004) {
        s.tiltX += (tx - s.tiltX) * ease(12, dt);
        s.tiltZ += (tz - s.tiltZ) * ease(12, dt);
        moving = true;
      } else {
        s.tiltX = tx;
        s.tiltZ = tz;
      }
      if (Math.abs(sheenT - s.sheen) > 0.003) {
        s.sheen += (sheenT - s.sheen) * (reduced ? 1 : ease(9, dt));
        moving = true;
      } else s.sheen = sheenT;
    }

    const rx = (g.cx - g.width / 2) / g.scale;
    const rz = (g.cy - g.height / 2) / g.scale;
    grp.position.set(rx + s.x, s.y + s.liftNow, rz + s.z);
    grp.rotation.set(s.tiltX, s.yaw, s.tiltZ, "XZY");
    kit.setSheen(0, sheenOf(s, s.hovered));
    if (moving) invalidate();
  });

  const aimAt = (p: THREE.Vector3) => {
    const g = geo.current;
    const grp = group.current;
    if (!g || !grp) return;
    // The hit point in the card's own frame, -1..1 across and down it.
    const local = grp.worldToLocal(p.clone());
    st.current.aimX = Math.max(-1, Math.min(1, local.x / (CARD.w / 2)));
    st.current.aimZ = Math.max(-1, Math.min(1, local.z / (CARD.d / 2)));
  };

  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={width / scale}
        areaH={height / scale}
        lampRest={() => {
          const g = geo.current;
          if (!g) return [0, 0] as const;
          return [(g.cx - g.width / 2) / g.scale, (g.cy - g.height / 2) / g.scale] as const;
        }}
      />
      <group
        ref={group}
        onPointerOver={(ev: ThreeEvent<PointerEvent>) => {
          ev.stopPropagation();
          st.current.hovered = true;
          aimAt(ev.point);
          invalidate();
        }}
        onPointerMove={(ev: ThreeEvent<PointerEvent>) => {
          ev.stopPropagation();
          st.current.hovered = true;
          aimAt(ev.point);
          invalidate();
        }}
        onPointerOut={() => {
          st.current.hovered = false;
          invalidate();
        }}
      >
        <primitive object={kit.bodies[0]} />
        <primitive object={kit.sheens[0]} />
      </group>
    </>
  );
}

export default function CaseCardScene(props: CaseCardSceneProps) {
  return (
    <DeskCanvas stage={props.root} onFirstFrame={props.onReady}>
      <Card {...props} />
    </DeskCanvas>
  );
}

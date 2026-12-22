"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { ANSWERS, TSHIRT, demandAt, profitAt, revenueAt } from "@/lib/v5/tshirt";
import { LABELS, peakText } from "./labels";
import { PRICE_MAX, RULE, SHEET_Z, SHIRT, SLAT, WIRE, Y0, demandY, moneyY, px } from "./layout";
import { STEP, costTaken, cursorPrice, landed, stillBuying } from "./steps";
import { Cursor, Posts, Shirt, Stand, Strips, Wires, paintPrints, useKit, useRoles, type Kit } from "./tshirt-model";

/*
 * Units: centimetres on the desk. The price board stands at the back, centred on x = 0, its face at z = -7.4; the
 * folded shirt lies in front of it. Wide shots fit the stage's width; close-ups do not.
 */

type V3 = readonly [number, number, number];

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the desk (degrees) and its distance (cm). */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit?: number): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

/** The whole model, the shirt in front: the opening, and where the story ends. */
// Framed for the model's own aspect (it stands taller than it is wide), so a phone's tall stage need not stand back.
const WIDE = aim([0, 20.5, 9], -9, 24, 160, 0.72);

const SHOTS: readonly Shot[] = [
  // The shirt in front, the empty board behind it.
  ...hold(STEP.shirt, aim([0, 20.5, 9], -14, 25, 162, 0.72), WIDE, 0, 0.97),
  // The answers land: the lower half, nearly square on, so the strips' ends line up with the rule.
  ...hold(STEP.poll, aim([-0.5, 10.5, -4], -7, 11, 84, 1.15), aim([-0.5, 10.5, -4], -3, 10, 82, 1.15)),
  ...hold(STEP.demand, aim([-0.5, 10.5, -4], -2, 9, 82, 1.15), aim([-0.5, 10.5, -4], 2, 9, 81, 1.15)),
  // Revenue: the whole board, the sheet below and the wire it draws above.
  ...hold(STEP.revenue, aim([0, 23.5, -5], -3, 6, 124, 1.0), aim([0, 23.5, -5], 1, 6, 122, 1.0)),
  // Profit: the money half.
  ...hold(STEP.profit, aim([0.5, 31.5, -5], 3, 5, 88, 1.15), aim([0.5, 31.5, -5], 6, 5, 86, 1.15)),
  // The price: the cursor settles on the board, then everything, the shirt with its sticker in front.
  ...hold(STEP.price, aim([0.5, 24, -4], 2, 7, 124, 1.0), WIDE, 0.25, 0.97),
];

/* ---------------------------------------------------------------- words on the model */

/** Where each label stands at story time t (world cm); the map is read by useStoryWorld every frame. */
function placeAnchors(map: Map<string, V3>, t: number, tag: V3) {
  const p = cursorPrice(t);
  const n = landed(t);
  map.set("shirt", [SHIRT.x - 2, 3.4, SHIRT.z - 6]);
  map.set("answers", [px(0) + 2.6, Y0 + n * SLAT.t + 0.5, SLAT.z + SLAT.d / 2]);
  map.set("average", [px(TSHIRT.averageAnswer), Y0 + RULE.t, (RULE.z0 + RULE.z1) / 2]);
  const whole = Math.min(PRICE_MAX, Math.max(0, Math.round(p)));
  map.set("buyers", [px(p), Y0 + stillBuying(whole, ANSWERS) * SLAT.t + 0.7, SLAT.z + SLAT.d / 2]);
  map.set("demand", [px(29), demandY(demandAt(29)) + 0.7, WIRE.z]);
  const h = demandY(demandAt(p)) - Y0;
  map.set("revenue", [px(p / 2), Y0 + h * 0.62, SHEET_Z]);
  const rp = TSHIRT.revenuePrice;
  map.set("rpeak", [px(rp), moneyY(revenueAt(rp)) + 0.8, WIRE.z]);
  const k = costTaken(t);
  const rv = moneyY(revenueAt(29));
  map.set("cost", [px(29), rv + (moneyY(profitAt(29)) - rv) * k * 0.5, WIRE.z]);
  const pp = TSHIRT.profitPrice;
  map.set("ppeak", [px(pp), moneyY(profitAt(pp)) + 0.8, WIRE.z]);
  const fp = TSHIRT.finalPrice;
  map.set("final", [px(fp), moneyY(profitAt(fp)) - 4.6, WIRE.z]);
  map.set("tag", tag);
}

/** A label's live words: the answers as they land, and who would still buy at the cursor's price. */
function labelText(id: string, t: number): string | null {
  if (id === "answers") {
    const n = landed(t);
    return n >= TSHIRT.poll ? `${TSHIRT.poll} answers` : `${n} of ${TSHIRT.poll} answers`;
  }
  if (id === "buyers") {
    const whole = Math.min(PRICE_MAX, Math.max(0, Math.round(cursorPrice(t))));
    return `${stillBuying(whole, ANSWERS)} of ${TSHIRT.poll} would pay $${whole}`;
  }
  if (id === "rpeak" || id === "ppeak") return peakText(id, t);
  return null;
}

/** The sticker's centre on the desk (the shirt is turned by its yaw), for its label. */
function stickerAnchor(kit: Kit): V3 {
  const box = new THREE.Box3();
  for (const p of kit.get("Proto_Sticker") ?? []) {
    p.geometry.computeBoundingBox();
    box.union(p.geometry.boundingBox!);
  }
  const c = box.getCenter(new THREE.Vector3());
  c.z -= 0.6;
  c.applyAxisAngle(new THREE.Vector3(0, 1, 0), SHIRT.yaw);
  return [SHIRT.x + c.x, box.max.y + 0.4, SHIRT.z + c.z];
}

/* ---------------------------------------------------------------- compiling before showing */

function conceal(o: THREE.Object3D) {
  o.visible = false;
}

function show(o: THREE.Object3D) {
  o.visible = true;
}

/* ---------------------------------------------------------------- the world */

export default function TshirtScene({ stage, clock, onReady }: SceneProps) {
  // Ready is reported by the world itself, once its prints are painted and its materials compiled.
  return (
    <DeskCanvas stage={stage} className="tsh-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock, onReady }: SceneProps) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const roles = useRoles();
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<THREE.Group>(null);
  const ready = useRef(onReady);
  const [printed, setPrinted] = useState(false);
  const anchors = useMemo(() => new Map<string, V3>(), []);
  const tag = useMemo(() => stickerAnchor(kit), [kit]);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    text: labelText,
    near: 0.5,
    far: 2000,
    name: "tshirt",
    warm: [fonts, printed],
  });
  // After the clock (useStoryWorld's first callback), before the labels are placed.
  useFrame(() => placeAnchors(anchors, clock.shown, tag), -1);

  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  // The board, the rule, the tag and the sticker are printed in the site's faces: a task each, once they load.
  useEffect(() => {
    if (!fonts) return;
    let live = true;
    paintPrints(roles, fonts, narrow, () => live, yieldToMain).then(() => {
      if (live) setPrinted(true);
    });
    return () => {
      live = false;
    };
  }, [roles, fonts, narrow]);

  // Hidden until its prints are on and its materials have compiled off the main thread, then shown, then live.
  useLayoutEffect(() => {
    const g = root.current;
    if (!g || !printed) return;
    const { gl, scene, camera } = get();
    let live = true;
    warmUp(gl, scene, camera).then(() => {
      if (!live) return;
      show(g);
      invalidate();
      requestAnimationFrame(() => requestAnimationFrame(() => live && ready.current()));
    });
    return () => {
      live = false;
    };
  }, [printed, get, invalidate]);

  useEffect(() => {
    if (root.current && !printed) conceal(root.current);
  }, [printed]);

  return (
    <>
      {/* A front sun: the board stands 45 cm, and a sun from behind would leave its face and the strips in shadow. */}
      <DeskLights dark={dark} pointer={pointer} areaW={64} areaH={104} sun={[-30, 80]} lampRest={() => [look.x, look.z]} />
      {/* A soft fill from the viewer's side, no shadows, so the upright white board reads white next to the mat. */}
      <directionalLight position={[18, 40, 140]} intensity={dark ? 0.06 : 0.55} color="#fff6ea" />
      <group ref={root} visible={false}>
        <Stand kit={kit} roles={roles} />
        <Strips kit={kit} roles={roles} clock={clock} />
        <Wires roles={roles} clock={clock} />
        <Posts kit={kit} roles={roles} clock={clock} />
        <Cursor kit={kit} roles={roles} clock={clock} />
        <Shirt kit={kit} roles={roles} clock={clock} />
      </group>
    </>
  );
}

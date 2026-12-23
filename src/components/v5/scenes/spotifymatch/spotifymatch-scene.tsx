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
import { LABELS, labelText } from "./labels";
import { B_Y, CRATES, MAT_TOP, PAIR, RAISE, RECORD, SLEEVE, SPINDLE, TOGGLE } from "./layout";
import {
  Arm,
  Crates,
  Deck,
  LENS_CENTRE,
  LENS_TOP,
  PlatterRecords,
  Pair,
  SINGLE_REST,
  Toggle,
  crateOffset,
  paintPrints,
  setVinylSheen,
  useKit,
  useRoles,
} from "./spotifymatch-model";
import { STEP } from "./steps";

/*
 * Units: centimetres on the desk. The record player stands in the middle (its spindle at x = -4.5), the two
 * listeners' records lie in front of it, and the two crates stand behind it. Wide shots fit the stage's width;
 * close-ups do not.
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

/** The whole model: where the story ends, and the course page's finished view. */
const WIDE = aim([0, 14, -8], -16, 30, 212, 1.05);

const SHOTS: readonly Shot[] = [
  // The record player alone, the talk dropping onto it.
  ...hold(STEP.pitch, aim([-3, 7.5, 1], -24, 36, 104, 1.2), aim([-3, 7.5, 1], -15, 34, 100, 1.2), 0, 0.97),
  // Two records come together in front of it: high, to see the overlap.
  ...hold(STEP.match, aim([1, 0, 37], -8, 53, 104, 1.25), aim([1, 0, 37], -3, 51, 102, 1.25)),
  // A song crosses over; the Blend goes to the platter: the records and the player together.
  ...hold(STEP.song, aim([-3, 4, 21], -14, 41, 140, 1.2), aim([-3, 4, 21], -8, 40, 136, 1.2)),
  // The crates, pushed in behind the player.
  // High enough to see down onto the sleeves' tops, so the ones that stand up read against the rest.
  ...hold(STEP.money, aim([0, 21, -46], 20, 40, 128, 1.35), aim([0, 21, -46], 26, 41, 124, 1.35)),
  // The toggle, close, as it flips; then everything.
  ...hold(STEP.toggle, aim([TOGGLE.x + 1.5, 7.4, TOGGLE.z - 1], -6, 50, 44), WIDE, 0.25, 0.97),
];

/* ---------------------------------------------------------------- words on the model */

/** Where each label stands at story time t (world cm); the map is read by useStoryWorld every frame. */
function placeAnchors(map: Map<string, V3>, t: number) {
  map.set("talk", [SPINDLE.x, MAT_TOP + 0.4, SPINDLE.z + 11.5]);
  // The listeners' words on the records' outer sides and further back than the overlap's: on a phone the three
  // otherwise meet.
  map.set("you", [PAIR.a.x - 11, 0.4, PAIR.a.z - 4]);
  map.set("them", [PAIR.b.x + 11, B_Y + 0.4, PAIR.b.z - 4]);
  // At the overlap's near tip, so the words sit below the records' own labels.
  map.set("score", [LENS_CENTRE[0] - 0.5, LENS_TOP, LENS_CENTRE[1] + 9.5]);
  map.set("song", [SINGLE_REST.x + 9, SINGLE_REST.y + 0.3, SINGLE_REST.z + 1]);
  map.set("blend", [SPINDLE.x, MAT_TOP + 2 * RECORD.t + 0.2, SPINDLE.z + 12.5]);
  const z = crateOffset(t);
  const top = SLEEVE.y0 + SLEEVE.h + RAISE + 10;
  // Pulled apart, over each crate's outer half, so the two counts clear each other on a phone.
  map.set("premium", [CRATES.premium.x - 6, top, CRATES.premium.z + z]);
  map.set("free", [CRATES.free.x + 8, top - 9, CRATES.free.z + z]);
  map.set("toggle", [TOGGLE.x, TOGGLE.y + 2.9, TOGGLE.z + 0.9]);
}

/* ---------------------------------------------------------------- compiling before showing */

function conceal(o: THREE.Object3D) {
  o.visible = false;
}

function show(o: THREE.Object3D) {
  o.visible = true;
}

/* ---------------------------------------------------------------- the world */

export default function SpotifymatchScene({ stage, clock, onReady }: SceneProps) {
  // Ready is reported by the world itself, once its prints are painted and its materials compiled.
  return (
    <DeskCanvas stage={stage} className="spm-canvas sty-canvas">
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
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    text: labelText,
    near: 0.5,
    far: 2000,
    name: "spotifymatch",
    warm: [fonts, printed],
  });
  // After the clock (useStoryWorld's first callback), before the labels are placed.
  useFrame(() => placeAnchors(anchors, clock.shown), -1);

  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  // Before the warm-up compiles anything (it waits a task): the vinyl's finish for the theme.
  useEffect(() => {
    setVinylSheen(roles, dark);
    invalidate();
  }, [roles, dark, invalidate]);

  // The labels, the dividers and the toggle's plate are printed in the site's faces: a task each, once they load.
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
      {/* A front sun: the crates stand 33 cm, and a sun from behind would leave the player's face and the sleeves in shadow. */}
      <DeskLights dark={dark} pointer={pointer} areaW={96} areaH={140} sun={[-34, 74]} lampRest={() => [look.x, look.z]} />
      {/* A soft fill from the viewer's side, no shadows, so black vinyl and white card both keep their faces. */}
      <directionalLight position={[20, 46, 150]} intensity={dark ? 0.1 : 0.42} color="#fff6ea" />
      <group ref={root} visible={false}>
        <Deck kit={kit} roles={roles} />
        <Arm kit={kit} roles={roles} clock={clock} />
        <Toggle kit={kit} roles={roles} clock={clock} />
        <PlatterRecords kit={kit} roles={roles} clock={clock} />
        <Pair kit={kit} roles={roles} clock={clock} />
        <Crates kit={kit} roles={roles} clock={clock} />
      </group>
    </>
  );
}

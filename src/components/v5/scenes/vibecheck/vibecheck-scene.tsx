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
import { setPrint, useKit, useRoles, type Roles } from "./kit";
import { LABELS, labelText } from "./labels";
import {
  API,
  API_PLATE,
  API_TOP,
  CAB,
  CACHE,
  CAR,
  CARD,
  CARTRIDGE,
  FLOOR,
  LOADER,
  MID_Y,
  PAGES,
  PORTS,
  SLIDER,
  STOP,
  TEST_BLOCK,
  TOP_Y,
  slotY,
  type PageId,
  type V3,
} from "./layout";
import { paintAtlas, paintBase, paintCard, atlasCanvas, baseCanvas, cardCanvas, type Fonts } from "./paint";
import { STEP, carTop } from "./steps";
import { BackEnd, Base, Cabinet, Drawers, Flags, Lift, Loader, Pages, Rack, Readme, Tests, TopShelf } from "./vibecheck-model";

/*
 * Units: centimetres on the desk. The rack stands in the middle of a birch base; the lift runs up its front right
 * corner; the load script, the README and the tests stand on the base in front. Wide shots fit the stage's width;
 * close-ups do not.
 */

/**
 * A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the desk (degrees) and its distance (cm).
 */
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
const WHOLE: V3 = [0, 16, -2];

const SHOTS: readonly Shot[] = [
  // The whole rack, empty below: the pages arrive on its top shelf.
  ...hold(STEP.pages, aim([-0.5, 19.5, -4], -14, 15, 104, 1.25), aim([-0.5, 19.5, -4], -8, 16, 102, 1.25), 0, 0.97),
  // Under the pages: the back end and the empty cabinet slide in, and a request goes down and back.
  ...hold(STEP.backend, aim([0, 17, -4], -21, 22, 116, 1.25), aim([0, 17, -4], -14, 21, 113, 1.25), 0.16),
  // The cabinet and the load script, from the front left.
  ...hold(STEP.data, aim([-5, 8.5, 0], -24, 26, 92, 1.25), aim([-5, 8.5, 0], -17, 25, 90, 1.25), 0.18),
  // The lift's side, from in front: the cache, the asked drawer and every stop, clear of the front post.
  ...hold(STEP.request, aim([10, 18.5, -5], 10, 21, 90, 1.15), aim([10, 18.5, -5], 16, 21, 88, 1.15), 0.12),
  // The errors, from the front.
  ...hold(STEP.errors, aim([0, 16.5, -4], 8, 18, 108, 1.2), aim([0, 16.5, -4], 14, 19, 106, 1.2), 0.12),
  // His page, close; then back out to every part that is his.
  ...hold(STEP.mine, aim([11.2, 32.2, -4.8], 2, 20, 24), aim(WHOLE, 16, 25, 118, 1.25), 0.14),
  // Everything, with the tests.
  ...hold(STEP.tests, aim(WHOLE, -16, 24, 118, 1.25), aim(WHOLE, -11, 24, 118, 1.25), 0.18),
];

/* ---------------------------------------------------------------- words on the model */

const CX = (CACHE.x0 + CACHE.x1) / 2;

/** Where each label stands at story time t (world cm); the map is read by useStoryWorld every frame. */
function placeAnchors(map: Map<string, V3>, t: number) {
  map.set("front", [PAGES[0].x, TOP_Y + 6.6, CARD.z]);
  map.set("back", [API_PLATE.x + 1.2, API_TOP + 0.5, API.z1]);
  map.set("cache", [CX, MID_Y + CACHE.h + 0.9, CACHE.z1]);
  map.set("empty", [-11, FLOOR + CAB.h + 0.3, CAB.z1 + 0.4]);
  map.set("e503", carTop(t));
  map.set("clean", [CARTRIDGE.x, FLOOR + LOADER.h + 2.6, CARTRIDGE.z]);
  map.set("genres", [-3, FLOOR + CAB.h + 0.4, CAB.z1 + 0.6]);
  // Beside the car's database stop, so it does not cover the drawer the answer comes from.
  map.set("first", [CAR.x + 0.4, STOP.db + 4.6, CAR.z + 2.2]);
  map.set("again", [CX, MID_Y + CACHE.h + 1.0, CACHE.z1]);
  map.set("e422", [PORTS.x[4], PORTS.y + 1.3, PORTS.z + 0.3]);
  map.set("e404", [7, slotY(3), CAB.z1 + 0.5]);
  map.set("ranges", [SLIDER.x, TOP_Y + 1.5, SLIDER.z]);
  map.set("explorer", [PAGES[3].x, TOP_Y + 6.5, CARD.z]);
  map.set("genresPort", [PORTS.x[1], PORTS.y + 1.3, PORTS.z + 0.3]);
  map.set("tests", [TEST_BLOCK.x, FLOOR + 3.4, TEST_BLOCK.z]);
  // Right of the genres endpoint's flag, so the count does not cover it.
  map.set("endpoints", [1.5, API_TOP + 0.5, API.z1]);
  map.set("front2", [-3, TOP_Y + 6.6, CARD.z]);
  map.set("db2", [-12, FLOOR + CAB.h + 0.3, CAB.z1 + 0.4]);
}

/* ---------------------------------------------------------------- prints */

/** Paints the screens, the atlas and the base's top, one print per task. */
async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean, rest: () => Promise<void>) {
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    ...PAGES.map(
      (p) =>
        [
          roles.screens[p.id as PageId].map,
          () => {
            const c = cardCanvas(narrow);
            paintCard(c, p.id, fonts);
            return c;
          },
        ] as [THREE.Texture | null, () => HTMLCanvasElement],
    ),
    [
      roles.atlas,
      () => {
        const c = atlasCanvas();
        paintAtlas(c, fonts);
        return c;
      },
    ],
    [
      roles.PlyTop.map,
      () => {
        const c = baseCanvas(narrow);
        paintBase(c, fonts);
        return c;
      },
    ],
  ];
  for (const [tex, paint] of jobs) {
    await rest();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

/* ---------------------------------------------------------------- compiling before showing */

function conceal(o: THREE.Object3D) {
  o.visible = false;
}

function show(o: THREE.Object3D) {
  o.visible = true;
}

/** The drawers are cut off under the base, which needs the renderer's local clipping on before anything compiles. */
function clipLocally(gl: THREE.WebGLRenderer) {
  gl.localClippingEnabled = true;
}

/* ---------------------------------------------------------------- the world */

export default function VibecheckScene({ stage, clock, onReady }: SceneProps) {
  // Ready is reported by the world itself, once its prints are painted and its materials compiled.
  return (
    <DeskCanvas stage={stage} className="vbc-canvas sty-canvas">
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
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<THREE.Group>(null);
  const ready = useRef(onReady);
  const [printed, setPrinted] = useState(false);
  const anchors = useMemo(() => new Map<string, V3>(), []);

  useLayoutEffect(() => clipLocally(gl), [gl]);

  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    text: labelText,
    near: 0.5,
    far: 2000,
    name: "vibecheck",
    warm: [fonts, printed],
  });
  // After the clock (useStoryWorld's first callback), before the labels are placed.
  useFrame(() => placeAnchors(anchors, clock.shown), -1);

  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  // The prints are painted in the site's faces: a task each, once they load.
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
    const { gl: renderer, scene, camera } = get();
    let live = true;
    warmUp(renderer, scene, camera).then(() => {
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
      {/* A front sun: the rack stands 37 cm, and a sun from behind would leave the screens, the ports and the drawer fronts in shadow. */}
      <DeskLights dark={dark} pointer={pointer} areaW={70} areaH={56} sun={[-28, 46]} lampRest={() => [look.x, look.z]} />
      {/* A soft fill from the viewer's side, no shadows, so the graphite block and the drawer fronts keep their faces at night. */}
      <directionalLight position={[16, 40, 140]} intensity={dark ? 0.24 : 0.36} color="#fff6ea" />
      <group ref={root} visible={false}>
        <Base kit={kit} roles={roles} />
        <Rack kit={kit} roles={roles} />
        <TopShelf kit={kit} roles={roles} />
        <Pages kit={kit} roles={roles} clock={clock} />
        <BackEnd kit={kit} roles={roles} clock={clock} />
        <Cabinet kit={kit} roles={roles} clock={clock} />
        <Drawers kit={kit} roles={roles} clock={clock} />
        <Loader kit={kit} roles={roles} clock={clock} />
        <Lift kit={kit} roles={roles} clock={clock} />
        <Readme kit={kit} roles={roles} />
        <Tests kit={kit} roles={roles} clock={clock} />
        <Flags kit={kit} roles={roles} clock={clock} />
      </group>
    </>
  );
}

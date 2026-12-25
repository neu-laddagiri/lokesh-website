"use client";

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, type RefObject } from "react";
import { useDarkTheme, useDeskFonts } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import type { StoryClock } from "@/components/v5/story/clock";
import type { DealStore } from "./deal-store";
import { Table } from "./table-model";

/*
 * The CardEdge card table: a poker table topper at true size on the desk (centimetres; the player at +Z), dealt
 * the demo's flush draw, with the equity gauge along the near racetrack. The story's clock drives everything; the
 * "Deal more" button adds deals through the store.
 */

type Props = {
  stage: RefObject<HTMLDivElement | null>;
  clock: StoryClock;
  store: DealStore;
  onReady: () => void;
};

export default function CardedgeScene({ stage, clock, store, onReady }: Props) {
  return (
    <DeskCanvas stage={stage} className="ce-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} store={store} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock, store, onReady }: Props) {
  const dark = useDarkTheme();
  const pointer = usePointer(stage);
  const fonts = useDeskFonts(stage);
  const get = useThree((s) => s.get);
  const look = useMemo(() => new THREE.Vector3(0, 2.5, 2), []);

  useEffect(() => {
    // Close enough for card faces, deep enough for the whole table.
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 1;
    cam.far = 1500;
    cam.updateProjectionMatrix();
    // Dev only: lets a test script look inside the scene.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __cardedge?: unknown }).__cardedge = get();
  }, [get]);

  return (
    <>
      {/* By night the lamp rests on whatever the story is looking at. */}
      <DeskLights dark={dark} pointer={pointer} areaW={92} areaH={64} lampRest={() => [look.x, look.z]} />
      {fonts ? <Table fonts={fonts} stage={stage} clock={clock} store={store} pointer={pointer} look={look} onReady={onReady} /> : null}
    </>
  );
}

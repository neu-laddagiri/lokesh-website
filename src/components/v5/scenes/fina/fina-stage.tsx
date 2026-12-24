"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useDeskFonts, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";

const FinaScene = guarded(dynamic(() => import("./fina-scene"), { ssr: false }));

/**
 * The pinned stage: the calculator, a note on the key just pressed, and a way in for the keyboard. The stage takes
 * focus (click the calculator, or Tab to it) so the arrow keys reach the calculator instead of scrolling the page.
 */
export function FinaStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(FinaScene);
  const fonts = useDeskFonts(stage);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;

  return (
    <div
      ref={stage}
      className="fn-stage"
      data-live={live || undefined}
      data-step={active}
      tabIndex={live ? 0 : -1}
      role="group"
      aria-label="A BA II Plus you can use"
      aria-describedby="fn-how"
    >
      {wake && webgl !== false && fonts ? <FinaScene stage={stage} clock={clock} fonts={fonts} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="fn-labels" aria-hidden="true">
        <span className="fn-callout" data-callout />
      </div>
      <p className="fn-hint" aria-hidden="true">
        Press its keys, or type
      </p>
      <p id="fn-how" className="sr-only">
        Press its keys with the pointer, or type digits, + − × and =, Enter and Backspace. With the calculator focused,
        the arrow keys move through a worksheet, slash divides and Escape clears.
      </p>
      <p className="sr-only" aria-live="polite" data-readout />
    </div>
  );
}

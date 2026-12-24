"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { useDeskFonts, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { LABELS } from "./labels";
import { STEP } from "./steps";

const RefereeScene = guarded(dynamic(() => import("./referee-scene"), { ssr: false }));

/** The pinned stage: the model, the words on it, and the columns' scale while the cards are on show. */
export function RefereeStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(RefereeScene);
  // The rule and the match sheets are printed in the site's faces: the scene waits for them.
  const fonts = useDeskFonts(probe);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;
  const onReady = useCallback(() => setLive(true), []);
  const scale = active === STEP.raw || active === STEP.held;

  return (
    <div ref={stage} className="rf-stage" data-live={live || undefined}>
      <span ref={probe} className="rf-probe" aria-hidden="true" />
      {wake && webgl !== false && fonts ? (
        <RefereeScene stage={stage} clock={clock} fonts={fonts} onReady={onReady} />
      ) : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="rf-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="rf-label" data-label={l.id} data-kind={l.kind} data-place={l.place ?? "above"}>
            <span className="rf-label__t">{l.text}</span>
            {l.value !== undefined ? (
              <b className="rf-label__v" data-v="">
                {l.value}
              </b>
            ) : null}
          </span>
        ))}
      </div>
      {/* The steps say this too; here it stays in view while the columns do. */}
      <p className="rf-key" data-shown={scale || undefined} aria-hidden="true">
        <span className="rf-key__card" />
        One card = one yellow card per 100 matches
      </p>
    </div>
  );
}

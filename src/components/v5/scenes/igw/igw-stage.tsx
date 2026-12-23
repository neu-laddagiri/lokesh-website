"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { LABELS } from "./labels";

const IgwScene = dynamic(() => import("./igw-scene"), { ssr: false });

/** The pinned stage: the phone and the box, and the words on them. */
export function IgwStage({ clock }: { clock: StoryClock }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL();
  const [live, setLive] = useState(false);
  return (
    <div ref={stage} className="igw-stage" data-live={live || undefined}>
      {wake && webgl !== false ? <IgwScene stage={stage} clock={clock} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} />
      <div className="igw-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="igw-label" data-label={l.id} data-kind={l.kind}>
            {l.text}
          </span>
        ))}
      </div>
    </div>
  );
}

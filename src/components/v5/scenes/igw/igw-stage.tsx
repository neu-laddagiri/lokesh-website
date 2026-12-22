"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import { useNear } from "@/components/v5/kit/use-near";
import type { StoryClock } from "@/components/v5/story/clock";
import { LABELS } from "./labels";

const IgwScene = dynamic(() => import("./igw-scene"), { ssr: false });

/** The pinned stage: the phone and the box, and the words on them. */
export function IgwStage({ clock }: { clock: StoryClock }) {
  const stage = useRef<HTMLDivElement>(null);
  const near = useNear(stage);
  const webgl = useWebGL();
  const [live, setLive] = useState(false);
  return (
    <div ref={stage} className="igw-stage" data-live={live || undefined}>
      {near && webgl !== false ? <IgwScene stage={stage} clock={clock} onReady={() => setLive(true)} /> : null}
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

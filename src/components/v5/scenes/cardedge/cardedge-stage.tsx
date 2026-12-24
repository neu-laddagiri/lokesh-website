"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { MAX_DEALS, MC_SPOT } from "@/lib/v5/cardedge";
import type { DealStore } from "./deal-store";
import { LABELS } from "./labels";
import { findReadout, writeReadout } from "./readout";
import { dealsAt, landed } from "./steps";

const CardedgeScene = guarded(dynamic(() => import("./cardedge-scene"), { ssr: false }));

/** The pinned stage: the table, the words on it, and the run's readout. */
export function CardedgeStage({ clock, store }: { clock: StoryClock; store: DealStore }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(CardedgeScene);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;

  // Without a scene (no WebGL), the readout still follows the story.
  useEffect(() => {
    const el = stage.current;
    if (!el || webgl !== false) return;
    const els = findReadout(el);
    const write = () => {
      const base = dealsAt(clock.target);
      const D = base >= MC_SPOT.deals ? base + store.read().extra : base;
      writeReadout(els, Math.min(MAX_DEALS, landed(D)));
    };
    write();
    const a = clock.subscribe(write);
    const b = store.subscribe(write);
    return () => {
      a();
      b();
    };
  }, [webgl, clock, store]);

  return (
    <div ref={stage} className="ce-stage" data-live={live || undefined}>
      {wake && webgl !== false ? <CardedgeScene stage={stage} clock={clock} store={store} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="ce-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="ce-label" data-label={l.id} data-kind={l.kind} data-align={l.align} data-below={l.below || undefined}>
            {l.text}
          </span>
        ))}
      </div>
      <Readout />
    </div>
  );
}

/**
 * The run so far, as the gauge shows it. React renders it once; the scene (or the effect above) writes the
 * figures, so the two never fight over them.
 */
function Readout() {
  return (
    <figure className="ce-readout" data-readout="">
      <figcaption>This run, deal by deal</figcaption>
      <dl>
        <div>
          <dt>Deals</dt>
          <dd data-ro="deals">0</dd>
        </div>
        <div>
          <dt>Made the flush</dt>
          <dd data-ro="hits">0</dd>
        </div>
        <div>
          <dt>Estimate</dt>
          <dd data-ro="est">0.0%</dd>
        </div>
        <div>
          <dt>95% interval</dt>
          <dd data-ro="ci">0.0% to 100.0%</dd>
        </div>
        <div className="ce-readout__move">
          <dt>Move</dt>
          <dd data-ro="move" />
        </div>
      </dl>
    </figure>
  );
}

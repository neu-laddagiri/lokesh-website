"use client";

import { useCallback, useRef, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import { useNear } from "@/components/v5/kit/use-near";
import type { StoryClock } from "./clock";

export type ModelLabel = { id: string; text: string; kind: "part" | "count" | "pin"; from: number; until: number };

export type SceneProps = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; onReady: () => void };

/**
 * A story's pinned stage: the scene (a lazy chunk, mounted near the screen and only with WebGL), the words on the
 * model as real text, and anything else the story lays over it (a table, a ledger).
 */
export function ModelStage({
  clock,
  Scene,
  labels,
  children,
}: {
  clock: StoryClock;
  Scene: ComponentType<SceneProps>;
  labels: readonly ModelLabel[];
  children?: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const near = useNear(stage);
  const webgl = useWebGL();
  const [live, setLive] = useState(false);
  // One function for the scene's whole life: scenes run their setup again when it changes.
  const onReady = useCallback(() => setLive(true), []);
  return (
    <div ref={stage} className="mdl-stage" data-live={live || undefined}>
      {near && webgl !== false ? <Scene stage={stage} clock={clock} onReady={onReady} /> : null}
      <div className="mdl-labels" aria-hidden="true">
        {labels.map((l) => (
          <span key={l.id} className="mdl-label" data-label={l.id} data-kind={l.kind}>
            {l.text}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

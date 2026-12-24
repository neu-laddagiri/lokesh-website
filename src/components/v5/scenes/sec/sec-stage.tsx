"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { SEC_FIT as F } from "@/lib/project-figures";
import { LABELS } from "./labels";
import { STEP, TABLE_STEP } from "./steps";

const SecScene = guarded(dynamic(() => import("./sec-scene"), { ssr: false }));

/** Table 3 of the report, in its order. */
const ROWS = [
  { id: "slope", label: "Slope (b₁)", value: F.slope.toFixed(6).replace("-", "−") },
  { id: "intercept", label: "Intercept (b₀)", value: F.intercept.toFixed(4) },
  { id: "t", label: "t statistic", value: F.t.toFixed(4).replace("-", "−") },
  { id: "p", label: "p value", value: F.p.toFixed(4) },
  { id: "f", label: "F statistic", value: F.f.toFixed(4) },
  { id: "se", label: "Standard error of the estimate", value: `${F.se.toFixed(4)} places` },
  { id: "r2", label: "R²", value: F.r2.toFixed(4) },
] as const;

/** On a phone the table is one line: the last figure the story has turned on. */
const lineAt = (active: number) => (active >= STEP.share ? "r2" : active >= STEP.miss ? "se" : "p");

/** The pinned stage: the board, the words on it, and Table 3 lighting up as the story reaches each figure. */
export function SecStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(SecScene);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;
  const shown = active >= STEP.fit;

  return (
    <div ref={stage} className="sec-stage" data-live={live || undefined}>
      {wake && webgl !== false ? <SecScene stage={stage} clock={clock} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="sec-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="sec-label" data-label={l.id} data-kind={l.kind}>
            {l.text}
          </span>
        ))}
      </div>
      <figure className="sec-table" data-shown={shown || undefined}>
        <figcaption>
          <span className="sec-table__fig">Table 3</span> Regression output
        </figcaption>
        <table>
          <tbody>
            {ROWS.map((r) => {
              const at = TABLE_STEP[r.id];
              return (
                <tr
                  key={r.id}
                  data-on={active >= at || undefined}
                  data-now={active === at || undefined}
                  data-line={r.id === lineAt(active) || undefined}
                >
                  <th scope="row">{r.label}</th>
                  <td>{r.value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </figure>
    </div>
  );
}

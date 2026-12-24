"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type CSSProperties } from "react";
import { useDeskFonts, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { SHMS_RISKS } from "@/lib/v5/shms";
import { LABELS } from "./labels";
import { PHASE_COLORS } from "./layout";
import { STEP } from "./steps";

/** A phase's label carries its bar's colour. */
const swatch = (id: string) => (id.startsWith("phase") ? ({ "--sw": PHASE_COLORS[Number(id.slice(5))] } as CSSProperties) : undefined);

const ShmsScene = guarded(dynamic(() => import("./shms-scene"), { ssr: false }));

/** The pinned stage: the model, the words on it, and the risk register beside the risk card. */
export function ShmsStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(ShmsScene);
  const fonts = useDeskFonts(stage);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;

  return (
    <div ref={stage} className="sh-stage" data-live={live || undefined}>
      {wake && webgl !== false && fonts ? <ShmsScene stage={stage} clock={clock} fonts={fonts} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="sh-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="sh-label" data-label={l.id} data-kind={l.kind} data-side={l.side ?? "above"} style={swatch(l.id)}>
            <span className="sh-label__text">{l.text}</span>
            {l.sub || l.kind === "head" ? <span className="sh-label__sub">{l.sub}</span> : null}
            {l.kind === "head" ? <span className="sh-label__note" /> : null}
          </span>
        ))}
      </div>
      <Register shown={active === STEP.risks} />
    </div>
  );
}

/** The report's risk register (section 5.4, Table 2): each row lights as its pin lands on the card. */
function Register({ shown }: { shown: boolean }) {
  return (
    <figure className="sh-register" data-shown={shown || undefined}>
      <figcaption>
        <span className="sh-register__fig">Table 2</span> Risk register, as the report rates it
      </figcaption>
      <table>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Risk</th>
            <th scope="col">Probability</th>
            <th scope="col">Impact</th>
            <th scope="col">Level</th>
          </tr>
        </thead>
        <tbody>
          {SHMS_RISKS.map((r, i) => (
            <tr key={r.id} data-risk-row={i} data-level={r.level}>
              <th scope="row">{r.id}</th>
              <td>{r.name}</td>
              <td>{r.probability}</td>
              <td>{r.impact}</td>
              <td>{r.level}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

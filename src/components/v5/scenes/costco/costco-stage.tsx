"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { RollNumber } from "@/components/v5/kit/roll-number";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { COSTCO_CHILE as C, money } from "@/lib/v5/costco-chile";
import { LABELS } from "./labels";
import { LEDGER_STEP, STEP } from "./steps";

const CostcoScene = guarded(dynamic(() => import("./costco-scene"), { ssr: false }));

const r1 = (v: number) => Math.round(v * 10) / 10;

/** The pinned stage: the model, the words on it, the dive into the pin, and Figure 9 as a live ledger. */
export function CostcoStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(CostcoScene);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;

  return (
    <div ref={stage} className="cc-stage" data-live={live || undefined}>
      {wake && webgl !== false ? <CostcoScene stage={stage} clock={clock} onReady={() => setLive(true)} /> : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="cc-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="cc-label" data-label={l.id} data-kind={l.kind}>
            {l.text}
          </span>
        ))}
      </div>
      <div className="cc-iris" aria-hidden="true" />
      <Ledger active={active} />
    </div>
  );
}

/** Figure 9 as the model builds: each cost line lights as its step plays, and the total rolls up. */
function Ledger({ active }: { active: number }) {
  const rows = C.costs.map((c) => {
    const at = LEDGER_STEP[c.id];
    return { c, on: active >= at, now: active === at };
  });
  const low = rows.reduce((sum, r) => sum + (r.on ? r.c.low : 0), 0);
  const high = rows.reduce((sum, r) => sum + (r.on ? r.c.high : 0), 0);
  const reserve = active >= STEP.reserve;
  const total = reserve ? money(C.atRisk.low, C.atRisk.high) : money(r1(low), r1(high));
  const totalLabel = reserve ? "Capital at risk" : active >= STEP.open ? "One-time investment" : "So far";
  const shown = active >= STEP.land && active < STEP.next;

  return (
    <figure className="cc-ledger" data-shown={shown || undefined} data-compact={active === STEP.scale || undefined}>
      <figcaption>
        <span className="cc-ledger__fig">Figure 9</span> Estimated costs of entry in the plan, US$ millions
      </figcaption>
      <table>
        <tbody>
          {rows.map(({ c, on, now }) => (
            <tr key={c.id} data-on={on || undefined} data-now={now || undefined}>
              <th scope="row">{c.label}</th>
              <td>{money(c.low, c.high)}</td>
            </tr>
          ))}
          <tr data-on={reserve || undefined} data-now={active === STEP.reserve || undefined}>
            <th scope="row">Reserve for early losses</th>
            <td>{money(C.reserve.low, C.reserve.high)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{totalLabel}</th>
            <td>
              <RollNumber value={total} />
            </td>
          </tr>
        </tfoot>
      </table>
    </figure>
  );
}

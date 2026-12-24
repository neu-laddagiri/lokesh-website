"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useDeskFonts, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { StageStill, useSceneWake } from "@/components/v5/story/stage-still";
import { BANKING as B, PER_SLIP, fmt } from "@/lib/v5/banking";
import { TAB_COLORS } from "./tab-colors";
import { LABELS } from "./labels";
import { STEP } from "./steps";

const BankingScene = guarded(dynamic(() => import("./banking-scene"), { ssr: false }));

/** The pinned stage: the archive, the words on it, and a key to the slips' tabs. */
export function BankingStage({ clock, active }: { clock: StoryClock; active: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(BankingScene);
  const fonts = useDeskFonts(stage);
  const [drawn, setLive] = useState(false);
  // A scene can fail after its first frame (a model that never comes): then the still has the stage again.
  const live = drawn && webgl !== false;

  return (
    <div ref={stage} className="bk-stage" data-live={live || undefined} data-layout="wide">
      {wake && webgl !== false && fonts ? (
        <BankingScene stage={stage} clock={clock} fonts={fonts} onReady={() => setLive(true)} />
      ) : null}
      <StageStill live={live} stay={webgl === false} />
      <div className="bk-labels" aria-hidden="true">
        {LABELS.map((l) => (
          <span key={l.id} className="bk-label" data-label={l.id} data-kind={l.kind}>
            {l.short ? (
              <>
                <span className="bk-label__long">{l.text}</span>
                <span className="bk-label__short">{l.short}</span>
              </>
            ) : (
              l.text
            )}
          </span>
        ))}
      </div>
      <Key active={active} />
    </div>
  );
}

const P = B.products;

/** What a slip and its tab colours mean; once the archive is one file, the counts by product (the report's Figure 1). */
function Key({ active }: { active: number }) {
  const final = active >= STEP.products;
  const rows = [
    { c: TAB_COLORS[1], label: "Checking or savings", count: P.checking.count, from: STEP.checking },
    { c: TAB_COLORS[2], label: "Credit card", count: P.card.count, from: STEP.td },
    { c: TAB_COLORS[3], label: "Credit reporting", count: P.reports.count, from: STEP.td },
    { c: TAB_COLORS[0], label: "Every other product", count: null, from: STEP.checking },
  ];
  return (
    <figure className="bk-key" data-shown={active >= STEP.pull || undefined} data-final={final || undefined}>
      <figcaption>{final ? `All ${fmt(B.total)} complaints, by product` : `Each slip: ${PER_SLIP} complaints`}</figcaption>
      <ul>
        {rows.map((r) => (
          <li key={r.label} data-on={active >= r.from || undefined} data-now={active === r.from || final || undefined}>
            <i style={{ background: r.c }} aria-hidden="true" />
            <span>{r.label}</span>
            {final && r.count ? <b>{fmt(r.count)}</b> : null}
          </li>
        ))}
      </ul>
      {final ? (
        <p className="bk-key__rest">
          {P.rest.map((p) => `${p.short} ${fmt(p.count)}`).join(", ")}, and smaller products.
        </p>
      ) : null}
      {final ? <p className="bk-key__sum">Top three: over 82%</p> : null}
    </figure>
  );
}

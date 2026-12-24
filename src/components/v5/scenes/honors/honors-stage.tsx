"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { ModelStage } from "@/components/v5/story/model-stage";
import { LABELS } from "./labels";
import { STEP } from "./steps";
import "./honors.css";

const HonorsScene = guarded(dynamic(() => import("./honors-scene"), { ssr: false }));

/** What the two pin colours mean, once there are pins. */
function Key({ shown }: { shown: boolean }) {
  return (
    <p className="hn-key" data-shown={shown || undefined} aria-hidden="true">
      <span className="hn-key__item">
        <span className="hn-key__dot" data-kind="mine" />
        My places
      </span>
      <span className="hn-key__item">
        <span className="hn-key__dot" data-kind="org" />
        Organizations
      </span>
    </p>
  );
}

/** The pinned stage: the map table, the words on it, and the key to its pins. */
export function HonorsStage({ clock, active }: { clock: StoryClock; active: number }) {
  return (
    <div className="hn-stage">
      <ModelStage clock={clock} Scene={HonorsScene} labels={LABELS}>
        <Key shown={active >= STEP.me} />
      </ModelStage>
    </div>
  );
}

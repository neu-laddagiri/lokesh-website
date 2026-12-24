"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { ModelStage } from "@/components/v5/story/model-stage";
import { LABELS } from "./labels";
import { STEP } from "./steps";
import "./engw.css";

const EngwScene = guarded(dynamic(() => import("./engw-scene"), { ssr: false }));

/** What the flags are, once they are in. */
function Key({ shown }: { shown: boolean }) {
  return (
    <p className="engw-key" data-shown={shown || undefined} aria-hidden="true">
      <span className="engw-key__flag" />
      {"Flags: the StoryMap's slides, in order"}
    </p>
  );
}

/** The pinned stage: the city model, the words on it, the key to its flags, and the map data's credit. */
export function EngwStage({ clock, active }: { clock: StoryClock; active: number }) {
  return (
    <div className="engw-stage">
      <ModelStage clock={clock} Scene={EngwScene} labels={LABELS}>
        <Key shown={active >= STEP.course} />
        <p className="engw-credit">Map data: OpenStreetMap contributors</p>
      </ModelStage>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { LABELS } from "./labels";
import { GAMES } from "./layout";
import { STEP_COUNT } from "./steps";

const NflScene = guarded(dynamic(() => import("./nfl-scene"), { ssr: false }));

const num = (v: string) => <span className="sty-num">{v}</span>;

/** Copy for each step, from the project's own description; the numbers are the midway check's. */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: "Do cap dollars show up in wins?",
    body: (
      <>
        <p>
          In the DATA Club I led a team of four on one question: does the way NFL teams split salary-cap dollars across
          position groups show up in their results?
        </p>
        <p className="sty-note">Ten seasons, 2013 to 2022: a binder a season.</p>
      </>
    ),
  },
  {
    id: "merge",
    label: "One dataset",
    title: "Ten seasons, one ream",
    body: (
      <>
        <p>
          I built the cleaning and merging that put a decade of cap allocation and season results into one modeling dataset:
          about {num(GAMES.toLocaleString("en-US"))} games, a sheet each.
        </p>
        <p className="sty-note">At a tenth of a millimetre a sheet, that stack stands about 26 cm tall.</p>
      </>
    ),
  },
  {
    id: "midway",
    label: "The midway check",
    title: "About 0.13",
    body: (
      <>
        <p>
          At the midway check, quarterback spending tracked win percentage only weakly: a correlation of about {num("0.13")}.
          On a scale from −1 to 1, the needle barely leaves zero.
        </p>
        <p className="sty-note">A midway number, not the final result. The final model results live in the team&apos;s GitHub.</p>
      </>
    ),
  },
  {
    id: "build",
    label: "My part",
    title: "Cleaning, model, dashboard",
    body: (
      <p>
        I led the team from research question to final dashboard, setting the timeline and dividing the work. I built the data
        cleaning and merging, the scikit-learn model, and the Panel and Plotly dashboard for exploring the relationship season
        by season.
      </p>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("NFL story: steps and STEP_COUNT disagree");

export function NflStory() {
  return (
    <ScrollStory
      id="nfl-model"
      label="NFL salary and performance as a model"
      steps={STEPS}
      stage={(clock) => <ModelStage clock={clock} Scene={NflScene} labels={LABELS} />}
    />
  );
}

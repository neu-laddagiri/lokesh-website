"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { MALAYSIA } from "@/lib/v5/malaysia";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const MalaysiaScene = guarded(dynamic(() => import("./malaysia-scene"), { ssr: false }));

const num = (v: string) => <span className="sty-num">{v}</span>;

/**
 * Copy for each step. The questions and conclusions are the poster's own; every value is a reading of its charts,
 * rounded and said with "about" (see src/lib/v5/malaysia.ts).
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "saving",
    label: "Saving",
    title: "How does Malaysia pay for its investment?",
    body: (
      <>
        <p>
          For ECON 1115&apos;s partnered poster, {MALAYSIA.partner} and I took the savings, investment and net capital flows
          topic for Malaysia, on IMF World Economic Outlook data (April 2025) from 2000 to 2026.
        </p>
        <p className="sty-note">
          Each ply plate is a year of gross national saving as a share of GDP, read off the poster&apos;s chart: from the high
          30s in the early 2000s to the low 20s by 2026. Six millimetres is one percentage point.
        </p>
      </>
    ),
  },
  {
    id: "investment",
    label: "Investment",
    title: "Investment settles around 22 to 24%",
    body: (
      <>
        <p>
          The white plates in front are investment, also as a share of GDP. Both are high, but saving stands taller: from
          about {num("29%")} of GDP in 2000, investment settles around {num("22 to 24%")} in recent years.
        </p>
        <p className="sty-note">Where investment falls short of saving, the ply shows above the white plate.</p>
      </>
    ),
  },
  {
    id: "gap",
    label: "The gap",
    title: "The saving left over is lent abroad",
    body: (
      <>
        <p>
          Malaysia finances its investment mainly with its own saving and still has saving left over. That extra, in yellow,
          flows abroad as net capital outflow: a current account surplus. Malaysia is a net lender to the world.
        </p>
        <p className="sty-note">
          The surplus peaks around 2008, at about {num("16%")} of GDP, then narrows after 2012, to about {num("2%")} by 2026.
        </p>
      </>
    ),
  },
  {
    id: "2009",
    label: "2009",
    title: "2009: investment falls, the deficit deepens",
    body: (
      <>
        <p>
          In the Global Financial Crisis, investment fell to about {num("18%")}
          {
            " of GDP, its low on the poster's chart, and GDP per capita dipped. Under the rail hangs the government's budget balance: its deficit deepened to about "
          }
          {num("6%")} of GDP.
        </p>
        <p className="sty-note">
          The poster reads the deeper deficits as counter-cyclical fiscal policy that supported demand. In front, the
          plotter draws real GDP per capita, year by year.
        </p>
      </>
    ),
  },
  {
    id: "2020",
    label: "2020",
    title: "2020: the deficit deepens again",
    body: (
      <>
        <p>
          With COVID-19, investment dipped just under {num("20%")} of GDP and GDP per capita fell, then rebounded. The deficit
          deepened again, to about {num("5%")} of GDP in 2020 and {num("6%")} in 2021.
        </p>
        <p className="sty-note">The poster reads 2020 the same way: higher deficits that supported demand.</p>
      </>
    ),
  },
  {
    id: "enough",
    label: "Enough?",
    title: "Invested enough, though recent declines are a concern",
    body: (
      <>
        <p>
          Is Malaysia investing enough? The poster&apos;s answer: investment rates above {num("20%")} of GDP, with real GDP
          per capita rising from about {num("$18,000")} to about {num("$38,000")} (PPP), suggest Malaysia has invested enough
          to support strong growth, though recent declines are a concern.
        </p>
        <p className="sty-note">
          Going forward, it argues for raising the quality of investment (innovation, education, green tech) while keeping
          public debt sustainable.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Malaysia story: steps and STEP_COUNT disagree");

/** The pinned stage: the model and the words on it. */
export function MalaysiaStage({ clock }: { clock: StoryClock }) {
  return <ModelStage clock={clock} Scene={MalaysiaScene} labels={LABELS} />;
}

/** ECON 1115's Malaysia poster as a model on the desk: saving, investment, the surplus lent abroad, two crises. */
export function MalaysiaStory() {
  return (
    <ScrollStory
      id="malaysia-model"
      label="The Malaysia poster as a model"
      steps={STEPS}
      stage={(clock) => <MalaysiaStage clock={clock} />}
    />
  );
}

/** The same model finished (the story's last step) and still: for the ECON 1115 course page. */
export function MalaysiaFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The Malaysia poster as a model, finished">
      {(clock) => <MalaysiaStage clock={clock} />}
    </FinalStage>
  );
}

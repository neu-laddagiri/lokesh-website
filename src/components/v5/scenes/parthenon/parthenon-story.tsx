"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { ReactNode } from "react";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { StoryStill } from "@/components/v5/story/stage-still";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";
import "./parthenon.css";

const Scene = guarded(dynamic(() => import("./parthenon-scene"), { ssr: false }));

const SOURCE = "https://acropolisrestoration.ysma.gr/wp-content/uploads/2025/05/06_PARTHENWN_EN.pdf";

/** A print of the real thing, beside the model of it. */
function Print({ src, alt, width, height, caption }: { src: string; alt: string; width: number; height: number; caption: string }) {
  return (
    <figure className="pt-print">
      <Image src={src} alt={alt} width={width} height={height} sizes="(max-width: 760px) 240px, 340px" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const STEPS: readonly StoryStep[] = [
  {
    id: "plan",
    label: "The plan",
    title: "Eight columns by seventeen",
    body: (
      <>
        <p>
          The Parthenon was built for Athena, the city&apos;s patron. A row of columns runs all the way around a walled hall
          with two rooms, and the larger one held a gold and ivory statue of her.
        </p>
        <p className="sty-note">
          The model is 1:200. Its history is from the{" "}
          <a href={SOURCE} target="_blank" rel="noopener noreferrer">
            Acropolis Restoration Service
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "build",
    label: "447 BC",
    title: "Nine years to build",
    body: (
      <p>
        Work ran from 447 to 438 BC. Iktinos and Kallikrates were the architects, and the sculptor Phidias was in charge of
        the whole project.
      </p>
    ),
  },
  {
    id: "blast",
    label: "1687",
    title: "The powder store goes up",
    body: (
      <p>
        By 1687 it had also been a church and a mosque. During a war with Venice, the gunpowder kept inside exploded. Parts
        of the hall&apos;s walls and many of the side columns came down.
      </p>
    ),
  },
  {
    id: "repair",
    label: "Repairs",
    title: "230 blocks, back where they belong",
    body: (
      <p>
        An earlier repair had put stones in the wrong places. So the restorers took eight north columns apart, 230 blocks
        weighing 900 tons, and set each one back in its own spot. That part was done in 2010.
      </p>
    ),
  },
  {
    id: "night",
    label: "May 21",
    title: "Lit up over the city",
    body: (
      <>
        <p>My first week in Athens. I saw the Acropolis floodlit from Areopagus, the hill right next to it.</p>
        <Print
          src="/v5/greece/acropolis-night.webp"
          alt="The Acropolis floodlit against a deep blue night sky"
          width={788}
          height={416}
          caption="From Areopagus, May 21"
        />
      </>
    ),
  },
  {
    id: "evening",
    label: "June 18",
    title: "The last evening",
    body: (
      <>
        <p>The day before the flight home, I climbed up and saw it in daylight, with the sun low on the west front.</p>
        <Print
          src="/v5/greece/parthenon-west.webp"
          alt="The west front of the Parthenon, gold in the evening sun"
          width={495}
          height={328}
          caption="The west front, June 18"
        />
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Parthenon story: steps and STEP_COUNT disagree");

export function ParthenonStory({ children }: { children?: ReactNode }) {
  return (
    <div className="pt-story">
      <div className="wrap section-pad">
        {children}
        <StoryStill id="parthenon">
          <ScrollStory id="parthenon-model" label="The Parthenon as a model" steps={STEPS} stage={(clock) => <ModelStage clock={clock} Scene={Scene} labels={LABELS} />} />
        </StoryStill>
      </div>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import Link from "next/link";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { documentsPublished, termsCompleted } from "@/lib/site-facts";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const PortfolioScene = guarded(dynamic(() => import("./portfolio-scene"), { ssr: false }));

/** Copy for each step, from the project's own description; every count is read from site-facts. */
const STEPS: readonly StoryStep[] = [
  {
    id: "link",
    label: "One link",
    title: "The one link on my resume",
    body: <p>This site is built to be the one link on my resume: the place where everything behind it can be opened.</p>,
  },
  {
    id: "documents",
    label: "Every document",
    title: `${documentsPublished} documents, ${termsCompleted} terms`,
    body: (
      <>
        <p>
          Every course report, presentation, model and poster is published as a document you can link to, filed by the term
          it came from.
        </p>
        <p className="sty-note">Their first pages, as published. Each printout is as thick as its page count.</p>
      </>
    ),
  },
  {
    id: "source",
    label: "One source of truth",
    title: "Every count, written once",
    body: (
      <p>
        Counts and facts live in data files, so the home page, the archive and this page can&apos;t disagree. Each term&apos;s
        count and the total of {documentsPublished} are read from the same files when the site builds.
      </p>
    ),
  },
  {
    id: "built",
    label: "The build",
    title: "Server-rendered, light and dark",
    body: (
      <>
        <p>
          Next.js 16 on the App Router, React 19, TypeScript and Tailwind 4, deployed on Vercel and indexed through Google
          Search Console, with a light and a dark theme.
        </p>
        <p>
          <Link href="/coursework">Browse the archive</Link>
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Portfolio story: steps and STEP_COUNT disagree");

export function PortfolioStory() {
  return (
    <ScrollStory
      id="portfolio-model"
      label="This site as a model"
      steps={STEPS}
      stage={(clock) => <ModelStage clock={clock} Scene={PortfolioScene} labels={LABELS} />}
    />
  );
}

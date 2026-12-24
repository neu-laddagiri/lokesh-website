"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { useMemo } from "react";
import { createStoryClock } from "@/components/v5/story/clock";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { CS1200 } from "@/lib/v5/cs1200";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";
import "./cs1200.css";

const Cs1200Scene = guarded(dynamic(() => import("./cs1200-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{v}</span>;

/** "A, B, C, and D", as the copy lists things. */
const list = (items: readonly string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`);

/**
 * Copy for each step, in the course page's own words where it has them (src/lib/v5/cs1200.ts lists every source); the
 * dates and the week count are the syllabus schedule's.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "seminar",
    label: "The seminar",
    title: "Fourteen weeks, all online",
    body: (
      <>
        <p>
          {CS1200.code} is the first-year seminar for students entering Khoury and Northeastern: online and asynchronous,
          from {CS1200.firstDay} to the last day of classes on {CS1200.lastDay}. There was no final exam.
        </p>
        <p>
          The weekly modules covered logistics, involvement and campus resources, academic planning, the Domains Trial,
          experiential education, and registration.
        </p>
        <p className="sty-note">The bottom rod counts the schedule&apos;s {num(CS1200.weeks.length)} weeks, a bead a week.</p>
      </>
    ),
  },
  {
    id: "campus",
    label: "Campus and planning",
    title: "Three campus commitments",
    body: (
      <>
        <p>
          Three campus resource commitments were required: a Mentor TA workshop, a one-on-one meeting with the Mentor TA,
          and the Up2Us Bystander Intervention session.
        </p>
        <p>Other modules covered degree planning with NUpath and the degree audit, co-op basics, and Spring 2026 registration.</p>
      </>
    ),
  },
  {
    id: "droplets",
    label: "Odyssey droplets",
    title: "Seven droplets, at my own pace",
    body: (
      <>
        <p>
          Odyssey droplets are short, self-paced online modules. I completed How to Computer, Internet Basics, Version
          Control, and two droplets each from the Level 1 and Level 2 playlists.
        </p>
        <p className="sty-note">Topics in the course included {list(CS1200.topics)}.</p>
      </>
    ),
  },
  {
    id: "branch",
    label: "Version control",
    title: "A resume file, on a separate branch",
    body: (
      <>
        <p>
          For the Version Control droplet I made a GitHub profile and a public repository named after my username,{" "}
          {CS1200.username}, which GitHub shows as the profile README. In that repository, a resume file went onto a
          separate branch.
        </p>
        <p className="sty-note">The top rod is the repository; the yellow bead is the resume file.</p>
      </>
    ),
  },
  {
    id: "merge",
    label: "The pull request",
    title: "One pull request, merged",
    body: (
      <p>
        I opened one pull request for that branch and merged it, my first on GitHub. The branch, with its resume file,
        joined the line it split from.
      </p>
    ),
  },
  {
    id: "count",
    label: "The count",
    title: "Most of the course was not code",
    body: (
      <>
        <p>
          It was learning what Northeastern and Khoury offer, how my degree and co-op fit together, and how to register
          for the next semester.
        </p>
        <p className="sty-note">
          On the frame: {num(CS1200.weeks.length)} weeks, {num(CS1200.commitments.length)} campus commitments,{" "}
          {num(CS1200.droplets.length)} droplets and {num(CS1200.pullRequests)} pull request.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("CS 1200 story: steps and STEP_COUNT disagree");

/** The words that ride with whatever is moving (the scene writes and places them). */
const MOVER = (
  <div className="mdl-labels" aria-hidden="true">
    <span className="mdl-label" data-kind="count" data-mover />
  </div>
);

const LABEL = `${CS1200.code}, ${CS1200.title}, as a model`;

/** CS 1200 as a bead frame on the desk: the weeks, the campus commitments, the droplets, and one merged pull request. */
export function Cs1200Story() {
  return (
    <ScrollStory
      id="cs1200-model"
      label={LABEL}
      steps={STEPS}
      stage={(clock) => (
        <ModelStage clock={clock} Scene={Cs1200Scene} labels={LABELS}>
          {MOVER}
        </ModelStage>
      )}
    />
  );
}

/** A clock that stands at the story's end. */
function finished() {
  const clock = createStoryClock(STEP_COUNT);
  clock.set(STEP_COUNT, true);
  return clock;
}

/** The finished model, as the story ends, with nothing to scroll: for the course page. */
export function Cs1200Final() {
  const clock = useMemo(() => finished(), []);
  return (
    <div className="cs12-final" role="img" aria-label={`${LABEL}: ${CS1200.weeks.length} weeks, ${CS1200.commitments.length} campus commitments, ${CS1200.droplets.length} droplets and one merged pull request`}>
      <ModelStage clock={clock} Scene={Cs1200Scene} labels={LABELS}>
        {MOVER}
      </ModelStage>
    </div>
  );
}

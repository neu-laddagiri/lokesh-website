"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { TEAM_WORD, VIBE, n } from "@/lib/v5/vibecheck";
import { LABELS } from "./labels";
import { GENRES, PORTS, TESTS } from "./layout";
import { STEP_COUNT } from "./steps";

const VibecheckScene = guarded(dynamic(() => import("./vibecheck-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? n(v) : v}</span>;
const [MOOD, PROFILE, EXPLORER] = VIBE.pages;
const { input, genre, loaded } = VIBE.errors;

// The model's countable parts are the data's: a drawer per genre, a port per endpoint, a pin per test function.
if (GENRES !== VIBE.genres || PORTS.x.length !== VIBE.endpoints || TESTS.n !== VIBE.tests) {
  throw new Error("Vibe Check story: the model's parts and the course page's numbers disagree");
}

/*
 * Copy for each step. Every fact is the course page's (src/lib/courses/ds3500.ts); each one's source is listed in
 * src/lib/v5/vibecheck.ts. It is a team project, so the story says "we" and the team's size, and "I" only for his own
 * role bullets and his own prototypes. Vibe Check is a tool: nothing here is a finding. The two row counts are two
 * facts, never one becoming the other.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: "What does a genre sound like?",
    body: (
      <>
        <p>
          {VIBE.title} is a Spotify genre explorer for music listeners and playlist makers. It answers three questions: what is
          the mood of a genre, how do genres compare in sound, and which audio traits go with more popular songs. The data is a
          Kaggle Spotify Tracks dataset.
        </p>
        <p className="sty-note">
          We built it as a team of {TEAM_WORD} in {VIBE.code}, {VIBE.term}. Its pages stand on the top shelf: the home page,
          then {MOOD}, {PROFILE} and {EXPLORER}.
        </p>
      </>
    ),
  },
  {
    id: "stack",
    label: "The stack",
    title: "Pages ask, the back end answers",
    body: (
      <>
        <p>
          A {VIBE.stack.front} front end calls a {VIBE.stack.back} back end, which checks a cache and then queries{" "}
          {VIBE.stack.db}. The lift here carries each request down the stack and its answer back up.
        </p>
        <p className="sty-note">
          Before any data is loaded, a request comes back with {num(String(loaded.code))}: the database is not loaded.
        </p>
      </>
    ),
  },
  {
    id: "data",
    label: "The data",
    title: `${VIBE.genres} genres, a drawer each`,
    body: (
      <>
        <p>
          I wrote the data load script. It reuses the cleaning functions from my first prototype, and here it fills{" "}
          {VIBE.stack.db} one genre at a time: {num(VIBE.genres)} genres, a drawer each.
        </p>
        <p className="sty-note">
          Two counts from the data: {num(VIBE.rows)} raw Spotify track rows, and {num(VIBE.songs)} unique songs after cleaning.
        </p>
        <p className="sty-note">
          That cleaning code ran through three prototypes I built for the course first: a command-line pipeline, a REST API
          around it, and a {VIBE.stack.db} and cache version.
        </p>
      </>
    ),
  },
  {
    id: "request",
    label: "A request",
    title: "Cache first, then SQLite",
    body: (
      <>
        <p>
          The back end looks in the cache before it queries {VIBE.stack.db}. The first time a genre is asked for, the cache is
          empty, so the lift goes down to the database, and a copy of the answer stays in the cache.
        </p>
        <p>Ask again and the answer comes straight from the cache, with no trip down.</p>
      </>
    ),
  },
  {
    id: "errors",
    label: "Errors",
    title: "Errors say what went wrong",
    body: (
      <>
        <p>
          Errors are explicit: {num(String(input.code))} for bad input, {num(String(genre.code))} for an unknown genre, and{" "}
          {num(String(loaded.code))} when the database is not loaded.
        </p>
        <p className="sty-note">
          Here bad input turns back at the back end, and a genre that is not one of the {VIBE.genres} is looked for and not
          found.
        </p>
      </>
    ),
  },
  {
    id: "mine",
    label: "My part",
    title: `The ${EXPLORER}`,
    body: (
      <>
        <p>
          I built the {EXPLORER}, which shows average popularity across {VIBE.ranges} ranges of one audio trait, with song
          counts.
        </p>
        <p>
          I created the repo and project setup, wrote the data load script and the genres endpoint, and wrote the README and
          the home page.
        </p>
        <p className="sty-note">Each of those has a yellow flag here. The screen shows the explorer&apos;s ten ranges and leaves out the values.</p>
      </>
    ),
  },
  {
    id: "tests",
    label: "Tests",
    title: `${VIBE.tests} test functions`,
    body: (
      <>
        <p>
          The back end has {num(VIBE.endpoints)} API endpoints, and the project has {num(VIBE.tests)} test functions. We worked
          through pull requests, with reviews.
        </p>
        <p className="sty-note">A pin for each test function, a lit port for each endpoint.</p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Vibe Check story: steps and STEP_COUNT disagree");

export function VibecheckStage({ clock }: { clock: StoryClock }) {
  return <ModelStage clock={clock} Scene={VibecheckScene} labels={LABELS} />;
}

/** DS 3500's Vibe Check as a model of its stack: the pages, the back end and its cache, SQLite, and what was his. */
export function VibecheckStory() {
  return <ScrollStory id="vibecheck-model" label="Vibe Check as a model" steps={STEPS} stage={(clock) => <VibecheckStage clock={clock} />} />;
}

/** The same model finished (the story's last step) and still: for the DS 3500 course page. */
export function VibecheckFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="Vibe Check as a model, finished">
      {(clock) => <VibecheckStage clock={clock} />}
    </FinalStage>
  );
}

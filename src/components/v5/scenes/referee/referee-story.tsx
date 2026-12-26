"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { REFEREE_STUDY as R, RAW_GAP, per100, signed } from "@/lib/v5/referee";
import { RefereeStage } from "./referee-stage";
import { STEP_COUNT } from "./steps";
import "./referee.css";

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? v.toLocaleString("en-US") : v}</span>;
const cards = (v: number) => num(Math.abs(v).toFixed(2));

/** Copy for each step. Every figure is the site's or the team report's (see src/lib/v5/referee.ts). */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: R.headline,
    body: (
      <>
        <p>{R.question}</p>
        <p className="sty-note">A three-person DS 3000 team project. My proposal was chosen as the group project.</p>
      </>
    ),
  },
  {
    id: "season",
    label: "The season",
    title: `${R.matches} matches, one season`,
    body: (
      <>
        <p>
          We collected every match of the {R.season} from the API-Football v3 JSON API in {num(R.requests)} requests: one for
          the list of matches, then {num(R.requests - 1)} more, {num(R.perRequest)} matches at a time.
        </p>
        <p className="sty-note">
          Flattened into three tables: matches, team statistics ({num(R.teamRows)} rows, one per team per match) and card events (
          {num(R.cardEvents)}, one per card shown). {num(R.referees)} referees in all.
        </p>
      </>
    ),
  },
  {
    id: "raw",
    label: "The raw gap",
    title: "Away teams got more yellow cards",
    body: (
      <>
        <p>
          Before anything is held equal, away teams averaged {cards(R.away)} yellow cards per match and home teams{" "}
          {cards(R.home)}.
        </p>
        <p className="sty-note">
          Each card in the columns is one yellow card per 100 matches: {num(per100(R.away))} away, {num(per100(R.home))} home.
        </p>
      </>
    ),
  },
  {
    id: "held",
    label: "Held equal",
    title: "At equal fouls, possession, and halftime score",
    body: (
      <>
        <p>
          The models compare home and away teams that committed the same number of fouls, had the same share of the ball,
          and faced the same halftime score. Holding fouls equal shrinks the gap from {cards(RAW_GAP)} to {cards(R.foulsOnly)}{" "}
          cards per match; holding possession and the halftime score too, to {cards(R.estimate)}.
        </p>
        <p className="sty-note">
          Part of the away teams’ extra cards comes from the situations away teams tend to be in: less of the ball and
          more often behind.
        </p>
      </>
    ),
  },
  {
    id: "interval",
    label: "The interval",
    title: `The ${R.level}% interval runs from ${signed(R.lo)} to ${signed(R.hi)}`,
    body: (
      <>
        <p>
          Model 1, a linear regression we coded by hand, puts home teams about {cards(R.estimate)} yellow cards per match
          below away teams. Refit on {num(R.resamples)} resamples of the {R.matches} matches, the middle {R.level}% of its
          estimates runs from {num(signed(R.lo))} to {num(signed(R.hi))}: across zero. On the bar, yellow is below zero.
        </p>
        <p className="sty-note">
          {R.belowZeroPct}% of those estimates fell below zero. Model 2, a Poisson regression in scikit-learn, agrees:{" "}
          {num(`${R.poissonFewerPct}%`)} fewer cards, rate ratio {num(R.rateRatio.toFixed(3))}, {R.level}% interval{" "}
          {num(R.rateLo.toFixed(3))} to {num(R.rateHi.toFixed(3))}, which also includes no difference.
        </p>
      </>
    ),
  },
  {
    id: "answer",
    label: "The answer",
    title: "One season can\u2019t show Premier League referees favor the home team",
    body: <p>{R.result}</p>,
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Referee story: steps and STEP_COUNT disagree");

/** DS 3000's referee study as a model on the desk: the season's cards, the gap, and an interval that crosses zero. */
export function RefereeStory() {
  return (
    <ScrollStory
      id="referee-model"
      label="The referee study as a model"
      steps={STEPS}
      stage={(clock, active) => <RefereeStage clock={clock} active={active} />}
    />
  );
}

/** The model at its last step, standing still: for the course page, which links here for the whole story. */
export function RefereeFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The referee study as a model, finished">
      {(clock, active) => <RefereeStage clock={clock} active={active} />}
    </FinalStage>
  );
}

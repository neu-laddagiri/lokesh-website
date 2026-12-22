"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { SEC_FIT as F } from "@/lib/project-figures";
import { SecStage } from "./sec-stage";
import { STEP_COUNT } from "./steps";
import "./sec.css";

const num = (v: string) => <span className="sty-num">{v}</span>;

/** Copy for each step. Every figure is from the team's report (Tables 1 to 3 and its text). */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: "Does spending buy a better finish?",
    body: (
      <>
        <p>
          Our Business Statistics team of four took every SEC football program-season from 2020 to 2024 and asked whether
          a school&apos;s total athletic department spending predicts where its team finishes in the conference.
        </p>
        <p className="sty-note">Spending from the federal EADA database; standings from the SEC.</p>
      </>
    ),
  },
  {
    id: "places",
    label: "The places",
    title: `${F.n} program-seasons`,
    body: (
      <p>
        Fourteen programs a season, for five seasons. Each season ranks them 1st to 14th, so every place appears five times:
        one pin for each program-season.
      </p>
    ),
  },
  {
    id: "spending",
    label: "The spending",
    title: "From $82.76M to $285.36M",
    body: (
      <>
        <p>
          Each pin moves along its row to what its athletic department spent that year. Most spent between {num("$120M")}{" "}
          and {num("$190M")}; the average was {num("$161.20M")}. The far right is Tennessee in 2024: {num("$285.36M")}, and it
          finished 2nd.
        </p>
        <p className="sty-note">Pins sit where Chart 5 of our report plots them.</p>
      </>
    ),
  },
  {
    id: "flat",
    label: "No relation",
    title: "If money told us nothing",
    body: (
      <p>
        Then the best guess for any program would be the average place, {num("7.5th")}, whatever it spent: a flat line. That
        is the null hypothesis, a slope of zero.
      </p>
    ),
  },
  {
    id: "fit",
    label: "The fit",
    title: "The line tilts toward 1st",
    body: (
      <>
        <p>
          The least-squares line passes through the averages and tilts: {num("ŷ = 12.1647 − 0.0289x")}. A program would need
          about {num("$34.6M")} more to move up one predicted place.
        </p>
        <p>
          The tilt passes the test: t = {num("−2.55")}, p = {num("0.013")}, and the F test agrees, so we reject the null.
        </p>
      </>
    ),
  },
  {
    id: "miss",
    label: "The miss",
    title: "Give or take 3.91 places",
    body: (
      <p>
        On average a program finished {num("3.91")} places from where the line put it. Give or take 3.91 places spans more
        than half of a 14-place table.
      </p>
    ),
  },
  {
    id: "share",
    label: "The share",
    title: `Spending explains ${(F.r2 * 100).toFixed(2)}%`,
    body: (
      <p>
        Each thread is what the line missed for one program-season. Spending accounts for {num("8.74%")} of the variation in
        final standing; the other {num("91.26%")} comes from what the model leaves out, such as recruiting, coaching, player
        development, injuries and schedule.
      </p>
    ),
  },
  {
    id: "verdict",
    label: "The verdict",
    title: "Significant, but weak",
    body: (
      <>
        <p>
          Money helps, but it is one piece of a larger picture. Significant is not the same as important, so I call the
          evidence weak.
        </p>
        <p className="sty-note">
          Limits the report states: the spending is the whole athletic department, not football alone; standings are ranks,
          not a continuous scale; one conference over five seasons. The linear fit is a first pass.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("SEC story: steps and STEP_COUNT disagree");

export function SecStory() {
  return (
    <ScrollStory
      id="sec-model"
      label="The SEC spending study as a pin board"
      steps={STEPS}
      stage={(clock, active) => <SecStage clock={clock} active={active} />}
    />
  );
}

/** The model at its last step, standing still: for the course page, which links here for the whole story. */
export function SecFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The SEC spending study as a pin board, finished">
      {(clock, active) => <SecStage clock={clock} active={active} />}
    </FinalStage>
  );
}

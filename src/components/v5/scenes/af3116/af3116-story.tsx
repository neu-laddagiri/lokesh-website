"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { useId } from "react";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { AF3116 as A, BREAK_EVEN, CM, EX, FLEXED, PROFIT_AT_SOLD, fmt } from "@/lib/v5/af3116";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";
import "./af3116.css";

const Af3116Scene = guarded(dynamic(() => import("./af3116-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? fmt(v) : v}</span>;
const topics = A.topics.map((t) => t.copy);

/**
 * Copy for each step. The course facts are from src/lib/v5/af3116.ts (the course page, the archive, the Greece page and
 * the syllabus); every figure on the balance is a textbook-style example worked for a topic the course lists, never
 * coursework, and the arithmetic lives in that file.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "course",
    label: "The course",
    title: "Six topics, one balance",
    body: (
      <>
        <p>
          {A.code}, {A.title}, taken as {A.takenAs} at {A.school}, on campus in {A.campus}, in {A.term}. It covered how
          managers use accounting information to make operational and strategic decisions: cost analysis, budgeting,
          profitability and performance.
        </p>
        <p>
          The syllabus has six topics: {topics.slice(0, -1).join("; ")}; and {topics[topics.length - 1]}. Two exams
          covered them, one of an hour and a final of two.
        </p>
        <p className="sty-note">
          The card on the balance lists the six. Each step weighs one idea with a textbook-style example; none of the
          figures are coursework.
        </p>
      </>
    ),
  },
  {
    id: "contribution",
    label: "Contribution margin",
    title: "What a sale leaves over",
    body: (
      <>
        <p className="af-ex">
          Example: a product sells for {EX.price} and costs {EX.variable} a unit to make. The business also has{" "}
          {num(EX.fixed)} of fixed costs, the same however much it sells: the dark block on the left pan.
        </p>
        <p>
          A sale brings in five coins of {EX.coin}. Three pay for the unit&apos;s variable costs and go to the tray. The
          other two, its contribution margin, go onto the right pan, toward the fixed costs.
        </p>
        <p className="af-formula">
          Contribution margin = {EX.price} − {EX.variable} = {num(CM)} a unit
        </p>
      </>
    ),
  },
  {
    id: "break-even",
    label: "Break-even",
    title: "Sixty units to balance",
    body: (
      <>
        <p>
          Each unit sold puts another {CM} on the right pan. At {num(BREAK_EVEN)} units the contribution reaches{" "}
          {num(EX.fixed)}, the pans balance and the needle points to zero: the break-even point.
        </p>
        <p className="af-formula">
          Break-even = {fmt(EX.fixed)} ÷ {CM} = {num(BREAK_EVEN)} units
        </p>
        <p className="sty-note">
          The tray grows with every unit, as variable costs do; the fixed costs never change. Break-even and
          contribution margin analysis ran through the course&apos;s case exercises.
        </p>
      </>
    ),
  },
  {
    id: "profit",
    label: "Profit",
    title: `Past break-even, ${CM} a unit`,
    body: (
      <>
        <p>
          Sell {EX.sold} and each of the {EX.sold - BREAK_EVEN} units past break-even adds {CM} of profit:{" "}
          {num(PROFIT_AT_SOLD)}. Those {EX.sold - BREAK_EVEN} units are the margin of safety, how far sales could fall
          before the business makes a loss.
        </p>
        <p className="af-formula">
          Profit = {EX.sold} × {CM} − {fmt(EX.fixed)} = {num(PROFIT_AT_SOLD)}
        </p>
      </>
    ),
  },
  {
    id: "relevant",
    label: "Relevant costs",
    title: "A cost on both pans can't tip them",
    body: (
      <>
        <p className="af-ex">
          Example: make {EX.planned} units for {num(EX.make)} or buy them in for {num(EX.buy)}. Either way, the factory
          still pays {num(EX.overhead)} of fixed overhead.
        </p>
        <p>
          Load the overhead onto the make pan alone and buying looks {num(EX.make + EX.overhead - EX.buy)} cheaper. It
          belongs on both pans, and then making is {num(EX.buy - EX.make)} cheaper. Lift it off both and the needle
          stays where it is: only the costs that differ between the choices are relevant.
        </p>
        <p className="sty-note">The syllabus calls this incremental analysis.</p>
      </>
    ),
  },
  {
    id: "budget",
    label: "Budgetary control",
    title: "Flex the budget, then compare",
    body: (
      <>
        <p className="af-ex">
          Example: the budget planned {EX.planned} units at {EX.variable} each, {num(EX.budget)}. The business made{" "}
          {EX.sold} and spent {num(EX.actual)}.
        </p>
        <p>
          Against that plan, spending looks {num(EX.budget - EX.actual)} under. But the plan was for {EX.planned} units.
          Flexed to the {EX.sold} actually made, the budget allows {num(FLEXED)}, and the same spending is{" "}
          {num(EX.actual - FLEXED)} over: an unfavorable variance.
        </p>
        <p className="sty-note">
          The syllabus pairs budgetary control with responsibility accounting, which gives each variance to the manager
          who controls it.
        </p>
      </>
    ),
  },
  {
    id: "carried",
    label: "Carried forward",
    title: "What I carried forward",
    body: (
      <>
        <ol className="af-carried">
          {A.carried.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <p className="sty-note">
          The balance still works: drag the yellow slider along the rail, or select the balance and use the arrow keys,
          to sell more or fewer units.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("AF 3116 story: steps and STEP_COUNT disagree");

const LABEL = `${A.code}, ${A.title}, as a balance`;

/** The stage: the balance, the words on it, and a way in for the keyboard and for screen readers. */
function Stage({ clock }: { clock: StoryClock }) {
  const how = useId();
  return (
    <ModelStage clock={clock} Scene={Af3116Scene} labels={LABELS}>
      <div
        className="af-keys"
        data-af-keys=""
        tabIndex={0}
        role="slider"
        aria-label="Units sold"
        aria-valuemin={0}
        aria-valuemax={EX.maxUnits}
        aria-valuenow={EX.sold}
        aria-valuetext={`${EX.sold} units sold. Profit: ${fmt(PROFIT_AT_SOLD)}.`}
        aria-describedby={how}
      />
      <p id={how} className="sr-only">
        A balance: fixed costs of {fmt(EX.fixed)} on the left pan, {CM} of contribution a unit on the right. In the last
        step, the arrow keys sell one unit more or fewer, Page Up and Page Down ten, Home and End none or{" "}
        {EX.maxUnits}. Each change is read out with the profit or loss.
      </p>
      <p className="af-hint" data-af-hint="" aria-hidden="true">
        Drag the slider
      </p>
      <p className="sr-only" aria-live="polite" data-af-live="" />
    </ModelStage>
  );
}

export function Af3116Story() {
  return <ScrollStory id="af3116-model" label={LABEL} steps={STEPS} stage={(clock) => <Stage clock={clock} />} />;
}

/** The balance as the story leaves it, for the course page's finished model. Its slider still works. */
export function Af3116Final() {
  return (
    <FinalStage steps={STEP_COUNT} label={`${LABEL}, finished`}>
      {(clock) => <Stage clock={clock} />}
    </FinalStage>
  );
}

"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { useId, useState } from "react";
import { createStoryClock, type StoryClock } from "@/components/v5/story/clock";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { CS1800 as C, EXAMPLES } from "@/lib/v5/cs1800";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";
import "./cs1800.css";

const Cs1800Scene = guarded(dynamic(() => import("./cs1800-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{String(v)}</span>;
const { a, b, both } = EXAMPLES.sets;
const topics = C.topics.map((t, i) => (i === 0 ? t.name : t.name.toLowerCase()));

/**
 * Copy for each step. The course facts are from src/lib/v5/cs1800.ts (the course page and its syllabus); every
 * example on the board is a textbook-style illustration of a topic the course lists, never coursework.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "course",
    label: "The course",
    title: "Nine topics, one board",
    body: (
      <>
        <p>
          {C.code}, {C.title}, {C.term}: handwritten problem sets and paper quizzes, {num(C.homeworks)} homeworks and{" "}
          {num(C.quizzes)} in-lecture quizzes.
        </p>
        <p>
          Its nine topics, in the syllabus&apos;s order: {topics.slice(0, -1).join(", ")} and {topics[topics.length - 1]}.
          Each is a peg here, and a band joins each one to the next.
        </p>
        <p className="sty-note">Each part of the board works one topic with a textbook-style example, not coursework.</p>
      </>
    ),
  },
  {
    id: "logic",
    label: "Logic",
    title: "Why a proof by contraposition works",
    body: (
      <>
        <p>
          A truth table lists every case. Fill one in for p → q, then for its contrapositive, ¬q → ¬p: the two columns
          agree in every row, so the statements are logically equivalent.
        </p>
        <p>That is why proving ¬q → ¬p proves p → q, one of the ways to write a proof the course taught.</p>
        <p className="sty-note">Next in the syllabus: predicate logic, then number bases, gates and circuits.</p>
      </>
    ),
  },
  {
    id: "sets",
    label: "Sets and counting",
    title: `${a} and ${b} make ${a + b - both}`,
    body: (
      <>
        <p>
          Ring A holds {num(a)} beads and ring B holds {num(b)}, but there are {num(a + b - both)} beads, not{" "}
          {num(a + b)}. The {num(both)} in both rings were counted twice, so the count takes them away once:
        </p>
        <p className="c18-formula">
          |A ∪ B| = |A| + |B| − |A ∩ B| = {a} + {b} − {both}
        </p>
        <p className="sty-note">
          Counting went on to the product and sum rules, permutations and combinations, stars and bars and the pigeonhole
          principle; then probability, with Bayes&apos; rule and expected value.
        </p>
      </>
    ),
  },
  {
    id: "induction",
    label: "Induction",
    title: "If one falls, the next one falls",
    body: (
      <>
        <p>
          Induction proves a claim for every n in two steps. The base case: it holds for the first. The inductive step:
          whenever it holds for k, it holds for k + 1.
        </p>
        <p>Tip the first of the {num(EXAMPLES.dominoes)} dominoes, and each one knocks over the next, all the way down the line.</p>
        <p className="sty-note">Then sequences and summations.</p>
      </>
    ),
  },
  {
    id: "graph",
    label: "Graphs",
    title: "Does it hold together?",
    body: (
      <>
        <p>
          Pegs are vertices and bands are edges. A yellow cap is a peg you can reach from peg 1 along the bands, found the
          way a breadth-first search finds it: one band further at a time.
        </p>
        <p>
          Move the band from 5 to 6 over to peg 2, and pegs 6 to 9 fall out of reach while 2, 3, 4 and 5 close a loop.
          Move it back and the graph holds together again.
        </p>
        <p className="sty-note">
          Your turn: drag a band&apos;s end to another peg, or drag from a cap to add one. With nine pegs and eight bands,
          the board holds together exactly when it has no loop.
        </p>
      </>
    ),
  },
  {
    id: "growth",
    label: "Growth",
    title: "How fast the work grows",
    body: (
      <>
        <p>
          Asymptotic analysis compares algorithms by how their running time grows with the size of the input, n. At n ={" "}
          {num(EXAMPLES.nMax)}, log₂ n is about {num(3)}, n log₂ n about {num(33)} and n² is {num(100)}, while 2ⁿ is
          already {num("1,024")}: it left the top of the board before n reached {num(7)}.
        </p>
        <p className="sty-note">Big-O keeps how a cost grows and drops the constants.</p>
      </>
    ),
  },
  {
    id: "board",
    label: "Proofs before code",
    title: C.reflection.heading,
    body: (
      <>
        <p>
          Discrete Structures pushed me to slow down, define terms precisely, and prove claims instead of relying on
          intuition alone.
        </p>
        <p className="sty-note">The board is still live: rewire its bands, or select it and type two peg numbers.</p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("CS 1800 story: steps and STEP_COUNT disagree");

/** The stage: the board, the words on it, and a way in for the keyboard and for screen readers. */
function Stage({ clock }: { clock: StoryClock }) {
  const how = useId();
  return (
    <ModelStage clock={clock} Scene={Cs1800Scene} labels={LABELS}>
      <div className="c18-keys" data-c18-keys="" tabIndex={0} role="group" aria-label="The nine topic pegs" aria-describedby={how} />
      <p id={how} className="sr-only">
        Pegs 1 to 9 are the course&apos;s topics in order, joined by bands. From the graph step on, type two peg numbers
        to add a band between them, or to take that band off. Each change is read out with whether the graph holds
        together.
      </p>
      <p className="c18-hint" data-c18-hint="" aria-hidden="true">
        Drag a band to another peg
      </p>
      <p className="sr-only" aria-live="polite" data-c18-live="" />
    </ModelStage>
  );
}

export function Cs1800Story() {
  return <ScrollStory id="cs1800-model" label="CS 1800 as a pegboard" steps={STEPS} stage={(clock) => <Stage clock={clock} />} />;
}

/** A clock at the story's end: the finished board, with no scrolling. */
function finishedClock() {
  const clock = createStoryClock(STEP_COUNT);
  clock.set(STEP_COUNT, true);
  return clock;
}

/** The board as the story leaves it, for the course page's finished model. Its bands still rewire. */
export function Cs1800Final() {
  const [clock] = useState(finishedClock);
  return (
    <div className="c18-final">
      <Stage clock={clock} />
    </div>
  );
}

"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import {
  DEAL_MORE,
  MAX_DEALS,
  MC_BREAK_EVEN,
  MC_EXACT,
  MC_SPOT,
  MOVE,
  callsFrom,
  count,
  pct,
  reading,
} from "@/lib/v5/cardedge";
import { CardedgeStage } from "./cardedge-stage";
import { createDealStore, type DealStore } from "./deal-store";
import { FIRST, STEP_COUNT } from "./steps";
import "./cardedge.css";

const num = (text: string) => <span className="sty-num">{text}</span>;

/**
 * Copy for each step. The spot's numbers are from src/lib/project-figures.ts and the cards from the app's own screens
 * (see src/lib/v5/cardedge.ts); every number about the run is computed from the seeded run itself.
 */
function makeSteps(store: DealStore): readonly StoryStep[] {
  const first = reading(FIRST);
  const end = reading(MC_SPOT.deals);
  const from = callsFrom(MC_SPOT.deals);
  const be = pct(MC_BREAK_EVEN);
  const be0 = `${Math.round(MC_BREAK_EVEN * 100)}%`;
  return [
    {
      id: "spot",
      label: "The spot",
      title: "A flush draw after the flop",
      body: (
        <>
          <p>
            You hold the 5 and 4 of hearts. The flop brings the king and 7 of hearts and the 2 of clubs: four hearts, so one
            more heart makes a flush.
          </p>
          <p className="sty-note">A demo of CardEdge&apos;s method on a textbook spot: not CardEdge data, and not its code.</p>
        </>
      ),
    },
    {
      id: "outs",
      label: "Outs",
      title: `${MC_SPOT.outs} outs among ${MC_SPOT.unseen} unseen cards`,
      body: (
        <p>
          You can see 5 cards, so {num(String(MC_SPOT.unseen))} are unseen. {MC_SPOT.outs} of them are hearts: the
          outs. Two cards are still to come, the turn and the river, and either one can be a heart.
        </p>
      ),
    },
    {
      id: "price",
      label: "The price",
      title: `$${MC_SPOT.call} to call into a $${MC_SPOT.win} pot`,
      body: (
        <p>
          Calling ${MC_SPOT.call} to win ${MC_SPOT.win} breaks even at {num(`${MC_SPOT.call} / (${MC_SPOT.call} + ${MC_SPOT.win}) = ${be0}`)}
          : the flush has to come at least one time in four.
        </p>
      ),
    },
    {
      id: "exact",
      label: "Exact",
      title: `The exact answer: about ${pct(MC_EXACT)}`,
      body: (
        <>
          <p>
            Both cards miss with probability {num("38/47 × 37/46")}, so the flush comes {num("1 − (38/47)(37/46)")} of the time:
            about {num(pct(MC_EXACT))}. That is above the {be0} break-even.
          </p>
          <p>
            CardEdge&apos;s method is to simulate: deal the last two cards again and again, and report the estimate with a 95%
            interval.
          </p>
        </>
      ),
    },
    {
      id: "deal",
      label: "Deal",
      title: `The first ${FIRST} deals`,
      body: (
        <>
          <p>
            Each deal draws the turn and the river from the {MC_SPOT.unseen} unseen cards. After {FIRST} deals this run has made
            the flush {num(String(first.hits))} times: {num(pct(first.p))}, with a 95% interval from {num(pct(first.lo))} to{" "}
            {num(pct(first.hi))}.
          </p>
          <p>
            {first.verdict === "wait"
              ? `The interval still includes the ${be0} break-even, so the method says keep dealing.`
              : `${MOVE[first.verdict]}.`}
          </p>
        </>
      ),
    },
    {
      id: "converge",
      label: `${count(MC_SPOT.deals)} deals`,
      title: "The interval narrows",
      body: (
        <p>
          From deal {num(count(from))} on, the whole interval stays above {be0}. After {count(MC_SPOT.deals)} deals the estimate is{" "}
          {num(pct(end.p))}, with a 95% interval from {num(pct(end.lo))} to {num(pct(end.hi))}: narrow, around the exact{" "}
          {num(pct(MC_EXACT))}, while break-even stays at {be0}.
        </p>
      ),
    },
    {
      id: "call",
      label: "The move",
      title: MOVE[end.verdict],
      body: (
        <>
          <p>
            {end.verdict === "call" ? `The whole interval sits above the ${be} break-even, so the method says call.` : `${MOVE[end.verdict]}.`}{" "}
            {end.lo <= MC_EXACT && MC_EXACT <= end.hi
              ? `The exact answer, ${pct(MC_EXACT)}, is inside the interval; a 95% interval misses it about one run in 20.`
              : `This run's interval missed the exact answer, ${pct(MC_EXACT)}, which a 95% interval does about one run in 20.`}
          </p>
          <DealMore store={store} />
          <p className="sty-note">The run uses a fixed seed, so it deals the same cards on every visit.</p>
        </>
      ),
    },
  ];
}

/** Deal on past the story's 2,000: each press adds 1,000 deals to the same run. */
function DealMore({ store }: { store: DealStore }) {
  const snap = useSyncExternalStore(store.subscribe, store.read, store.read);
  const total = MC_SPOT.deals + snap.extra;
  const r = reading(total);
  const full = total >= MAX_DEALS;
  const status = snap.extra
    ? `${count(total)} deals: estimate ${pct(r.p)}, 95% interval ${pct(r.lo)} to ${pct(r.hi)}. ${MOVE[r.verdict]}.${full ? " That is as many as this demo deals." : ""}`
    : "";
  return (
    <div className="ce-more">
      <button type="button" className="ce-more__btn" onClick={() => store.add()} disabled={full}>
        Deal {count(DEAL_MORE)} more
      </button>
      <p className="ce-more__status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function CardedgeStory() {
  const [store] = useState(createDealStore);
  const steps = useMemo(() => makeSteps(store), [store]);
  if (steps.length !== STEP_COUNT) throw new Error("CardEdge story: steps and STEP_COUNT disagree");
  return (
    <ScrollStory
      id="cardedge-model"
      label="The CardEdge method on a card table"
      steps={steps}
      stage={(clock) => <CardedgeStage clock={clock} store={store} />}
    />
  );
}

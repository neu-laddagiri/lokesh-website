"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { TABLES, TSHIRT, money, price } from "@/lib/v5/tshirt";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const TshirtScene = guarded(dynamic(() => import("./tshirt-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? v.toLocaleString("en-US") : v}</span>;

/*
 * Copy for each step. Every figure is the course page's (src/lib/courses/math1231.ts) or the team's deck's; each one's
 * source is listed in src/lib/v5/tshirt.ts. "We" is the team: the site does not say who did what inside it. Every
 * demand and dollar figure is the model's, at a price: none is a sale.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "shirt",
    label: "The shirt",
    title: "What should a T-shirt cost?",
    body: (
      <>
        <p>
          In {TSHIRT.code}, {TSHIRT.term}, our {TSHIRT.team === 5 ? "five" : TSHIRT.team}-person team designed and evaluated a
          Northeastern Hockey T-shirt sales campaign using market research, demand modeling, revenue analysis, cost analysis,
          and calculus-based optimization.
        </p>
        <p className="sty-note">
          The board behind the shirt is our pricing model. Every price on it comes from a model of a {TSHIRT.poll}-person poll,
          not from sales.
        </p>
      </>
    ),
  },
  {
    id: "poll",
    label: "The poll",
    title: `${TSHIRT.poll} answers to one question`,
    body: (
      <>
        <p>
          We asked {num(TSHIRT.poll)} people: &ldquo;{TSHIRT.question}&rdquo; Each strip on the board is one answer, cut to that
          price at a dollar a centimetre.
        </p>
        <p className="sty-note">
          Every answer was a multiple of $5, from $0 to $40. The average was {num(money(TSHIRT.averageAnswer))}.
        </p>
      </>
    ),
  },
  {
    id: "demand",
    label: "Demand",
    title: "The stack’s outline is demand",
    body: (
      <>
        <p>
          At any price, the stack is as tall as the number of people who would pay at least that much. Scaled up to the market
          we could reach, we fitted a curve to that staircase: demand in shirts at a price of x dollars.
        </p>
        <p className="sty-note">
          D(x) = {num("0.0493x³ − 3.3255x² + 33.2991x + 847.8605")}
        </p>
      </>
    ),
  },
  {
    id: "revenue",
    label: "Revenue",
    title: `Revenue peaks at ${price(TABLES.revenue.price)}`,
    body: (
      <>
        <p>
          Revenue is price times demand: the yellow rectangle under the curve. Raise the price and it gets wider but shorter.
          Its area is largest at {num(price(TABLES.revenue.price))}, where the model has demand for {num(TABLES.revenue.demand)}{" "}
          shirts and revenue of {num(money(TABLES.revenue.revenue))}.
        </p>
        <p className="sty-note">Above it, a wire plots each rectangle’s area: revenue at every price.</p>
      </>
    ),
  },
  {
    id: "profit",
    label: "Profit",
    title: `Profit peaks at ${price(TABLES.profit.price)}`,
    body: (
      <>
        <p>
          Subtract our cost function from revenue and the best price moves up. Profit peaks at{" "}
          {num(price(TABLES.profit.price))}: {num(money(TABLES.profit.profit))} on demand for {num(TABLES.profit.demand)} shirts.
        </p>
        <p className="sty-note">
          The revenue-maximizing price ({price(TSHIRT.revenuePrice)}) and the profit-maximizing price (
          {price(TSHIRT.profitPrice)}) diverged: maximizing sales volume is not the same as maximizing bottom-line returns.
        </p>
      </>
    ),
  },
  {
    id: "price",
    label: "The price",
    title: TSHIRT.actionTitle,
    body: (
      <>
        {/* The course page's result (math1231.ts), in the story's own words. */}
        <p>
          With demand, revenue, cost, and profit functions derived from the survey data, the profit-maximizing price came out
          at {num(price(TSHIRT.profitPrice))} and the revenue-maximizing price at {num(price(TSHIRT.revenuePrice))}. Balancing
          profitability against consumer pricing considerations, we recommended a final selling price of{" "}
          {num(price(TSHIRT.finalPrice))}.
        </p>
        <p className="sty-note">
          At {price(TABLES.final.price)}, the model projects demand for {num(TABLES.final.demand)} shirts and{" "}
          {num(money(TABLES.final.profit))} in profit.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("T-shirt story: steps and STEP_COUNT disagree");

export function TshirtStage({ clock }: { clock: StoryClock }) {
  return <ModelStage clock={clock} Scene={TshirtScene} labels={LABELS} />;
}

/** MATH 1231's T-shirt campaign as a price board on the desk: fifty answers, demand, revenue, profit, and $20. */
export function TshirtStory() {
  return (
    <ScrollStory
      id="tshirt-model"
      label="The T-shirt pricing as a model"
      steps={STEPS}
      stage={(clock) => <TshirtStage clock={clock} />}
    />
  );
}

/** The same model finished (the story's last step) and still: for the MATH 1231 course page. */
export function TshirtFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The T-shirt pricing as a model, finished">
      {(clock) => <TshirtStage clock={clock} />}
    </FinalStage>
  );
}

"use client";

import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { FINA2201 as F } from "@/lib/v5/fina2201";
import layout from "./calculator.json";
import { FinaStage } from "./fina-stage";
import { SEQUENCES, STEP, STEP_COUNT } from "./steps";
import "./fina.css";

const COLOR = new Map(layout.keys.map((k) => [k.id, k.color] as const));

/** A step's key sequence as chips shaped like the calculator's keys; the scene lights each one as it is pressed. */
function Keys({ step }: { step: number }) {
  return (
    <p className="fn-keys">
      <span className="sr-only">Keys: </span>
      {SEQUENCES[step].map((c, i) => (
        <kbd
          key={i}
          className="fn-key"
          data-kind={c.kind}
          data-color={c.kind === "num" ? "grey" : c.kind === "second" ? "second" : COLOR.get(c.keys[0])}
          data-step={step}
          data-chip={i}
        >
          {c.text}
        </kbd>
      ))}
    </p>
  );
}

/** A number as the copy writes it: a true minus sign. */
const Num = ({ children }: { children: string }) => <span className="sty-num">{children.replace("-", "\u2212")}</span>;

/**
 * Copy for each step. The course facts are from src/lib/v5/fina2201.ts (the course page and its syllabus); every
 * figure is a textbook-style example worked on the calculator, and the results are the calculator's own (steps.ts
 * checks them).
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "instrument",
    label: "The instrument",
    title: `${F.code} on a ${F.instrument}`,
    body: (
      <>
        <p>
          {F.title}, {F.term}, worked on a {F.instrument} financial calculator. The syllabus recommends it, and the
          lectures go over its key sequences.
        </p>
        <p className="sty-note">
          Each step presses the keys for one concept the course lists. The numbers are textbook-style examples, not
          coursework results.
        </p>
      </>
    ),
  },
  {
    id: "tvm",
    label: "Time value of money",
    title: "Key in four, compute the fifth",
    body: (
      <>
        <p>
          Five keys hold one problem: the number of periods (N), the interest rate per year (I/Y), the present value
          (PV), a payment each period (PMT) and the future value (FV).
        </p>
        <p className="fn-ex">Example: what is 1,000 in ten years worth today, at 6% a year?</p>
        <Keys step={STEP.tvm} />
        <p>
          PV = <Num>-558.39</Num>. The minus is the calculator&apos;s sign convention: money paid out today for 1,000
          later.
        </p>
      </>
    ),
  },
  {
    id: "dcf",
    label: "Discounted cash flow",
    title: "Uneven cash flows, one at a time",
    body: (
      <>
        <p>
          When the amount changes from year to year, the cash flow worksheet takes each one (C01, C02, C03), and NPV
          discounts each back to today at a rate, I.
        </p>
        <p className="fn-ex">Example: 300, 400 and 500 over the next three years, at 8%.</p>
        <Keys step={STEP.dcf} />
        <p>
          NPV = <Num>1,017.63</Num>: what the three are worth today.
        </p>
      </>
    ),
  },
  {
    id: "bond",
    label: "Bond valuation",
    title: "Coupons and a face value, discounted",
    body: (
      <>
        <p>
          A bond&apos;s price is its coupons and its face value, discounted at the market&apos;s yield. N = 10 and FV =
          1,000 are still in the TVM keys from the first example.
        </p>
        <p className="fn-ex">Example: a 40 coupon each year on 1,000 of face value, with yields at 5%.</p>
        <Keys step={STEP.bond} />
        <p>
          PV = <Num>-922.78</Num>: below 1,000, a discount, because the 5% yield is above the 4% coupon rate.
        </p>
      </>
    ),
  },
  {
    id: "stock",
    label: "Stock valuation",
    title: "A dividend that grows forever",
    body: (
      <>
        <p>
          When a dividend grows at a constant rate forever, the price today is next year&apos;s dividend divided by the
          required return minus the growth rate.
        </p>
        <p className="fn-ex">Example: a 2.10 dividend next year, growing 4% a year, at a 9% required return.</p>
        <Keys step={STEP.stock} />
        <p>
          <Num>42.00</Num> a share. The brackets make the calculator subtract before it divides.
        </p>
      </>
    ),
  },
  {
    id: "budget",
    label: "Capital budgeting",
    title: "NPV and IRR agree: accept",
    body: (
      <>
        <p>
          Put a cost of 1,000 today in front of the same three cash flows. The worksheet still holds them, so only CFo
          changes.
        </p>
        <p className="fn-ex">Example: the cost as an outflow, then NPV at 8% and IRR.</p>
        <Keys step={STEP.budget} />
        <p>
          NPV = <Num>17.63</Num>, above zero, and IRR = <Num>8.90</Num>%, above the 8% rate: both say accept.
        </p>
      </>
    ),
  },
  {
    id: "capm",
    label: "CAPM",
    title: "A required return for the risk",
    body: (
      <>
        <p>
          CAPM sets a stock&apos;s required return from its risk: the risk-free rate plus beta times the market&apos;s
          premium over that rate.
        </p>
        <p className="fn-ex">Example: a 3% risk-free rate, an 8% market return and a beta of 1.2.</p>
        <Keys step={STEP.capm} />
        <p>
          <Num>9.00</Num>%, a cost of equity. The syllabus lists CAPM among the ways to calculate the cost of capital.
        </p>
      </>
    ),
  },
  {
    id: "concepts",
    label: "The concepts",
    title: F.conceptsTitle,
    body: (
      <>
        <ol className="fn-concepts">
          {F.concepts.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <p className="sty-note">The calculator still works: press its keys, or click it and type.</p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("FINA story: steps and STEP_COUNT disagree");

export function FinaStory() {
  return (
    <ScrollStory
      id="fina-model"
      label={`${F.code} on a ${F.instrument}`}
      steps={STEPS}
      stage={(clock, active) => <FinaStage clock={clock} active={active} />}
    />
  );
}

"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { BANKING as B, PER_SLIP, SLIPS_PER_DRAWER, fmt } from "@/lib/v5/banking";
import { BankingStage } from "./banking-stage";
import { STEP_COUNT } from "./steps";
import "./banking.css";

const n = (v: number) => <span className="sty-num">{fmt(v)}</span>;
const pct = (v: number) => <span className="sty-num">{v.toFixed(1)}%</span>;
const low = B.bankList.reduce((a, b) => (b.checking < a.checking ? b : a));
const high = B.bankList.reduce((a, b) => (b.checking > a.checking ? b : a));

/**
 * Copy for each step. Every figure and name is from src/lib/v5/banking.ts (the site's data and the team's report);
 * the enforcement wording and the "no causal claims" line are the site's own, kept exactly.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: B.question,
    body: (
      <>
        <p>
          Using {n(B.total)} CFPB consumer complaints collected through the CFPB API, our team compared complaint patterns across
          seven large banks and read them alongside public enforcement actions. The window is short, so the report makes no
          causal claims.
        </p>
        <p className="sty-note">The study as an archive: one drawer for each bank, in the order the report lists them.</p>
      </>
    ),
  },
  {
    id: "pull",
    label: "The pull",
    title: `${fmt(B.perBank)} complaints from each bank`,
    body: (
      <>
        <p>
          The CFPB API needs each bank&apos;s exact company name, so the team mapped those to the plain names on these labels.
          Then they pulled the complaints page by page, one bank at a time. They run from {B.from} to {B.to}.
        </p>
        <p className="sty-note">
          One slip stands for five complaints, so every drawer holds {n(SLIPS_PER_DRAWER)}. The pull stopped at{" "}
          {n(B.perBank)} per bank, so the drawers are equal by design: their size says nothing about the banks.
        </p>
      </>
    ),
  },
  {
    id: "checking",
    label: "Checking or savings",
    title: "Checking or savings, bank by bank",
    body: (
      <>
        <p>
          Sort each drawer and its checking or savings complaints come to the front. Their share of the bank&apos;s own
          complaints runs from {pct(low.checking)} at {low.name} to {pct(high.checking)} at {high.name}.
        </p>
        <p className="sty-note">
          The report gives how many, not which, so the slips that move start out scattered at random.
        </p>
      </>
    ),
  },
  {
    id: "wells",
    label: "Wells Fargo",
    title: `Wells Fargo: ${high.checking.toFixed(1)}%`,
    body: (
      <>
        <p>
          Wells Fargo had the highest share, {pct(high.checking)}, eight years after its 2016 scandal over unauthorized checking
          and savings accounts.
        </p>
        <p>
          The report calls that notable but makes no causal claim: the window is about four months and counts are not
          normalized by bank size.
        </p>
      </>
    ),
  },
  {
    id: "td",
    label: "TD Bank",
    title: "TD Bank, before its penalty",
    body: (
      <>
        <p>
          The complaints end on {B.to}. TD Bank&apos;s {B.td.penalty} penalty followed on {B.td.date}, so its drawer is a
          baseline before the penalty, for a later before-and-after study.
        </p>
        <p>
          Its complaints were led by credit reporting ({pct(B.td.reports)}), credit cards ({pct(B.td.card)}) and checking
          accounts ({pct(B.td.checking)}).
        </p>
      </>
    ),
  },
  {
    id: "products",
    label: "Three products",
    title: B.title,
    body: (
      <>
        <p>
          The team merged the seven pulls into one table of {n(B.total)} records, about {B.fields} fields each. Take the labels
          off and sort it by product: checking or savings ({n(B.products.checking.count)}), credit cards (
          {n(B.products.card.count)}) and credit reporting ({n(B.products.reports.count)}) fill five drawers and most of a sixth.
        </p>
        <p>
          The report found the same pattern at all seven banks, which suggests an industry-wide concentration rather than one
          bank&apos;s problem.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Banking story: steps and STEP_COUNT disagree");
// "Five drawers and most of a sixth": the top three products' slips, in drawers of 1,000.
const topDrawers = (B.products.checking.count + B.products.card.count + B.products.reports.count) / PER_SLIP / SLIPS_PER_DRAWER;
if (Math.floor(topDrawers) !== 5 || topDrawers % 1 < 0.5) throw new Error("Banking story: the products copy no longer fits the data");

export function BankingStory() {
  return (
    <ScrollStory
      id="banking-model"
      label="The complaints study as an archive"
      steps={STEPS}
      stage={(clock, active) => <BankingStage clock={clock} active={active} />}
    />
  );
}

/** The model at its last step, standing still: for the course page, which links here for the whole story. */
export function BankingFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The complaints study as an archive, finished">
      {(clock, active) => <BankingStage clock={clock} active={active} />}
    </FinalStage>
  );
}

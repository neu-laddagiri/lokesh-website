"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { RATES } from "@/lib/v5/rates";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const RatesScene = guarded(dynamic(() => import("./rates-scene"), { ssr: false }));
const RatesFinalScene = guarded(dynamic(() => import("./rates-scene").then((m) => m.RatesFinalScene), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? v.toLocaleString("en-US") : v}</span>;
const of = (p: { count: number; of: number }) => num(`${p.count} of ${p.of}`);

/*
 * Copy for each step, in the course page's own words where it has them (src/lib/courses/cs3200.ts); each fact's
 * source is listed in src/lib/v5/rates.ts. "We" is the six-person team; "I" is only what the role list gives Lokesh.
 * The funds stay unnamed, and nothing here says why a fund did what it did.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: RATES.headline,
    body: (
      <>
        <p>
          {`In ${RATES.code} our six-person team asked whether hedge funds and pension funds cut rate-sensitive stocks before the Fed's ${RATES.hike} rate hike.`}
        </p>
        <p className="sty-note">
          We tracked {RATES.funds} funds, {RATES.hedge} of each kind, from Q4 2025 to Q3 2026. On the board each fund has a
          lane, and the red fin stands at the hike.
        </p>
      </>
    ),
  },
  {
    id: "data",
    label: "The database",
    title: `${RATES.filings} filings, ${RATES.positions.toLocaleString("en-US")} positions`,
    body: (
      <>
        <p>
          The data came from SEC 13F filings, OpenFIGI, Yahoo Finance, FRED Treasury yields, and Federal Reserve decisions. It
          lives in a MySQL database of {num(RATES.tables)} tables and one stored function, <code>{RATES.fn}</code>, which also
          holds {num(RATES.prices)} daily prices.
        </p>
        <p className="sty-note">
          A card for each fund&apos;s 13F filing in each quarter; on the spindle, a disc for each table under a yellow cap for
          the function. A loader script validated every CSV before it was loaded.
        </p>
      </>
    ),
  },
  {
    id: "bond",
    label: "The bond market",
    title: "The bond market saw it first",
    body: (
      <>
        <p>
          The 2-year Treasury yield moved above the Fed&apos;s rate in {num("Q2 2026")}, about a quarter before the September 16
          hike.
        </p>
        <p className="sty-note">The flag marks the quarter, not a day. I loaded the rate data.</p>
      </>
    ),
  },
  {
    id: "derisk",
    label: "Before the hike",
    title: `Only ${RATES.cut.count} of ${RATES.cut.of} cut`,
    body: (
      <>
        <p>
          Most funds did not de-risk. Only {of(RATES.cut)} cut rate-sensitive weight from December to June, and {of(RATES.net)}{" "}
          once price moves were removed.
        </p>
        <p>
          Hedge funds did not move first. On average they were slightly more rate-exposed before the hike, while pension funds
          barely moved.
        </p>
        <p className="sty-note">Each strip counts all ten funds: its pins show how many cut, not which.</p>
      </>
    ),
  },
  {
    id: "hike",
    label: "Around the hike",
    title: `All ${RATES.pensionSold.count} pension funds were net sellers`,
    body: (
      <>
        <p>
          Around the hike, all {num(RATES.pensionSold.count)} pension funds were net sellers of rate-sensitive stocks. The{" "}
          {num(RATES.hedge)} hedge funds split {num(RATES.split)}, with {num(RATES.hedgeIn.count)} moving money in.
        </p>
        <p className="sty-note">
          Housing stocks and long-term bond ETFs were the most rate-sensitive holdings, not tech, and both fund types held them.
        </p>
      </>
    ),
  },
  {
    id: "part",
    label: "My part",
    title: "The schema, the rate data, the EER diagram",
    body: (
      <>
        <p>
          My part was the schema, the rate data, and the EER diagram. I created the group&apos;s GitHub repository, built the
          database and its EER diagram in MySQL Workbench, and made the database backup and code archive.
        </p>
        <p className="sty-note">
          {`At the ${RATES.presented} presentations I presented the opening slide and the data and EER slide. The deck reports what the data showed: only ${RATES.cut.count} of ${RATES.cut.of} funds cut rate-sensitive weight before the hike.`}
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Rate Shifts story: steps and STEP_COUNT disagree");

export function RatesStage({ clock, final = false }: { clock: StoryClock; final?: boolean }) {
  return <ModelStage clock={clock} Scene={final ? RatesFinalScene : RatesScene} labels={LABELS} />;
}

/** CS 3200's Rate Shifts as a study board on the desk: ten funds, 40 filings, the bond market's flag, the hike. */
export function RatesStory() {
  return <ScrollStory id="rates-model" label="Rate Shifts as a model" steps={STEPS} stage={(clock) => <RatesStage clock={clock} />} />;
}

/** The same board finished (the story's last step) and still: for the CS 3200 course page. */
export function RatesFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="Rate Shifts as a model, finished">
      {(clock) => <RatesStage clock={clock} final />}
    </FinalStage>
  );
}

"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { RATIOS, TESLA_FORD as T, money, ratioText } from "@/lib/v5/teslaford";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const TeslafordScene = guarded(dynamic(() => import("./teslaford-scene"), { ssr: false }));

const num = (v: string) => <span className="sty-num">{v}</span>;
const r = (id: string, side: "tesla" | "ford") => {
  const found = RATIOS.find((x) => x.id === id);
  if (!found) throw new Error(`Tesla vs Ford: no ratio ${id}`);
  return num(ratioText(found[side]));
};
const NI = T.netIncome;

/**
 * Copy for each step. Every figure is the report's (src/lib/v5/teslaford.ts lists where each comes from). The report's
 * recommendation is never stated or hinted at: the scale weighs one ratio at a time, with no total and no winner.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "filings",
    label: "Two filings",
    title: "Tesla and Ford, from their 10-Ks",
    body: (
      <>
        <p>{T.situation}</p>
        <p className="sty-note">
          {T.code}, {T.term}, a team of four. Ford is the competitor: in the workbook&apos;s words, it “operates in the
          same automotive industry as Tesla and targets many customer segments, especially in the growing EV market.”
        </p>
      </>
    ),
  },
  {
    id: "statements",
    label: "Three statements",
    title: "Tesla's figures, from the filings",
    body: (
      <>
        <p>
          The workbook starts from Tesla&apos;s 10-K filings. On the line: its income statement, 2021 to 2024, and the
          balance sheet lines the ratios use, 2023 and 2024.
        </p>
        <p>
          Net income rose from {num(money(NI[2021]))} in 2021 to {num(money(NI[2023]))} in 2023, then fell {num("52%")} in
          2024, to {num(money(NI[2024]))}.
        </p>
        <p className="sty-note">Figures in $ millions, as the report&apos;s exhibits give them.</p>
      </>
    ),
  },
  {
    id: "linked",
    label: "Linked",
    title: "Net income ties them together",
    body: (
      <>
        <p>
          Net income is where the three statements meet. Profits add to stockholders&apos; equity, which rose from{" "}
          {num(money(T.equity[2023]))} to {num(money(T.equity[2024]))}, and the cash flow statement starts from net
          income.
        </p>
        <p>The workbook&apos;s rule: type a figure in once, then link every other cell to it.</p>
        <p className="sty-note">
          Depreciation was not among the figures, so the report quotes cash from operations from Macrotrends:{" "}
          {num(money(T.cash.operating))} for Tesla in 2024, and {num(money(T.cash.fordOperating))} for Ford.
        </p>
      </>
    ),
  },
  {
    id: "profit",
    label: "Profitability",
    title: "Profit, weighed",
    body: (
      <>
        <p>
          Each 2024 ratio goes on the scale, Tesla&apos;s figure on the left and Ford&apos;s on the right, each weight in
          proportion to its figure. The pan with the larger figure sinks.
        </p>
        <p>
          Ford&apos;s return on equity is higher, {r("roe", "ford")} to {r("roe", "tesla")}. Tesla&apos;s return on assets
          ({r("roa", "tesla")} to {r("roa", "ford")}), profit margin ({r("margin", "tesla")} to {r("margin", "ford")}) and
          earnings per share ({r("eps", "tesla")} to {r("eps", "ford")}) are higher.
        </p>
        <p className="sty-note">Ratios as the report gives them, from its Exhibit 5.</p>
      </>
    ),
  },
  {
    id: "turnover",
    label: "Turnover and liquidity",
    title: "Receivables, inventory, bills",
    body: (
      <>
        <p>
          Tesla&apos;s receivables turnover is {r("receivables", "tesla")} to Ford&apos;s {r("receivables", "ford")}: the
          report reads it as collecting from customers roughly twice as quickly. Ford&apos;s inventory turnover is higher,{" "}
          {r("inventory", "ford")} to {r("inventory", "tesla")}.
        </p>
        <p>
          Tesla&apos;s current ratio, {r("current", "tesla")}, is above Ford&apos;s {r("current", "ford")}: more current
          assets for each dollar of current liabilities.
        </p>
      </>
    ),
  },
  {
    id: "leverage",
    label: "Debt and price",
    title: "Leverage, then the market's price",
    body: (
      <>
        <p>
          Ford&apos;s debt to equity is {r("de", "ford")}, Tesla&apos;s {r("de", "tesla")}: Ford relies much more heavily on
          debt financing.
        </p>
        <p>
          Tesla&apos;s price to earnings is {r("pe", "tesla")}, Ford&apos;s {r("pe", "ford")}. The report reads Tesla&apos;s
          two ways: the market pricing in substantial future growth, and a stock that may be richly valued against its
          current earnings.
        </p>
      </>
    ),
  },
  {
    id: "report",
    label: "The report",
    title: "Eleven pages",
    body: (
      <>
        <p>
          The final report, dated {T.report.date}, runs {T.report.pages} pages with five exhibits. It reads these ratios
          alongside the trends in net income, margins, equity and cash flow.
        </p>
        <p className="sty-note">
          <a href={T.report.href}>Read the report</a> or <a href={T.workbook}>open the workbook</a>.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Tesla vs Ford story: steps and STEP_COUNT disagree");

export function TeslafordStory() {
  return (
    <ScrollStory
      id="teslaford-model"
      label="Tesla vs Ford as a model"
      steps={STEPS}
      stage={(clock) => <ModelStage clock={clock} Scene={TeslafordScene} labels={LABELS} />}
    />
  );
}

/** The finished model, for the course page: the story's last step, standing still. */
export function TeslafordFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="Tesla vs Ford as a model, finished">
      {(clock) => <ModelStage clock={clock} Scene={TeslafordScene} labels={LABELS} />}
    </FinalStage>
  );
}

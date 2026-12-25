import { acct1201 } from "@/lib/courses/acct1201";
import { courseTeams } from "@/lib/teams";

/**
 * Tesla vs Ford (ACCT 1201, Financial Accounting & Reporting, Fall 2025): the facts the v5 story is built from.
 *
 * Sources:
 * - The course file (src/lib/courses/acct1201.ts): the code and title; the featured project's title and its situation
 *   sentence, used word for word; the report and workbook links; the gallery's "liquidity, profitability, efficiency,
 *   and leverage". The term's label is coursework-archive.ts's "Fall 2025".
 * - The team (src/lib/teams.ts, acct1201): three teammates, so a team of four with Lokesh.
 * - The final report (/documents/acct1201-financial-report.pdf, 11 pages, dated December 8, 2025, five exhibits):
 *   - Tesla's net income, 2021 to 2024, and the -52% of 2024 (p. 1 to 2, Exhibit 1 and 4); Ford's, 2023 and 2024
 *     (p. 2, Exhibit 4); stockholders' equity, 2023 and 2024 (p. 2, Exhibit 4); gross margin, 0.26, 0.18, 0.18
 *     (p. 2, Exhibit 1).
 *   - The statement lines on the sheets: Exhibit 3 (income statement lines, 2021 to 2024) and Exhibit 4 (balance
 *     sheet lines, 2023 and 2024). Only lines whose figures agree with each other are drawn: Exhibit 3's two
 *     "Non-Current" rows are left out.
 *   - Cash flow: the report starts the statement from net income and says depreciation was not among the figures, so
 *     it quotes cash from operations from Macrotrends: $14.923B for Tesla and $15.423B for Ford in 2024 (p. 3).
 *   - The ratios, 2024, Tesla and Ford, as the report's text gives them (p. 4 to 6, Exhibit 5). Times interest earned
 *     and the quick ratio are not used: in the workbook both are formula errors (=B54+B56+B68/B56, =B62+B64/B61), and
 *     the report's 6,797.751 and 4,765.201 carry the first.
 * - The workbook (/documents/acct1201-financial-model.xlsx, one worksheet, tables A to F): the year of the 10-K
 *   (2024), Ford as the competitor and why (Table D), the template's rule to type a figure once and link every other
 *   cell to it, and each ratio's "How is the Ratio Calculated?" (Table F, worded plainly here).
 *
 * Framing (the course file's header and the research notes): the report closes with a buy or hold recommendation, and
 * nothing here says which; the workbook is never charted. The scale weighs the report's published ratios, one at a
 * time, with no total and no winner. Tesla and Ford appear as names in plain type only. Deliverable 2 is not used.
 */

export type Ratio = {
  id: string;
  /** The report's family for it (the order of its Ratios section). */
  family: "profitability" | "efficiency" | "liquidity" | "solvency" | "market";
  name: string;
  /** Table F's "How is the Ratio Calculated?", in plain words. */
  formula: string;
  tesla: number;
  ford: number;
};

/** 2024, as the report's text gives them (Exhibit 5), three decimals. */
export const RATIOS: readonly Ratio[] = [
  { id: "roe", family: "profitability", name: "Return on equity", formula: "Net income ÷ average equity", tesla: 0.106, ford: 0.134 },
  { id: "roa", family: "profitability", name: "Return on assets", formula: "Net income ÷ average total assets", tesla: 0.063, ford: 0.021 },
  { id: "margin", family: "profitability", name: "Profit margin", formula: "Net income ÷ net sales", tesla: 0.073, ford: 0.032 },
  { id: "eps", family: "profitability", name: "Earnings per share", formula: "Net income ÷ average shares", tesla: 2.235, ford: 1.474 },
  { id: "receivables", family: "efficiency", name: "Receivables turnover", formula: "Net credit sales ÷ average receivables", tesla: 24.651, ford: 12.201 },
  { id: "inventory", family: "efficiency", name: "Inventory turnover", formula: "Cost of goods sold ÷ average inventory", tesla: 6.258, ford: 10.354 },
  { id: "current", family: "liquidity", name: "Current ratio", formula: "Current assets ÷ current liabilities", tesla: 2.025, ford: 1.165 },
  { id: "de", family: "solvency", name: "Debt to equity", formula: "Total liabilities ÷ stockholders’ equity", tesla: 0.664, ford: 5.353 },
  { id: "pe", family: "market", name: "Price to earnings", formula: "Price per share ÷ earnings per share", tesla: 197.961, ford: 7.705 },
];

/** A statement line: its label and its figures by column ($ millions), as the report's exhibits give them. */
export type Line = { label: string; values: readonly (number | null)[]; key?: "netIncome" | "equity" };

export const TESLA_FORD = {
  code: acct1201.code,
  courseTitle: acct1201.title,
  term: "Fall 2025",
  title: acct1201.featured.title,
  situation: acct1201.featured.situation[0],
  team: (courseTeams.acct1201?.members.length ?? 0) + 1,
  /** The 10-K year the workbook is built on (its "Year of Annual Report/10K"). */
  year: 2024,
  report: { href: "/documents/acct1201-financial-report.pdf", pages: 11, exhibits: 5, date: "December 8, 2025" },
  workbook: "/documents/acct1201-financial-model.xlsx",
  /** Table D, the workbook's reason for the competitor. */
  whyFord: "Ford operates in the same automotive industry as Tesla and targets many customer segments, especially in the growing EV market.",

  /** Exhibit 3, $ millions; gross margin and net income growth from Exhibit 1 (Table A). */
  income: {
    years: [2024, 2023, 2022, 2021],
    lines: [
      { label: "Net sales", values: [97_690, 96_773, 81_462, 53_823] },
      { label: "Cost of goods sold", values: [80_240, 79_113, 60_609, 40_217] },
      { label: "Gross profit", values: [17_450, 17_660, 20_853, 13_606] },
      { label: "Net income", values: [7_153, 14_974, 12_587, 5_644], key: "netIncome" },
    ],
    grossMargin: [0.18, 0.18, 0.26, null],
    growth: [-0.52, 0.19, 1.23, null],
  },
  /** Exhibit 4, Tesla's columns, $ millions. */
  balance: {
    years: [2024, 2023],
    lines: [
      { label: "Cash", values: [17_037, 17_189] },
      { label: "Short-term investments", values: [20_424, 12_696] },
      { label: "Net accounts receivable", values: [4_418, 3_508] },
      { label: "Inventory", values: [12_017, 13_626] },
      { label: "Current assets", values: [58_360, 49_616] },
      { label: "Total assets", values: [122_070, 106_618] },
      { label: "Current liabilities", values: [28_821, 28_748] },
      { label: "Total liabilities", values: [48_390, 43_009] },
      { label: "Stockholders’ equity", values: [72_913, 62_634], key: "equity" },
    ],
  },
  /** The report's operating cash flow: it starts from net income; the total is quoted from Macrotrends. */
  cash: { netIncome: 7_153, operating: 14_923, fordOperating: 15_423 },
  /** Tesla's net income ($ millions) and its 2024 growth rate. */
  netIncome: { 2021: 5_644, 2022: 12_587, 2023: 14_974, 2024: 7_153, growth2024: -0.52 },
  fordNetIncome: { 2023: 4_347, 2024: 5_879 },
  equity: { 2023: 62_634, 2024: 72_913 },
} as const;

/** "97,690"; a ratio keeps the report's three decimals. */
export const money = (v: number) => v.toLocaleString("en-US");
export const ratioText = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

if (TESLA_FORD.team !== 4) throw new Error("Tesla vs Ford: the story says a team of four");
if (TESLA_FORD.report.pages !== 11 || TESLA_FORD.report.exhibits !== 5) throw new Error("Tesla vs Ford: the story says eleven pages, five exhibits");

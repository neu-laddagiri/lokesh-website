import { econ1115 } from "@/lib/courses/econ1115";
import { courseTeams } from "@/lib/teams";

/**
 * ECON 1115's partnered Malaysia poster (Fall 2025): the facts its v5 model and scroll story are built from. Values the
 * site already states are read from its own data, never retyped.
 *
 * Sources:
 * - src/lib/courses/econ1115.ts, `featured` (id "malaysia-poster"): the title; "Done with a partner"; IMF World Economic
 *   Outlook data (April 2025); the five variables (GDP per capita, national savings, investment, current account
 *   balances, government fiscal policy); the three questions (how domestic saving finances investment, how policy
 *   responded to global crises, whether Malaysia invests enough). `about`: 2000 to 2026, "the 2009 and 2020 downturns".
 * - src/lib/teams.ts, econ1115: the partner, Nevin Kannalath.
 * - public/documents/econ1115-malaysia-analysis-poster.pdf (read with PyMuPDF):
 *   Text, "Key Patterns in the Data": GDP per capita "Rises from about $18,000 -> $38,000 (PPP) over 2000-2026",
 *   "Noticeable dips in 2009 (Global Financial Crisis) and 2020 (COVID-19), followed by rebounds"; savings and
 *   investment "Both are high, but savings > investment in most years", savings "decline from the high-30s % of GDP
 *   in early 2000s to low-20s by 2026", investment "stabilizes around 22-24% of GDP in recent years"; the current
 *   account "Mostly positive: Malaysia runs current account surpluses, so it is a net lender to the world",
 *   "Surpluses peak before the 2008 crisis and narrow after 2012"; the government "usually runs moderate deficits",
 *   "Deficits deepen in 2009 and 2020-2021 during economic downturns".
 *   Text, "Interpretation & Policy": investment is financed "mainly with domestic saving", with "extra saving that
 *   flows abroad as net capital outflows (current account surpluses)"; "Counter-cyclical fiscal policy (higher
 *   deficits in 2009 and 2020) supported demand"; "Investment rates above 20% of GDP, combined with rising GDP per
 *   capita, suggest Malaysia has invested enough to support strong growth, though recent declines are a concern";
 *   policy should raise "the quality of investment (innovation, education, green tech) while keeping public debt
 *   sustainable".
 *   Charts: SERIES below. The poster prints no table, so every value is read off its two charts: the chart images
 *   (xref 14, "Malaysia: GDP per Capita (Constant Prices, PPP)"; xref 15, "Malaysia: Investment, Savings, Current
 *   Account, Government Balance") were taken out of the PDF, calibrated on their own gridlines, and each coloured
 *   line's centre was read at every year. The readings are approximate (about 0.2 points of GDP, about $150), which
 *   is why the story says "about" and rounds. A check on them: the current account line matches saving minus
 *   investment to within 0.05 points in 25 of the 27 years (2002 and 2003 differ by 0.4 to 0.8).
 * - public/documents/econ1115-project-instructions.pdf: the class reads the current account balance as net capital
 *   outflow (NCO), and the government's net lending or borrowing as its budget balance.
 *
 * Framing (econ1115.ts header): the page reports no result for the poster, so nothing here is worded as one; the
 * poster's own conclusions are quoted as the poster's. No flag or national emblem is drawn: Malaysia appears in plain
 * type only.
 */

const featured = econ1115.featured;
const partner = courseTeams.econ1115?.members[0]?.name;
if (!partner) throw new Error("ECON 1115: the partner is missing from teams.ts");

export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2026;
export const YEARS: readonly number[] = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);

/**
 * The poster's two charts, read year by year (2000 to 2026). Percent of GDP, except GDP per capita (PPP dollars,
 * constant prices). Approximate: see the header.
 */
export const SERIES = {
  /** Gross national savings, % of GDP (the orange line). */
  saving: [
    37.7, 34.1, 34.6, 36.4, 37.0, 36.9, 38.8, 38.6, 38.6, 33.3, 33.6, 34.2, 31.0, 29.6, 29.5, 28.4, 28.4, 28.4, 26.1, 24.6,
    23.9, 26.0, 26.8, 24.0, 23.6, 23.6, 23.2,
  ],
  /** Investment, % of GDP (the blue line). */
  investment: [
    29.4, 26.9, 27.3, 25.6, 25.9, 23.2, 23.5, 24.0, 22.3, 18.4, 23.7, 23.5, 26.0, 26.1, 25.2, 25.4, 26.0, 25.6, 23.9, 21.1,
    19.7, 22.2, 23.6, 22.5, 21.9, 21.9, 21.4,
  ],
  /** Current account balance, % of GDP (the green line): net capital outflow. */
  current: [
    8.3, 7.2, 6.6, 11.2, 11.1, 13.8, 15.4, 14.7, 16.3, 14.8, 10.0, 10.7, 5.1, 3.5, 4.4, 3.0, 2.4, 2.8, 2.3, 3.5, 4.2, 3.9,
    3.2, 1.6, 1.7, 1.7, 1.8,
  ],
  /** Government net lending (+) or borrowing (-), % of GDP (the red line): the budget balance. */
  government: [
    -6.0, -4.3, -3.9, -4.6, -3.3, -2.8, -2.6, -2.5, -3.4, -5.9, -4.3, -3.5, -3.1, -3.5, -2.6, -2.5, -2.6, -2.4, -2.6, -2.0,
    -4.9, -6.0, -4.5, -4.0, -3.9, -3.3, -3.4,
  ],
  /** Real GDP per capita, PPP dollars, constant prices (the GDP chart). */
  gdp: [
    18180, 17810, 18310, 18910, 19740, 20280, 21120, 22230, 22880, 22150, 23390, 24230, 25170, 25730, 26840, 27760, 28570,
    29870, 30980, 32200, 30510, 31410, 34130, 34880, 36230, 37280, 38270,
  ],
} as const;

for (const [name, values] of Object.entries(SERIES)) {
  if (values.length !== YEARS.length) throw new Error(`Malaysia series "${name}" has ${values.length} values, not ${YEARS.length}`);
}

export const yearIndex = (year: number) => year - FIRST_YEAR;

/** The two downturns the poster names, with its own names for them. */
export const CRISES = [
  { year: 2009, name: "Global Financial Crisis" },
  { year: 2020, name: "COVID-19" },
] as const;

export const MALAYSIA = {
  /** "Malaysia: Savings, Investment and Net Capital Flows (2000 to 2026)" */
  title: featured.title,
  /** "Malaysia: savings, investment and capital flows" */
  headline: featured.headline,
  partner,
  course: `${econ1115.code}, ${econ1115.title}`,
  /** The poster's data, as it cites it. */
  source: "IMF World Economic Outlook, April 2025",
} as const;

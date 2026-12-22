/**
 * MGSC 2301 / SEC football: the 70 program-seasons behind the regression, for the v5 pin board.
 *
 * The report (public/documents/mgsc2301-sec-regression-project.pdf) prints its statistics in Tables 1 to 3 and plots
 * every program-season in Chart 5. These spending values were read off Chart 5, so each is accurate to about half a
 * million dollars; no value is printed on the site. Read back, they reproduce the report: mean $161.19M (report
 * $161.20M), median $159.97M (same), SD $41.48M (same), slope -0.0290 (report -0.0289), R-squared 0.0876 (0.0874).
 * The places are exact: each season ranks 14 programs, so every place from 1 to 14 appears five times.
 * The lowest, $82.76M (Table 1), is set to the report's figure; it finished 10th on the chart.
 * The one program-season the report names: University of Tennessee Knoxville, 2024, $285.36M, finished 2nd.
 * School names for the others are not in the report, so the pins carry none.
 */

import { SEC_FIT } from "@/lib/project-figures";

/** Spending in $ millions, by final place (index 0 = 1st). Five per place, sorted by spending. */
export const SEC_BY_PLACE: readonly (readonly number[])[] = [
  [147.8, 159.7, 176.2, 226.9, 242.9],
  [121.6, 174.7, 179.5, 183.2, 285.36],
  [113.3, 124.0, 157.8, 191.2, 229.8],
  [124.5, 145.2, 151.0, 198.8, 203.3],
  [113.3, 128.3, 148.2, 218.7, 228.4],
  [83.4, 137.0, 157.8, 204.7, 219.7],
  [113.8, 152.4, 160.2, 171.3, 224.0],
  [95.0, 100.8, 170.9, 180.6, 180.9],
  [114.3, 144.7, 166.0, 183.4, 199.4],
  [82.76, 146.7, 176.6, 189.2, 194.1],
  [111.4, 124.5, 146.2, 182.5, 192.6],
  [108.0, 117.7, 124.9, 183.4, 196.0],
  [130.3, 169.8, 174.3, 178.3, 186.8],
  [98.3, 110.9, 124.9, 140.9, 157.3],
];

/** The program-season the report singles out (pages 5 and 6). */
export const SEC_OUTLIER = { place: 2, spend: 285.36, school: "Tennessee", season: 2024 } as const;

/** "Most programs spend somewhere between $120 million and $190 million" (Chart 1 note). */
export const SEC_BULK = [120, 190] as const;

/** The report's own fit (Table 3), for the string: predicted place at a spending of x $ millions. */
export const predictedPlace = (x: number) => SEC_FIT.intercept + SEC_FIT.slope * x;

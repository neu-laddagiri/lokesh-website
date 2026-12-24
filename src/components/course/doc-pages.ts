/** One page of a document, as a picture. */
export type DocPage = { n: number; src: string; w: number; h: number };

/** The pages each document shows on its course page, by the document's address. Made by tools/v5/doc-pages.mjs. */
export const DOC_PAGES: Readonly<Record<string, { pages: number; sheets: readonly DocPage[] }>> = {
  "/documents/acct1201-financial-report.pdf": {
    pages: 11,
    sheets: [
      { n: 1, src: "/v5/docs/acct1201-financial-report-1.webp", w: 560, h: 725 },
      { n: 10, src: "/v5/docs/acct1201-financial-report-10.webp", w: 560, h: 725 },
      { n: 11, src: "/v5/docs/acct1201-financial-report-11.webp", w: 560, h: 725 },
    ],
  },
  "/documents/cs3200-hw2-gene-disease-poster.pdf": {
    pages: 1,
    sheets: [
      { n: 1, src: "/v5/docs/cs3200-hw2-gene-disease-poster-1.webp", w: 1120, h: 630 },
    ],
  },
  "/documents/ds2500-banking-fraud-final-report.pdf": {
    pages: 8,
    sheets: [
      { n: 6, src: "/v5/docs/ds2500-banking-fraud-final-report-6.webp", w: 560, h: 725 },
      { n: 7, src: "/v5/docs/ds2500-banking-fraud-final-report-7.webp", w: 560, h: 725 },
    ],
  },
  "/documents/ds2500-banking-fraud-presentation.pdf": {
    pages: 8,
    sheets: [
      { n: 1, src: "/v5/docs/ds2500-banking-fraud-presentation-1.webp", w: 560, h: 315 },
      { n: 5, src: "/v5/docs/ds2500-banking-fraud-presentation-5.webp", w: 560, h: 315 },
    ],
  },
  "/documents/ds3000-referee-final-report.pdf": {
    pages: 8,
    sheets: [
      { n: 1, src: "/v5/docs/ds3000-referee-final-report-1.webp", w: 560, h: 725 },
      { n: 4, src: "/v5/docs/ds3000-referee-final-report-4.webp", w: 560, h: 725 },
      { n: 5, src: "/v5/docs/ds3000-referee-final-report-5.webp", w: 560, h: 725 },
      { n: 6, src: "/v5/docs/ds3000-referee-final-report-6.webp", w: 560, h: 725 },
    ],
  },
  "/documents/econ1115-malaysia-analysis-poster.pdf": {
    pages: 1,
    sheets: [
      { n: 1, src: "/v5/docs/econ1115-malaysia-analysis-poster-1.webp", w: 560, h: 841 },
    ],
  },
  "/documents/GBST%20Tourism%20Group.pdf": {
    pages: 46,
    sheets: [
      { n: 8, src: "/v5/docs/gbst-tourism-group-8.webp", w: 560, h: 725 },
    ],
  },
  "/documents/Tourism%20Presentation.pdf": {
    pages: 17,
    sheets: [
      { n: 1, src: "/v5/docs/tourism-presentation-1.webp", w: 560, h: 315 },
      { n: 2, src: "/v5/docs/tourism-presentation-2.webp", w: 560, h: 315 },
      { n: 3, src: "/v5/docs/tourism-presentation-3.webp", w: 560, h: 315 },
    ],
  },
  "/documents/honr1102-reflection-essay.pdf": {
    pages: 4,
    sheets: [
      { n: 1, src: "/v5/docs/honr1102-reflection-essay-1.webp", w: 560, h: 725 },
    ],
  },
  "/documents/intb1203-costco-chile-final-paper.pdf": {
    pages: 51,
    sheets: [
      { n: 28, src: "/v5/docs/intb1203-costco-chile-final-paper-28.webp", w: 560, h: 725 },
      { n: 33, src: "/v5/docs/intb1203-costco-chile-final-paper-33.webp", w: 560, h: 725 },
    ],
  },
  "/documents/intb1203-costco-chile-presentation.pdf": {
    pages: 34,
    sheets: [
      { n: 1, src: "/v5/docs/intb1203-costco-chile-presentation-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/intb1203-ethics-disputation.pdf": {
    pages: 7,
    sheets: [
      { n: 1, src: "/v5/docs/intb1203-ethics-disputation-1.webp", w: 560, h: 725 },
    ],
  },
  "/documents/math1231-tshirt-sales-campaign.pdf": {
    pages: 23,
    sheets: [
      { n: 1, src: "/v5/docs/math1231-tshirt-sales-campaign-1.webp", w: 560, h: 317 },
      { n: 6, src: "/v5/docs/math1231-tshirt-sales-campaign-6.webp", w: 560, h: 319 },
      { n: 15, src: "/v5/docs/math1231-tshirt-sales-campaign-15.webp", w: 560, h: 318 },
      { n: 20, src: "/v5/docs/math1231-tshirt-sales-campaign-20.webp", w: 560, h: 319 },
    ],
  },
  "/documents/mg4057-shms-final-report.pdf": {
    pages: 27,
    sheets: [
      { n: 6, src: "/v5/docs/mg4057-shms-final-report-6.webp", w: 560, h: 725 },
      { n: 9, src: "/v5/docs/mg4057-shms-final-report-9.webp", w: 560, h: 725 },
      { n: 15, src: "/v5/docs/mg4057-shms-final-report-15.webp", w: 560, h: 725 },
      { n: 18, src: "/v5/docs/mg4057-shms-final-report-18.webp", w: 560, h: 725 },
    ],
  },
  "/documents/mgsc2301-sec-regression-project.pdf": {
    pages: 19,
    sheets: [
      { n: 1, src: "/v5/docs/mgsc2301-sec-regression-project-1.webp", w: 560, h: 725 },
      { n: 13, src: "/v5/docs/mgsc2301-sec-regression-project-13.webp", w: 560, h: 725 },
      { n: 17, src: "/v5/docs/mgsc2301-sec-regression-project-17.webp", w: 560, h: 725 },
      { n: 18, src: "/v5/docs/mgsc2301-sec-regression-project-18.webp", w: 560, h: 725 },
    ],
  },
  "/documents/mktg2201-calyx-flowers-case-study.pdf": {
    pages: 7,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-calyx-flowers-case-study-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-dunkin-vs-starbucks-market-research.pdf": {
    pages: 8,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-dunkin-vs-starbucks-market-research-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-super-bowl-ad-analysis.pdf": {
    pages: 7,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-super-bowl-ad-analysis-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-digital-marketing-audit.pdf": {
    pages: 6,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-digital-marketing-audit-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-apple-promotion-and-place-strategy.pdf": {
    pages: 12,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-apple-promotion-and-place-strategy-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-spotify-match-marketing-strategy.pdf": {
    pages: 21,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-spotify-match-marketing-strategy-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-marketing-simulation-summary-1.pdf": {
    pages: 8,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-marketing-simulation-summary-1-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-marketing-simulation-summary-2.pdf": {
    pages: 8,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-marketing-simulation-summary-2-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-marketing-simulation-summary-3.pdf": {
    pages: 12,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-marketing-simulation-summary-3-1.webp", w: 560, h: 315 },
    ],
  },
  "/documents/mktg2201-marketing-strategy-defense-presentation.pdf": {
    pages: 7,
    sheets: [
      { n: 1, src: "/v5/docs/mktg2201-marketing-strategy-defense-presentation-1.webp", w: 560, h: 315 },
    ],
  },
};

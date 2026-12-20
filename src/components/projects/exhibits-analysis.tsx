"use client";

import { Fragment } from "react";
import { CFPB_CHECKING_SHARE, CFPB_PRODUCTS, CFPB_WINDOW, SEC_FIT } from "@/lib/project-figures";
import { signed } from "@/lib/lab/findings";
import { FigureFrame, type Vars } from "./figure-frame";

/* ---------- Horizontal bars, shared by the two CFPB figures ---------- */

type Bar = { label: string; value: number; text: string; hi?: boolean; count?: { value: number; dec: number; suffix?: string } };

function HBars({
  rows,
  max,
  ticks,
  tick,
  label,
  group,
  axisTitle,
}: {
  rows: readonly Bar[];
  max: number;
  ticks: readonly number[];
  tick: (v: number) => string;
  label: string;
  /** An annotation row after the first `after` bars. */
  group?: { after: number; note: string };
  axisTitle: string;
}) {
  return (
    <div className="pj-hb" role="img" aria-label={label}>
      <div className="pj-hb-body">
        <div className="pj-hb-grid" aria-hidden>
          {ticks.map((t) => (
            <span key={t} style={{ left: `${(t / max) * 100}%` }} className={t === 0 ? "is-zero" : undefined} />
          ))}
        </div>
        {rows.map((row, i) => {
          const w = Math.round((row.value / max) * 1000) / 10;
          return (
            <Fragment key={row.label}>
              <div className="pj-hb-row">
                <span className="pj-hb-l">{row.label}</span>
                <span className="pj-hb-t">
                  <span className={`pj-hb-bar xm-x${row.hi ? " is-hi" : ""}`} style={{ width: `${w}%`, "--d": `${i * 70}ms`, "--t": "1000ms" } as Vars} />
                  <span
                    className={`pj-hb-v xm-fade${row.hi ? " is-hi" : ""}`}
                    style={{ left: `${w}%`, "--d": `${250 + i * 70}ms` } as Vars}
                  >
                    {row.count ? (
                      <span
                        data-count={row.count.value}
                        data-dec={row.count.dec}
                        data-suffix={row.count.suffix ?? ""}
                        data-delay={i * 70}
                        data-ms={1000}
                      >
                        {row.text}
                      </span>
                    ) : (
                      row.text
                    )}
                  </span>
                </span>
              </div>
              {group && i === group.after - 1 ? (
                <div className="pj-hb-group xm-fade" style={{ "--d": `${group.after * 70 + 700}ms` } as Vars}>
                  <span className="pj-hb-brace" aria-hidden />
                  <span className="pj-hb-note">{group.note}</span>
                </div>
              ) : null}
            </Fragment>
          );
        })}
      </div>
      <div className="pj-hb-axis" aria-hidden>
        {ticks.map((t) => (
          <span key={t} style={{ left: `${(t / max) * 100}%` }}>
            {tick(t)}
          </span>
        ))}
      </div>
      <p className="pj-hb-axtitle">{axisTitle}</p>
    </div>
  );
}

const PRODUCT_NAME: Record<string, string> = {
  "Credit reporting or other personal consumer reports": "Credit reporting",
  "Money transfer, virtual currency, or money service": "Money transfer, virtual currency",
};

const count = (n: number) => n.toLocaleString("en-US");

export function CfpbProducts() {
  const rows: Bar[] = CFPB_PRODUCTS.map((p) => ({
    label: PRODUCT_NAME[p.label] ?? p.label,
    value: p.count,
    text: `${count(p.count)} (${p.pct.toFixed(1)}%)`,
    hi: p.top,
  }));
  return (
    <FigureFrame
      title="What 35,000 complaints were about"
      sub={`Complaints by product: seven banks, ${count(CFPB_WINDOW.perBank)} each, filed ${CFPB_WINDOW.from} to ${CFPB_WINDOW.to}.`}
      caption="Checking or savings accounts, credit cards, and credit reports made up over 82% of the complaints. The report found the same pattern at all seven banks, which suggests an industry-wide concentration rather than one bank’s problem."
      source={
        <>
          Source: the team&rsquo;s{" "}
          <a href="/documents/ds2500-banking-fraud-final-report.pdf" target="_blank" rel="noopener noreferrer">
            final report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          , Figure 1 (the eight largest products, labeled).
        </>
      }
    >
      <HBars
        rows={rows}
        max={10000}
        ticks={[0, 2500, 5000, 7500, 10000]}
        tick={(t) => count(t)}
        label={`Complaints by product, of 35,000: ${CFPB_PRODUCTS.map((p) => `${p.label} ${count(p.count)}, ${p.pct}%`).join("; ")}. The top three hold over 82%.`}
        group={{ after: 3, note: "These three: over 82% of all 35,000 complaints" }}
        axisTitle="Number of complaints"
      />
    </FigureFrame>
  );
}

export function CfpbBanks() {
  const rows: Bar[] = CFPB_CHECKING_SHARE.map((b) => ({
    label: b.bank,
    value: b.pct,
    text: `${b.pct.toFixed(1)}%`,
    hi: b.bank === "Wells Fargo",
    count: { value: b.pct, dec: 1, suffix: "%" },
  }));
  return (
    <FigureFrame
      title="Share of each bank’s complaints about checking or savings"
      sub={`Each bank's ${count(CFPB_WINDOW.perBank)} complaints, by the share about checking or savings accounts.`}
      caption="Wells Fargo had the highest share, 45.5%, eight years after its 2016 scandal over unauthorized checking and savings accounts. The report calls that notable but makes no causal claim: the window is about four months and counts are not normalized by bank size."
      source={
        <>
          Source: the team&rsquo;s{" "}
          <a href="/documents/ds2500-banking-fraud-final-report.pdf" target="_blank" rel="noopener noreferrer">
            final report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          , Figure 2 (all seven banks labeled).
        </>
      }
    >
      <HBars
        rows={rows}
        max={50}
        ticks={[0, 10, 20, 30, 40, 50]}
        tick={(t) => (t === 0 ? "0" : `${t}%`)}
        label={`Share of each bank's complaints about checking or savings accounts: ${CFPB_CHECKING_SHARE.map((b) => `${b.bank} ${b.pct}%`).join(", ")}.`}
        axisTitle="Share of the bank's complaints"
      />
    </FigureFrame>
  );
}

/* ---------- SEC: share of variance, and the fitted line ---------- */

const pct2 = (v: number) => `${(v * 100).toFixed(2)}%`;

export function SecVariance() {
  const explained = SEC_FIT.ssr / SEC_FIT.sst;
  return (
    <FigureFrame
      title="How much of the variation in standings spending explains"
      sub={`Total athletic department spending against final SEC standing (1 to 14), ${SEC_FIT.programs} programs over ${SEC_FIT.seasons} seasons, 2020 to 2024.`}
      caption={`Spending passed the significance test (p = ${SEC_FIT.p}), but it explains ${pct2(SEC_FIT.r2)} of the variation in final standings. The other ${pct2(1 - SEC_FIT.r2)} comes from things the model leaves out, such as recruiting and coaching. Significant is not the same as important.`}
      source={
        <>
          Source: the team&rsquo;s{" "}
          <a href="/documents/mgsc2301-sec-regression-project.pdf" target="_blank" rel="noopener noreferrer">
            report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          , Table 3: regression sum of squares {SEC_FIT.ssr.toFixed(1)} of a total {SEC_FIT.sst.toLocaleString("en-US", { minimumFractionDigits: 1 })}.
        </>
      }
    >
      <div
        className="pj-var"
        role="img"
        aria-label={`Of all the variation in final standings, spending explains ${pct2(explained)} and leaves ${pct2(1 - explained)} unexplained. R squared ${SEC_FIT.r2}, p = ${SEC_FIT.p}, t = ${signed(SEC_FIT.t, 2)}, F = ${SEC_FIT.f.toFixed(2)}.`}
      >
        <dl className="pj-var-stats">
          <div className="is-main">
            <dt>R&sup2;</dt>
            <dd className="pnum">
              <span data-count={SEC_FIT.r2} data-dec={4} data-ms={1200}>
                {SEC_FIT.r2}
              </span>
            </dd>
          </div>
          <div>
            <dt>p</dt>
            <dd className="pnum">{SEC_FIT.p}</dd>
          </div>
          <div>
            <dt>t on the slope</dt>
            <dd className="pnum">{signed(SEC_FIT.t, 2)}</dd>
          </div>
          <div>
            <dt>F</dt>
            <dd className="pnum">{SEC_FIT.f.toFixed(2)}</dd>
          </div>
        </dl>
        <div className="pj-var-bar" aria-hidden>
          <span className="pj-var-total xm-x" style={{ "--t": "800ms" } as Vars} />
          <span className="pj-var-fill xm-x" style={{ width: `${explained * 100}%`, "--d": "700ms", "--t": "900ms" } as Vars} />
        </div>
        <div className="pj-var-axis" aria-hidden>
          {[0, 25, 50, 75, 100].map((t) => (
            <span key={t} style={{ left: `${t}%` }}>
              {t}%
            </span>
          ))}
        </div>
        <div className="pj-var-labels" aria-hidden>
          <span className="is-in xm-fade" style={{ "--d": "1300ms" } as Vars}>
            Explained by spending, <b className="pnum">{pct2(explained)}</b>
          </span>
          <span className="xm-fade" style={{ "--d": "900ms" } as Vars}>
            Not explained, <b className="pnum">{pct2(1 - explained)}</b>
          </span>
        </div>
      </div>
    </FigureFrame>
  );
}

const X_MIN = 75;
const X_MAX = 300;
const fx = (spend: number) => ((spend - X_MIN) / (X_MAX - X_MIN)) * 100;
/** Standing 1 (best) at the top, 14 at the bottom. */
const fy = (rank: number) => ((rank - SEC_FIT.rankBest) / (SEC_FIT.rankWorst - SEC_FIT.rankBest)) * 100;
const predict = (spend: number) => SEC_FIT.intercept + SEC_FIT.slope * spend;
const clampRank = (r: number) => Math.min(SEC_FIT.rankWorst, Math.max(SEC_FIT.rankBest, r));

export function SecFit() {
  const a = SEC_FIT.spendMin;
  const b = SEC_FIT.spendMax;
  const ya = predict(a);
  const yb = predict(b);
  const steps = 48;
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const s = a + ((b - a) * i) / steps;
    const y = predict(s);
    const x = (fx(s) * 10).toFixed(1);
    top.push(`${x} ${(fy(clampRank(y - SEC_FIT.se)) * 10).toFixed(1)}`);
    bottom.push(`${x} ${(fy(clampRank(y + SEC_FIT.se)) * 10).toFixed(1)}`);
  }
  const band = `M${top.join("L")}L${bottom.reverse().join("L")}Z`;
  const line = `M${(fx(a) * 10).toFixed(1)} ${(fy(ya) * 10).toFixed(1)}L${(fx(b) * 10).toFixed(1)} ${(fy(yb) * 10).toFixed(1)}`;
  const yTicks = [1, 4, 7, 10, 14];
  const xTicks = [100, 150, 200, 250, 300];
  return (
    <FigureFrame
      title="More spending predicts a better finish, but a typical prediction misses by about four places"
      sub="Predicted final standing from total athletic department spending, over the range the data covers."
      caption={`The line predicts one place better for every $${SEC_FIT.perPlace}M more, yet a prediction misses by ${SEC_FIT.se.toFixed(2)} places on a typical program-season, on a 1 to 14 scale. Standings are ranks, not a continuous scale, so the report treats the linear fit as a first pass.`}
      source={
        <>
          Source: the team&rsquo;s{" "}
          <a href="/documents/mgsc2301-sec-regression-project.pdf" target="_blank" rel="noopener noreferrer">
            report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          : ŷ = {SEC_FIT.intercept} &minus; {Math.abs(SEC_FIT.slope).toFixed(4)}x, standard error {SEC_FIT.se}. The
          70 program-seasons themselves are plotted in its Chart 5.
        </>
      }
    >
      <div
        className="pj-fit"
        role="img"
        aria-label={`Fitted line from $${a} million, predicted standing ${ya.toFixed(1)}, to $${b} million, predicted standing ${yb.toFixed(1)}, with a band of plus or minus ${SEC_FIT.se.toFixed(2)} places around it.`}
      >
        <p className="pj-fit-ytitle">Final SEC standing (1 is best)</p>
        <div className="pj-fit-plot">
          {yTicks.map((t) => (
            <span key={t} className="pj-fit-gy" style={{ top: `${fy(t)}%` }}>
              <span>{t}</span>
            </span>
          ))}
          {xTicks.map((t) => (
            <span key={t} className="pj-fit-gx" style={{ left: `${fx(t)}%` }} />
          ))}
          <svg className="pj-fit-svg xm-fade" viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ "--d": "500ms", "--t": "700ms" } as Vars} aria-hidden focusable="false">
            <path className="pj-fit-band" d={band} />
          </svg>
          <div className="pj-fit-linewrap xm-wipe" style={{ left: `${fx(a)}%`, width: `${fx(b) - fx(a)}%`, "--t": "1100ms" } as Vars} aria-hidden>
            <svg
              className="pj-fit-svg"
              viewBox={`${(fx(a) * 10).toFixed(1)} 0 ${((fx(b) - fx(a)) * 10).toFixed(1)} 1000`}
              preserveAspectRatio="none"
              focusable="false"
            >
              <path className="pj-fit-line" d={line} />
            </svg>
          </div>
          <span className="pj-fit-pt xm-pop" style={{ left: `${fx(a)}%`, top: `${fy(ya)}%`, "--t": "400ms" } as Vars} />
          <span className="pj-fit-pt xm-pop" style={{ left: `${fx(b)}%`, top: `${fy(yb)}%`, "--d": "1000ms", "--t": "400ms" } as Vars} />
          <span className="pj-fit-note is-a xm-fade" style={{ left: `${fx(a)}%`, top: `${fy(ya)}%`, "--d": "300ms" } as Vars}>
            Predicted {ya.toFixed(1)} at ${a}M
          </span>
          <span className="pj-fit-note is-b xm-fade" style={{ left: `${fx(b)}%`, top: `${fy(yb)}%`, "--d": "1200ms" } as Vars}>
            Predicted {yb.toFixed(1)} at ${b}M
          </span>
          <span className="pj-fit-bandnote xm-fade" style={{ left: `${fx(150)}%`, top: `${fy(clampRank(predict(150) + SEC_FIT.se))}%`, "--d": "1400ms" } as Vars}>
            Band: plus or minus {SEC_FIT.se.toFixed(2)} places
          </span>
        </div>
        <div className="pj-fit-xaxis" aria-hidden>
          {xTicks.map((t) => (
            <span key={t} style={{ left: `${fx(t)}%` }} className={t % 100 === 0 ? undefined : "is-minor"}>
              ${t}M
            </span>
          ))}
        </div>
        <p className="pj-fit-xtitle">Total athletic department spending, millions of dollars</p>
      </div>
    </FigureFrame>
  );
}

/* ---------- NFL: ten seasons into one dataset ---------- */

const SEASONS = Array.from({ length: 10 }, (_, i) => 2013 + i);

export function SeasonPipeline() {
  const steps = [
    { title: "One modeling dataset", body: "Salary cap allocation and season outcomes, cleaned and merged" },
    { title: "A scikit-learn model", body: "Spending by position group against team results" },
    { title: "A Panel and Plotly dashboard", body: "For exploring the relationship season by season" },
  ];
  return (
    <FigureFrame
      title="Ten seasons in, one dataset, one model, one dashboard"
      sub="The pipeline I built for the DATA Club team, 2013 to 2022."
      caption="Each block is one NFL season of salary allocation and team results. I merged the ten into one modeling dataset, then built the model and the dashboard on it. The repository has the code and the results."
      source={
        <>
          Source:{" "}
          <a href="https://github.com/bclynde/nfl-salary-performance" target="_blank" rel="noopener noreferrer">
            the team repository<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </>
      }
    >
      <div className="pj-nfl" role="img" aria-label="Ten seasons, 2013 to 2022, merged into one modeling dataset, then a scikit-learn model and a Panel and Plotly dashboard.">
        <ol className="pj-nfl-seasons" aria-hidden>
          {SEASONS.map((y, i) => (
            <li key={y} className="xm-y" style={{ "--d": `${i * 80}ms`, "--t": "600ms" } as Vars}>
              <span className="pnum">{y}</span>
            </li>
          ))}
        </ol>
        <span className="pj-nfl-merge xm-wipe" style={{ "--d": "900ms", "--t": "700ms" } as Vars} aria-hidden />
        <ol className="pj-nfl-steps">
          {steps.map((s, i) => (
            <li key={s.title} className="xm-rise" style={{ "--d": `${1300 + i * 220}ms` } as Vars}>
              <b>{s.title}</b>
              <span>{s.body}</span>
            </li>
          ))}
        </ol>
      </div>
    </FigureFrame>
  );
}

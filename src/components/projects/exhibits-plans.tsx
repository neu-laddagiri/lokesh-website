"use client";

import "../scenes/exhibit-preview.css";
import { Fragment } from "react";
import { dotKind } from "@/components/scenes/rifflect-dots";
import { Chevron } from "@/components/v4/shell/chevron";
import { RIFFLECT } from "@/lib/lab/findings";
import { RIFFLECT_TESTS, SHMS_PHASES, SHMS_RISKS, SHMS_TOTAL, type RiskLevel } from "@/lib/project-figures";
import { FigureFrame, type Vars } from "./figure-frame";
import { shmsX } from "./mini-exhibits";

/* ---------- MG 4057: the schedule draws itself ---------- */

const MONTHS = [
  ["2026-06-01", "Jun"],
  ["2026-07-01", "Jul"],
  ["2026-08-01", "Aug"],
  ["2026-09-01", "Sep"],
  ["2026-10-01", "Oct"],
  ["2026-11-01", "Nov"],
  ["2026-12-01", "Dec"],
  ["2027-01-01", "Jan"],
  ["2027-02-01", "Feb"],
] as const;

const ROW = 11;
const DRAW_MS = 2200;

const dateText = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function ShmsGantt() {
  const tasks = SHMS_PHASES.flatMap((p) => p.tasks);
  const critical = tasks.filter((t) => t.critical).length;
  const slack = tasks.filter((t) => !t.critical);
  return (
    <FigureFrame
      title={`${critical} of the ${tasks.length} tasks sit on the critical path`}
      sub={`The Microsoft Project schedule, ${SHMS_TOTAL.workingDays} working days from June 1, 2026 to February 28, 2027. A course case set at a fictional hospital.`}
      caption={`Each bar is one work task, placed on the calendar. Red bars are on the critical path, where any delay moves the February 28 finish. Only ${slack.length} tasks have slack: identifying stakeholders, ordering, receiving, and installing the devices, and configuring the dashboards.`}
      source={
        <>
          Source: my{" "}
          <a href="/documents/mg4057-shms-final-report.pdf" target="_blank" rel="noopener noreferrer">
            final report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          , Appendix B (the Microsoft Project Gantt chart).
        </>
      }
    >
      <div
        className="pj-gantt"
        role="img"
        aria-label={`Schedule of ${tasks.length} work tasks in five phases: ${SHMS_PHASES.map((p) => `${p.name}, ${p.days} working days, ${dateText(p.start)} to ${dateText(p.end)}`).join("; ")}. ${critical} tasks are on the critical path.`}
      >
        <div className="pj-gantt-months" aria-hidden>
          {MONTHS.map(([iso, label]) => (
            <span key={iso} style={{ left: `${shmsX(iso)}%` }}>
              {label}
              {label === "Jun" || label === "Jan" ? (
                <span className="pj-gantt-yr">{label === "Jun" ? " 2026" : " 2027"}</span>
              ) : null}
            </span>
          ))}
        </div>
        {SHMS_PHASES.map((phase) => (
          <div key={phase.name} className="pj-gantt-phase">
            <p className="pj-gantt-ph">
              <b>{phase.name}</b>
              <span className="tnum">{phase.days} working days</span>
            </p>
            <div className="pj-gantt-area" style={{ height: `${phase.tasks.length * ROW + 6}px` }}>
              {MONTHS.map(([iso]) => (
                <span key={iso} className="pj-gantt-gl" style={{ left: `${shmsX(iso)}%` }} aria-hidden />
              ))}
              {phase.tasks.map((task, i) => {
                const left = shmsX(task.start);
                const width = Math.max(0.45, shmsX(task.end, true) - left);
                return (
                  <span
                    key={task.id}
                    className={`pj-gantt-bar xm-x${task.critical ? " is-crit" : ""}`}
                    style={{ left: `${left}%`, width: `${width}%`, top: `${i * ROW + 3}px`, "--d": `${Math.round((left / 100) * DRAW_MS)}ms`, "--t": "520ms" } as Vars}
                  />
                );
              })}
              <span
                className="pj-gantt-ms xm-pop"
                style={{ left: `${shmsX(phase.milestone, true)}%`, "--d": `${Math.round((shmsX(phase.end, true) / 100) * DRAW_MS) + 300}ms`, "--t": "360ms" } as Vars}
                aria-hidden
              />
            </div>
          </div>
        ))}
        <p className="pj-gantt-key" aria-hidden>
          <span className="pj-gantt-swatch is-crit" /> On the critical path
          <span className="pj-gantt-swatch" /> Has slack
          <span className="pj-gantt-swatch is-ms" /> Phase milestone
        </p>
      </div>
      <details className="pj-details">
        <summary>
          All {tasks.length} tasks, with their dates <Chevron />
        </summary>
        <div className="pj-table-wrap">
          {/* On phones each row lays itself out as a block, which takes a table's roles away: so they are written out. */}
          <table className="pj-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col" role="columnheader">
                  Task
                </th>
                <th scope="col" role="columnheader" className="pj-table-num">
                  Working days
                </th>
                <th scope="col" role="columnheader">
                  Start
                </th>
                <th scope="col" role="columnheader">
                  Finish
                </th>
                <th scope="col" role="columnheader">
                  Critical path
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {SHMS_PHASES.map((phase) => (
                <Fragment key={phase.name}>
                  <tr className="pj-table-group" role="row">
                    <th scope="rowgroup" role="rowheader" colSpan={5}>
                      {phase.name}
                    </th>
                  </tr>
                  {phase.tasks.map((task) => (
                    <tr key={task.id} role="row" data-critical={task.critical || undefined}>
                      <td role="cell">{task.name}</td>
                      <td role="cell" className="tnum pj-table-num" data-unit={task.days === 1 ? "day" : "days"}>
                        {task.days}
                      </td>
                      <td role="cell">{dateText(task.start)}</td>
                      <td role="cell" data-to={dateText(task.start) === dateText(task.end) ? "same" : "later"}>
                        {dateText(task.end)}
                      </td>
                      <td role="cell" data-crit>
                        {task.critical ? "Yes" : "No"}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </FigureFrame>
  );
}

/* ---------- MG 4057: the risk register on its grid ---------- */

const LEVELS: readonly RiskLevel[] = ["Low", "Medium", "High"];

/** The order chips drop in: row by row from high impact, left to right. */
const CHIP_ORDER = new Map(
  [...LEVELS]
    .reverse()
    .flatMap((impact) => LEVELS.flatMap((prob) => SHMS_RISKS.filter((r) => r.impact === impact && r.probability === prob)))
    .map((r, i) => [r.id, i + 1] as const),
);

export function ShmsRisks() {
  const high = SHMS_RISKS.filter((r) => r.level === "High");
  return (
    <FigureFrame
      title={`${high.length} of ${SHMS_RISKS.length} risks rated high: EHR integration, GDPR, and cybersecurity`}
      sub="The risk register, placed by probability and impact. Both are the report’s categories, not scores."
      caption={`${high.map((r) => r.id).join(", ")} are high on both probability and impact. The other seven are rated medium overall, including a system outage during deployment: low probability, high impact.`}
      source={
        <>
          Source: my{" "}
          <a href="/documents/mg4057-shms-final-report.pdf" target="_blank" rel="noopener noreferrer">
            final report<span className="sr-only"> (PDF, opens in a new tab)</span>
          </a>
          , section 5.4 (risk register).
        </>
      }
    >
      <div
        className="pj-risk"
        role="img"
        aria-label={`Risks by probability and impact: ${SHMS_RISKS.map((r) => `${r.id} ${r.name}, ${r.probability} probability, ${r.impact} impact, ${r.level} overall`).join("; ")}.`}
      >
        <p className="pj-risk-ytitle">Impact</p>
        <div className="pj-risk-grid">
          {[...LEVELS].reverse().map((impact) => (
            <Fragment key={impact}>
              <span className="pj-risk-rl">{impact}</span>
              {LEVELS.map((prob) => {
                const here = SHMS_RISKS.filter((r) => r.impact === impact && r.probability === prob);
                const hot = impact === "High" && prob === "High";
                return (
                  <div key={prob} className={`pj-risk-cell${hot ? " is-hot" : ""}`}>
                    {here.map((r) => (
                      <span
                        key={r.id}
                        className={`pj-risk-chip xm-pop${r.level === "High" ? " is-high" : ""}`}
                        style={{ "--d": `${(CHIP_ORDER.get(r.id) ?? 0) * 90}ms`, "--t": "420ms" } as Vars}
                      >
                        {r.id}
                      </span>
                    ))}
                  </div>
                );
              })}
            </Fragment>
          ))}
          <span />
          {LEVELS.map((p) => (
            <span key={p} className="pj-risk-cl">
              {p}
            </span>
          ))}
        </div>
        <p className="pj-risk-xtitle">Probability</p>
      </div>
      <ol className="pj-risk-list">
        {SHMS_RISKS.map((r) => (
          <li key={r.id}>
            <b className={r.level === "High" ? "is-high" : undefined}>{r.id}</b> {r.name}
          </li>
        ))}
      </ol>
    </FigureFrame>
  );
}

/* ---------- Rifflect: the funnel and its stability ---------- */

const COLS = 15;
const STEP = 14;

export function RifflectFunnel() {
  const rows = Math.ceil(RIFFLECT.schools / COLS);
  return (
    <FigureFrame
      title={`${RIFFLECT.schools} schools to ${RIFFLECT.shortlist} candidates to ${RIFFLECT.launch} launch campuses`}
      sub={`The ${RIFFLECT.schools} New England schools we screened, one dot each.`}
      caption={`The screen cut ${RIFFLECT.schools} schools to ${RIFFLECT.shortlist} candidates, and one score out of 100, built from eight factors weighted by the client’s own priorities, picked the ${RIFFLECT.launch} launch campuses. Dots are in no order and stand for no particular school; names stay with the client.`}
      source={
        <>
          Source: the{" "}
          <a href="/fbc">
            Rifflect case study
          </a>
          , public counts only.
        </>
      }
    >
      <div
        className="pj-funnel"
        role="img"
        aria-label={`${RIFFLECT.schools} New England schools screened to ${RIFFLECT.shortlist} candidates, then ${RIFFLECT.launch} launch campuses.`}
      >
        <svg className="pj-funnel-dots" viewBox={`0 0 ${COLS * STEP} ${rows * STEP}`} aria-hidden focusable="false">
          {Array.from({ length: RIFFLECT.schools }, (_, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            return (
              <circle
                key={i}
                className={`xp-dot${dotKind(i)}`}
                cx={col * STEP + STEP / 2}
                cy={row * STEP + STEP / 2}
                r={4.6}
                style={{ "--d": `${(col + row) * 16}ms` } as Vars}
              />
            );
          })}
        </svg>
        <ol className="pj-funnel-stages">
          <li className="xm-fade">
            <span className="xp-sw is-all" aria-hidden />
            <b className="pnum">{RIFFLECT.schools}</b>
            <span>New England schools screened</span>
          </li>
          <li className="xm-fade" style={{ "--d": "900ms" } as Vars}>
            <span className="xp-sw is-cand" aria-hidden />
            <b className="pnum">{RIFFLECT.shortlist}</b>
            <span>candidates after the screen</span>
          </li>
          <li className="xm-fade" style={{ "--d": "1500ms" } as Vars}>
            <span className="xp-sw is-launch" aria-hidden />
            <b className="pnum">{RIFFLECT.launch}</b>
            <span>launch campuses, top-scored under the client&rsquo;s priorities</span>
          </li>
        </ol>
      </div>
    </FigureFrame>
  );
}

const SEATS = ["A", "B", "C", "D", "E", "F"];

export function RifflectStability() {
  const { tests, sameSixWon, heldInAll } = RIFFLECT_TESTS;
  const columns = Array.from({ length: tests }, (_, i) => i + 1);
  return (
    <FigureFrame
      title={`${heldInAll} of the ${RIFFLECT.launch} launch schools held in all ${tests} sensitivity tests`}
      sub="Each column is one sensitivity test of the ranking. A filled dot means the school stayed in the top six."
      caption={`The same six schools won in ${sameSixWon} of the ${tests} tests, and ${heldInAll} of them stayed in the top six in every one. The sixth school gave up its seat in the other three. Test order here is arbitrary; the tests’ settings and the schools stay with the client.`}
      source={
        <>
          Source: the{" "}
          <a href="/fbc">
            Rifflect case study
          </a>{" "}
          (&ldquo;the same six schools came out on top in six of them, and five held in all nine&rdquo;).
        </>
      }
    >
      <div
        className="pj-stab"
        role="img"
        aria-label={`Stability grid: schools A to E stayed in the top six in all ${tests} tests; school F stayed in ${sameSixWon} and gave up its seat in ${tests - sameSixWon}.`}
      >
        <div className="pj-stab-row is-head" aria-hidden>
          <span className="pj-stab-l">Test</span>
          {columns.map((c) => (
            <span key={c} className="pj-stab-h pnum">
              {c}
            </span>
          ))}
        </div>
        {SEATS.map((seat, r) => (
          <div key={seat} className="pj-stab-row">
            <span className="pj-stab-l">School {seat}</span>
            {columns.map((c, ci) => {
              const held = r < heldInAll || ci < sameSixWon;
              return (
                <span
                  key={c}
                  className={`pj-stab-cell ${held ? "is-held xm-pop" : "is-out xm-fade"}`}
                  style={{ "--d": `${ci * 110 + r * 30 + (held ? 0 : 500)}ms`, "--t": "380ms" } as Vars}
                />
              );
            })}
          </div>
        ))}
        <p className="pj-stab-key" aria-hidden>
          <span className="pj-stab-cell is-held" /> In the top six
          <span className="pj-stab-cell is-out" /> Another school took the seat
        </p>
      </div>
    </FigureFrame>
  );
}

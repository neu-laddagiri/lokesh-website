"use client";

import "../scenes/exhibit-motion.css";
import "../scenes/exhibit-preview.css";
import "./projects.css";
import type { CSSProperties } from "react";
import { useExhibitMotion } from "@/components/scenes/exhibit-motion";
import { ExhibitPreview } from "@/components/scenes/exhibit-preview";
import { documentsFor } from "@/lib/course-documents";
import { courseColors } from "@/lib/course-colors";
import { classProject, courseOf, termLabel } from "@/lib/course-projects";
import { academicSemesters } from "@/lib/coursework-archive";
import { SHMS_PHASES, SHMS_TOTAL } from "@/lib/project-figures";
import { documentsPublished } from "@/lib/site-facts";
import { MonteCarlo } from "./monte-carlo";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** The small figure beside each entry on /projects. */
export function IndexExhibit({ id }: { id: string }) {
  switch (id) {
    case "shms":
      return <ShmsMini />;
    case "cardedge":
      return <MonteCarlo variant="mini" />;
    case "ig-wrapped":
      return <FlowMini />;
    case "nfl":
      return <SeasonsMini />;
    case "portfolio":
      return <TermsMini />;
    default:
      return classProject(id) && id !== "referee" && id !== "rate-shifts" ? <ClassMini id={id} /> : <ExhibitPreview id={id} />;
  }
}

const DAY = 86_400_000;
const t0 = Date.parse(`${SHMS_TOTAL.start}T00:00:00Z`);
const span = (Date.parse(`${SHMS_TOTAL.end}T00:00:00Z`) - t0) / DAY + 1;
/** Position of a date on the schedule's calendar, in percent. */
export const shmsX = (iso: string, endOfDay = false) =>
  Math.round((((Date.parse(`${iso}T00:00:00Z`) - t0) / DAY + (endOfDay ? 1 : 0)) / span) * 1000) / 10;

const SHORT: Record<string, string> = {
  Initiation: "Initiation",
  Planning: "Planning",
  Execution: "Execution",
  "Training and go-live": "Training",
  "Post-go-live support": "Support",
};

function ShmsMini() {
  const ref = useExhibitMotion<HTMLElement>();
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-gantt"
        role="img"
        aria-label={`The schedule’s five phases in working days: ${SHMS_PHASES.map((p) => `${p.name} ${p.days}`).join(", ")}. ${SHMS_TOTAL.workingDays} working days from June 1, 2026 to February 28, 2027.`}
      >
        {SHMS_PHASES.map((phase, i) => {
          const left = shmsX(phase.start);
          const right = shmsX(phase.end, true);
          return (
            <div key={phase.name} className="xp-g-row">
              <span className="xp-g-name">{SHORT[phase.name] ?? phase.name}</span>
              <span className="xp-g-days tnum">{phase.days}</span>
              <span className="xp-g-track">
                <span
                  className="xp-g-bar xm-x"
                  style={{ left: `${left}%`, width: `${Math.max(1.2, right - left)}%`, "--d": `${i * 220}ms`, "--t": "620ms" } as Vars}
                />
              </span>
            </div>
          );
        })}
        <div className="xp-g-axis" aria-hidden>
          <span>Jun 2026</span>
          <span>Feb 2027</span>
        </div>
      </div>
      <figcaption className="xp-cap">Working days per phase, placed on the calendar.</figcaption>
    </figure>
  );
}

function FlowMini() {
  const ref = useExhibitMotion<HTMLElement>();
  const steps = ["Your export (ZIP)", "Parsed in the browser", "Charts and scores"];
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-flow"
        role="img"
        aria-label="Your Instagram export is parsed in the browser into charts and scores, all on your device. Only an opt-in cloud save of the parsed analysis leaves it, never the ZIP or media."
      >
        <div className="xp-flow-device xm-fade" style={{ "--t": "500ms" } as Vars}>
          <span className="xp-flow-tag">Stays on your device</span>
          <ol className="xp-flow-steps">
            {steps.map((s, i) => (
              <li key={s} className="xm-rise" style={{ "--d": `${150 + i * 260}ms` } as Vars}>
                {s}
              </li>
            ))}
          </ol>
        </div>
        <p className="xp-flow-out xm-fade" style={{ "--d": "1000ms" } as Vars}>
          Opt-in cloud save: the parsed analysis only, never the ZIP or media
        </p>
      </div>
      <figcaption className="xp-cap">What leaves the device, and what never does.</figcaption>
    </figure>
  );
}

const SEASONS = Array.from({ length: 10 }, (_, i) => 2013 + i);

function SeasonsMini() {
  const ref = useExhibitMotion<HTMLElement>();
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-nfl"
        role="img"
        aria-label="Ten seasons, 2013 to 2022, merged into one modeling dataset, then a scikit-learn model and a Panel and Plotly dashboard."
      >
        <div className="xp-nfl-seasons" aria-hidden>
          {SEASONS.map((year, i) => (
            <span key={year} className="xp-nfl-s xm-y" style={{ "--d": `${i * 70}ms`, "--t": "520ms" } as Vars} />
          ))}
        </div>
        <div className="xp-nfl-years" aria-hidden>
          <span>2013</span>
          <span>2022</span>
        </div>
        <span className="xp-nfl-brace xm-wipe" style={{ "--d": "760ms", "--t": "600ms" } as Vars} aria-hidden />
        <ol className="xp-nfl-steps">
          {["One dataset", "scikit-learn model", "Dashboard"].map((s, i) => (
            <li key={s} className="xm-rise" style={{ "--d": `${1100 + i * 180}ms` } as Vars}>
              {s}
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="xp-cap">One block per season of salary and results data.</figcaption>
    </figure>
  );
}

const SHORT_TERM = (label: string) =>
  label
    .replace("Summer Full ", "Su ")
    .replace("Summer I ", "Su ")
    .replace("Fall ", "Fa ")
    .replace("Spring ", "Sp ")
    .replace(/20(\d\d)$/, "$1");

/**
 * Documents published per term, so the bars add up to the row's number:
 * each term's courses, counted in course-documents.ts.
 */
function TermsMini() {
  const ref = useExhibitMotion<HTMLElement>();
  const terms = academicSemesters.map((t) => ({
    label: t.label,
    short: SHORT_TERM(t.label),
    n: t.courses.reduce((sum, c) => sum + documentsFor(c.code).length, 0),
  }));
  const max = Math.max(...terms.map((t) => t.n));
  // Headroom over the tallest bar for its count label.
  const top = Math.ceil((max * 1.2) / 5) * 5;
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div
        className="xp-terms"
        role="img"
        aria-label={`Documents published per term, counted from the site’s data files: ${terms.map((t) => `${t.label} ${t.n}`).join(", ")}. ${documentsPublished} in all.`}
      >
        <div className="xp-terms-plot">
          {terms.map((t, i) => (
            <div key={t.label} className="xp-terms-col">
              <span className="xp-terms-n pnum xm-fade" style={{ "--d": `${300 + i * 90}ms` } as Vars}>
                {t.n}
              </span>
              <span
                className="xp-terms-bar xm-y"
                style={{ height: `${(t.n / top) * 100}%`, "--d": `${i * 90}ms`, "--t": "700ms" } as Vars}
              />
            </div>
          ))}
        </div>
        <div className="xp-terms-axis" aria-hidden>
          {terms.map((t) => (
            <span key={t.label}>{t.short}</span>
          ))}
        </div>
      </div>
      <figcaption className="xp-cap">
        {`Documents per term, ${documentsPublished} in all, counted from the site’s data files at build time.`}
      </figcaption>
    </figure>
  );
}

/** A class project's figure: its course as a coloured chip, and up to three of the course page's key numbers. */
function ClassMini({ id }: { id: string }) {
  const ref = useExhibitMotion<HTMLElement>();
  const p = classProject(id)!;
  const c = courseOf(p);
  const color = courseColors[c.slug]?.accent ?? "var(--ink)";
  const keys = (c.featured.keyNumbers ?? []).slice(0, 3);
  return (
    <figure ref={ref} className="xp" data-xp="ssr">
      <div className="xp-class" style={{ "--c": color } as Vars}>
        <p className="xp-class-chip xm-fade">
          <span>{c.code}</span>
          <span>{termLabel(c.term)}</span>
        </p>
        {keys.length ? (
          <dl className="xp-class-keys">
            {keys.map((k, i) => (
              <div key={k.label} className="xm-fade" style={{ "--d": `${200 + i * 90}ms` } as Vars}>
                <dt>{k.label}</dt>
                <dd className="pnum">{k.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="xp-class-badge xm-fade">{c.featured.badge}</p>
        )}
      </div>
      <figcaption className="xp-cap">{`From ${c.code}, ${c.title}.`}</figcaption>
    </figure>
  );
}

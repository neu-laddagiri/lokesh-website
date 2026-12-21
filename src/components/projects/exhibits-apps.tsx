"use client";

import Link from "next/link";
import { documentsFor } from "@/lib/course-documents";
import { academicSemesters } from "@/lib/coursework-archive";
import { coursesCompleted, documentsPublished, termsCompleted } from "@/lib/site-facts";
import { FigureFrame, type Vars } from "./figure-frame";

/* ---------- IG Wrapped: what leaves the device ---------- */

export function PrivacyFlow() {
  const local = [
    { title: "Your Instagram export", body: "A ZIP or JSON files, in formats that vary by region and app version." },
    { title: "Parsed in your browser", body: "With JSZip, on your device. Nothing is uploaded to do it." },
    { title: "Your analysis", body: "A social graph of follows, DMs, and interactions, day-by-hour heatmaps, and monthly timelines." },
  ];
  const optIn = [
    { title: "Cloud save", body: "The parsed analysis, on Supabase. Never the original ZIP, media, or full message history." },
    { title: "Analyst chat", body: "Aggregated metrics by default. Message access only if you opt in, behind a disclaimer." },
    { title: "Written summaries", body: "Off by default, behind a consent toggle." },
  ];
  return (
    <FigureFrame
      title="What leaves your device, and what never does"
      sub="How IG Wrapped handles an Instagram export. No numbers here: the app ships with synthetic demo data, and nobody's real data is shown."
      caption="The export is read and analyzed inside the browser, so the raw file never leaves the device. Anything that does leave is opt-in and is the parsed analysis, never the ZIP. A fail-closed Presentation Mode also hides identity, DM, and search views while you share your screen."
      source={
        <>
          Try it with the demo data:{" "}
          <a href="https://ig-wrapped-snowy.vercel.app" target="_blank" rel="noopener noreferrer">
            the live app<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </>
      }
    >
      <div
        className="pj-flow"
        role="img"
        aria-label="On your device: the Instagram export is parsed in the browser into your analysis, and the ZIP, media, and full message history stay there. Only if you opt in: a cloud save of the parsed analysis, an analyst chat limited to aggregated metrics by default, and written summaries that are off by default."
      >
        <div className="pj-flow-device xm-fade" style={{ "--t": "500ms" } as Vars}>
          <p className="pj-flow-tag">On your device</p>
          <div className="pj-flow-track">
            <span className="pj-flow-line xm-y" style={{ "--d": "200ms", "--t": "1400ms" } as Vars} aria-hidden />
            <span className="pj-flow-packet" aria-hidden />
            <ol className="pj-flow-steps">
              {local.map((s, i) => (
                <li key={s.title} className="xm-rise" style={{ "--d": `${200 + i * 480}ms` } as Vars}>
                  <b>{s.title}</b>
                  <span>{s.body}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className="pj-flow-stay xm-fade" style={{ "--d": "1700ms" } as Vars}>
            Stays here: the ZIP, media, and full message history.
          </p>
        </div>
        <div className="pj-flow-out">
          <p className="pj-flow-tag is-out xm-fade" style={{ "--d": "1900ms" } as Vars}>
            Only if you opt in
          </p>
          <ul className="pj-flow-optin">
            {optIn.map((s, i) => (
              <li key={s.title} className="xm-rise" style={{ "--d": `${2000 + i * 160}ms` } as Vars}>
                <b>{s.title}</b>
                <span>{s.body}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </FigureFrame>
  );
}

/* ---------- This site: counts from data files ---------- */

/**
 * Documents published per term (each term's courses, counted in
 * course-documents.ts), so the figure adds up to the page title's number.
 */
export function SourceOfTruth() {
  const terms = academicSemesters.map((t) => ({
    label: t.label,
    n: t.courses.reduce((sum, c) => sum + documentsFor(c.code).length, 0),
  }));
  const cumulative = terms.map((_, i) => terms.slice(0, i + 1).reduce((sum, t) => sum + t.n, 0));
  const top = Math.ceil(documentsPublished / 5) * 5;
  const colW = 100 / terms.length;
  const points = cumulative.map((c, i) => `${((i + 0.5) * colW * 10).toFixed(1)} ${(1000 - (c / top) * 1000).toFixed(1)}`);
  return (
    <FigureFrame
      title="Every count on this site is written once, in a data file"
      sub="Documents published per term, counted from the site's data files when it builds."
      caption={`Each column counts the documents published for a term's courses, and the line is the running total, ending at ${documentsPublished}. The home page, the archive, and this page all read those same files, so they can't disagree.`}
      source={
        <>
          Browse{" "}
          <Link href="/coursework">the coursework archive</Link>, where the {documentsPublished} published documents live.
        </>
      }
    >
      <div
        className="pj-sot"
        role="img"
        aria-label={`Documents published per term: ${terms.map((t) => `${t.label} ${t.n}`).join(", ")}. Running total ${cumulative.join(", ")}. ${documentsPublished} documents across ${coursesCompleted} courses and ${termsCompleted} terms.`}
      >
        <dl className="pj-sot-facts">
          <div>
            <dt>Courses</dt>
            <dd className="pnum">
              <span data-count={coursesCompleted} data-ms={1100}>
                {coursesCompleted}
              </span>
            </dd>
          </div>
          <div>
            <dt>Documents published</dt>
            <dd className="pnum">
              <span data-count={documentsPublished} data-ms={1100}>
                {documentsPublished}
              </span>
            </dd>
          </div>
          <div>
            <dt>Terms</dt>
            <dd className="pnum">
              <span data-count={termsCompleted} data-ms={900}>
                {termsCompleted}
              </span>
            </dd>
          </div>
        </dl>
        <div className="pj-sot-chart">
          <div className="pj-sot-plot">
            {[0, top / 2, top].map((t) => (
              <span key={t} className="pj-sot-gy" style={{ bottom: `${(t / top) * 100}%` }}>
                <span>{t}</span>
              </span>
            ))}
            {terms.map((t, i) => (
              <div key={t.label} className="pj-sot-col" style={{ left: `${i * colW}%`, width: `${colW}%` }}>
                <span
                  className="pj-sot-bar xm-y"
                  style={{ height: `${(t.n / top) * 100}%`, "--d": `${i * 110}ms`, "--t": "760ms" } as Vars}
                />
                <span className="pj-sot-n pnum xm-fade" style={{ bottom: `${(t.n / top) * 100}%`, "--d": `${300 + i * 110}ms` } as Vars}>
                  {t.n}
                </span>
              </div>
            ))}
            <div className="pj-sot-linewrap xm-wipe" style={{ "--d": "700ms", "--t": "1300ms" } as Vars} aria-hidden>
              <svg className="pj-sot-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" focusable="false">
                <path className="pj-sot-line" d={`M${points.join("L")}`} />
              </svg>
            </div>
            {cumulative.map((c, i) => (
              <span key={i} aria-hidden>
                <span
                  className="pj-sot-pt xm-pop"
                  style={{ left: `${(i + 0.5) * colW}%`, bottom: `${(c / top) * 100}%`, "--d": `${800 + i * 230}ms`, "--t": "360ms" } as Vars}
                />
                <span
                  className="pj-sot-cum pnum xm-fade"
                  style={{ left: `${(i + 0.5) * colW}%`, bottom: `${(c / top) * 100}%`, "--d": `${900 + i * 230}ms` } as Vars}
                >
                  {c}
                </span>
              </span>
            ))}
          </div>
          <div className="pj-sot-axis" aria-hidden>
            {terms.map((t) => (
              <span key={t.label}>{t.label}</span>
            ))}
          </div>
          <p className="pj-sot-key" aria-hidden>
            <span className="pj-sot-swatch" /> Documents that term
            <span className="pj-sot-swatch is-line" /> Running total
          </p>
        </div>
      </div>
    </FigureFrame>
  );
}

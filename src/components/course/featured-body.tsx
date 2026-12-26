import { CountUp } from "@/components/motion/count-up";
import type { CourseData, FeaturedProject } from "@/lib/course-schema";
import { ExhibitFigure } from "./exhibits";
import "./course.css";

/**
 * A course's featured project, in full: the situation, Lokesh's part, the key numbers, the exhibits, the findings
 * and the result, with links to its documents. The project's own page shows this (for class projects); the course
 * page shows it only for a featured item that is not a project (FINA 2201's toolkit).
 */
export function FeaturedBody({
  course,
  f,
  keyNumbers = true,
  said = "",
}: {
  course: CourseData;
  f: FeaturedProject;
  /** Off where the page already shows the key numbers (the project page's header). */
  keyNumbers?: boolean;
  /** What stands under the page's title: where the write-up opens with the same words, they are not printed again. */
  said?: string;
}) {
  const docs = new Map(course.deliverables.map((d) => [d.id, d]));
  const situation = f.situation.map((p) => (said && p.startsWith(said) ? p.slice(said.length).trim() : p)).filter(Boolean);
  return (
    <>
      <div className="crs-featured">
        <div className="crs-prose">
          {situation.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {f.role.length ? (
            <>
              <h3 className="crs-h3">My part</h3>
              <ul className="crs-bullets">
                {f.role.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        {keyNumbers && f.keyNumbers?.length ? <KeyNumbers f={f} /> : null}
      </div>

      {f.exhibits?.length ? (
        <div className="crs-exhibits">
          {f.exhibits.map((e) => (
            <ExhibitFigure key={e.id} exhibit={e} />
          ))}
        </div>
      ) : null}

      {f.facets?.length ? (
        <ul className="crs-facets">
          {f.facets.map((fa) => (
            <li key={fa.title}>
              <h3 className="crs-h3">{fa.title}</h3>
              <p>{fa.body}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {f.findings?.length ? (
        <ol className="crs-findings">
          {f.findings.map((fi) => (
            <li key={fi.body}>
              {fi.title ? <h3 className="crs-h3">{fi.title}</h3> : null}
              <p>{fi.body}</p>
            </li>
          ))}
        </ol>
      ) : null}

      {f.result ? (
        <div className="crs-result">
          <h3 className="crs-h3">What it adds up to</h3>
          <p>{f.result}</p>
        </div>
      ) : null}

      {f.links?.length ? (
        <p className="crs-actions">
          {f.links.map((l) => {
            const href = l.deliverable ? docs.get(l.deliverable)?.href : l.href;
            if (!href) return null;
            return (
              <a key={l.label} href={href} target="_blank" rel="noopener noreferrer" className="btn-primary press crs-btn">
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            );
          })}
        </p>
      ) : null}
    </>
  );
}

/** The featured project's key numbers, counting up where the value is a plain number. */
export function KeyNumbers({ f, limit }: { f: FeaturedProject; limit?: number }) {
  const keys = (f.keyNumbers ?? []).slice(0, limit ?? undefined);
  return (
    <dl className="crs-keynums">
      {keys.map((k) => {
        const n = Number(k.value.replace(/,/g, ""));
        return (
          <div key={k.label}>
            <dt>{k.label}</dt>
            <dd>{/^\d[\d,]*$/.test(k.value) && Number.isFinite(n) ? <CountUp value={n} /> : k.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

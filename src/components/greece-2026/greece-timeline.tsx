import { greeceTimeline } from "@/lib/greece-2026";
import { GreeceSectionHead } from "./section-label";

/**
 * The five weeks as a dated list. Where scroll timelines exist, the rail
 * fills and each stop lights as it reaches the middle of the screen (CSS
 * only, greece-2026.css); everywhere else it is a plain list.
 */
export function GreeceTimeline() {
  return (
    <section id="timeline" className="wrap section-pad scroll-mt-24" aria-labelledby="timeline-title">
      <GreeceSectionHead id="timeline-title" title="How the five weeks ran" />

      <ol className="gr-timeline">
        {greeceTimeline.map((item) => (
          <li key={item.id} className="gr-stop">
            <span className="gr-stop__dot" aria-hidden />
            <p className="gr-stop__date pnum">{item.date}</p>
            <div>
              <h3 className="gr-stop__label">{item.label}</h3>
              <p className="gr-stop__text">{item.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

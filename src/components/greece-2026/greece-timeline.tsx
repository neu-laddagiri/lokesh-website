import { greeceTimeline } from "@/lib/greece-2026";
import { GreeceSectionHead } from "./section-label";

/**
 * The five weeks as a dated list. Each stop lights as it comes in (data-mark, reveal-observer.tsx), and the rail
 * fills from it to the next; both stay that way (greece-2026.css). Without scripts it is a plain list.
 */
export function GreeceTimeline() {
  return (
    <section id="timeline" className="wrap section-pad scroll-mt-24" aria-labelledby="timeline-title">
      <GreeceSectionHead id="timeline-title" title="How the five weeks ran" />

      <ol className="gr-timeline">
        {greeceTimeline.map((item) => (
          <li key={item.id} className="gr-stop" data-mark>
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

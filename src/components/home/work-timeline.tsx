"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import type { ExperienceEntry } from "@/lib/site-facts";

/**
 * Work as a timeline whose spine draws as you read down it. Each entry's node
 * fills in red once it crosses the middle of the screen (data-reveal), so the
 * line and the nodes always agree about where you are.
 */
export function WorkTimeline({
  entries,
  extra,
}: {
  entries: readonly ExperienceEntry[];
  /** Rendered under the first entry (the co-op search). */
  extra?: React.ReactNode;
}) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.6", "end 0.6"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });

  return (
    <div className="work-timeline">
      <div className="wt-spine" aria-hidden>
        <motion.div className="wt-spine-fill" style={{ scaleY }} />
      </div>
      <ol ref={ref} className="wt-list">
        {entries.map((job, i) => (
          <li key={`${job.org}-${job.role}`} className="wt-item" data-reveal="">
            <span className="wt-node" aria-hidden />
            <p className="wt-period tnum">{job.period}</p>
            <div>
              <h3 className="wt-role">
                {job.role}
                <span className="wt-org">{job.org}</span>
              </h3>
              <ul className="wt-points">
                {job.points.slice(0, i === 0 ? 2 : 2).map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              {job.href ? (
                <Link href={job.href} transitionTypes={["nav-forward"]} className="wt-more">
                  {job.linkLabel ?? "Read more"}
                </Link>
              ) : null}
              {i === 0 ? extra : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

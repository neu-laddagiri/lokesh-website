"use client";

import "./projects.css";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import Link from "next/link";
import { useState, ViewTransition } from "react";
import { CountUp } from "@/components/motion/count-up";
import type { CaseEntry, CaseKind, CaseLink } from "@/lib/project-cases";
import { IndexExhibit } from "./mini-exhibits";

type FilterId = "all" | CaseKind;

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 360, damping: 38, mass: 1 } as const;

/**
 * The project list with its filter pills. Choosing a pill slides a highlight
 * to it; entries that leave fade out while the rest glide to their new places
 * (FLIP through framer-motion's layout animations). Reduced motion keeps the
 * filtering and drops the movement (MotionConfig in the theme provider).
 * Each title carries a view-transition name, so it morphs into the heading of
 * the page it opens.
 */
export function ProjectIndex({
  entries,
  filters,
}: {
  entries: readonly CaseEntry[];
  filters: readonly { id: FilterId; label: string }[];
}) {
  const [filter, setFilter] = useState<FilterId>("all");
  const shown = filter === "all" ? entries : entries.filter((e) => e.kind === filter);
  const label = filters.find((f) => f.id === filter)?.label ?? "All";

  return (
    <>
      <div className="pj-pills" role="group" aria-label="Show projects by kind">
        <LayoutGroup id="pj-pills">
          {filters.map((f) => {
            const on = f.id === filter;
            const n = f.id === "all" ? entries.length : entries.filter((e) => e.kind === f.id).length;
            return (
              <button
                key={f.id}
                type="button"
                className="pj-pill press"
                aria-pressed={on}
                onClick={() => setFilter(f.id)}
              >
                {on ? (
                  <motion.span layoutId="pj-pill-on" className="pj-pill-on" style={{ borderRadius: 8 }} transition={SPRING} />
                ) : null}
                <span>{f.label}</span>
                <span className="pj-pill-n pnum">{n}</span>
              </button>
            );
          })}
        </LayoutGroup>
      </div>
      <p className="sr-only" aria-live="polite">
        {filter === "all" ? `Showing all ${shown.length} projects` : `Showing ${shown.length} projects: ${label}`}
      </p>
      <ol className="pj-list">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((entry) => (
            <motion.li
              key={entry.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.16, ease: EASE } }}
              transition={{ layout: SPRING, opacity: { duration: 0.28, ease: EASE }, scale: { duration: 0.28, ease: EASE } }}
            >
              <Entry entry={entry} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </>
  );
}

function Entry({ entry }: { entry: CaseEntry }) {
  const caseLink = entry.href.startsWith("/projects/") ? [{ label: "Case page", href: entry.href }] : [];
  return (
    <article className="pj-entry" aria-labelledby={`pj-${entry.id}`}>
      <div className="pj-entry-main">
        <ViewTransition name={entry.vt} share="morph" default="none">
          <h2 className="pj-entry-title" id={`pj-${entry.id}`}>
            <Link href={entry.href} transitionTypes={["nav-forward"]} className="pj-entry-link">
              {entry.title}
            </Link>
          </h2>
        </ViewTransition>
        <p className="pj-entry-meta">{entry.meta}</p>
        <p className="pj-entry-summary">{entry.summary}</p>
        <ul className="pj-links">
          {[...caseLink, ...entry.links].map((link) => (
            <li key={`${link.label}-${link.href}`}>
              <EntryLink link={link} />
            </li>
          ))}
        </ul>
      </div>
      <div className="pj-entry-side">
        {entry.stat ? (
          <div className="pj-entry-stat">
            <p className="pj-entry-n">
              {entry.stat.prefix ? <span className="pj-n-pre">{entry.stat.prefix}</span> : null}
              <CountUp value={entry.stat.value} suffix={entry.stat.suffix ?? ""} />
            </p>
            <p className="pj-entry-unit">{entry.stat.unit}</p>
          </div>
        ) : null}
        <div className="pj-entry-fig">
          <IndexExhibit id={entry.exhibit} />
        </div>
      </div>
    </article>
  );
}

export function EntryLink({ link }: { link: CaseLink }) {
  if (link.href.endsWith(".pdf")) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer">
        {link.label}
        <span className="sr-only"> (PDF, opens in a new tab)</span>
      </a>
    );
  }
  if (link.href.startsWith("/")) {
    return (
      <Link href={link.href} transitionTypes={["nav-forward"]}>
        {link.label}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer">
      {link.label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

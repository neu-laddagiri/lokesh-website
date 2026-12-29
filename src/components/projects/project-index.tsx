"use client";

import "./projects.css";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { CountUp } from "@/components/motion/count-up";
import type { CaseEntry, CaseKind } from "@/lib/project-cases";
import { scrollWas } from "@/components/v4/shell/scroll-place";
import { IndexExhibit } from "./mini-exhibits";
import { EntryLink } from "./entry-link";

type FilterId = "all" | CaseKind;

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 360, damping: 38, mass: 1 } as const;

function onHash(changed: () => void) {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
}

/**
 * The project list with its filter pills. An address that ends in a kind (/projects#analysis, where the dividers in the
 * home page's drawer lead) opens it filtered. Choosing a pill slides a highlight
 * to it; entries that leave fade out while the rest glide to their new places
 * (FLIP through framer-motion's layout animations). Reduced motion keeps the
 * filtering and drops the movement (its own MotionConfig).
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
  const linked = useSyncExternalStore(onHash, () => location.hash.slice(1), () => "");
  const [picked, setPicked] = useState<FilterId | null>(null);
  const filter = picked ?? filters.find((f) => f.id === linked)?.id ?? "all";
  const shown = filter === "all" ? entries : entries.filter((e) => e.kind === filter);
  const label = filters.find((f) => f.id === filter)?.label ?? "All";
  const row = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);

  /** Picked from the middle of the list, the new one is read from its start: right under the row, which stays. */
  const pick = (id: FilterId, pill: HTMLElement) => {
    setPicked(id);
    pill.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    const under = row.current?.getBoundingClientRect().bottom ?? 0;
    const top = list.current?.getBoundingClientRect().top ?? under;
    if (top < under - 1) scrollWas(scrollY + top - under);
  };

  return (
    <MotionConfig reducedMotion="user">
      <>
        <div ref={row} className="pj-pills" role="group" aria-label="Show projects by kind">
          {/* Where an address with a kind scrolls to: the row's top, so every pill is in view. */}
          {filters.map((f) => (f.id === "all" ? null : <span key={f.id} id={f.id} className="pj-at" aria-hidden="true" />))}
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
                  onClick={(e) => pick(f.id, e.currentTarget)}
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
        <ol ref={list} className="pj-list">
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
    </MotionConfig>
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

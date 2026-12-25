"use client";

import { AnimatePresence, LayoutGroup, MotionConfig, motion, useIsPresent, useReducedMotion, type Transition } from "framer-motion";
import Link from "next/link";
import { createContext, use, useEffect, useId, useRef, useState, ViewTransition, type ReactNode } from "react";
import {
  COURSES,
  MAX_PER_TERM,
  SUBJECT_GROUPS,
  TERMS,
  TOTAL_COURSES,
  plural,
  sortCourses,
  type GroupId,
  type SortDir,
  type SortKey,
  type TranscriptCourse,
} from "./transcript-data";
import "./transcript.css";

type Filter = "all" | GroupId;
type View = "grid" | "table";
type Sort = { key: SortKey; dir: SortDir };
/** idle: resting. pending: waiting below the fold. running: columns landing. */
type Phase = "idle" | "pending" | "running";

const EASE = [0.22, 1, 0.36, 1] as const;
/** Rows and cards on their way to another place start as gently as they stop. */
const GLIDE: Transition = { duration: 0.42, ease: [0.65, 0, 0.35, 1] };
const SPRING: Transition = { type: "spring", stiffness: 380, damping: 34 };
const INSTANT: Transition = { duration: 0 };

/**
 * The term-by-term build: one term every TERM_MS, rows ROW_MS apart, then
 * each row's document count fades in (timings mirror transcript.css).
 */
const TERM_MS = 150;
const ROW_MS = 40;
const LAND_MS = 420;
const COUNT_MS = 160 + 300;

const COLUMNS: readonly { key: SortKey; label: string; first: SortDir }[] = [
  { key: "code", label: "Code", first: "asc" },
  { key: "title", label: "Title", first: "asc" },
  { key: "term", label: "Term", first: "asc" },
  { key: "made", label: "What I made", first: "asc" },
  { key: "docs", label: "Documents", first: "desc" },
];

/** On phones the pills sit in a swipeable strip: scroll it (only it) so the chosen pill shows whole. */
function revealInStrip(pill: HTMLElement, reduce: boolean) {
  const strip = pill.parentElement;
  if (!strip || strip.scrollWidth <= strip.clientWidth) return;
  const p = pill.getBoundingClientRect();
  const s = strip.getBoundingClientRect();
  const edge = 24;
  const behavior = reduce ? "auto" : "smooth";
  if (p.left < s.left + edge) strip.scrollBy({ left: p.left - s.left - edge, behavior });
  else if (p.right > s.right - edge) strip.scrollBy({ left: p.right - s.right + edge, behavior });
}

function sortCaption({ key, dir }: Sort): string {
  const asc = dir === "asc";
  switch (key) {
    case "code":
      return `Sorted by code, ${asc ? "A to Z" : "Z to A"}`;
    case "title":
      return `Sorted by title, ${asc ? "A to Z" : "Z to A"}`;
    case "term":
      return `Sorted by term, ${asc ? "oldest first" : "newest first"}`;
    case "made":
      return `Sorted by what I made, ${asc ? "A to Z" : "Z to A"}`;
    case "docs":
      return `Sorted by documents, ${asc ? "fewest first" : "most first"}`;
  }
}

/**
 * The coursework transcript. Terms run left to right as columns of course
 * rows under hairlines (stacked one above the other on narrow screens);
 * subject filters reflow them with FLIP (leavers fade, the rest glide), and a
 * table view sorts by any column. Each row's code morphs into its course
 * page's header on navigation.
 *
 * The server HTML is the full resting state: every course, every count.
 */
export function Transcript({ variant = "home" }: { variant?: "home" | "full" }) {
  const reduce = useReducedMotion() ?? false;
  const uid = useId();
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("grid");
  const [sort, setSort] = useState<Sort>({ key: "term", dir: "asc" });
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(TERMS.length);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const stopCascade = useRef<() => void>(() => {});

  // The term-by-term build runs once, when the grid first scrolls into view.
  // If any part of the scene (controls and counts included) is on screen at
  // load, it stays still, as it does for reduced motion.
  useEffect(() => {
    const el = gridRef.current;
    const root = rootRef.current;
    if (!el || !root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (root.getBoundingClientRect().top < window.innerHeight) return;

    const timers: number[] = [];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      io.disconnect();
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      setPhase("idle");
      setStep(TERMS.length);
    };
    stopCascade.current = finish;

    const frame = requestAnimationFrame(() => {
      setPhase("pending");
      setStep(0);
    });
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        setPhase("running");
        TERMS.forEach((_, i) => timers.push(window.setTimeout(() => setStep(i + 1), i * TERM_MS + 120)));
        const total = (TERMS.length - 1) * TERM_MS + (MAX_PER_TERM - 1) * ROW_MS + Math.max(LAND_MS, COUNT_MS) + 80;
        timers.push(window.setTimeout(finish, total));
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return finish;
  }, []);

  const choose = (next: Filter) => {
    stopCascade.current();
    setFilter(next);
  };
  const switchView = (next: View) => {
    stopCascade.current();
    setView(next);
  };
  const onSort = (key: SortKey) => {
    const col = COLUMNS.find((c) => c.key === key);
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: col?.first ?? "asc" },
    );
  };

  const shown = filter === "all" ? COURSES : COURSES.filter((c) => c.group === filter);
  const shownDocs = shown.reduce((n, c) => n + c.docs.length, 0);
  const building = phase !== "idle";
  const builtTerm = step > 0 ? TERMS[step - 1] : null;
  const showCourses = building ? (builtTerm?.cumulativeCourses ?? 0) : shown.length;
  const showDocs = building ? (builtTerm?.cumulativeDocs ?? 0) : shownDocs;

  const pills = [
    { id: "all" as Filter, label: "All", count: TOTAL_COURSES },
    ...SUBJECT_GROUPS.map((g) => ({ id: g.id as Filter, label: g.label, count: g.count })),
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className={`tx tx--${variant}`} data-view={view}>
        <LayoutGroup id={`tx-${variant}`}>
          <div className="wrap tx-controls">
            <motion.div className="tx-filters" role="group" aria-label="Filter courses by subject" layoutScroll>
              {pills.map((p) => {
                const on = filter === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="tx-pill press"
                    aria-pressed={on}
                    onClick={(event) => {
                      revealInStrip(event.currentTarget, reduce);
                      choose(p.id);
                    }}
                  >
                    {on ? (
                      <motion.span layoutId="tx-pill" className="tx-pill-bg" transition={reduce ? INSTANT : SPRING} />
                    ) : null}
                    <span>{p.label}</span>
                    <span className="tx-pill-n pnum">{p.count}</span>
                  </button>
                );
              })}
            </motion.div>
            <div className="tx-toggle" role="group" aria-label="Show courses as">
              {(["grid", "table"] as const).map((v) => {
                const on = view === v;
                return (
                  <button
                    key={v}
                    type="button"
                    className="tx-seg press"
                    aria-pressed={on}
                    onClick={() => switchView(v)}
                  >
                    {on ? (
                      <motion.span layoutId="tx-seg" className="tx-seg-bg" transition={reduce ? INSTANT : SPRING} />
                    ) : null}
                    <ViewIcon kind={v} />
                    <span>{v === "grid" ? "Grid" : "Table"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="wrap">
            <p className="tx-summary" aria-hidden>
              Showing <Roll value={showCourses} reduce={reduce} /> of {TOTAL_COURSES} courses,{" "}
              <Roll value={showDocs} reduce={reduce} /> {plural(showDocs, "document", "documents")}
            </p>
            <p className="sr-only" aria-live="polite" aria-atomic="true">
              Showing {shown.length} of {TOTAL_COURSES} courses, {shownDocs}{" "}
              {plural(shownDocs, "document", "documents")}
            </p>
          </div>

          {/* One fades in over the other, which goes a little faster. */}
          <AnimatePresence mode="popLayout" initial={false}>
            {view === "grid" ? (
              <motion.div
                key="grid"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: reduce ? INSTANT : { duration: 0.14, ease: EASE } }}
                transition={reduce ? INSTANT : { duration: 0.2, ease: EASE }}
              >
                <Shown>
                  <Grid filter={filter} reduce={reduce} phase={phase} gridRef={gridRef} uid={uid} />
                </Shown>
              </motion.div>
            ) : (
              <motion.div
                key="table"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: reduce ? INSTANT : { duration: 0.14, ease: EASE } }}
                transition={reduce ? INSTANT : { duration: 0.2, ease: EASE }}
              >
                <Shown>
                  <Table courses={shown} sort={sort} onSort={onSort} reduce={reduce} />
                </Shown>
              </motion.div>
            )}
          </AnimatePresence>
        </LayoutGroup>

        {variant === "home" ? (
          <div className="wrap tx-more">
            <Link href="/coursework" transitionTypes={["nav-forward"]} className="btn-quiet">
              Every term, with course descriptions and instructors
            </Link>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------------ */
/* Grid                                                                     */
/* ------------------------------------------------------------------------ */

function Grid({
  filter,
  reduce,
  phase,
  gridRef,
  uid,
}: {
  filter: Filter;
  reduce: boolean;
  phase: Phase;
  gridRef: React.RefObject<HTMLDivElement | null>;
  uid: string;
}) {
  return (
    <div className="wrap">
      <div
        ref={gridRef}
        className="tx-grid"
        data-phase={phase}
        style={{ "--rows": MAX_PER_TERM } as React.CSSProperties}
      >
        {TERMS.map((term) => {
          const courses = filter === "all" ? term.courses : term.courses.filter((c) => c.group === filter);
          const docs = courses.reduce((n, c) => n + c.docs.length, 0);
          const filtered = courses.length !== term.courses.length;
          const headingId = `${uid}-${term.id}`;
          return (
            // Stacked on narrow screens, a term moves up when the ones above it
            // lose rows, so it glides with them. Side by side it never moves.
            <motion.div
              key={term.id}
              layout={reduce ? false : "position"}
              transition={reduce ? INSTANT : GLIDE}
              className="tx-col"
              role="group"
              aria-labelledby={headingId}
              style={{ "--t": term.index } as React.CSSProperties}
            >
              <header className="tx-col-head">
                <h3 id={headingId} className="tx-term">
                  {term.label}
                </h3>
                <p className="tx-col-n">
                  <span className="tx-col-line">
                    <Roll value={courses.length} reduce={reduce} />
                    {filtered ? ` of ${term.courses.length}` : null}{" "}
                    {plural(filtered ? term.courses.length : courses.length, "course", "courses")}
                  </span>
                  <span className="tx-col-line">
                    {docs > 0 ? (
                      <>
                        <Roll value={docs} reduce={reduce} /> {plural(docs, "document", "documents")}
                      </>
                    ) : null}
                  </span>
                </p>
              </header>
              <ul className="tx-list">
                <AnimatePresence mode="popLayout" initial={false}>
                  {courses.map((course, row) => (
                    <CourseRow key={course.code} course={course} row={row} reduce={reduce} />
                  ))}
                  {courses.length === 0 ? (
                    <motion.li
                      key="none"
                      className="tx-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: reduce ? INSTANT : { duration: 0.3, delay: 0.18 } }}
                      exit={{ opacity: 0, transition: reduce ? INSTANT : { duration: 0.12 } }}
                    >
                      None this term
                    </motion.li>
                  ) : null}
                </AnimatePresence>
              </ul>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * One course, as a row under a hairline: a small square in the course colour,
 * the code, the document count at the right, and the title below. Hover or
 * keyboard focus unfolds what I made over the rows beneath.
 * AnimatePresence's popLayout lifts a leaving row out of the flow through
 * this ref, so the rest can glide while it fades in place.
 */
function CourseRow({
  course,
  row,
  reduce,
  ref,
}: {
  course: TranscriptCourse;
  row: number;
  reduce: boolean;
  ref?: React.Ref<HTMLLIElement>;
}) {
  const n = course.docs.length;
  return (
    <motion.li
      ref={ref}
      layout={reduce ? false : "position"}
      className="tx-slot"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? { opacity: 0, transition: INSTANT } : { opacity: 0, transition: { duration: 0.22, ease: EASE } }}
      transition={
        reduce
          ? INSTANT
          : { layout: GLIDE, opacity: { duration: 0.34, ease: EASE, delay: 0.12 + row * 0.04 } }
      }
      style={
        {
          "--c": course.color,
          "--c-light": course.colorLight,
          "--r": row,
        } as React.CSSProperties
      }
    >
      <Link href={course.href} transitionTypes={["nav-forward"]} className="tx-chip">
        <span className="tx-line">
          <span className="tx-sq" aria-hidden />
          <Code course={course} />
          {n > 0 ? (
            <span className="tx-n">
              <span className="pnum">{n}</span>
              <span className="tx-n-word"> {plural(n, "document", "documents")}</span>
            </span>
          ) : null}
        </span>
        <span className="tx-title">
          {course.shortTitle === course.title ? (
            course.title
          ) : (
            <>
              <span aria-hidden>{course.shortTitle}</span>
              <span className="sr-only">{course.title}</span>
            </>
          )}
        </span>
        <span className="tx-reveal">
          <span className="tx-reveal-label">What I made</span>
          <span className="tx-made">{course.made}</span>
        </span>
      </Link>
    </motion.li>
  );
}

/* ------------------------------------------------------------------------ */
/* Table                                                                    */
/* ------------------------------------------------------------------------ */

function Table({
  courses,
  sort,
  onSort,
  reduce,
}: {
  courses: readonly TranscriptCourse[];
  sort: Sort;
  onSort: (key: SortKey) => void;
  reduce: boolean;
}) {
  const rows = sortCourses(courses, sort.key, sort.dir);

  // While rows glide to a new order their cells turn opaque, so rows that
  // cross slide over one another cleanly; at rest they show the paper.
  const order = `${sort.key}:${sort.dir}:${rows.map((r) => r.code).join(",")}`;
  const [lastOrder, setLastOrder] = useState(order);
  const [moving, setMoving] = useState(false);
  if (order !== lastOrder) {
    setLastOrder(order);
    setMoving(true);
  }
  useEffect(() => {
    if (!moving) return;
    const timer = window.setTimeout(() => setMoving(false), 700);
    return () => clearTimeout(timer);
  }, [moving, order]);

  return (
    <div className="wrap">
      <motion.div className="tx-table-scroll" layoutScroll role="region" aria-label="Courses table" tabIndex={0}>
        <table className="tx-table" data-moving={moving && !reduce ? "" : undefined}>
          <caption className="tx-caption">{sortCaption(sort)}. Select a column heading to sort.</caption>
          <thead>
            <tr>
              {COLUMNS.map((col) => {
                const active = sort.key === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`tx-th tx-th--${col.key}`}
                    aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    <button type="button" className="tx-sort" onClick={() => onSort(col.key)}>
                      {col.label}
                      <SortGlyph dir={active ? sort.dir : null} reduce={reduce} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false} mode="popLayout">
              {rows.map((course) => (
                <motion.tr
                  key={course.code}
                  layout={reduce ? false : "position"}
                  className="tx-row"
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: reduce ? INSTANT : { duration: 0.2 } }}
                  transition={reduce ? INSTANT : { layout: GLIDE, opacity: { duration: 0.3, delay: 0.1 } }}
                  style={{ "--c": course.color, "--c-light": course.colorLight } as React.CSSProperties}
                >
                  <th scope="row" className="tx-td tx-td--code">
                    <Link href={course.href} transitionTypes={["nav-forward"]} className="tx-code-link">
                      <span className="tx-swatch" aria-hidden />
                      <Code course={course} />
                    </Link>
                  </th>
                  <td className="tx-td tx-td--title">{course.title}</td>
                  <td className="tx-td tx-td--term">{course.termLabel}</td>
                  <td className="tx-td tx-td--made">{course.made}</td>
                  <td className="tx-td tx-td--docs">
                    <DocLinks course={course} />
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}

/** Grid and table are both there while one fades into the other, and only one of them may name its codes. */
const Named = createContext(true);

function Shown({ children }: { children: ReactNode }) {
  return <Named value={useIsPresent()}>{children}</Named>;
}

/** A course's code. It becomes the heading of the course's page. */
function Code({ course }: { course: TranscriptCourse }) {
  const code = <span className="tx-code">{course.code}</span>;
  if (!use(Named)) return code;
  return (
    <ViewTransition name={`course-${course.slug}`} share="morph" default="none">
      {code}
    </ViewTransition>
  );
}

function DocLinks({ course }: { course: TranscriptCourse }) {
  const docs = course.docs;
  if (docs.length === 0) return <span className="tx-t-none">No published documents</span>;
  const listed = docs.length <= 3 ? docs : docs.slice(0, 2);
  const rest = docs.length - listed.length;
  return (
    <>
      <span className="tx-t-n tnum">{docs.length}</span>
      <ul className="tx-t-docs">
        {listed.map((d) => (
          <li key={d.href}>
            {d.format === "xlsx" ? (
              <a href={d.href} download>
                {d.label}
                <span className="sr-only">, {course.code}, Excel file</span>
              </a>
            ) : (
              <a href={d.href} target="_blank" rel="noopener noreferrer">
                {d.label}
                <span className="sr-only">, {course.code}, PDF, opens in a new tab</span>
              </a>
            )}
          </li>
        ))}
        {rest > 0 ? (
          <li>
            <Link href={course.href} transitionTypes={["nav-forward"]}>
              {rest} more on the course page
            </Link>
          </li>
        ) : null}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Small parts                                                              */
/* ------------------------------------------------------------------------ */

const ROLL = {
  enter: (d: number) => ({ y: d > 0 ? "100%" : "-100%", opacity: 0 }),
  center: { y: "0%", opacity: 1 },
  exit: (d: number) => ({ y: d > 0 ? "-100%" : "100%", opacity: 0 }),
};

/** A number that rolls up when it grows and down when it shrinks. */
function Roll({ value, reduce }: { value: number; reduce: boolean }) {
  const [last, setLast] = useState(value);
  const [dir, setDir] = useState(1);
  if (value !== last) {
    setDir(value > last ? 1 : -1);
    setLast(value);
  }
  return (
    <span className="tx-roll pnum">
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.span
          key={value}
          className="tx-roll-n"
          custom={dir}
          variants={ROLL}
          initial="enter"
          animate="center"
          exit="exit"
          transition={reduce ? INSTANT : { duration: 0.26, ease: EASE }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function SortGlyph({ dir, reduce }: { dir: SortDir | null; reduce: boolean }) {
  if (dir === null) {
    return (
      <svg className="tx-glyph tx-glyph--idle" width="12" height="14" viewBox="0 0 12 14" aria-hidden>
        <path d="M3 5.5 6 2.5l3 3M3 8.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <motion.svg
      className="tx-glyph"
      width="12"
      height="14"
      viewBox="0 0 12 14"
      aria-hidden
      initial={false}
      animate={{ rotate: dir === "asc" ? 0 : 180 }}
      transition={reduce ? INSTANT : { duration: 0.28, ease: EASE }}
    >
      <path d="M6 11.5v-9M2.5 6 6 2.5 9.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </motion.svg>
  );
}

function ViewIcon({ kind }: { kind: View }) {
  return kind === "grid" ? (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <rect x="1.5" y="2" width="3.5" height="12" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <rect x="6.25" y="2" width="3.5" height="8" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11" y="2" width="3.5" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <path d="M1.5 3.5h13M1.5 8h13M1.5 12.5h13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

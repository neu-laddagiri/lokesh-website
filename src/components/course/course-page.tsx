import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import type { CourseAccent } from "@/components/coursework/artifact-cards";
import { TeamCredits } from "@/components/coursework/course-credits";
import { PdfClickPreview } from "@/components/coursework/pdf-click-preview";
import { CountUp } from "@/components/motion/count-up";
import { SplitWords } from "@/components/motion/split-words";
import { courseColors } from "@/lib/course-colors";
import { courseLinks, type Instructor } from "@/lib/course-links";
import {
  DEFAULT_SECTION_COPY,
  defaultTeamHeading,
  type CourseData,
  type CourseExtra,
  type Deliverable,
  type DeliverableKind,
  type SectionKey,
  type WorkItem,
} from "@/lib/course-schema";
import { academicSemesters } from "@/lib/coursework-archive";
import { courseTeams } from "@/lib/teams";
import { CourseCard } from "@/components/v4/chapters/index-box/course-card";
import { ExhibitFigure } from "./exhibits";
import { FrameEmbed } from "./frame-embed";
import { FeaturedModel } from "@/components/v5/scenes/featured-model";
import "./course.css";

/**
 * The one template every migrated course renders through (see
 * docs/course-template.md). Server-rendered; motion comes from CSS keyed on
 * data-in (the global RevealObserver), SplitWords, and CountUp.
 */

/**
 * View-transition names for the two course studies' headings. The v3 home
 * page's findings list morphed into them; a link that sets the same name
 * still does.
 */
const FINDING_FOR_COURSE: Partial<Record<CourseData["slug"], string>> = {
  ds3000: "finding-referee",
  cs3200: "finding-rate-shifts",
};

const KIND_LABEL: Record<DeliverableKind, string> = {
  report: "Report",
  slides: "Slides",
  poster: "Poster",
  model: "Model",
  syllabus: "Syllabus",
  prompt: "Prompt",
  script: "Script",
  case: "Case",
};

function copy(course: CourseData, key: SectionKey) {
  const c = { ...DEFAULT_SECTION_COPY[key], ...course.headings?.[key] };
  return { ...c, heading: c.heading ? noDot(c.heading) : c.heading };
}

/** Headings carry no closing period (the course data's prose headings do). */
function noDot(text: string): string {
  return text.replace(/\.$/, "");
}

function luminance(rgb: readonly number[]): number {
  const ch = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

const INK_L = luminance([0x16, 0x19, 0x1d]);

/**
 * The badge's fill and text. Ink or white on the course colour, whichever
 * reads better; if neither reaches 4.5:1 (a few mid-tone hues), the fill
 * darkens just enough for white text to pass. The course colour itself is
 * unchanged everywhere else.
 */
function badgeColors(hex: string): { fill: string; text: string } {
  const n = parseInt(hex.replace("#", ""), 16);
  let rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const L = luminance(rgb);
  const vsWhite = 1.05 / (L + 0.05);
  const vsInk = (L + 0.05) / (INK_L + 0.05);
  if (vsInk >= 4.5 && vsInk >= vsWhite) return { fill: hex, text: "#16191d" };
  if (vsWhite >= 4.5) return { fill: hex, text: "#ffffff" };
  for (let k = 0.96; k > 0.4; k -= 0.04) {
    rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
    if (1.05 / (luminance(rgb) + 0.05) >= 4.6) break;
  }
  return { fill: `rgb(${rgb.join(", ")})`, text: "#ffffff" };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function instructorLine(list: readonly Instructor[]) {
  return list.map((person, i) => (
    <span key={person.name}>
      <a href={person.href} target="_blank" rel="noopener noreferrer">
        {person.name}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {person.note ? ` (${person.note})` : ""}
      {i < list.length - 2 ? ", " : i === list.length - 2 ? " and " : ""}
    </span>
  ));
}

/** Prev and next courses in archive order. */
function neighbours(slug: string) {
  const all = academicSemesters.flatMap((t) => t.courses.map((c) => ({ ...c, term: t.label })));
  const i = all.findIndex((c) => c.href === `/coursework/${slug}`);
  return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}

function DocLink({ doc }: { doc: Deliverable }) {
  return (
    <a href={doc.href} target="_blank" rel="noopener noreferrer" className="crs-doclink">
      {doc.title}
      <span className="sr-only"> (PDF, opens in a new tab)</span>
    </a>
  );
}

function WorkBlock({ item, children, docs }: { item: WorkItem; children?: React.ReactNode; docs: Map<string, Deliverable> }) {
  const files = (item.deliverables ?? []).map((id) => docs.get(id)).filter(Boolean) as Deliverable[];
  return (
    <li className="crs-work-item" data-reveal="">
      <p className="crs-work-meta">
        {[item.code, item.badge, item.tag].filter(Boolean).join(", ")}
      </p>
      <h3 className="crs-work-title">{item.headline ?? item.title}</h3>
      <p className="crs-work-desc">{item.description}</p>
      {item.highlights?.length ? (
        <ul className="crs-bullets">
          {item.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      ) : null}
      {item.facts?.length ? (
        <dl className="crs-facts">
          {item.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{Array.isArray(f.value) ? f.value.join(", ") : f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
      {files.length ? (
        <p className="crs-work-files">
          {files.map((d) => (
            <DocLink key={d.id} doc={d} />
          ))}
        </p>
      ) : null}
    </li>
  );
}

function SkillList({ skills }: { skills: readonly string[] }) {
  return (
    <ul className="crs-tags crs-skills" aria-label="Skills">
      {skills.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  );
}

const TONE_LABEL = { positive: "Strength", caution: "Caution", neutral: "" } as const;

function Extras({ extras }: { extras: readonly CourseExtra[] }) {
  const notes = extras.filter((e) => e.kind === "note");
  const callouts = extras.filter((e) => e.kind === "callout");
  const links = extras.filter((e) => e.kind === "link");
  return (
    <section className="section-pad wrap" aria-label="More from this course">
      {notes.map((n) =>
        n.kind === "note" ? (
          <div key={n.title} className="crs-note" data-reveal="">
            <h2 className="crs-h3">{noDot(n.title)}</h2>
            <p>{n.body}</p>
          </div>
        ) : null,
      )}
      {callouts.length ? (
        <ul className="crs-callouts">
          {callouts.map((c) =>
            c.kind === "callout" ? (
              <li key={c.title} data-tone={c.tone}>
                {TONE_LABEL[c.tone] ? <p className="crs-callout-tone">{TONE_LABEL[c.tone]}</p> : null}
                <p className="crs-callout-title">{c.title}</p>
                {c.value ? <p className="crs-callout-value pnum">{c.value}</p> : null}
                {c.body ? <p className="crs-callout-body">{c.body}</p> : null}
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {links.length ? (
        <p className="crs-actions">
          {links.map((l) =>
            l.kind === "link" ? (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="btn-quiet">
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null,
          )}
        </p>
      ) : null}
    </section>
  );
}

export function CoursePage({ course }: { course: CourseData }) {
  const colors = courseColors[course.slug];
  const accent: CourseAccent = {
    accent: colors.accent,
    accentLight: colors.light,
    accentRgb: colors.rgb,
    accentGlow: `rgba(${colors.rgb}, 0.25)`,
  };
  const badge = badgeColors(colors.accent);
  const term = academicSemesters.find((t) => t.id === course.term);
  const links = courseLinks[course.refs.instructors];
  const instructors: readonly Instructor[] = links.instructors;
  const catalog = "catalog" in links ? links.catalog : undefined;
  const team = course.refs.team ? courseTeams[course.refs.team] : undefined;
  const docs = new Map(course.deliverables.map((d) => [d.id, d]));
  const mine = course.deliverables.filter((d) => d.authorship === "mine");
  const f = course.featured;
  const { prev, next } = neighbours(course.slug);
  const topWork = (course.work ?? []).filter((w) => !w.parent);
  const children = (parent: string) => (course.work ?? []).filter((w) => w.parent === parent);
  const stats = course.stats ?? [];

  return (
    <main className="crs" style={
        {
          "--c": colors.accent,
          "--c-rgb": colors.rgb,
          "--c-badge": badge.fill,
          "--c-ink": badge.text,
        } as React.CSSProperties
      }>
      {/* Hero */}
      <header className="crs-hero wrap">
        {/* The course's card from the index box; the flat tile is its fallback. */}
        <CourseCard href={`/coursework/${course.slug}`}>
          <div className="crs-badge" aria-hidden>
            <span className="crs-badge-code">{course.code}</span>
            <span className="crs-badge-term">{term?.label}</span>
          </div>
        </CourseCard>
        <div className="crs-hero-copy">
          <p className="crs-kicker">
            <Link href="/coursework" transitionTypes={["nav-back"]}>
              Coursework
            </Link>
            <span aria-hidden> / </span>
            {/* The transcript's code chip on /coursework morphs into this one. */}
            <ViewTransition name={`course-${course.slug}`} share="morph">
              <span>{course.code}</span>
            </ViewTransition>
            {course.transferNote ? <span>, {course.transferNote}</span> : null}
            {course.kicker ? <span>. {course.kicker}</span> : null}
          </p>
          <h1 className="crs-title">{course.title}</h1>
          <p className="crs-summary">{course.summary}</p>
          <p className="crs-meta">
            {term ? <span>{term.label}</span> : null}
            <span>{course.institution ?? term?.institution}</span>
            {instructors.length ? (
              <span>
                Taught by{" "}
                {instructorLine(instructors)}
              </span>
            ) : null}
            {catalog ? (
              <a href={catalog.href} target="_blank" rel="noopener noreferrer">
                {catalog.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </p>
          {course.tags?.length ? (
            <ul className="crs-tags" aria-label="Tools and topics">
              {course.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      {stats.length ? (
        <section className="wrap" aria-label="Course figures">
          <dl className="crs-stats">
            {stats.map((s) => {
              const n = Number(s.value.replace(/[^0-9.]/g, ""));
              const plain = /^\d[\d,]*$/.test(s.value);
              return (
                <div key={s.label}>
                  <dt>{s.label}</dt>
                  <dd>{plain && Number.isFinite(n) ? <CountUp value={n} /> : s.value}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ) : null}

      {/* Featured project */}
      {f ? (
        <section className="section-pad wrap" aria-labelledby="crs-featured">
          <header className="section-head">
            <div>
              {FINDING_FOR_COURSE[course.slug] ? (
                // A morph target must be visible the moment the page lands, so no word reveal here.
                <h2 id="crs-featured" className="section-title">
                  <ViewTransition name={FINDING_FOR_COURSE[course.slug]} share="morph">
                    <span>{f.actionTitle ?? f.headline ?? f.title}</span>
                  </ViewTransition>
                </h2>
              ) : (
                <SplitWords
                  as="h2"
                  id="crs-featured"
                  className="section-title"
                  text={f.actionTitle ?? f.headline ?? f.title}
                />
              )}
            </div>
            {f.question ? <p className="section-intro">{f.question}</p> : null}
          </header>
          <p className="crs-project">
            {f.title}, {f.badge.toLowerCase()}
          </p>

          {/* v5: the featured project told as a model, where one exists. */}
          <FeaturedModel slug={course.slug} />

          <div className="crs-featured">
            <div className="crs-prose">
              {f.situation.map((p) => (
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
            {f.keyNumbers?.length ? (
              <dl className="crs-keynums">
                {f.keyNumbers.map((k) => {
                  const n = Number(k.value.replace(/,/g, ""));
                  return (
                    <div key={k.label}>
                      <dt>{k.label}</dt>
                      <dd>{/^\d[\d,]*$/.test(k.value) && Number.isFinite(n) ? <CountUp value={n} /> : k.value}</dd>
                    </div>
                  );
                })}
              </dl>
            ) : null}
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
                <li key={fa.title} data-reveal="">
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
            <div className="crs-result" data-reveal="">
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
        </section>
      ) : null}

      {/* Team */}
      {team ? (
        <section className="section-pad wrap" aria-labelledby="crs-team">
          <header className="section-head">
            <h2 id="crs-team" className="section-title">
              {copy(course, "team").heading ?? noDot(defaultTeamHeading(team.members.length))}
            </h2>
            <p className="section-intro">{team.project}</p>
          </header>
          <TeamCredits members={team.members} accent={accent} className="crs-team" />
        </section>
      ) : null}

      {/* About */}
      {course.about ? (
        <section className="section-pad wrap" aria-labelledby="crs-about">
          <header className="section-head">
            <h2 id="crs-about" className="section-title">
              {noDot(course.about.heading ?? copy(course, "about").heading ?? "About the course")}
            </h2>
          </header>
          <div className="crs-prose crs-prose-wide">
            {course.about.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      ) : null}

      {/* Topics */}
      {course.topics?.length ? (
        <section className="section-pad wrap" aria-labelledby="crs-topics">
          <header className="section-head">
            <h2 id="crs-topics" className="section-title">
              {copy(course, "topics").heading ?? "What the course covered"}
            </h2>
          </header>
          <ul className="crs-topics">
            {course.topics.map((t, i) => (
              <li key={t.title} data-reveal="" style={{ transitionDelay: `${Math.min(i, 5) * 50}ms` }}>
                <h3 className="crs-h3">{t.title}</h3>
                <p>{t.body}</p>
              </li>
            ))}
          </ul>
          {course.skills.length ? <SkillList skills={course.skills} /> : null}
        </section>
      ) : course.skills.length ? (
        <section className="section-pad wrap" aria-labelledby="crs-skills">
          <header className="section-head">
            <h2 id="crs-skills" className="section-title">
              {copy(course, "skills").heading ?? "Skills from this course"}
            </h2>
          </header>
          <SkillList skills={course.skills} />
        </section>
      ) : null}

      {/* Extras: notes, callouts, and links the main fields can't hold */}
      {course.extras?.length ? <Extras extras={course.extras} /> : null}

      {/* Work */}
      {topWork.length ? (
        <section className="section-pad wrap" aria-labelledby="crs-work">
          <header className="section-head">
            <h2 id="crs-work" className="section-title">
              {copy(course, "work").heading ?? "The work"}
            </h2>
            {copy(course, "work").intro ? <p className="section-intro">{copy(course, "work").intro}</p> : null}
          </header>
          <ul className="crs-work">
            {topWork.map((item) => {
              const kids = children(item.id);
              return (
                <WorkBlock key={item.id} item={item} docs={docs}>
                  {kids.length ? (
                    <ol className="crs-timeline">
                      {kids.map((k) => (
                        <li key={k.id}>
                          <p className="crs-work-meta">{k.phase ?? k.badge}</p>
                          <p className="crs-timeline-title">{k.title}</p>
                          <p className="crs-work-desc">{k.description}</p>
                          {(k.deliverables ?? []).length ? (
                            <p className="crs-work-files">
                              {(k.deliverables ?? []).map((id) => {
                                const d = docs.get(id);
                                return d ? <DocLink key={id} doc={d} /> : null;
                              })}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </WorkBlock>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* Gallery */}
      {course.gallery?.length ? (
        <section className="section-pad wrap" aria-labelledby="crs-gallery">
          <header className="section-head">
            <h2 id="crs-gallery" className="section-title">
              {copy(course, "gallery").heading ?? "Preview"}
            </h2>
          </header>
          <ul className="crs-gallery">
            {course.gallery.map((g) => (
              <li key={g.src} data-reveal="" data-orientation={g.orientation ?? "landscape"}>
                <a href={g.src} target="_blank" rel="noopener noreferrer" className="crs-gallery-link">
                  <Image src={g.src} alt={g.alt} width={1200} height={800} sizes="(max-width: 767px) 100vw, 50vw" />
                  <span className="sr-only"> (opens the full image)</span>
                </a>
                {g.title || g.caption ? (
                  <p className="crs-gallery-cap">
                    {g.title ? <strong>{g.title}. </strong> : null}
                    {g.caption}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Interactive embeds (StoryMaps and other frames) */}
      {course.embeds?.some((e) => e.kind !== "pdf") ? (
        <section className="section-pad wrap" aria-labelledby="crs-embeds">
          <header className="section-head">
            <h2 id="crs-embeds" className="section-title">
              {copy(course, "gallery").heading ?? "Explore it"}
            </h2>
          </header>
          <div className="crs-frames">
            {course.embeds.map((e) =>
              e.kind === "pdf" ? null : (
                <FrameEmbed
                  key={e.src}
                  title={e.title}
                  src={e.src}
                  publicUrl={e.kind === "storymap" ? e.publicUrl : undefined}
                />
              ),
            )}
          </div>
        </section>
      ) : null}

      {/* Documents */}
      {course.deliverables.length ? (
        <section className="section-pad wrap" aria-labelledby="crs-docs">
          <header className="section-head">
            <h2 id="crs-docs" className="section-title">
              {copy(course, "documents").heading ?? "Documents"}
            </h2>
            <p className="section-intro">
              {copy(course, "documents").intro ??
                (mine.length === 0
                  ? `Course material from this class. ${course.deliverables.length === 1 ? "It opens" : "Each opens"} in a new tab.`
                  : `${mine.length} ${mine.length === 1 ? "file" : "files"} I submitted${
                      course.deliverables.length > mine.length ? ", plus the course material they answer" : ""
                    }. ${course.deliverables.length === 1 ? "It opens" : "Each opens"} in a new tab.`)}
            </p>
          </header>
          <div className="crs-table-wrap">
            <table className="crs-table">
              <thead>
                <tr>
                  <th scope="col">Document</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="crs-num">
                    Pages
                  </th>
                  <th scope="col" className="crs-num">
                    Size
                  </th>
                </tr>
              </thead>
              <tbody>
                {course.deliverables.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <DocLink doc={d} />
                      {d.description ? <span className="crs-doc-desc">{d.description}</span> : null}
                      {d.authorship === "instructor" ? <span className="crs-doc-desc">Course material</span> : null}
                    </td>
                    <td>{KIND_LABEL[d.kind]}</td>
                    <td className="crs-num pnum">{d.pages ?? ""}</td>
                    <td className="crs-num pnum">{d.sizeBytes ? formatBytes(d.sizeBytes) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {course.embeds?.some((e) => e.kind === "pdf") ? (
            <ul className="crs-previews">
              {course.embeds.map((e) => {
                if (e.kind !== "pdf") return null;
                const d = docs.get(e.deliverable);
                if (!d) return null;
                return (
                  <li key={e.deliverable} className={e.size === "full" ? "crs-preview crs-preview-full" : "crs-preview"}>
                    <PdfClickPreview src={d.href} title={e.title ?? `Preview of ${d.title}`} label={d.title} />
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>
      ) : null}

      {/* Reflection */}
      {course.reflection ? (
        <section className="section-pad wrap" aria-labelledby="crs-reflection">
          <header className="section-head">
            <h2 id="crs-reflection" className="section-title">
              {noDot(course.reflection.heading ?? copy(course, "reflection").heading ?? "Looking back")}
            </h2>
          </header>
          <div className="crs-prose crs-prose-wide">
            {course.reflection.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {course.reflection.points?.length ? (
            <ul className="crs-topics">
              {course.reflection.points.map((p) => (
                <li key={p.title}>
                  <h3 className="crs-h3">{p.title}</h3>
                  <p>{p.body}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {/* Prev / next */}
      <nav className="crs-pager wrap" aria-label="More courses">
        {prev ? (
          <Link href={prev.href} transitionTypes={["nav-back"]} className="crs-pager-link">
            <span className="crs-pager-dir">Previous course</span>
            <span className="crs-pager-name">
              {prev.code}: {prev.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={next.href} transitionTypes={["nav-forward"]} className="crs-pager-link crs-pager-next">
            <span className="crs-pager-dir">Next course</span>
            <span className="crs-pager-name">
              {next.code}: {next.title}
            </span>
          </Link>
        ) : null}
      </nav>
    </main>
  );
}

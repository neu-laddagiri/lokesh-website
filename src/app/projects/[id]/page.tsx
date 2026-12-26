import type { Metadata, ResolvingMetadata } from "next";
import type { CSSProperties } from "react";
import { courseColors } from "@/lib/course-colors";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { CaseExhibits } from "@/components/projects/case-exhibits";
import { EntryLink } from "@/components/projects/entry-link";
import { CaseCard } from "@/components/v4/chapters/deck/case-card";
import { ProjectModel } from "@/components/v5/scenes/project-model";
import { StoryHeadingLevel } from "@/components/v5/story/heading-level";
import { FeaturedBody } from "@/components/course/featured-body";
import { CLASS_PROJECTS, classProject, courseOf, projectDocs, projectTeam, teamSize, teamWords, termLabel } from "@/lib/course-projects";
import { CASE_DETAILS, CASE_ORDER, caseEntry } from "@/lib/project-cases";
import { metaDescription } from "@/lib/meta-description";
import { projects } from "@/lib/projects";
import { linkedinUrl, type ProjectTeam } from "@/lib/teams";

type Props = { params: Promise<{ id: string }> };

/** One page per project in src/lib/projects.ts and per class project (src/lib/course-projects.ts); any other id is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return [...projects.map((p) => ({ id: p.id })), ...CLASS_PROJECTS.map((p) => ({ id: p.id }))];
}

/** A project's name for the pager and the page title: projects.ts, or the class project's own title. */
function nameOf(id: string) {
  const p = projects.find((x) => x.id === id);
  if (p) return p.name;
  const cp = classProject(id);
  return cp ? courseOf(cp).featured.title : id;
}

function load(id: string) {
  const project = projects.find((p) => p.id === id);
  const entry = caseEntry(id);
  const detail = CASE_DETAILS[id];
  if (!project || !entry || !detail) return null;
  return { project, entry, detail };
}

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { id } = await params;
  const found = load(id);
  const cp = classProject(id);
  const entry = found?.entry ?? (cp ? caseEntry(id) : undefined);
  if (!entry) return {};
  const project = { name: nameOf(id) };
  const description = metaDescription(`${entry.title}. ${entry.summary}`);
  const url = `/projects/${id}`;
  // Setting openGraph replaces the parent's wholesale, so carry its image over.
  const images = (await parent).openGraph?.images ?? [];
  return {
    title: project.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${project.name} | Lokesh Addagiri`,
      description,
      url,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${project.name} | Lokesh Addagiri`,
      description,
    },
  };
}

export default async function CasePage({ params }: Props) {
  const { id } = await params;
  if (classProject(id)) return <ClassCase id={id} />;
  const found = load(id);
  if (!found) notFound();
  const { project, entry, detail } = found;

  const primary = detail.primary ?? project.links.find((l) => l.primary) ?? project.links[0];

  return (
    <main className="pj-case">
      <div className="wrap">
        <header className="pj-case-head">
          <p className="pj-crumb">
            <Link href="/projects" transitionTypes={["nav-back"]}>
              All projects
            </Link>
          </p>
          {/* The project's card from the home deck, on a piece of mat (decoration; the facts are below). */}
          <CaseCard id={id} />
          <ViewTransition name={entry.vt} share="morph" default="none">
            <h1 className="pj-case-title">{entry.title}</h1>
          </ViewTransition>
          <p className="pj-case-premise">{detail.premise}</p>
          <dl className="pj-case-meta">
            <div>
              <dt>Project</dt>
              <dd>{project.name}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{project.role}</dd>
            </div>
            <div>
              <dt>When</dt>
              <dd>{project.period}</dd>
            </div>
          </dl>
          {primary ? (
            <div className="pj-case-actions">
              <PrimaryLink label={primary.label} href={primary.href} />
              {detail.note ? <p className="pj-note">{detail.note}</p> : null}
            </div>
          ) : null}
        </header>

        {detail.keyNumbers.length > 0 ? (
          <ul className="pj-keys" aria-label="Key numbers">
            {detail.keyNumbers.map((k) => (
              <li key={k.label}>
                <b className="pnum">{k.value}</b>
                <span>{k.label}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {/* v5: the project told as a model, where one exists. */}
        {/* The story is the page's main content, right under the h1: its step titles are h2. */}
        <StoryHeadingLevel level={2}>
          <ProjectModel id={id} />
        </StoryHeadingLevel>

        <div className="pj-case-figs">
          <CaseExhibits id={id} />
        </div>

        <div className="pj-case-body">
          <section aria-labelledby="pj-did">
            <h2 id="pj-did" className="pj-h2">
              {detail.didTitle}
            </h2>
            <ol className="pj-did">
              {detail.did.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </section>
          <div className="pj-side">
            <section aria-labelledby="pj-docs">
              <h2 id="pj-docs" className="pj-h2">
                Documents and links
              </h2>
              <ul className="pj-plain">
                {detail.documents.map((link) => (
                  <li key={link.href}>
                    <EntryLink link={link} />
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="pj-stack">
              <h2 id="pj-stack" className="pj-h2">
                Stack and methods
              </h2>
              <ul className="pj-stack">
                {project.stack.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </section>
            {detail.team ? <TeamList team={detail.team} /> : null}
          </div>
        </div>

        <Pager id={id} />
      </div>
    </main>
  );
}

/** A main button says what it does; in the lists of links further down the bare names are enough. */
const DOES: Record<string, string> = {
  "Course page": "Open the course page",
  "Final paper": "Read the final paper",
  "Research paper": "Read the research paper",
  "Live app": "Open the app",
  Source: "See the code",
};

function PrimaryLink({ label: name, href }: { label: string; href: string }) {
  const label = DOES[name] ?? name;
  if (href.startsWith("/") && !href.endsWith(".pdf")) {
    return (
      <Link href={href} transitionTypes={["nav-forward"]} className="btn-primary press">
        {label}
      </Link>
    );
  }
  const pdf = href.endsWith(".pdf");
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary press">
      {label}
      <span className="sr-only">{pdf ? " (PDF, opens in a new tab)" : " (opens in a new tab)"}</span>
    </a>
  );
}

function TeamList({ team }: { team: ProjectTeam }) {
  return (
    <section aria-labelledby="pj-team">
      <h2 id="pj-team" className="pj-h2">
        Team
      </h2>
      <ul className="pj-plain">
        {team.members.map((m) => (
          <li key={m.name}>
            {m.linkedin ? (
              <a href={linkedinUrl(m.linkedin)} target="_blank" rel="noopener noreferrer">
                {m.name}
                <span className="sr-only"> on LinkedIn (opens in a new tab)</span>
              </a>
            ) : m.link ? (
              <a href={m.link.href} target="_blank" rel="noopener noreferrer">
                {m.name}
                <span className="sr-only">, {m.link.label} (opens in a new tab)</span>
              </a>
            ) : (
              <span className="pj-plain-name">{m.name}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Pager({ id }: { id: string }) {
  const at = CASE_ORDER.indexOf(id);
  const prevId = at > 0 ? CASE_ORDER[at - 1] : undefined;
  const nextId = at >= 0 && at < CASE_ORDER.length - 1 ? CASE_ORDER[at + 1] : undefined;
  return (
    <nav className="pj-pager" aria-label="More projects">
      {prevId ? (
        <Link href={`/projects/${prevId}`} transitionTypes={["nav-back"]} className="is-prev">
          <small>Previous project</small>
          <b>{nameOf(prevId)}</b>
        </Link>
      ) : null}
      {nextId ? (
        <Link href={`/projects/${nextId}`} transitionTypes={["nav-forward"]} className="is-next">
          <small>Next project</small>
          <b>{nameOf(nextId)}</b>
        </Link>
      ) : (
        <Link href="/projects" transitionTypes={["nav-back"]} className="is-next">
          <small>That was the last one</small>
          <b>All projects</b>
        </Link>
      )}
    </nav>
  );
}

/**
 * A class final project's page, read from its course file: the course page's heading, question and numbers, the
 * model where one exists, the full write-up (situation, Lokesh's part, exhibits, findings), its documents and team.
 */
function ClassCase({ id }: { id: string }) {
  const cp = classProject(id)!;
  const c = courseOf(cp);
  const f = c.featured;
  const entry = caseEntry(id)!;
  const team = projectTeam(cp);
  const links = projectDocs(cp);
  const docs = projectDocs(cp, "title");
  const size = teamSize(cp);
  const primary = links[0] ?? { label: "Course page", href: `/coursework/${c.slug}` };
  const colors = courseColors[c.slug];
  const premise = f.question ?? entry.summary;
  return (
    // The course's colour, for its exhibits and accents (the course page sets the same variables).
    <main className="pj-case" style={{ "--c": colors.accent, "--c-rgb": colors.rgb } as CSSProperties}>
      <div className="wrap">
        <header className="pj-case-head">
          <p className="pj-crumb">
            <Link href="/projects" transitionTypes={["nav-back"]}>
              All projects
            </Link>
          </p>
          <CaseCard id={id} />
          <ViewTransition name={entry.vt} share="morph" default="none">
            <h1 className="pj-case-title">{entry.title}</h1>
          </ViewTransition>
          <p className="pj-case-premise">{premise}</p>
          <dl className="pj-case-meta">
            <div>
              <dt>Project</dt>
              <dd>{f.title}</dd>
            </div>
            <div>
              <dt>Course</dt>
              <dd>
                <Link href={`/coursework/${c.slug}`} transitionTypes={["nav-forward"]}>
                  {c.code}, {c.title}
                </Link>
              </dd>
            </div>
            <div>
              <dt>When</dt>
              <dd>
                {termLabel(c.term)}
                {size > 1 ? `, ${teamWords(size)}` : ""}
              </dd>
            </div>
          </dl>
          <div className="pj-case-actions">
            <PrimaryLink label={primary.label} href={primary.href} />
          </div>
        </header>

        {f.keyNumbers?.length ? (
          <ul className="pj-keys" aria-label="Key numbers">
            {f.keyNumbers.slice(0, 4).map((k) => (
              <li key={k.label}>
                <b className="pnum">{k.value}</b>
                <span>{k.label}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {/* v5: the project told as a model, where one exists. */}
        {/* The story is the page's main content, right under the h1: its step titles are h2. */}
        <StoryHeadingLevel level={2}>
          <ProjectModel id={id} />
        </StoryHeadingLevel>

        <div className="pj-class-body">
          <FeaturedBody course={c} f={f} keyNumbers={false} said={premise} />
        </div>

        <div className="pj-case-body">
          <div className="pj-side">
            {docs.length ? (
              <section aria-labelledby="pj-docs">
                <h2 id="pj-docs" className="pj-h2">
                  Documents and links
                </h2>
                <ul className="pj-plain">
                  {docs.map((d) => (
                    <li key={d.href}>
                      <EntryLink link={d} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-labelledby="pj-course">
              <h2 id="pj-course" className="pj-h2">
                From the course
              </h2>
              <ul className="pj-plain">
                <li>
                  <EntryLink link={{ label: `${c.code}, ${c.title}`, href: `/coursework/${c.slug}` }} />
                </li>
              </ul>
            </section>
            {team ? <TeamList team={team} /> : null}
          </div>
        </div>

        <Pager id={id} />
      </div>
    </main>
  );
}

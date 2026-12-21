import type { CourseSlug } from "@/lib/course-colors";

/**
 * The data shape behind one course page.
 *
 * One template renders every course from a `CourseData`, so a visual redesign
 * touches the template and never the 19 content files. Nothing in here knows
 * about colour, layout, or animation: the template takes its accent from
 * course-colors.ts and decides how each field looks.
 *
 * What is NOT stored here, because it already has a home:
 *   - accent colours                 -> src/lib/course-colors.ts
 *   - instructors, catalog link      -> src/lib/course-links.ts (by `refs.instructors`)
 *   - teammates and their profiles   -> src/lib/teams.ts (by `refs.team`)
 *   - the archive card on /coursework -> src/lib/coursework-archive.ts. The
 *     identity fields below repeat code, title and term from it, and
 *     scripts/check-course-data.ts fails if the two ever disagree.
 *
 * Writing rules for every string: no em dashes, evidence over adjectives, and
 * only what the course page already says. The repo is public.
 *
 * Reading order of a page is fixed by the template, not by this file. The
 * order is hero, about, skills, featured project, team, topics, work,
 * gallery, embeds, documents, reflection.
 */

/** Matches `Semester.id` in coursework-archive.ts. The check script enforces it. */
export type SemesterId =
  | "summer-full-2025"
  | "fall-2025"
  | "spring-2026"
  | "summer-i-2026"
  | "fall-2026";

/* -------------------------------------------------------------------------- */
/* Shared building blocks                                                     */
/* -------------------------------------------------------------------------- */

/**
 * A figure with a label. `value` is a display string because pages show "3 of
 * 10", "$285.36M" and "p = 0.013", not bare numbers.
 */
export type KeyNumber = {
  value: string;
  label: string;
  /**
   * Sample size behind the figure, only where the page states one. The unit
   * (funds, matches, program-seasons) belongs in `label`.
   */
  n?: number;
};

/** A course-level figure. `derive` lets the check script verify the count. */
export type CourseStat = KeyNumber & {
  /** "ownDeliverables": the number of deliverables with authorship "mine". */
  derive?: "ownDeliverables";
};

/** A labelled fact. `value` is a list when the page shows several items. */
export type Fact = {
  label: string;
  value: string | readonly string[];
};

/** A titled paragraph: a module covered, a concept learned, a result. */
export type TitledBody = {
  title: string;
  body: string;
};

/* -------------------------------------------------------------------------- */
/* Documents                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * `script` and `case` go beyond the six kinds the remodel brief listed, because
 * MKTG 2201 has a spoken-defense script and a case handout that are neither a
 * report nor a prompt. A renderer that does not care can treat them as `report`.
 */
export type DeliverableKind =
  | "report"
  | "slides"
  | "poster"
  | "model"
  | "syllabus"
  | "prompt"
  | "script"
  | "case";

/**
 * "mine" is anything Lokesh submitted, alone or with a team (the team itself
 * comes from `refs.team`). "instructor" is course material he did not write.
 */
export type Authorship = "mine" | "instructor";

export type Deliverable = {
  /** Unique within the course. Projects, links and embeds refer to it. */
  id: string;
  title: string;
  description?: string;
  /** A path under public/, for example /documents/ds3000-referee-final-report.pdf. */
  href: string;
  kind: DeliverableKind;
  authorship: Authorship;
  pages?: number;
  /** Exact byte size of the file in public/. The check script compares it. */
  sizeBytes?: number;
};

/* -------------------------------------------------------------------------- */
/* Exhibits: charts as data                                                   */
/* -------------------------------------------------------------------------- */

type ExhibitBase = {
  id: string;
  title: string;
  caption?: string;
  /** Plain-language reading of the chart, for screen readers and for no-JS. */
  alt: string;
  /** Unit of the measured values, for axis and tooltip text. */
  unit?: string;
};

export type BarExhibit = ExhibitBase & {
  kind: "bar";
  series: readonly { label: string; value: number; note?: string }[];
};

export type LineExhibit = ExhibitBase & {
  kind: "line";
  xLabel?: string;
  series: readonly {
    label: string;
    points: readonly { x: number | string; y: number }[];
  }[];
};

export type ScatterExhibit = ExhibitBase & {
  kind: "scatter";
  xLabel: string;
  yLabel: string;
  points: readonly { x: number; y: number; label?: string }[];
  fit?: { slope: number; intercept: number };
};

/** Estimates with confidence intervals, drawn against an optional reference. */
export type IntervalExhibit = ExhibitBase & {
  kind: "interval";
  /** The value meaning "no difference": 0 for a gap, 1 for a ratio. */
  reference?: number;
  rows: readonly { label: string; estimate: number; low: number; high: number }[];
};

/** "3 of 10": counts out of a whole. */
export type ProportionExhibit = ExhibitBase & {
  kind: "proportion";
  rows: readonly { label: string; count: number; of: number }[];
};

export type TableExhibit = ExhibitBase & {
  kind: "table";
  columns: readonly string[];
  rows: readonly (readonly (string | number)[])[];
};

export type Exhibit =
  | BarExhibit
  | LineExhibit
  | ScatterExhibit
  | IntervalExhibit
  | ProportionExhibit
  | TableExhibit;

/* -------------------------------------------------------------------------- */
/* Projects                                                                   */
/* -------------------------------------------------------------------------- */

/** A button on a project. Exactly one of `deliverable` and `href`. */
export type ProjectLink =
  | { label: string; deliverable: string; href?: never }
  | { label: string; href: string; deliverable?: never };

export type Finding = {
  /** Present when the page titles each finding. */
  title?: string;
  body: string;
};

export type Facet = {
  title: string;
  body: string;
  /** A semantic key such as "product" or "target". The template picks the glyph. */
  icon?: string;
};

/**
 * The one project a course page leads with. Fields run in the order a reader
 * wants them: the conclusion, the situation, what Lokesh did, the evidence,
 * the result.
 */
export type FeaturedProject = {
  id: string;
  title: string;
  /** Short label above the title: "Team Project", "Final Exam Presentation". */
  badge: string;
  /** The section heading when the page words it as a question. */
  headline?: string;
  /** The research question stated under the title. */
  question?: string;
  /**
   * A heading that states the conclusion. Only set when the page already says
   * one. Where a page has none, leave it out and say so in the migration notes.
   */
  actionTitle?: string;
  /** Paragraphs: the setting, the data, the method. */
  situation: readonly string[];
  /** Lokesh's part, one plain bullet each. Never what the team did. */
  role: readonly string[];
  /** The closing reading of the evidence, including its limits. */
  result?: string;
  findings?: readonly Finding[];
  keyNumbers?: readonly KeyNumber[];
  /** Charts as data. The template decides how to draw each kind. */
  exhibits?: readonly Exhibit[];
  /** Named parts of an idea, such as the six lenses of a product pitch. */
  facets?: readonly Facet[];
  links?: readonly ProjectLink[];
};

export type WorkItemKind =
  | "homework"
  | "case"
  | "assignment"
  | "simulation"
  | "milestone";

/**
 * Anything below the featured project: a homework, a case study, a simulation
 * and its milestones. `parent` nests a milestone under its simulation, and
 * `phase` ties it to an entry in the parent's `timeline`.
 */
export type WorkItem = {
  id: string;
  kind: WorkItemKind;
  title: string;
  /** Section-style heading, where the page gives the item one. */
  headline?: string;
  /** "HW1". */
  code?: string;
  /** The page's own category label: "Case Study", "Digital Marketing". */
  badge?: string;
  /** A second label, such as "Featured Assignment". */
  tag?: string;
  description: string;
  highlights?: readonly string[];
  facts?: readonly Fact[];
  /** Ordered stage names, for an item that unfolds over a semester. */
  timeline?: readonly string[];
  phase?: string;
  parent?: string;
  /** Ids of `deliverables`, in display order. */
  deliverables?: readonly string[];
};

/* -------------------------------------------------------------------------- */
/* Media                                                                      */
/* -------------------------------------------------------------------------- */

export type GalleryImage = {
  /** A path under public/. */
  src: string;
  /** Required. Describes what the image shows. */
  alt: string;
  title?: string;
  caption?: string;
  orientation?: "landscape" | "portrait" | "square";
};

export type PdfEmbed = {
  kind: "pdf";
  /** Id of a deliverable. The embed shows that file. */
  deliverable: string;
  /** Accessible title. Defaults to "Preview of <deliverable title>". */
  title?: string;
  /** "thumbnail" is a card preview. "full" is a scrollable reader. */
  size: "thumbnail" | "full";
};

export type StoryMapEmbed = {
  kind: "storymap";
  title: string;
  /** Knight Lab embed URL, https only. */
  src: string;
  /** Where "launch" sends the reader, when it differs from `src`. */
  publicUrl?: string;
};

export type FrameEmbed = {
  kind: "frame";
  title: string;
  /** https only. */
  src: string;
};

export type Embed = PdfEmbed | StoryMapEmbed | FrameEmbed;

/* -------------------------------------------------------------------------- */
/* Prose sections                                                             */
/* -------------------------------------------------------------------------- */

export type About = {
  heading?: string;
  paragraphs: readonly string[];
};

export type Reflection = {
  heading?: string;
  paragraphs: readonly string[];
  /** Titled takeaways, for pages that list them instead of prose. */
  points?: readonly TitledBody[];
};

export type SectionKey =
  | "about"
  | "skills"
  | "featured"
  | "team"
  | "topics"
  | "work"
  | "gallery"
  | "documents"
  | "reflection";

/** Per-page wording for a section. Anything left out falls back to the default. */
export type SectionCopy = {
  label?: string;
  heading?: string;
  intro?: string;
};

export const DEFAULT_SECTION_COPY: Readonly<Record<SectionKey, SectionCopy>> = {
  about: { label: "About" },
  skills: { label: "Skills", heading: "Core competencies from this course." },
  featured: { label: "Featured Project" },
  team: { label: "Team" },
  topics: { label: "Coursework" },
  work: { label: "Work" },
  gallery: { label: "Project Preview" },
  documents: { label: "Documents" },
  reflection: { label: "Reflection" },
};

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

/**
 * The team heading 10 of the 11 team pages already use, from the number of
 * teammates besides Lokesh: "Built with three classmates." One teammate is
 * "Built with a partner." MKTG 2201 words its own and overrides this.
 */
export function defaultTeamHeading(teammates: number): string {
  if (teammates === 1) return "Built with a partner.";
  const word = NUMBER_WORDS[teammates] ?? String(teammates);
  return `Built with ${word} classmates.`;
}

/* -------------------------------------------------------------------------- */
/* Escape hatch                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Per-course extras that the main fields cannot hold. Narrow on purpose: a new
 * `kind` is added only when two or more courses need it, and anything stranger
 * stays a custom section in that course's route file.
 */
export type CourseExtra =
  | {
      kind: "callout";
      tone: "positive" | "caution" | "neutral";
      title: string;
      value?: string;
      body?: string;
    }
  | { kind: "link"; label: string; href: string }
  | { kind: "note"; title: string; body: string };

/* -------------------------------------------------------------------------- */
/* The course                                                                 */
/* -------------------------------------------------------------------------- */

export type CourseRefs = {
  /** Key into `courseLinks` for instructors and the catalog entry. */
  instructors: CourseSlug;
  /** Key into `courseTeams`. Leave out for solo work. */
  team?: CourseSlug;
};

export type CourseData = {
  /* Identity */
  slug: CourseSlug;
  /** "DS 3000". Must equal the archive card's code. */
  code: string;
  /** Must equal the archive card's title. */
  title: string;
  term: SemesterId;
  /** Only when it differs from the semester's institution. */
  institution?: string;
  /** "Completed as AF 3116". Must equal the archive card's note. */
  transferNote?: string;
  school?: string;
  credits?: number;
  /** A category line above the title, such as "Writing and Communication". */
  kicker?: string;
  /** The page's meta description, for search results and link previews. */
  metaDescription?: string;

  /* Summary */
  /** The line under the title. */
  summary: string;
  /** Hero chips. Not always a subset of `skills`. */
  tags?: readonly string[];
  about?: About;
  /** What the modules covered, as titled paragraphs. */
  topics?: readonly TitledBody[];
  skills: readonly string[];
  /** Course-level figures, such as a stats strip under the hero. */
  stats?: readonly CourseStat[];

  /* Work */
  featured?: FeaturedProject;
  work?: readonly WorkItem[];
  deliverables: readonly Deliverable[];
  gallery?: readonly GalleryImage[];
  embeds?: readonly Embed[];

  /* References to data that already exists */
  refs: CourseRefs;

  /* Closing */
  reflection?: Reflection;

  /* Wording and escape hatch */
  headings?: Partial<Record<SectionKey, SectionCopy>>;
  extras?: readonly CourseExtra[];
};

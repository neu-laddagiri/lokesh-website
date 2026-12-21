"use client";

import type { CourseAccent } from "@/components/coursework/artifact-cards";
import type { CourseSlug } from "@/lib/course-colors";
import { courseLinks, type Instructor } from "@/lib/course-links";
import { linkedinUrl, type Teammate } from "@/lib/teams";

/** LinkedIn's brand blue, used only on the "in" mark. */
const LINKEDIN_BLUE = "#0A66C2";

function ExternalLinkIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <path d="M15 3h6v6M10 14 21 3" />
    </svg>
  );
}

function LinkedInMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="shrink-0">
      {/* White behind the cut-out letters, so they read on either theme. */}
      <rect x="1" y="1" width="22" height="22" rx="2" fill="#fff" />
      <path
        fill={LINKEDIN_BLUE}
        d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
      />
    </svg>
  );
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function joinWithAnd(count: number, index: number): string {
  if (index === count - 1) return "";
  if (count === 2) return " and ";
  return index === count - 2 ? ", and " : ", ";
}

/**
 * Instructors and the catalog entry, for a course page's hero.
 * Data comes from src/lib/course-links.ts.
 */
export function CourseLinks({
  slug,
  accent,
  className = "mt-6",
}: {
  slug: CourseSlug;
  accent: CourseAccent;
  className?: string;
}) {
  const info = courseLinks[slug];
  const instructors: readonly Instructor[] = info.instructors;
  const catalog = "catalog" in info ? info.catalog : undefined;

  return (
    <div
      className={`${className} flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] leading-[1.6]`}
    >
      {instructors.length > 0 && (
        <p className="text-muted">
          <span className="mr-2 text-[11px] font-semibold tracking-[0.14em] uppercase">
            {instructors.length > 1 ? "Instructors" : "Instructor"}
          </span>
          {instructors.map((person, i) => (
            <span key={person.name}>
              <a
                href={person.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground-secondary underline underline-offset-4 transition-colors hover:text-foreground"
                style={{ textDecorationColor: `rgba(${accent.accentRgb}, 0.55)` }}
              >
                {person.name}
              </a>
              {person.note && <span> ({person.note})</span>}
              {joinWithAnd(instructors.length, i)}
            </span>
          ))}
        </p>
      )}

      {catalog && (
        <a
          href={catalog.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-foreground-secondary transition-colors hover:text-foreground"
          style={{
            borderColor: `rgba(${accent.accentRgb}, 0.28)`,
            backgroundColor: `rgba(${accent.accentRgb}, 0.06)`,
          }}
        >
          {catalog.label}
          <ExternalLinkIcon />
        </a>
      )}
    </div>
  );
}

function TeammateCard({
  person,
  accent,
}: {
  person: Teammate;
  accent: CourseAccent;
}) {
  const href = person.linkedin
    ? linkedinUrl(person.linkedin)
    : person.link?.href;
  const caption = person.linkedin
    ? "LinkedIn profile"
    : (person.link?.label ?? "Teammate");

  const body = (
    <>
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold tracking-[0.02em]"
        style={{
          backgroundColor: `rgba(${accent.accentRgb}, 0.14)`,
          // Ink on the tint reads in both themes; the light accent did not.
          color: "var(--ink)",
          boxShadow: `inset 0 0 0 1px rgba(${accent.accentRgb}, 0.3)`,
        }}
        aria-hidden
      >
        {initials(person.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          {person.name}
        </span>
        <span
          className={`mt-0.5 inline-flex items-center gap-1.5 text-[12.5px] ${
            href ? "text-foreground-secondary" : "text-muted"
          }`}
        >
          {caption}
          {href && <ExternalLinkIcon />}
        </span>
      </span>
      {person.linkedin && <LinkedInMark />}
    </>
  );

  const className =
    "glass flex items-center gap-4 rounded-2xl border border-transparent px-5 py-4 transition-all duration-300";

  if (!href) {
    return <li className={className}>{body}</li>;
  }

  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${className} hover:-translate-y-0.5 hover:bg-card-hover`}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = `rgba(${accent.accentRgb}, 0.35)`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "transparent";
        }}
      >
        {body}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  );
}

/**
 * The people on a project, each linked to their LinkedIn profile.
 * The page supplies its own section label and heading.
 */
export function TeamCredits({
  members,
  accent,
  className = "mt-6",
}: {
  members: readonly Teammate[];
  accent: CourseAccent;
  className?: string;
}) {
  return (
    <ul
      className={`${className} grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3`}
    >
      {members.map((person) => (
        <TeammateCard key={person.name} person={person} accent={accent} />
      ))}
    </ul>
  );
}

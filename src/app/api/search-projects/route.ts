import { classProject, courseOf } from "@/lib/course-projects";
import { CASE_ENTRIES } from "@/lib/project-cases";
import { projects } from "@/lib/projects";
import type { SearchItem } from "@/lib/search-index";

// Built once, at build time: the same list the project index shows.
export const dynamic = "force-static";

/** What people may call a project that its own words don't. */
const ALSO: Record<string, string> = { referee: "soccer sports", "nfl-salary": "sports", "sec-football": "sports" };

/**
 * GET /api/search-projects: every project for the search palette, with its page. The palette fetches this when it
 * opens rather than carrying it: the course files the class projects are read from would make its own code about
 * eight times bigger.
 */
export function GET() {
  const items: SearchItem[] = CASE_ENTRIES.map((e) => {
    const p = projects.find((x) => x.id === e.id);
    const cp = p ? undefined : classProject(e.id);
    const title = p?.name ?? (cp ? courseOf(cp).featured.title : e.title);
    return {
      id: `pr-${e.id}`,
      title,
      group: "Projects",
      hint: e.title === title ? e.summary : e.title,
      href: e.href,
      keywords: [e.summary, e.meta, p ? `${p.role} ${p.period} ${p.stack.join(" ")}` : "", e.id.replace(/-/g, " "), ALSO[e.id] ?? ""].join(" "),
    };
  });
  return Response.json(items);
}

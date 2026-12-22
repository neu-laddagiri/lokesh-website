import { DECK, type DeckEntry } from "@/components/v4/chapters/deck/deck-data";
import { cs3200 } from "@/lib/courses/cs3200";
import { ds3000 } from "@/lib/courses/ds3000";
import { projects } from "@/lib/projects";
import { CLASS_PROJECTS, courseOf } from "@/lib/course-projects";
import { skillGroups } from "@/lib/site-facts";

/**
 * What the laptop shows: every project on /projects (the deck's list, so nothing drifts), and his twelve data
 * skills (site-facts, the same list as his resume and LinkedIn) on the function keys F1 to F12. A skill lights the
 * projects whose tools include it: projects.ts stacks, and the course pages' tags and skills for the two course
 * studies.
 */

export const DATA_SKILLS: readonly string[] = skillGroups[0].items;
if (DATA_SKILLS.length !== 12) throw new Error("The laptop expects twelve data skills for F1 to F12");

export const FKEYS = DATA_SKILLS.map((skill, i) => ({ code: `F${i + 1}`, skill }));

const TOOLS: Record<string, readonly string[]> = {
  ...Object.fromEntries(projects.map((p) => [p.id, p.stack])),
  // A class project's tools are its course's tags and skills.
  ...Object.fromEntries(
    CLASS_PROJECTS.map((p) => {
      const c = courseOf(p);
      return [p.id, [...(c.tags ?? []), ...(c.skills ?? [])]];
    }),
  ),
  referee: [...(ds3000.tags ?? []), ...(ds3000.skills ?? [])],
  "rate-shifts": [...(cs3200.tags ?? []), ...(cs3200.skills ?? [])],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** True when a project's tools include the skill ("Regression" matches "Regression Analysis"). */
export function usesSkill(id: string, skill: string): boolean {
  const k = norm(skill);
  return (TOOLS[id] ?? []).some((t) => {
    const n = norm(t);
    return n === k || n.startsWith(`${k} `) || n.includes(` ${k}`) || n.startsWith(k);
  });
}

export type ScreenRow = DeckEntry & { tools: readonly string[] };

export const ROWS: readonly ScreenRow[] = DECK.map((d) => ({ ...d, tools: TOOLS[d.entry.id] ?? [] }));

/** For each skill, how many projects use it: keys with none stay unlit. */
export const SKILL_USE = Object.fromEntries(DATA_SKILLS.map((s) => [s, ROWS.filter((r) => usesSkill(r.entry.id, s)).length]));

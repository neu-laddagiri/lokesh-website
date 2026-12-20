import type { CourseSlug } from "@/lib/course-colors";
import type { CourseData } from "@/lib/course-schema";
import { cs3200 } from "./cs3200";
import { ds2500 } from "./ds2500";
import { ds3000 } from "./ds3000";
import { engw1111 } from "./engw1111";
import { fina2201 } from "./fina2201";
import { gbst1012 } from "./gbst1012";
import { mgsc2301 } from "./mgsc2301";
import { mktg2201 } from "./mktg2201";

/**
 * Every course already moved into the data schema, keyed by slug.
 *
 * The `satisfies` clause is a type-level test: each key must be a real course
 * slug and each entry's own `slug` must equal its key, so a pasted file under
 * the wrong key fails `tsc`. The other 16 courses join as they are migrated.
 */
export const courses = {
  cs3200,
  ds2500,
  ds3000,
  engw1111,
  fina2201,
  gbst1012,
  mgsc2301,
  mktg2201,
} as const satisfies { [K in CourseSlug]?: CourseData & { slug: K } };

export type MigratedSlug = keyof typeof courses;

export function getCourse(slug: MigratedSlug): CourseData {
  return courses[slug];
}

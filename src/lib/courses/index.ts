import type { CourseSlug } from "@/lib/course-colors";
import type { CourseData } from "@/lib/course-schema";
import { af3116 } from "./af3116";
import { cs1210 } from "./cs1210";
import { cs3200 } from "./cs3200";
import { ds3000 } from "./ds3000";
import { ds3500 } from "./ds3500";
import { intb1203 } from "./intb1203";
import { mg4057 } from "./mg4057";
import { mktg2201 } from "./mktg2201";

/**
 * Every course already moved into the data schema, keyed by slug.
 *
 * The `satisfies` clause is a type-level test: each key must be a real course
 * slug and each entry's own `slug` must equal its key, so a pasted file under
 * the wrong key fails `tsc`. The other 16 courses join as they are migrated.
 */
export const courses = {
  af3116,
  cs1210,
  cs3200,
  ds3000,
  ds3500,
  intb1203,
  mg4057,
  mktg2201,
} as const satisfies { [K in CourseSlug]?: CourseData & { slug: K } };

export type MigratedSlug = keyof typeof courses;

export function getCourse(slug: MigratedSlug): CourseData {
  return courses[slug];
}

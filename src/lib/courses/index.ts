import type { CourseSlug } from "@/lib/course-colors";
import type { CourseData } from "@/lib/course-schema";
import { acct1201 } from "./acct1201";
import { af3116 } from "./af3116";
import { cs1200 } from "./cs1200";
import { cs1210 } from "./cs1210";
import { cs1800 } from "./cs1800";
import { cs3200 } from "./cs3200";
import { ds2500 } from "./ds2500";
import { ds3000 } from "./ds3000";
import { ds3500 } from "./ds3500";
import { econ1115 } from "./econ1115";
import { engw1111 } from "./engw1111";
import { fina2201 } from "./fina2201";
import { gbst1012 } from "./gbst1012";
import { honr1102 } from "./honr1102";
import { intb1203 } from "./intb1203";
import { math1231 } from "./math1231";
import { mg4057 } from "./mg4057";
import { mgsc2301 } from "./mgsc2301";
import { mktg2201 } from "./mktg2201";

/**
 * Every course already moved into the data schema, keyed by slug.
 *
 * The `satisfies` clause is a type-level test: each key must be a real course
 * slug and each entry's own `slug` must equal its key, so a pasted file under
 * the wrong key fails `tsc`. Every course in the archive is here.
 */
export const courses = {
  acct1201,
  af3116,
  cs1200,
  cs1210,
  cs1800,
  cs3200,
  ds2500,
  ds3000,
  ds3500,
  econ1115,
  engw1111,
  fina2201,
  gbst1012,
  honr1102,
  intb1203,
  math1231,
  mg4057,
  mgsc2301,
  mktg2201,
} as const satisfies { [K in CourseSlug]?: CourseData & { slug: K } };

export type MigratedSlug = keyof typeof courses;

export function getCourse(slug: MigratedSlug): CourseData {
  return courses[slug];
}

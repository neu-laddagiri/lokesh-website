import type { CourseSlug } from "@/lib/course-colors";

/**
 * Who taught each course and where its official catalog entry lives.
 *
 * Every URL was opened and checked in December 2026. Instructors link to their
 * Northeastern (or American College of Greece) faculty or staff page. Where
 * Canvas listed several instructors for a merged course, all of them are
 * listed; teaching assistants are not.
 */

export type Instructor = {
  name: string;
  /** Faculty or staff page. */
  href: string;
  /** Shown after the name when someone taught only part of the course. */
  note?: string;
};

export type CourseLinkInfo = {
  instructors: readonly Instructor[];
  /** The course's entry in the official catalog. DS 2500 has none. */
  catalog?: { href: string; label: string };
};

function neuCatalog(code: string) {
  return {
    href: `https://catalog.northeastern.edu/search/?P=${encodeURIComponent(code)}`,
    label: "Course catalog",
  };
}

function acgCatalog(code: string) {
  return {
    href: `https://www.acg.edu/dereeacg/course_results.php?courseid=${code.replace(" ", "+")}`,
    label: "ACG course page",
  };
}

const khoury = (slug: string) =>
  `https://www.khoury.northeastern.edu/people/${slug}/`;
const damore = (slug: string) =>
  `https://damore-mckim.northeastern.edu/people/${slug}/`;

export const courseLinks = {
  math1231: {
    instructors: [
      { name: "Rekha Bai", href: "https://cos.northeastern.edu/people/rekha-bai/" },
    ],
    catalog: neuCatalog("MATH 1231"),
  },
  acct1201: {
    instructors: [{ name: "Patrick Hurley", href: damore("patrick-hurley") }],
    catalog: neuCatalog("ACCT 1201"),
  },
  cs1200: {
    instructors: [{ name: "Claire Wassinger", href: khoury("claire-wassinger") }],
    catalog: neuCatalog("CS 1200"),
  },
  cs1800: {
    instructors: [
      { name: "Laney Strange", href: khoury("elena-strange") },
      { name: "Matt Higger", href: khoury("matt-higger"), note: "CS 1802 seminar" },
    ],
    catalog: neuCatalog("CS 1800"),
  },
  econ1115: {
    instructors: [
      { name: "Jill Dupree", href: "https://cssh.northeastern.edu/faculty/jill-dupree/" },
    ],
    catalog: neuCatalog("ECON 1115"),
  },
  honr1102: {
    instructors: [
      {
        name: "Sagar Rajpal",
        href: "https://spirituallife.northeastern.edu/profile/sagar-rajpal/",
      },
    ],
    catalog: neuCatalog("HONR 1102"),
  },
  ds2500: {
    instructors: [
      { name: "Benjamin Gyori", href: khoury("benjamin-gyori") },
      { name: "Iraklis Tsekourakis", href: khoury("iraklis-tsekourakis") },
      { name: "Deahan Yu", href: khoury("deahan-yu") },
    ],
  },
  engw1111: {
    instructors: [
      {
        name: "Michael McCluskey",
        href: "https://cssh.northeastern.edu/faculty/michael-mccluskey/",
      },
    ],
    catalog: neuCatalog("ENGW 1111"),
  },
  fina2201: {
    instructors: [
      { name: "John Bai", href: damore("john-jianqiu-bai") },
      { name: "Mengchao Ai", href: damore("mengchao-ai") },
    ],
    catalog: neuCatalog("FINA 2201"),
  },
  gbst1012: {
    instructors: [
      {
        name: "Catherine Kareores",
        href: "https://geo.northeastern.edu/staff/catherine-kareores/",
      },
      {
        name: "Molly McMahon",
        href: "https://geo.northeastern.edu/staff/molly-mcmahon/",
      },
    ],
    catalog: neuCatalog("GBST 1012"),
  },
  mktg2201: {
    instructors: [{ name: "Alex DePaoli", href: damore("alexander-depaoli") }],
    catalog: neuCatalog("MKTG 2201"),
  },
  mgsc2301: {
    instructors: [{ name: "Dee Spencer", href: damore("dee-spencer") }],
    catalog: neuCatalog("MGSC 2301"),
  },
  af3116: {
    instructors: [
      {
        name: "Efimia Anastasiou",
        href: "https://www.acg.edu/faculty/efimia-anastasiou/",
      },
    ],
    catalog: acgCatalog("AF 3116"),
  },
  mg4057: {
    instructors: [
      {
        name: "Alexandros Dritsas",
        href: "https://www.acg.edu/faculty/alexandros-dritsas/",
      },
    ],
    catalog: acgCatalog("MG 4057"),
  },
  ds3000: {
    instructors: [{ name: "Lindsay Jamieson", href: khoury("lindsay-jamieson") }],
    catalog: neuCatalog("DS 3000"),
  },
  ds3500: {
    instructors: [{ name: "Deahan Yu", href: khoury("deahan-yu") }],
    catalog: neuCatalog("DS 3500"),
  },
  cs3200: {
    instructors: [{ name: "John Rachlin", href: khoury("john-rachlin") }],
    catalog: neuCatalog("CS 3200"),
  },
  intb1203: {
    instructors: [
      { name: "William A. Lovely III", href: damore("william-a-lovely-iii") },
    ],
    catalog: neuCatalog("INTB 1203"),
  },
  cs1210: {
    instructors: [{ name: "Sara Dell", href: khoury("sara-dell") }],
    catalog: neuCatalog("CS 1210"),
  },
} as const satisfies Record<CourseSlug, CourseLinkInfo>;

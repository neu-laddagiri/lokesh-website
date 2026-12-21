import { COOP } from "@/lib/coop";
import { CASE_ENTRIES } from "@/lib/project-cases";
import { AVAILABILITY, coursesCompleted, documentsPublished } from "@/lib/site-facts";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (n: number) => WORDS[n] ?? String(n);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * How the home page reads in a search result or a shared link: the title, the description, and
 * (in its own words) the preview image, src/app/opengraph-image.png. It leads with the work; the
 * co-op is one fact in it, not the headline it was while the announcement was new. Every count
 * comes from the data, so a shared link cannot disagree with the site. Re-render the preview
 * image (tools/v4/og/home.mjs) if these numbers change.
 */
export const HOME_SHARE = {
  title: "Lokesh Addagiri | Data science and business at Northeastern",
  description:
    `${capital(word(CASE_ENTRIES.length))} projects, ${coursesCompleted} courses and ${documentsPublished} published documents. ` +
    `Co-op at ${COOP.company} from ${COOP.starts}; looking for ${AVAILABILITY.search}.`,
} as const;

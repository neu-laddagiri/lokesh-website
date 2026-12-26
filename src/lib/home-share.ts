import { COOP } from "@/lib/coop";
import { AVAILABILITY, coursesCompleted, documentsPublished } from "@/lib/site-facts";

/**
 * How the home page reads in a search result or a shared link: the title, the description, and
 * (in its own words) the preview image, src/app/opengraph-image.png. It leads with the work; the
 * co-op is one fact in it, not the headline it was while the announcement was new. Every count
 * comes from the data, so a shared link cannot disagree with the site. Re-render the preview
 * image (tools/v4/og/home.mjs) if these numbers change.
 */
export const HOME_SHARE = {
  /** What the browser's tab says, short enough to be read there. */
  tab: "Lokesh Addagiri | DSBA @ NEU",
  title: "Lokesh Addagiri | Data science and business at Northeastern",
  description:
    `Projects with their numbers, ${coursesCompleted} courses and ${documentsPublished} published documents. ` +
    `Co-op at ${COOP.company} from ${COOP.starts}; looking for ${AVAILABILITY.searchShort}.`,
} as const;

import { COOP } from "@/lib/coop";
import { PROFILE_LINKS } from "@/lib/profile-links";

/*
 * What a page is, in the words search engines read (schema.org, as JSON-LD): the site is one person's, these profiles
 * are the same person, and where a page belongs. Only what the pages themselves say.
 */

const SITE = "https://www.lokeshaddagiri.com";
const PERSON = `${SITE}/#lokesh`;
const WEBSITE = `${SITE}/#website`;

type Thing = Record<string, unknown>;
const graph = (...things: Thing[]) => ({ "@context": "https://schema.org", "@graph": things });

/** The home page: the site, the page as a profile, and the person it is about. */
export function personData() {
  return graph(
    { "@type": "WebSite", "@id": WEBSITE, url: SITE, name: "Lokesh Addagiri", inLanguage: "en-US", publisher: { "@id": PERSON } },
    { "@type": "ProfilePage", "@id": `${SITE}/#profile`, url: SITE, name: "Lokesh Addagiri", isPartOf: { "@id": WEBSITE }, mainEntity: { "@id": PERSON } },
    {
      "@type": "Person",
      "@id": PERSON,
      name: "Lokesh Addagiri",
      givenName: "Lokesh",
      familyName: "Addagiri",
      url: SITE,
      description: `Student of data science and business administration at Northeastern University, on co-op at ${COOP.company} from ${COOP.starts}.`,
      affiliation: { "@type": "CollegeOrUniversity", name: "Northeastern University", sameAs: "https://www.northeastern.edu/" },
      knowsAbout: ["Data science", "Business administration", "Statistics", "Python", "SQL"],
      sameAs: [PROFILE_LINKS.linkedin, PROFILE_LINKS.github, PROFILE_LINKS.instagram],
    },
  );
}

/** A page under one of the site's sections: who wrote it, and the way to it. */
export function pageData({ name, description, path, section, image }: { name: string; description?: string; path: string; section?: { name: string; path: string }; image?: string }) {
  const url = SITE + path;
  const way = [{ name: "Home", path: "" }, ...(section ? [section] : []), { name, path }];
  return graph(
    {
      "@type": "WebPage",
      "@id": `${url}#page`,
      url,
      name,
      description,
      inLanguage: "en-US",
      isPartOf: { "@id": WEBSITE },
      author: { "@type": "Person", "@id": PERSON, name: "Lokesh Addagiri", url: SITE },
      breadcrumb: { "@id": `${url}#way` },
      ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: SITE + image, width: 1200, height: 630 } } : {}),
    },
    { "@type": "BreadcrumbList", "@id": `${url}#way`, itemListElement: way.map((w, i) => ({ "@type": "ListItem", position: i + 1, name: w.name, item: SITE + w.path })) },
  );
}

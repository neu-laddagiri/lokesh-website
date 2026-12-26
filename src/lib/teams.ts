import type { CourseSlug } from "@/lib/course-colors";

/**
 * The people Lokesh worked with, per project.
 *
 * Teammates appear by name with a link to their LinkedIn profile, using the
 * profile addresses Lokesh confirmed in December 2026. Someone without a
 * LinkedIn shows as a plain name, or with the other public page they use.
 * The site does not say who did what inside a team.
 *
 * LinkedIn's own embeddable profile badge was retired (its script returns
 * 404), so the site lists the names itself (components/team-list.tsx).
 */

export type Teammate = {
  name: string;
  /** The part of the LinkedIn address after /in/. */
  linkedin?: string;
  /** Another public page, for someone without a LinkedIn. */
  link?: { href: string; label: string };
};

export type ProjectTeam = {
  /** The project the team worked on, as the page names it. */
  project: string;
  members: readonly Teammate[];
};

export function linkedinUrl(vanity: string): string {
  return `https://www.linkedin.com/in/${vanity}/`;
}

/** Group projects by course page. Solo work (MG 4057) has no entry. */
export const courseTeams: Partial<Record<CourseSlug, ProjectTeam>> = {
  math1231: {
    project: "T-shirt sales campaign",
    members: [
      { name: "Asher Mandela", linkedin: "arianna-mandela-48a9333a5" },
      { name: "Callie DeRosa", linkedin: "caroline-derosa-8192073a4" },
      { name: "George Mendoza", linkedin: "mendoza-george" },
      { name: "Sophia Ojjeh", linkedin: "sophiaojjeh" },
    ],
  },
  acct1201: {
    project: "Financial Reporting Project",
    members: [
      { name: "Henry Manuel Aybar", linkedin: "henrymanuelaybar" },
      { name: "Jake George", linkedin: "jake-george0411" },
      { name: "Yulenny Abreu Arias", linkedin: "yulenny-abreu-arias" },
    ],
  },
  econ1115: {
    project: "Malaysia savings analysis",
    members: [{ name: "Nevin Kannalath", linkedin: "nevin-kannalath" }],
  },
  ds2500: {
    project: "Banking fraud and corporate misconduct",
    members: [
      { name: "Keila Olaverria", linkedin: "keila-olaverria-56661493" },
      { name: "Daniel Wan" },
      { name: "Lincoln Evans", linkedin: "lincoln-evans-9a4b2531b" },
    ],
  },
  gbst1012: {
    project: "Overtourism in Seoul and New York",
    members: [
      { name: "Megan Farrington" },
      { name: "Patrick Dunn" },
      { name: "Santiago Rubio", linkedin: "santiagorubionu" },
      { name: "Laith Abuoqab", linkedin: "laith-abuoqab-0102bb334" },
    ],
  },
  mktg2201: {
    project: "Marketing simulation",
    members: [{ name: "Chirag Daas", linkedin: "chirag-daas" }],
  },
  mgsc2301: {
    project: "SEC football spending regression",
    members: [
      { name: "Rachel Lee" },
      { name: "Keshav Banka", linkedin: "keshav-banka-kse" },
      { name: "Soma Yasuda", linkedin: "soma-yasuda" },
    ],
  },
  ds3000: {
    project: "Premier League referee study",
    members: [
      { name: "Lina Boutayeb", linkedin: "linaboutayeb" },
      { name: "Ivana Tanoh", linkedin: "ivana-tanoh" },
    ],
  },
  ds3500: {
    project: "Vibe Check",
    members: [
      { name: "Avi Escobedo", linkedin: "avi-escobedo" },
      { name: "Linfeng Feng" },
    ],
  },
  cs3200: {
    project: "Rate Shifts",
    members: [
      { name: "Brady Lynde", linkedin: "bradylynde" },
      { name: "Aarav Raina", linkedin: "aarav-raina" },
      { name: "Arjun Saini", linkedin: "arjunjsaini" },
      { name: "Henrique Carvalho", linkedin: "henriquelgscarvalho" },
      { name: "Moshe Weisleder", linkedin: "moshe-weisleder-4a0354383" },
    ],
  },
  intb1203: {
    project: "Costco into Chile",
    members: [
      { name: "Celia Skubic", linkedin: "celiaskubic" },
      { name: "Levin Punnoose", linkedin: "levinp" },
      {
        name: "Trey Jefferis",
        link: {
          href: "https://nuhuskies.com/sports/mens-ice-hockey/roster/trey-jefferis/10822",
          label: "Northeastern hockey roster",
        },
      },
      { name: "Elia Caroggio", linkedin: "elia-caroggio-071809317" },
      { name: "Samuel Faust", linkedin: "samuelfaust437" },
      { name: "Jevan Li" },
    ],
  },
};

/** Family Business Consulting Club, Fall 2026: the nine-person Rifflect team, minus Lokesh. */
export const rifflectTeam: ProjectTeam = {
  project: "Rifflect expansion and monetization strategy",
  members: [
    { name: "Elizabeth Finn", linkedin: "elizabeth-g-finn" },
    { name: "Olivia Ji", linkedin: "olivia-dy" },
    { name: "Dhruv Daita", linkedin: "dhruv-daita" },
    { name: "Arkin Sawhney", linkedin: "arkin-sawhney" },
    { name: "Rain Lin", linkedin: "lin-rain" },
    { name: "Levin Punnoose", linkedin: "levinp" },
    { name: "Neha Varadabandi", linkedin: "neha-varadabandi" },
    { name: "Prathika Gadde", linkedin: "prathika-gadde" },
  ],
};

/** The Rifflect side of the engagement, shown with Lokesh's OK. */
export const rifflectClient: ProjectTeam = {
  project: "Rifflect",
  members: [
    { name: "Kira Nesterenko", linkedin: "kira-nesterenko" },
    { name: "Alex Chentsov", linkedin: "alexx-chentsov" },
  ],
};

/** The club website audit was done together with the club president. */
export const websiteAuditPartner: Teammate = {
  name: "Ivan Sapozhnikov",
  linkedin: "ivan-sapozhnikov-northeastern",
};

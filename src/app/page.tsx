import type { Metadata } from "next";
import "./home.css";
import Link from "next/link";
import { CoopPlayButton } from "@/components/coop/coop-play-button";
import { ComposeEmail } from "@/components/home/compose-email";
import { FindingsList, type FindingRow } from "@/components/home/findings-list";
import { LivingInterval } from "@/components/home/living-interval";
import { SkimToggle } from "@/components/home/skim-toggle";
import { WorkTimeline } from "@/components/home/work-timeline";
import { Magnetic } from "@/components/motion/magnetic";
import { Marquee } from "@/components/motion/marquee";
import { SplitWords } from "@/components/motion/split-words";
import { CoopSearch } from "@/components/scenes/coop-search";
import { DotFunnel } from "@/components/scenes/dot-funnel";
import { OffTheField } from "@/components/scenes/off-the-field";
import { Transcript } from "@/components/scenes/transcript";
import { CopyEmailButton } from "@/components/shell/copy-email-button";
import { COOP, COOP_SHARE, DOTS } from "@/lib/coop";
import { CFPB, RATE_SHIFTS, REFEREE, RIFFLECT, SEC, signed } from "@/lib/lab/findings";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { projects } from "@/lib/projects";
import {
  AVAILABILITY,
  EDUCATION,
  EMAIL,
  coursesCompleted,
  documentsPublished,
  experience,
} from "@/lib/site-facts";

/** The link in the announcement post points here, so the preview is the announcement. */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: COOP_SHARE.title,
    description: COOP_SHARE.description,
    url: "/",
    siteName: "Lokesh Addagiri",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: COOP_SHARE.title,
    description: COOP_SHARE.description,
  },
};

const NBSP = "\u00A0";
const coopTeam = COOP.title.replace(/ Co-op$/, "");
const startMonth = COOP.dates.split(" ")[0];
const startYear = COOP.period.split(" ").pop();

const FINDINGS: readonly FindingRow[] = [
  {
    id: "cfpb",
    title: "Over 82% of 35,000 bank complaints fell in just three products",
    summary:
      "My first complete pipeline: 5,000 complaints from each of seven banks, pulled through the CFPB API, then compared complaint patterns at Wells Fargo and TD Bank around major enforcement events. Checking accounts led at Wells Fargo, at 45.5% of its complaints.",
    href: "/projects/banking-fraud",
    nPrefix: `n${NBSP}=${NBSP}`,
    nValue: CFPB.n,
    nUnit: CFPB.unit,
    links: [
      { label: "Report", href: CFPB.report },
      { label: "Slides", href: CFPB.slides },
    ],
  },
  {
    id: "referee",
    title: "One season can\u2019t show Premier League referees favor the home team",
    summary: `Home teams got ${Math.abs(REFEREE.estimate).toFixed(2)} fewer yellow cards per match at equal fouls, possession, and halftime score, but the interval runs from ${signed(REFEREE.lo)} to ${signed(REFEREE.hi)}. Regression coded by hand.`,
    href: REFEREE.course,
    nPrefix: `n${NBSP}=${NBSP}`,
    nValue: REFEREE.n,
    nUnit: REFEREE.unit,
    note: "Interval includes zero",
    links: [
      { label: "Report", href: REFEREE.report },
      { label: "Course page", href: REFEREE.course },
    ],
  },
  {
    id: "rifflect",
    title: `We narrowed ${RIFFLECT.schools} New England schools to ${RIFFLECT.launch} launch campuses for Rifflect`,
    summary: `I led the expansion strategy on a nine-person team: an eight-factor score out of 100 and ${RIFFLECT.tests} sensitivity tests. The same six won in six of the nine tests, and five held in all nine.`,
    href: RIFFLECT.caseStudy,
    nPrefix: `n${NBSP}=${NBSP}`,
    nValue: RIFFLECT.schools,
    nUnit: RIFFLECT.unit,
    links: [{ label: "Case study", href: RIFFLECT.caseStudy }],
  },
  {
    id: "rate-shifts",
    title: `Only ${RATE_SHIFTS.deRisked} of ${RATE_SHIFTS.funds} funds trimmed tech, real estate, and utilities before the 2026 hike`,
    summary:
      "A six-person study of ten funds’ 13F filings around the September 2026 Fed hike. I built the 11-table MySQL schema and loaded the rate data; the 2-year Treasury yield moved about a quarter before the Fed did.",
    href: RATE_SHIFTS.course,
    nPrefix: `n${NBSP}=${NBSP}`,
    nValue: RATE_SHIFTS.holdings,
    nUnit: RATE_SHIFTS.unit,
    links: [{ label: "Course page", href: RATE_SHIFTS.course }],
  },
  {
    id: "sec",
    title: "Athletic spending is significant but explains under 9% of SEC standings",
    summary: `Total athletic department spending against final standings for 14 programs over five seasons: p = ${SEC.p}, but spending explained only ${(SEC.r2 * 100).toFixed(1)}% of the variance, so I call the evidence weak.`,
    href: "/projects/sec-football",
    nPrefix: `n${NBSP}=${NBSP}`,
    nValue: SEC.n,
    nUnit: SEC.unit,
    note: `Significant, but explains ${(SEC.r2 * 100).toFixed(1)}%`,
    links: [{ label: "Report", href: SEC.report }],
  },
];

/** "Summer 2027", from the search headline in site-facts. */
const SEASON = `Summer ${AVAILABILITY.searchHeadline.match(/\d{4}/)?.[0] ?? ""}`.trim();

const APPS = projects.filter((p) => p.id === "cardedge" || p.id === "ig-wrapped");

const TICKER: readonly { n: string; what: string }[] = [
  { n: CFPB.n.toLocaleString("en-US"), what: "CFPB complaints" },
  { n: String(REFEREE.n), what: "Premier League matches" },
  { n: String(RIFFLECT.schools), what: "New England schools" },
  { n: RATE_SHIFTS.holdings.toLocaleString("en-US"), what: "fund holdings" },
  { n: String(SEC.n), what: "SEC program-seasons" },
  { n: String(DOTS.total), what: "co-op applications" },
  { n: String(coursesCompleted), what: "courses" },
  { n: String(documentsPublished), what: "published documents" },
];

function SectionHead({ id, title, intro }: { id: string; title: string; intro?: React.ReactNode }) {
  return (
    <header className="section-head">
      <SplitWords as="h2" id={id} text={title} className="section-title" />
      {intro ? <div className="section-intro">{intro}</div> : null}
    </header>
  );
}

export default function Home() {
  return (
    <main className="home">
      {/* Hero */}
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy">
          <CoopPlayButton />
          <h1 id="hero-title" className="hero-title">
            I report results with the{" "}
            <span className="ebar">
              error bars.
              <span className="ebar-mark" aria-hidden>
                <span className="ebar-dot" />
              </span>
            </span>
          </h1>
          <p className="hero-lede">
            I{"\u2019"}m Lokesh Addagiri, a data science and business student at {EDUCATION.school} in Boston. In{" "}
            {startMonth} {startYear} I start a {coopTeam} co-op at {COOP.company}.
          </p>
          <p className="hero-also">After that I{"\u2019"}m looking for {AVAILABILITY.search}.</p>
          <div className="hero-actions">
            <Magnetic>
              <a className="btn-primary press" href={`mailto:${EMAIL}`}>
                Email me
              </a>
            </Magnetic>
            <a className="btn-quiet" href={PROFILE_LINKS.resume} target="_blank" rel="noopener noreferrer">
              Resume (PDF)<span className="sr-only">, opens in a new tab</span>
            </a>
            <SkimToggle />
          </div>
        </div>
        <figure className="hero-figure" aria-labelledby="hero-fig-title">
          <h2 id="hero-fig-title" className="hero-fig-title">
            Home teams got {Math.abs(REFEREE.estimate).toFixed(2)} fewer yellow cards per match, and the interval
            crosses zero
          </h2>
          <p className="hero-fig-sub">
            {REFEREE.season}, at equal {REFEREE.heldConstant}.
          </p>
          <LivingInterval />
        </figure>
      </section>

      <Marquee label="Sample sizes behind this site" className="ticker" seconds={56}>
        {TICKER.map((t) => (
          <span key={t.what} className="ticker-item">
            <span className="ticker-n pnum">{t.n}</span> {t.what}
            <span className="ticker-glyph" aria-hidden />
          </span>
        ))}
      </Marquee>

      {/* Findings */}
      <section className="section-pad wrap" data-section="Findings" aria-labelledby="findings-title">
        <SectionHead
          id="findings-title"
          title="Findings, with their sample sizes"
          intro={
            <p>
              Each headline states what the work found, including when the honest answer is {"\u201C"}not
              enough evidence.{"\u201D"} Every report is public.{" "}
              <Link href="/projects" transitionTypes={["nav-forward"]}>
                See all projects
              </Link>
            </p>
          }
        />
        <FindingsList rows={FINDINGS} />

        <div className="apps" data-skim="hide">
          <h3 className="apps-title">Live apps you can open now</h3>
          <ul className="apps-list">
            {APPS.map((app) => {
              const live = app.links.find((l) => !l.internal && !l.href.endsWith(".pdf"));
              return (
                <li key={app.id} className="app-item">
                  <p className="app-name">{app.name}</p>
                  <p className="app-premise">{app.tagline ?? app.premise}</p>
                  {live ? (
                    <a href={live.href} target="_blank" rel="noopener noreferrer" className="app-link">
                      {live.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Exhibit: the Rifflect funnel */}
      <section className="section-pad exhibit" data-section="Rifflect" aria-labelledby="rifflect-title">
        <div className="wrap">
          <SectionHead
            id="rifflect-title"
            title={`From ${RIFFLECT.schools} schools to ${RIFFLECT.launch} launch campuses`}
            intro={
              <p>
                The consulting half of my work. For Rifflect, a college startup, our team screened 195 New England
                schools to 11, scored those out of 100, and stress-tested the ranking nine ways. School names stay
                with the client.</p>
            }
          />
        </div>
        <div data-skim="hide">
          <DotFunnel variant="home" />
        </div>
      </section>

      {/* Work */}
      <section className="section-pad wrap" data-section="Work" id="work" aria-labelledby="work-title">
        <SectionHead
          id="work-title"
          title="Where I work, and what I own there"
          intro={<p>Newest first, with what each role involves.</p>}
        />
        <WorkTimeline
          entries={experience}
          extra={
            <div data-skim="hide">
              <CoopSearch />
            </div>
          }
        />
      </section>

      {/* Courses */}
      <section className="section-pad" data-section="Courses" id="courses" aria-labelledby="courses-title">
        <div className="wrap">
          <SectionHead
            id="courses-title"
            title={`${coursesCompleted}\u00A0courses, ${documentsPublished}\u00A0documents you can read`}
            intro={
              <p>
                Filter by subject or sort the table. Every course has a page with what I made, who I made it with,
                and the files.
              </p>
            }
          />
        </div>
        <div data-skim="hide">
          <Transcript variant="home" />
        </div>
      </section>

      {/* Off the field */}
      <section
        className="section-pad"
        data-section="Off the field"
        data-skim="hide"
        id="off-the-field"
        aria-labelledby="off-title"
      >
        <div className="wrap">
          <SectionHead id="off-title" title="Off the field, I was usually the referee" />
        </div>
        <OffTheField />
      </section>

      {/* Contact */}
      <section className="contact wrap" data-section="Contact" id="contact" aria-labelledby="contact-title">
        <SplitWords as="h2" id="contact-title" className="contact-title" text={`Hiring a data or operations intern for ${SEASON.toLowerCase()}?`} />
        <div className="contact-body">
          <p>
            I{"\u2019"}m at {COOP.company} from {COOP.period}, then looking for {AVAILABILITY.search}. Email is
            the fastest way to reach me.
          </p>
          <ComposeEmail email={EMAIL} roles={AVAILABILITY.roles} season={SEASON} />
          <p className="contact-alt">
            <CopyEmailButton email={EMAIL} className="btn-quiet cursor-pointer">
              Copy {EMAIL}
            </CopyEmailButton>
            <a className="btn-quiet" href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}

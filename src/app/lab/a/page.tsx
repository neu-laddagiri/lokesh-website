import type { Metadata } from "next";
import Image from "next/image";
import { IntervalChart, MiniInterval, MiniShare } from "@/components/lab/interval-chart";
import { COOP } from "@/lib/coop";
import { academicSemesters } from "@/lib/coursework-archive";
import { greeceAirports, TOTAL_FLIGHTS } from "@/lib/greece-flights";
import { GREECE_GALLERY_DIR, greeceStats } from "@/lib/greece-2026";
import { COURSE_ROWS } from "@/lib/lab/course-rows";
import {
  FINDINGS,
  REFEREE,
  REFEREE_AXIS,
  SEC,
  type FindingLink,
} from "@/lib/lab/findings";
import { capital, countWord, sentence } from "@/lib/lab/words";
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

export const metadata: Metadata = {
  title: { absolute: "Lokesh Addagiri: data science and business at Northeastern" },
  description: `Data science and business student at Northeastern, starting a ${COOP.title.replace(/ Co-op$/, "")} co-op at ${COOP.company} in January 2027. Projects reported with their sample sizes and intervals.`,
};

const GPA = EDUCATION.gpa.split(" ")[0];
const startMonth = COOP.dates.split(" ")[0];
const startYear = COOP.period.split(" ").pop();
const coopTeam = COOP.title.replace(/ Co-op$/, "");

function LinkList({ links }: { links: readonly FindingLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul className="f-links">
      {links.map((link) => (
        <li key={link.href}>
          <a href={link.href}>{link.label}</a>
        </li>
      ))}
    </ul>
  );
}

function SiteHead() {
  const nav: readonly FindingLink[] = [
    { label: "Findings", href: "#findings" },
    { label: "Work", href: "#work" },
    { label: "Courses", href: "#courses" },
    { label: "Off the clock", href: "#off-the-clock" },
    { label: "Greece 2026", href: "/greece-2026" },
    { label: "Resume", href: PROFILE_LINKS.resume },
  ];
  return (
    <header className="site-head">
      <div className="wrap">
        <a className="wordmark" href="#top">
          Lokesh Addagiri
        </a>
        <nav className="site-nav" aria-label="Primary">
          <ul>
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="h1">
      <div className="wrap">
        <div>
          <h1 id="h1">I report results with the error bars.</h1>
          <p className="lede">
            I{"\u2019"}m Lokesh Addagiri, a data science and business student at Northeastern in
            Boston. In {startMonth} {startYear} I start a {coopTeam} co-op at {COOP.company}.
          </p>
          <p className="also">After that I{"\u2019"}m looking for {AVAILABILITY.search}.</p>
          <div className="actions">
            <a className="btn" href={`mailto:${EMAIL}`}>
              Email me
            </a>
            <a className="link-quiet" href={PROFILE_LINKS.resume} rel="noopener">
              Resume (PDF)
            </a>
          </div>
          <dl className="vitals">
            <div>
              <dt>GPA</dt>
              <dd>{GPA}</dd>
            </div>
            <div>
              <dt>Courses</dt>
              <dd>{coursesCompleted}</dd>
            </div>
            <div>
              <dt>Published documents</dt>
              <dd>{documentsPublished}</dd>
            </div>
          </dl>
        </div>

        <figure className="figure">
          <h2>Home team yellow cards per match, compared with away</h2>
          <p className="fig-sub">
            At equal {REFEREE.heldConstant}. {REFEREE.season},{" "}<span className="whitespace-nowrap">n = {REFEREE.n}</span> {REFEREE.unit}.
          </p>
          <IntervalChart
            estimate={REFEREE.estimate}
            lo={REFEREE.lo}
            hi={REFEREE.hi}
            domain={REFEREE_AXIS}
            level={REFEREE.level}
            axisTitle="Home minus away, yellow cards per match"
            title="Home team yellow cards per match compared with away"
            unit="cards per match"
            wide={{
              zero: "0 means no difference",
              low: "Home team gets fewer cards",
              high: "Home team gets more cards",
            }}
            narrow={{
              zero: "0 is no difference",
              low: "Fewer for home",
              high: "More for home",
            }}
          />
          <figcaption>
            <em>One season can{"\u2019"}t show bias. Here{"\u2019"}s the interval.</em>
          </figcaption>
          <p className="fig-src">
            {REFEREE.method}, {REFEREE.level}% interval. The Poisson model agrees.{" "}
            <a href={REFEREE.report} rel="noopener">
              Read the report
            </a>
          </p>
        </figure>
      </div>
    </section>
  );
}

function Findings() {
  const weakCount = FINDINGS.filter((f) => f.weak).length;
  return (
    <section className="block" id="findings" aria-labelledby="h-findings">
      <div className="wrap">
        <header>
          <h2 id="h-findings">Findings</h2>
          <p className="intro">
            {capital(countWord(FINDINGS.length))} projects, each with its sample size.{" "}
            {capital(countWord(weakCount))} of the {countWord(FINDINGS.length)} end in a null or
            weak result, and I say so.
          </p>
        </header>
        <div className="col-head" aria-hidden="true">
          <span>Project</span>
          <span>Sample size</span>
          <span>Read more</span>
        </div>
        <ul className="findings">
          {FINDINGS.map((finding) => {
            const n = (
              <p className="n">
                <span className="n-val">
                  {finding.n.prefix}
                  {finding.n.value}
                </span>
                <span className="n-unit">{finding.n.unit}</span>
              </p>
            );
            return (
              <li className="finding" key={finding.id}>
                <div className="f-main">
                  <h3>{finding.title}</h3>
                  <p>{finding.summary}</p>
                </div>
                {finding.mini ? (
                  <div className="n-col">
                    {n}
                    {finding.mini === "interval" ? (
                      <MiniInterval
                        estimate={REFEREE.estimate}
                        lo={REFEREE.lo}
                        hi={REFEREE.hi}
                        domain={REFEREE_AXIS}
                      />
                    ) : (
                      <MiniShare share={SEC.r2} />
                    )}
                    <span className="m-cap">{finding.miniCaption}</span>
                  </div>
                ) : (
                  n
                )}
                <LinkList links={finding.links} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

type WorkRow = {
  key: string;
  when: string;
  title: string;
  summary: string;
  links: readonly FindingLink[];
};

function workRows(): WorkRow[] {
  const byOrg = (needle: string) => {
    const entry = experience.find((e) => e.org.startsWith(needle));
    if (!entry) throw new Error(`site-facts experience has no entry for ${needle}`);
    return entry;
  };
  const project = (id: string) => {
    const found = projects.find((p) => p.id === id);
    if (!found) throw new Error(`projects has no entry for ${id}`);
    return found;
  };

  const fbc = byOrg("Family Business Consulting Club");
  const informs = byOrg("INFORMS");
  const dataClub = byOrg("DATA Club");
  const nfl = project("nfl-salary");
  const cardedge = project("cardedge");
  const igWrapped = project("ig-wrapped");

  const appLinks = [cardedge, igWrapped].flatMap((p) =>
    p.links.map((link) => ({
      label: `${p.name} ${link.label === "Live app" ? "live" : "source"}`,
      href: link.href,
    })),
  );

  return [
    {
      key: "verisk",
      when: COOP.period,
      title: `${COOP.title.replace(/ Co-op$/, " co-op")}, ${COOP.company}`,
      summary: `Incoming. ${COOP.summary.replace(/\.$/, "")}, in ${COOP.location.split(",")[0]}.`,
      links: [],
    },
    {
      key: "fbc",
      when: fbc.period,
      title: `${sentence(fbc.role)}, ${fbc.org.split(",")[0]}`,
      summary:
        "Led the Rifflect expansion strategy, own the club\u2019s website, and start as Project Manager in Spring 2027.",
      links: [{ label: "Read the case study", href: fbc.href ?? "/fbc" }],
    },
    {
      key: "informs",
      when: informs.period,
      title: `${informs.role}, ${informs.org}`,
      summary: "Own the chapter\u2019s website and its move to a custom domain.",
      links: [],
    },
    {
      key: "data-club",
      when: dataClub.period,
      title: `${sentence(dataClub.role)}, ${dataClub.org.split(" @ ")[0]}`,
      summary:
        "Four people, ten NFL seasons of salary allocation (2013 to 2022) against team results. I built the data merge, the model, and the dashboard.",
      links: nfl.links.map((link) => ({ label: link.label, href: link.href })),
    },
    {
      key: "apps",
      when: cardedge.period,
      title: `${cardedge.name} and ${igWrapped.name}, solo builds`,
      summary:
        "CardEdge simulates poker equity in the browser and reports 95% confidence intervals. IG Wrapped parses an Instagram export on your device and never uploads it.",
      links: appLinks,
    },
  ];
}

function Work() {
  return (
    <section className="block" id="work" aria-labelledby="h-work">
      <div className="wrap">
        <header>
          <h2 id="h-work">Work</h2>
          <p className="intro">Co-op, clubs, and the two apps I build on my own.</p>
        </header>
        <dl className="work">
          {workRows().map((row) => (
            <div className="w-row" key={row.key}>
              <dt>{row.when}</dt>
              <dd>
                <strong>{row.title}</strong>
                <span>{row.summary}</span>
                <LinkList links={row.links} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** "Financial Accounting & Reporting" reads "and" in prose. */
const plain = (text: string) => text.replaceAll(" & ", " and ");

function Courses() {
  const first = academicSemesters[0].label;
  const last = academicSemesters[academicSemesters.length - 1].label;
  return (
    <section className="block" id="courses" aria-labelledby="h-courses">
      <div className="wrap">
        <header>
          <h2 id="h-courses">Courses</h2>
          <p className="intro">
            All {coursesCompleted} courses so far, with {documentsPublished} published documents.
            GPA {GPA}.
          </p>
        </header>
        <div className="table-wrap">
          {/*
            Open in the server HTML, so desktop and no-script readers get the
            whole table. The script below closes it on phones before first
            paint; suppressHydrationWarning covers that one attribute.
          */}
          <details className="all-courses" open suppressHydrationWarning>
            <summary>Show or hide the {coursesCompleted} courses</summary>
            <table>
              <caption>
                Coursework by term, {first.toLowerCase()} to {last.toLowerCase()}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Term</th>
                  <th scope="col">Course</th>
                  <th scope="col">Title</th>
                  <th scope="col">What I made</th>
                  <th scope="col">Links</th>
                </tr>
              </thead>
              <tbody>
                {academicSemesters.flatMap((semester) =>
                  semester.courses.map((course) => {
                    const row = COURSE_ROWS[course.code];
                    const links: FindingLink[] = [
                      { label: "Course page", href: course.href },
                      ...(row?.docs ?? []),
                    ];
                    const title = course.transferNote
                      ? `${plain(course.title)} (${course.transferNote.replace(/^Completed as /, "taken as ")})`
                      : plain(course.title);
                    return (
                      <tr key={course.code}>
                        <td className="c-term">{semester.label}</td>
                        <th scope="row" className="c-code">
                          {course.code}
                        </th>
                        <td className="c-title">{title}</td>
                        <td className="c-made">{row?.made ?? plain(course.description)}</td>
                        <td className="c-links">
                          <ul className="f-links">
                            {links.map((link) => (
                              <li key={link.href}>
                                <a href={link.href} aria-label={`${link.label}, ${course.code}`}>
                                  {link.label}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </details>
          <script
            dangerouslySetInnerHTML={{
              __html:
                'if(window.matchMedia("(max-width: 960px)").matches){var d=document.querySelector(".all-courses");if(d)d.removeAttribute("open")}',
            }}
          />
        </div>
      </div>
    </section>
  );
}

function OffTheClock() {
  const weeks = greeceStats.find((s) => s.label === "Weeks abroad");
  const courses = greeceStats.find((s) => s.label === "Courses");
  const airports = Object.keys(greeceAirports).length;
  return (
    <section className="block" id="off-the-clock" aria-labelledby="h-off">
      <div className="wrap">
        <header>
          <h2 id="h-off">Off the clock</h2>
          <p className="intro">Where the rest of my time goes.</p>
        </header>
        <div className="off">
          <figure>
            <Image
              src={`${GREECE_GALLERY_DIR}/athens-acropolis-parthenon.webp`}
              width={1200}
              height={800}
              sizes="(max-width: 960px) 100vw, 480px"
              alt="The Parthenon on the Acropolis in Athens"
            />
            <figcaption>Athens, May to June 2026.</figcaption>
          </figure>
          <ul className="off-list">
            <li>
              <h3>Greece</h3>
              <p>
                I spent {countWord(Number(weeks?.value))} weeks based in Athens on the Northeastern
                summer program, taking {countWord(Number(courses?.value))} courses and flying{" "}
                {countWord(TOTAL_FLIGHTS)} times across {countWord(airports)} airports.
              </p>
              <ul className="f-links">
                <li>
                  <a href="/greece-2026">See the flight map</a>
                </li>
              </ul>
            </li>
            <li>
              <h3>Refereeing</h3>
              <p>
                I was a USSF certified soccer referee for six years and worked several hundred
                matches, usually as the only official on the field.
              </p>
            </li>
            <li>
              <h3>Tennis and basketball</h3>
              <p>
                I earned a varsity letter at Milford High School in both, and I coached a 7th and
                8th grade Milford Biddy Basketball team through a full season.
              </p>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <footer className="contact" id="contact">
      <div className="wrap">
        <div>
          <h2>Contact</h2>
          <div>
            <p>Write to me about a role, a project, or the referee interval.</p>
            <a className="btn" href={`mailto:${EMAIL}`}>
              Email me
            </a>
            <ul className="f-links">
              <li>
                <a href={PROFILE_LINKS.linkedin} rel="noopener">
                  LinkedIn
                </a>
              </li>
              <li>
                <a href={PROFILE_LINKS.github} rel="noopener">
                  GitHub
                </a>
              </li>
              <li>
                <a href={PROFILE_LINKS.resume} rel="noopener">
                  Resume (PDF)
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function LabDirectionA() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHead />
      <main id="main">
        <Hero />
        <Findings />
        <Work />
        <Courses />
        <OffTheClock />
      </main>
      <Contact />
    </>
  );
}

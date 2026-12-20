import "./fbc.css";
import Link from "next/link";
import { ViewTransition } from "react";
import type { CourseAccent } from "@/components/coursework/artifact-cards";
import { TeamCredits } from "@/components/coursework/course-credits";
import { CountUp } from "@/components/motion/count-up";
import { SplitWords } from "@/components/motion/split-words";
import { DotFunnel } from "@/components/scenes/dot-funnel";
import { RIFFLECT } from "@/lib/lab/findings";
import { rifflectClient, rifflectTeam, websiteAuditPartner } from "@/lib/teams";

/**
 * The Family Business Consulting Club, as Lokesh's consulting page.
 *
 * What may be said about the Rifflect engagement is settled: the client may be
 * named, and the process numbers below are safe. School names, scores, launch
 * dates, budgets, and intern pay are the client's and never appear here.
 */

/**
 * Teammate cards in ink rather than a project color: Rifflect pink is kept for
 * the six launch campuses in the funnel. The RGB triple is a CSS variable
 * (fbc.css), so the cards follow the theme.
 */
const inkAccent: CourseAccent = {
  accent: "var(--ink)",
  accentLight: "var(--ink)",
  accentRgb: "var(--fbc-ink-rgb)",
  accentGlow: "transparent",
};

const TITLE = `Rifflect should launch at ${RIFFLECT.launch} of ${RIFFLECT.schools} New England campuses`;

const facts = [
  { term: "Role", detail: "Technology Consultant, September 2026 to present" },
  { term: "Next", detail: "Project Manager, Spring 2027" },
  { term: "Work", detail: "Expansion strategy and the club website" },
] as const;

const rifflectStats = [
  {
    value: RIFFLECT.schools,
    label: `New England schools screened, down to ${RIFFLECT.shortlist} candidates and then ${RIFFLECT.launch}`,
  },
  { value: RIFFLECT.tests, label: "sensitivity tests; the same six schools won in six, and five held in all nine" },
  { value: 410, label: "colleges in five states in the campus data tool I built" },
  { value: 609, label: "competitor posts cleaned and read, from Instagram and TikTok" },
] as const;

const rifflectWork = [
  {
    title: "A ranking the client could audit",
    body: "I screened 195 New England schools down to 11 candidates, then scored each out of 100 on eight factors weighted by the client\u2019s own stated priorities. Six came out as launch campuses.",
  },
  {
    title: "Tested before it was trusted",
    body: "I ran nine sensitivity tests on the weights. The same six schools came out on top in six of them, and five of the six held in all nine.",
  },
  {
    title: "A campus data tool",
    body: "An interactive page over 410 colleges in Massachusetts, Connecticut, Rhode Island, New Hampshire, and New York, with filters, a funnel, adjustable weights, and a source link for every college. It runs on public data: IPEDS, Common Data Sets, and MBTA schedules.",
  },
  {
    title: "Two datasets, one answer",
    body: "I reconciled my dataset against a teammate\u2019s. All 114 total-student counts matched, and every housing gap traced back to a different year or source.",
  },
  {
    title: "Listed is not active",
    body: "I cleaned 609 Instagram and TikTok posts from a competitor. Only 74 of 300 posts tagging its handle were about its dating service: it was listed across New England but active almost nowhere.",
  },
  {
    title: "How to enter each campus",
    body: "I researched student growth-intern hiring at nine universities and 52 student groups at the six launch schools as event co-hosts, sorted by how each is funded. The launch plan put the schools in two waves, with a spring calendar, co-hosts, ways to cut costs, and a cost estimate.",
  },
] as const;

const presentations = [
  {
    when: "November 11, midpoint",
    what: "Presented slides 13, 14, 19, and 20, the school comparisons, and asked the client questions backed by the data.",
  },
  {
    when: "December 17, final",
    what: "Presented slides 22 to 28: the launch plan, launch order, co-hosts, ways to make launches cheaper, and the conclusion. About 8 minutes of a roughly 13-minute expansion section.",
  },
] as const;

function SectionHead({ id, title, intro }: { id: string; title: string; intro?: React.ReactNode }) {
  return (
    <header className="section-head">
      <SplitWords as="h2" id={id} text={title} className="section-title" />
      {intro ? <div className="section-intro">{intro}</div> : null}
    </header>
  );
}

function NewTab() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

export default function FbcPage() {
  return (
    <main className="fbc">
      {/* Hero: the conclusion first. The home page's findings row morphs into this headline. */}
      <section className="wrap fbc-hero" aria-labelledby="fbc-title">
        <Link href="/#work" transitionTypes={["nav-back"]} className="fbc-back">
          <span aria-hidden="true" className="fbc-back-arrow" />
          Back to experience
        </Link>
        <h1 id="fbc-title" className="fbc-title">
          <ViewTransition name="finding-rifflect" share="morph">
            <span className="fbc-title-text">{TITLE}</span>
          </ViewTransition>
        </h1>
        <p className="fbc-lede">
          That was the recommendation of the expansion strategy I led for Rifflect, a college startup, as a
          Technology Consultant at Northeastern{"\u2019"}s Family Business Consulting Club.
        </p>
        <p className="fbc-about">
          The club is a student-run consultancy at Northeastern, running since 2023, that takes on semester-long pro
          bono engagements for family-owned and small businesses. About 30 members. I joined as a Technology
          Consultant, and I will lead a client team as Project Manager in Spring 2027.
        </p>
        <dl className="fbc-facts">
          {facts.map((fact) => (
            <div key={fact.term} className="fbc-fact">
              <dt>{fact.term}</dt>
              <dd>{fact.detail}</dd>
            </div>
          ))}
          <div className="fbc-fact">
            <dt>Club site</dt>
            <dd>
              <a href="https://fbcneu.com/" target="_blank" rel="noopener noreferrer" className="fbc-link">
                fbcneu.com
                <NewTab />
              </a>
            </dd>
          </div>
        </dl>
      </section>

      {/* The two roles */}
      <section className="section-pad wrap" data-section="Roles" aria-labelledby="fbc-roles">
        <SectionHead id="fbc-roles" title="One semester from a new technical seat to Project Manager" />
        <div className="fbc-roles">
          <article className="fbc-role">
            <p className="fbc-term">Fall 2026</p>
            <h3 className="fbc-role-title">Technology Consultant</h3>
            <p className="fbc-body">
              I was selected through case interviews for a newly created technical role. I spent the semester on
              the Rifflect engagement, where I led the expansion strategy, and I own the club{"\u2019"}s
              client-facing website.
            </p>
          </article>
          <article className="fbc-role">
            <p className="fbc-term">Spring 2027</p>
            <h3 className="fbc-role-title">Project Manager</h3>
            <p className="fbc-body">
              In December, I was offered the Project Manager role and accepted it. I will lead a student team
              through an 11-week pro bono engagement, as the client{"\u2019"}s main contact.
            </p>
          </article>
        </div>
      </section>

      {/* The Rifflect case, with the funnel */}
      <section className="section-pad fbc-case" data-section="Rifflect" aria-labelledby="fbc-case-title">
        <div className="wrap">
          <SectionHead
            id="fbc-case-title"
            title="The same six came out on top in six of nine tests"
            intro={
              <p>
                Rifflect, an early-stage startup in music and college dating, wanted to grow beyond its first
                campuses. The engagement began as a launch plan for one campus and was re-scoped in October into
                two workstreams, expansion and monetization. The expansion question was how to pick the next
                campuses, how to enter them, and how to grow once there.
              </p>
            }
          />
          <div className="fbc-case-meta">
            <h3 className="fbc-case-name">Rifflect Campus Expansion</h3>
            <p>Fall 2026, nine-person team.</p>
            <p className="fbc-case-role">I led the expansion strategy.</p>
          </div>
          <dl className="fbc-stats">
            {rifflectStats.map((stat) => (
              <div key={stat.value} className="fbc-stat">
                <dt className="fbc-stat-label">{stat.label}</dt>
                <dd className="fbc-stat-value">
                  <CountUp value={stat.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="fbc-funnel">
          <DotFunnel variant="full" />
        </div>
      </section>

      {/* What I did */}
      <section className="section-pad wrap" data-section="What I did" aria-labelledby="fbc-work">
        <SectionHead
          id="fbc-work"
          title="From 195 schools to a launch plan in two waves"
          intro={<p>My part of the expansion workstream, from the data to the plan in front of the client.</p>}
        />
        <ol className="fbc-work">
          {rifflectWork.map((item, i) => (
            <li key={item.title} className="fbc-work-item">
              <span className="fbc-work-n pnum" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="fbc-work-title">{item.title}</h3>
              <p className="fbc-body">{item.body}</p>
            </li>
          ))}
        </ol>

        <div className="fbc-client">
          <h3 className="fbc-client-title">In front of the client</h3>
          <dl className="fbc-talks">
            {presentations.map((item) => (
              <div key={item.when} className="fbc-talk">
                <dt>{item.when}</dt>
                <dd>{item.what}</dd>
              </div>
            ))}
          </dl>
          <p className="fbc-note">
            The specific recommendations, school names, scores, launch dates, and budget belong to Rifflect and are
            not shown here.
          </p>
        </div>
      </section>

      {/* Team */}
      <section className="section-pad wrap" data-section="Team" aria-labelledby="fbc-team">
        <SectionHead
          id="fbc-team"
          title="Nine of us on the team, two people at Rifflect"
          intro={
            <p>
              Nine of us across the expansion and monetization workstreams, and the two people we worked with at
              Rifflect.
            </p>
          }
        />
        <div className="fbc-people">
          <TeamCredits members={rifflectTeam.members} accent={inkAccent} className="mt-0" />
          <h3 className="fbc-people-title">At Rifflect</h3>
          <TeamCredits members={rifflectClient.members} accent={inkAccent} className="mt-0" />
        </div>
      </section>

      {/* The club website */}
      <section className="section-pad wrap fbc-last" data-section="Website" aria-labelledby="fbc-site">
        <SectionHead id="fbc-site" title={`Six fixes for the club${"\u2019"}s website, ranked by impact and urgency`} />
        <div className="fbc-site">
          <div>
            <p className="fbc-body">
              The club{"\u2019"}s website is where prospective clients find it. It is a static site on Netlify,
              edited through a content management system, with deploys batched to stay within the free plan.
            </p>
            <p className="fbc-body">
              I own the site. With the club president, Ivan Sapozhnikov, I audited the live site and ranked six
              fixes by impact and urgency.
            </p>
            <a href="https://fbcneu.com/" target="_blank" rel="noopener noreferrer" className="btn-quiet">
              Visit fbcneu.com
              <NewTab />
            </a>
          </div>
          <div className="fbc-people">
            <h3 className="fbc-people-title">Audited with</h3>
            <TeamCredits members={[websiteAuditPartner]} accent={inkAccent} className="fbc-solo mt-0" />
          </div>
        </div>
      </section>
    </main>
  );
}

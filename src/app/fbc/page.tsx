"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import type { CourseAccent } from "@/components/coursework/artifact-cards";
import { TeamCredits } from "@/components/coursework/course-credits";
import { fadeUp, staggerContainer, viewport } from "@/components/home/motion";
import { SubpageFooter, SubpageNav } from "@/components/subpage-nav";
import { rifflectClient, rifflectTeam, websiteAuditPartner } from "@/lib/teams";

/**
 * The Family Business Consulting Club, as Lokesh's experience page.
 *
 * What may be said about the Rifflect engagement is settled: the client may be
 * named, and the process numbers below are safe. School names, scores, launch
 * dates, budgets, and intern pay are the client's and never appear here.
 */

const ACCENT = "#2997ff";
const ACCENT_RGB = "41, 151, 255";

/** Rifflect's card keeps the pink it has on the projects grid. */
const RIFFLECT = "#ec4899";
const RIFFLECT_LIGHT = "#f472b6";
const RIFFLECT_RGB = "236, 72, 153";

const blueAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: "#5eb1ff",
  accentRgb: ACCENT_RGB,
  accentGlow: `rgba(${ACCENT_RGB}, 0.35)`,
};

const rifflectAccent: CourseAccent = {
  accent: RIFFLECT,
  accentLight: RIFFLECT_LIGHT,
  accentRgb: RIFFLECT_RGB,
  accentGlow: `rgba(${RIFFLECT_RGB}, 0.35)`,
};

const heroTags = [
  "Technology Consultant",
  "Project Manager, Spring 2027",
  "Expansion Strategy",
  "Club Website",
] as const;

const rifflectStats = [
  { value: "195", label: "New England schools screened, down to 11 candidates and then 6" },
  { value: "9", label: "sensitivity tests; the same six schools won in six, and five held in all nine" },
  { value: "410", label: "colleges in five states in the campus data tool I built" },
  { value: "609", label: "competitor posts cleaned and read, from Instagram and TikTok" },
] as const;

const rifflectWork = [
  {
    title: "A ranking the client could audit",
    body: "I screened 195 New England schools down to 11 candidates, then scored each out of 100 on eight factors weighted by the client's own stated priorities. Six came out as launch campuses.",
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
    body: "I reconciled my dataset against a teammate's. All 114 total-student counts matched, and every housing gap traced back to a different year or source.",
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

function BackIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="transition-transform duration-300 group-hover:-translate-x-0.5"
    >
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <path d="M15 3h6v6M10 14 21 3" />
    </svg>
  );
}

function SectionLabel({
  children,
  color = ACCENT,
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="h-px w-8 shrink-0"
        style={{ backgroundColor: color }}
        aria-hidden
      />
      <p className="text-[12px] font-medium tracking-[0.2em] text-muted uppercase">
        {children}
      </p>
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-2 text-[clamp(1.375rem,3vw,1.875rem)] font-semibold tracking-[-0.03em] text-foreground">
      {children}
    </h2>
  );
}

export default function FbcPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute top-0 left-1/2 h-[520px] w-[840px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background: `radial-gradient(ellipse, rgba(${ACCENT_RGB}, 0.08) 0%, rgba(${RIFFLECT_RGB}, 0.04) 55%, transparent 75%)`,
          }}
        />
        <div className="ambient-grid absolute inset-0" />
      </div>

      <SubpageNav />

      <main className="relative z-10">
        <section className="px-6 pt-28 pb-10 lg:px-8 lg:pt-32 lg:pb-12">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            className="mx-auto max-w-6xl"
          >
            <motion.div custom={0} variants={fadeUp}>
              <Link
                href="/#experience"
                className="group mb-10 inline-flex items-center gap-2 text-[14px] font-medium text-muted transition-colors hover:text-foreground"
              >
                <BackIcon />
                Back to Experience
              </Link>
            </motion.div>

            <motion.p
              custom={1}
              variants={fadeUp}
              className="text-[13px] font-medium tracking-[0.22em] uppercase"
              style={{ color: blueAccent.accentLight }}
            >
              Experience, September 2026 to present
            </motion.p>

            <motion.h1
              custom={2}
              variants={fadeUp}
              className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
            >
              Family Business
              <br />
              Consulting Club
            </motion.h1>

            <motion.p
              custom={3}
              variants={fadeUp}
              className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
            >
              A student-run consultancy at Northeastern, running since 2023,
              that takes on semester-long pro bono engagements for family-owned
              and small businesses. About 30 members. I joined as a Technology
              Consultant, and I will lead a client team as Project Manager in
              Spring 2027.
            </motion.p>

            <motion.div
              custom={4}
              variants={fadeUp}
              className="mt-6 flex flex-wrap gap-3"
            >
              {heroTags.map((tag) => (
                <span
                  key={tag}
                  className="glass rounded-full px-4 py-2 text-[13px] font-medium tracking-[-0.01em] text-foreground-secondary"
                >
                  {tag}
                </span>
              ))}
            </motion.div>

            <motion.div custom={5} variants={fadeUp} className="mt-6">
              <a
                href="https://fbcneu.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-foreground-secondary transition-colors hover:text-foreground"
                style={{
                  borderColor: `rgba(${ACCENT_RGB}, 0.28)`,
                  backgroundColor: `rgba(${ACCENT_RGB}, 0.06)`,
                }}
              >
                fbcneu.com
                <ExternalLinkIcon />
              </a>
            </motion.div>
          </motion.div>
        </section>

        <div className="mx-auto max-w-6xl space-y-12 px-6 pb-16 lg:space-y-14 lg:px-8">
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>The role</SectionLabel>
            <SectionHeading>A technical seat on a business team.</SectionHeading>
            <div className="glass-strong mt-8 grid gap-6 rounded-2xl p-6 sm:p-10 md:grid-cols-2 md:gap-10">
              <div>
                <p className="text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
                  Fall 2026
                </p>
                <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.03em] text-foreground">
                  Technology Consultant
                </h3>
                <p className="mt-3 text-[16px] leading-[1.75] text-foreground-secondary">
                  I was selected through case interviews for a newly created
                  technical role. I spent the semester on the Rifflect
                  engagement, where I led the expansion strategy, and I own the
                  club&apos;s client-facing website.
                </p>
              </div>
              <div className="border-t border-border pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10">
                <p className="text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
                  Spring 2027
                </p>
                <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.03em] text-foreground">
                  Project Manager
                </h3>
                <p className="mt-3 text-[16px] leading-[1.75] text-foreground-secondary">
                  After the Rifflect final, I was offered the Project Manager
                  role and accepted it. I will lead a student team through an
                  11-week pro bono engagement, as the client&apos;s main
                  contact.
                </p>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel color={RIFFLECT}>Client engagement</SectionLabel>
            <SectionHeading>Where should Rifflect launch next?</SectionHeading>

            <motion.article
              className="glass-strong relative mt-8 overflow-hidden rounded-3xl border p-6 sm:p-8 lg:p-14"
              style={{
                borderColor: `rgba(${RIFFLECT_RGB}, 0.32)`,
                boxShadow: `0 0 80px rgba(${RIFFLECT_RGB}, 0.1)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-1"
                style={{
                  background: `linear-gradient(180deg, ${RIFFLECT_LIGHT}, ${RIFFLECT})`,
                }}
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -top-32 -right-32 h-64 w-64 rounded-full opacity-50 blur-3xl"
                style={{ backgroundColor: `rgba(${RIFFLECT_RGB}, 0.14)` }}
              />

              <span
                className="inline-flex rounded-full border px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                style={{
                  borderColor: `rgba(${RIFFLECT_RGB}, 0.35)`,
                  backgroundColor: `rgba(${RIFFLECT_RGB}, 0.12)`,
                  color: RIFFLECT_LIGHT,
                }}
              >
                Fall 2026, nine-person team
              </span>

              <h3 className="mt-6 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.04em] text-foreground">
                Rifflect Campus Expansion
              </h3>
              <p
                className="mt-3 text-[18px] font-medium tracking-[-0.02em]"
                style={{ color: RIFFLECT_LIGHT }}
              >
                I led the expansion strategy.
              </p>
              <p className="mt-6 max-w-3xl text-[17px] leading-[1.8] text-muted">
                Rifflect, an early-stage startup in music and college dating,
                wanted to grow beyond its first campuses. The engagement began
                as a launch plan for one campus and was re-scoped in October
                into two workstreams, expansion and monetization. The expansion
                question was how to pick the next campuses, how to enter them,
                and how to grow once there.
              </p>

              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {rifflectStats.map((stat) => (
                  <div
                    key={stat.value + stat.label}
                    className="rounded-2xl border px-5 py-5"
                    style={{
                      borderColor: `rgba(${RIFFLECT_RGB}, 0.2)`,
                      backgroundColor: `rgba(${RIFFLECT_RGB}, 0.05)`,
                    }}
                  >
                    <p
                      className="text-[clamp(1.75rem,3.4vw,2.25rem)] font-semibold tracking-[-0.04em]"
                      style={{ color: RIFFLECT_LIGHT }}
                    >
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-muted">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </motion.article>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={staggerContainer}
          >
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel color={RIFFLECT}>What I did</SectionLabel>
              <SectionHeading>From 195 schools to a launch plan.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rifflectWork.map((item, i) => (
                <motion.div
                  key={item.title}
                  custom={i + 1}
                  variants={fadeUp}
                  className="glass flex flex-col rounded-2xl p-6"
                >
                  <span
                    className="text-[12px] font-semibold tracking-[0.14em] uppercase"
                    style={{ color: RIFFLECT_LIGHT }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.7] text-muted">
                    {item.body}
                  </p>
                </motion.div>
              ))}
            </div>

            <motion.div
              variants={fadeUp}
              custom={rifflectWork.length + 1}
              className="glass-strong mt-4 rounded-2xl p-6 sm:p-8"
            >
              <p className="text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
                In front of the client
              </p>
              <ul className="mt-4 space-y-4">
                {presentations.map((item) => (
                  <li
                    key={item.when}
                    className="grid gap-1 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"
                  >
                    <span
                      className="text-[14px] font-semibold tracking-[-0.01em]"
                      style={{ color: RIFFLECT_LIGHT }}
                    >
                      {item.when}
                    </span>
                    <span className="text-[15px] leading-[1.7] text-foreground-secondary">
                      {item.what}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 border-t border-border pt-4 text-[13px] leading-[1.6] text-muted">
                The recommendations, school names, scores, launch dates, and
                budget belong to Rifflect and are not shown here.
              </p>
            </motion.div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel color={RIFFLECT}>Team</SectionLabel>
            <SectionHeading>The Rifflect team.</SectionHeading>
            <p className="mt-3 max-w-3xl text-[15px] leading-[1.7] text-muted">
              Nine of us across the expansion and monetization workstreams,
              and the two people we worked with at Rifflect.
            </p>
            <TeamCredits members={rifflectTeam.members} accent={rifflectAccent} className="mt-8" />
            <p className="mt-8 text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
              At Rifflect
            </p>
            <TeamCredits members={rifflectClient.members} accent={rifflectAccent} className="mt-3" />
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>Club website</SectionLabel>
            <SectionHeading>The club&apos;s front door, fbcneu.com.</SectionHeading>
            <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="glass-strong rounded-2xl p-6 sm:p-8">
                <p className="text-[16px] leading-[1.8] text-foreground-secondary">
                  The club&apos;s website is where prospective clients find it.
                  It is a static site on Netlify, edited through a content
                  management system, with deploys batched to stay within the
                  free plan.
                </p>
                <p className="mt-4 text-[16px] leading-[1.8] text-muted">
                  I own the site. With the club president, Ivan Sapozhnikov, I
                  audited the live site and ranked six fixes by impact and
                  urgency.
                </p>
                <a
                  href="https://fbcneu.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium transition-colors hover:text-foreground"
                  style={{ color: blueAccent.accentLight }}
                >
                  Visit fbcneu.com
                  <ExternalLinkIcon />
                </a>
              </div>
              <div>
                <p className="text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">
                  Audited with
                </p>
                <TeamCredits
                  members={[websiteAuditPartner]}
                  accent={blueAccent}
                  className="mt-3 !grid-cols-1 sm:!grid-cols-1 lg:!grid-cols-1"
                />
              </div>
            </div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

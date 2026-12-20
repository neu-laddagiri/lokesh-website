"use client";

import { type CourseAccent } from "@/components/coursework/artifact-cards";
import {
  CourseLinks,
  TeamCredits,
} from "@/components/coursework/course-credits";
import { SubpageFooter, SubpageNav } from "@/components/subpage-nav";
import { motion } from "framer-motion";
import Link from "next/link";
import { courseColors } from "@/lib/course-colors";
import { courseTeams } from "@/lib/teams";
import { useMounted } from "@/lib/use-mounted";
import { ViewTransition } from "react";

/** Burnt orange: page-local accent only */
const ACCENT = courseColors.intb1203.accent;
const ACCENT_LIGHT = courseColors.intb1203.light;
const ACCENT_GLOW = "rgba(224, 83, 47, 0.35)";
const ACCENT_RGB = courseColors.intb1203.rgb;

const courseAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: ACCENT_LIGHT,
  accentRgb: ACCENT_RGB,
  accentGlow: ACCENT_GLOW,
};

const heroTags = [
  "Market Entry",
  "Foreign Direct Investment",
  "Cross-Cultural Business",
  "Business Ethics",
  "Global Strategy",
] as const;

const skills = [
  "Foreign Market Entry",
  "Foreign Direct Investment",
  "Financial Analysis",
  "Host Country Analysis",
  "Political Economy",
  "International Trade",
  "Cross-Cultural Communication",
  "Hofstede's Cultural Dimensions",
  "Ethical Reasoning",
  "Debate",
  "Strategy of International Business",
  "Team Presentation",
] as const;

const planFacts = [
  { value: "$71-87M", label: "one-time investment" },
  { value: "$86-107M", label: "total capital at risk, with a $15-20M early-loss reserve" },
  { value: "34", label: "slides in the final deck" },
  { value: "7", label: "students on the team" },
] as const;

const planPoints = [
  "A wholly owned greenfield subsidiary: one warehouse in western Greater Santiago, with a leased cross-dock on the Ruta 68 route to Valparaiso.",
  "Timeline: groundwork in 2027, build 2028 to 2029, open late 2029, evaluate 2030 to 2031, expand from 2032.",
  "Local changes: a Chilean food court, signage and labels, local payments, and solar and water plans.",
  "The early-loss reserve is measured against Costco New Zealand, which lost about NZD 34 million (about USD 20 million) before its first annual profit.",
  "Total capital at risk is less than 1% of the $15.8 billion in operating cash flow Costco generated in FY2026.",
  "Payroll of about $5.2 million per year for about 300 employees.",
] as const;

const myPart = [
  "Interim paper: the Industry section (with a teammate) and the Ethical Dimension section.",
  "Final paper: the full Financial Analysis (with a teammate) and Figure 9.",
  "Presentation: the legal, economic, and ethical Chile slides, and two financial slides.",
  "Edited and proofread the paper and the deck.",
] as const;

const chileFigures = [
  {
    value: "$787.4B",
    label: "U.S. warehouse club and supercenter sales in 2025, up from $505.3B in 2015 (4.5% CAGR)",
  },
  {
    value: "31st of 182",
    label: "Chile on the 2025 Corruption Perceptions Index (score 63)",
  },
  {
    value: "41st of 177",
    label: "Chile on Yale's 2026 Environmental Performance Index (score 50.95)",
  },
  {
    value: "$31B",
    label: "Chile market size, with 20M people and 89% urban",
  },
] as const;

const debatePoints = [
  {
    title: "Kant",
    body: "Making the poorest countries limit their growth treats their citizens as a means to an end, to fix a problem they did not mainly create.",
  },
  {
    title: "Mill",
    body: "High-income countries hold 15% of the world's population and produce 34% of emissions. Low-income countries hold 9% and produce under 1%. Development first can produce more happiness.",
  },
  {
    title: "Bentham",
    body: "A country without electricity, clean water, or healthcare already suffers, and an added climate charge lands on people who cannot bear it.",
  },
] as const;

const topics = [
  { title: "Political economy", detail: "National differences, economic development, legal systems" },
  { title: "Culture", detail: "Communication and Hofstede's dimensions" },
  { title: "Ethics", detail: "Kant, Bentham, Mill, and Rawls through Sandel's Justice, then team debates" },
  { title: "Trade", detail: "Trade theory and government trade policy" },
  { title: "Foreign direct investment", detail: "Entering foreign markets" },
  { title: "Strategy", detail: "Global marketing, R&D, and the strategy of international business" },
  { title: "Leadership", detail: "Power, influence, and change, with the film on OTPOR" },
  { title: "Market entry project", detail: "Team paper, consultations, and a final presentation" },
] as const;

const documents = [
  {
    title: "Final Paper",
    description:
      "Team I's 51-page market entry plan for Costco in Chile: host country analysis, strategy, model changes, financial analysis, and mode of entry.",
    href: "/documents/intb1203-costco-chile-final-paper.pdf",
  },
  {
    title: "Presentation Slides",
    description:
      "The 34-slide deck the team presented, from the host country analysis to the financial case and entry timing.",
    href: "/documents/intb1203-costco-chile-presentation.pdf",
  },
  {
    title: "Ethics Disputation",
    description:
      "The team's pro-side position paper: poor nations should be exempt from sustainability initiatives.",
    href: "/documents/intb1203-ethics-disputation.pdf",
  },
] as const;

const EASE = [0.25, 0.4, 0.25, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, delay: i * 0.07, ease: EASE },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

const viewport = { once: true, margin: "-100px" as const };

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

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="h-px w-8 shrink-0"
        style={{ backgroundColor: ACCENT }}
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

function BulletList({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li
          key={item}
          className="flex gap-3 text-[15px] leading-[1.7] text-muted"
        >
          <span
            className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: ACCENT }}
            aria-hidden
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function DocumentIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </svg>
  );
}

function DocumentCard({
  item,
  index,
}: {
  item: (typeof documents)[number];
  index: number;
}) {
  return (
    <motion.a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      custom={index}
      variants={fadeUp}
      whileHover={{ y: -6, transition: { duration: 0.35 } }}
      className="glass-strong group relative flex h-full flex-col overflow-hidden rounded-3xl p-7 transition-all duration-500 sm:p-8"
      style={{ boxShadow: "none" }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = `0 24px 60px ${ACCENT_GLOW}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <span
        className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: `rgba(${ACCENT_RGB}, 0.12)`,
          color: ACCENT,
        }}
      >
        <DocumentIcon />
      </span>
      <h3 className="relative z-10 mt-5 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
        {item.title}
      </h3>
      <p className="relative z-10 mt-3 flex-1 text-[15px] leading-[1.7] text-muted">
        {item.description}
      </p>
      <span
        className="relative z-10 mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border text-[14px] font-medium tracking-[-0.01em] text-foreground transition-all duration-300"
        style={{
          borderColor: `rgba(${ACCENT_RGB}, 0.25)`,
          backgroundColor: `rgba(${ACCENT_RGB}, 0.06)`,
        }}
      >
        Open PDF
      </span>
    </motion.a>
  );
}

export default function INTB1203Page() {
  const motionReady = useMounted();
  const team = courseTeams.intb1203;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 z-0">
        <div
          className="absolute top-0 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.06)` }}
        />
        <div
          className="absolute right-0 bottom-1/3 h-[350px] w-[500px] rounded-full blur-[100px]"
          style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.04)` }}
        />
        <div className="ambient-grid absolute inset-0" />
      </div>

      <SubpageNav />

      <main className="relative z-10">
        <section className="px-6 pt-8 pb-10 lg:px-8 lg:pt-12 lg:pb-12">
          <div className="mx-auto max-w-6xl">
            <motion.div
              initial="hidden"
              animate={motionReady ? "visible" : "hidden"}
              variants={staggerContainer}
            >
              <motion.div custom={0} variants={fadeUp}>
                <Link
                  href="/coursework"
                  className="group mb-10 inline-flex items-center gap-2 text-[14px] font-medium text-muted transition-colors hover:text-foreground"
                >
                  <BackIcon />
                  Back to Coursework
                </Link>
              </motion.div>

              <motion.div
                custom={1}
                variants={fadeUp}
                className="flex flex-wrap items-center gap-x-3 gap-y-2"
              >
                <ViewTransition name="course-intb1203" share="morph" default="none">
                  <span
                    className="text-[13px] font-medium tracking-[0.22em] uppercase"
                    style={{ color: ACCENT_LIGHT }}
                  >
                    INTB 1203
                  </span>
                </ViewTransition>
              </motion.div>

              <motion.h1
                custom={2}
                variants={fadeUp}
                className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
              >
                International Business and Global Social Responsibility
              </motion.h1>

              <motion.p
                custom={3}
                variants={fadeUp}
                className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
              >
                How firms operate across borders: political economy, culture,
                trade, foreign direct investment, strategy, and ethics.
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

              <motion.div custom={5} variants={fadeUp}>
                <CourseLinks slug="intb1203" accent={courseAccent} />
              </motion.div>
            </motion.div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-12 px-6 pb-16 lg:space-y-14 lg:px-8">
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>About</SectionLabel>
            <SectionHeading>Business across borders.</SectionHeading>
            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                INTB 1203 is a four-credit course on how firms operate in more
                than one country. It runs on four methods: lectures, cases,
                debates, and group projects.
              </p>
              <p className="mt-5 text-[17px] leading-[1.8] text-muted">
                The readings were Hill&rsquo;s Global Business Today and
                Sandel&rsquo;s Justice. I worked on a seven-person team that
                wrote and presented a plan for Costco to enter Chile, and on the
                team&rsquo;s ethics debate, where we argued the pro side. The
                course carries NUpath attributes in Ethical Reasoning and
                Interpreting Culture.
              </p>
            </div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={staggerContainer}
          >
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel>Skills</SectionLabel>
              <SectionHeading>Core competencies from this course.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((skill, i) => (
                <motion.div
                  key={skill}
                  custom={i + 1}
                  variants={fadeUp}
                  whileHover={{ y: -4, transition: { duration: 0.25 } }}
                  className="glass flex items-center gap-4 rounded-2xl px-6 py-5 transition-colors duration-300 hover:bg-card-hover"
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.12)` }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: ACCENT }}
                    />
                  </span>
                  <span className="text-[15px] font-medium tracking-[-0.01em] text-foreground">
                    {skill}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>Featured Project</SectionLabel>
            <SectionHeading>Costco into Chile.</SectionHeading>

            <motion.article
              whileHover={{ y: -6, transition: { duration: 0.35 } }}
              className="glass-strong group relative mt-8 overflow-hidden rounded-3xl border p-6 sm:p-8 lg:p-14 transition-shadow duration-500 hover:shadow-[0_28px_80px_rgba(0,0,0,0.5)]"
              style={{
                borderColor: `rgba(${ACCENT_RGB}, 0.32)`,
                boxShadow: `0 0 80px rgba(${ACCENT_RGB}, 0.1)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-1"
                style={{
                  background: `linear-gradient(180deg, ${ACCENT_LIGHT}, ${ACCENT})`,
                }}
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -top-32 -right-32 h-64 w-64 rounded-full blur-3xl opacity-50"
                style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.14)` }}
              />

              <span
                className="relative inline-flex rounded-full border px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                style={{
                  borderColor: `rgba(${ACCENT_RGB}, 0.4)`,
                  backgroundColor: `rgba(${ACCENT_RGB}, 0.12)`,
                  color: ACCENT_LIGHT,
                }}
              >
                Team Foreign Market Entry Project
              </span>

              <h3 className="relative mt-6 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.04em] text-foreground">
                A market entry plan for Costco in Chile
              </h3>
              <p className="relative mt-6 max-w-3xl text-[17px] leading-[1.8] text-muted">
                The assignment: pick a publicly traded U.S. firm with no
                presence in the host country and write a plan for foreign direct
                investment. Our team of seven chose Costco and Chile, and wrote
                a paper, a 34-slide deck, and a cost model, then presented the
                plan to the class.
              </p>

              <div className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {planFacts.map((fact) => (
                  <div key={fact.label} className="glass rounded-2xl px-5 py-5">
                    <p
                      className="text-[clamp(1.5rem,3vw,1.875rem)] font-semibold tracking-[-0.03em]"
                      style={{ color: ACCENT_LIGHT }}
                    >
                      {fact.value}
                    </p>
                    <p className="mt-2 text-[13px] leading-snug text-muted">
                      {fact.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="relative mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
                <div>
                  <h4 className="mb-4 text-[13px] font-semibold tracking-[0.14em] text-foreground uppercase">
                    The plan
                  </h4>
                  <BulletList items={planPoints} />
                </div>
                <div>
                  <h4 className="mb-4 text-[13px] font-semibold tracking-[0.14em] text-foreground uppercase">
                    My part
                  </h4>
                  <BulletList items={myPart} />
                </div>
              </div>

              <div className="relative mt-10">
                <h4 className="mb-4 text-[13px] font-semibold tracking-[0.14em] text-foreground uppercase">
                  Figures behind the analysis
                </h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {chileFigures.map((fact) => (
                    <div key={fact.value} className="glass rounded-2xl px-5 py-5">
                      <p
                        className="text-[clamp(1.25rem,2.5vw,1.5rem)] font-semibold tracking-[-0.03em]"
                        style={{ color: ACCENT_LIGHT }}
                      >
                        {fact.value}
                      </p>
                      <p className="mt-2 text-[13px] leading-snug text-muted">
                        {fact.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.article>
          </motion.section>

          {team && (
            <motion.section
              initial="hidden"
              whileInView="visible"
              viewport={viewport}
              variants={fadeUp}
              custom={0}
            >
              <SectionLabel>Team</SectionLabel>
              <SectionHeading>Built with six classmates.</SectionHeading>
              <TeamCredits
                members={team.members}
                accent={courseAccent}
                className="mt-8"
              />
            </motion.section>
          )}

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>Ethics Debate</SectionLabel>
            <SectionHeading>
              Poor nations should be exempt from sustainability initiatives.
            </SectionHeading>

            <motion.article
              whileHover={{ y: -4, transition: { duration: 0.3 } }}
              className="glass-strong group relative mt-8 overflow-hidden rounded-3xl border p-8 sm:p-10 lg:p-12 transition-shadow duration-500 hover:shadow-[0_28px_80px_rgba(0,0,0,0.45)]"
              style={{ borderColor: `rgba(${ACCENT_RGB}, 0.2)` }}
            >
              <div
                className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl opacity-0 transition-opacity duration-700 group-hover:opacity-100"
                style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.1)` }}
              />
              <p className="relative max-w-3xl text-[17px] leading-[1.8] text-muted">
                On 5 October 2026 our team argued the pro side in a class
                disputation, backed by a four-page team paper. A teammate
                and I wrote the pro section, and I presented the Mill
                paragraph. The paper opens by defining a poor country as a
                low-income economy with a GNI per capita of $1,175 or less. Of
                195 countries, 25 qualify.
              </p>

              <div className="relative mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
                {debatePoints.map((point) => (
                  <div key={point.title} className="glass rounded-2xl px-6 py-6">
                    <p
                      className="text-[12px] font-semibold tracking-[0.16em] uppercase"
                      style={{ color: ACCENT_LIGHT }}
                    >
                      {point.title}
                    </p>
                    <p className="mt-3 text-[15px] leading-[1.7] text-muted">
                      {point.body}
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
              <SectionLabel>Course Topics</SectionLabel>
              <SectionHeading>What the course covered.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {topics.map((topic, i) => (
                <motion.div
                  key={topic.title}
                  custom={i + 1}
                  variants={fadeUp}
                  className="glass rounded-2xl px-6 py-5"
                >
                  <p className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
                    {topic.title}
                  </p>
                  <p className="mt-2 text-[13px] leading-[1.6] text-muted">
                    {topic.detail}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={staggerContainer}
          >
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel>Documents</SectionLabel>
              <SectionHeading>The paper, the deck, and the debate.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((item, i) => (
                <DocumentCard key={item.title} item={item} index={i + 1} />
              ))}
            </div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

"use client";

import {
  CourseLinks,
  TeamCredits,
} from "@/components/coursework/course-credits";
import type { CourseAccent } from "@/components/coursework/artifact-cards";
import { SubpageFooter, SubpageNav } from "@/components/subpage-nav";
import { motion } from "framer-motion";
import Link from "next/link";
import { courseColors } from "@/lib/course-colors";
import { courseTeams } from "@/lib/teams";
import { useMounted } from "@/lib/use-mounted";
import { ViewTransition } from "react";

/** Purple: advanced data programming accent, page-local only */
const ACCENT = courseColors.ds3500.accent;
const ACCENT_LIGHT = courseColors.ds3500.light;
const ACCENT_GLOW = "rgba(162, 63, 208, 0.38)";
const ACCENT_RGB = courseColors.ds3500.rgb;

const courseAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: ACCENT_LIGHT,
  accentRgb: ACCENT_RGB,
  accentGlow: ACCENT_GLOW,
};

const TEAM_REPO =
  "https://github.com/neu-laddagiri/ds3500-team24-final-project";

const heroTags = [
  "Python",
  "FastAPI",
  "SQLite",
  "Caching",
  "Testing",
] as const;

const skills = [
  "Git and GitHub Workflow",
  "Config-Driven Pipelines",
  "pandas Data Cleaning",
  "Command-Line Programs",
  "REST APIs with FastAPI",
  "SQL and SQLite",
  "Caching",
  "Testing with pytest",
  "Streamlit",
  "Logging and Error Handling",
] as const;

const prototypes = [
  {
    step: "Prototype 1",
    title: "Command-line data pipeline",
    body: "A config-driven pipeline with a CLI and logging, loaders for CSV, JSON, and YAML, and processing for duplicates, missing values, and outliers, organized into src/ and config/ with validation and output modules.",
    stat: "100 rows in, 98 after validation, 92 after cleaning",
    tests: "8 test functions",
  },
  {
    step: "Prototype 2",
    title: "REST API around the pipeline",
    body: "A FastAPI app with health, upload, dataset, and process endpoints. Processing runs the same validation and cleaning code from the first prototype. It adds request-ID middleware, logging, and 400, 404, and 422 handling.",
    stat: "Same cleaning code, now behind an API",
    tests: "3 test functions with TestClient",
  },
  {
    step: "Prototype 3",
    title: "SQLite storage and a cache",
    body: "In-memory storage replaced by a SQLite movies table, a SQL search endpoint, and a fakeredis cache on the list endpoint that is cleared after upload and processing.",
    stat: "20-row sample, 16 rows after processing",
    tests: "4 test functions",
  },
] as const;

const projectFacts = [
  { value: "114,000", label: "raw Spotify track rows" },
  { value: "89,740", label: "unique songs after cleaning" },
  { value: "114", label: "genres" },
  { value: "6", label: "API endpoints" },
  { value: "51", label: "test functions" },
  { value: "3", label: "team members" },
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

function DataAmbientLayer() {
  return (
    <svg
      className="absolute inset-0 h-full w-full opacity-[0.14]"
      aria-hidden
    >
      <defs>
        <pattern
          id="ds-grid"
          width="48"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 48 0 L 0 0 0 48"
            fill="none"
            stroke={`rgba(${ACCENT_RGB}, 0.35)`}
            strokeWidth="0.5"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ds-grid)" />
      {[
        [140, 120],
        [280, 200],
        [420, 90],
        [560, 240],
        [700, 160],
        [200, 320],
        [480, 360],
        [640, 300],
      ].map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={3}
          fill={`rgba(${ACCENT_RGB}, ${0.25 + (i % 3) * 0.1})`}
        />
      ))}
    </svg>
  );
}

function AccentLinkButton({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 items-center justify-center rounded-full border px-6 sm:flex-1 text-[15px] font-medium tracking-[-0.01em] text-foreground transition-all duration-300 hover:text-white"
      style={{
        borderColor: `rgba(${ACCENT_RGB}, 0.28)`,
        backgroundColor: `rgba(${ACCENT_RGB}, 0.07)`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = ACCENT;
        e.currentTarget.style.borderColor = ACCENT;
        e.currentTarget.style.boxShadow = `0 0 40px ${ACCENT_GLOW}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = `rgba(${ACCENT_RGB}, 0.07)`;
        e.currentTarget.style.borderColor = `rgba(${ACCENT_RGB}, 0.28)`;
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      {children}
    </a>
  );
}

export default function DS3500Page() {
  const motionReady = useMounted();
  const team = courseTeams.ds3500;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 z-0">
        <motion.div
          animate={{ opacity: [0.45, 0.7, 0.45] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-0 left-1/2 h-[520px] w-[840px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{
            background: `radial-gradient(ellipse, rgba(${ACCENT_RGB}, 0.09) 0%, rgba(${ACCENT_RGB}, 0.04) 50%, transparent 72%)`,
          }}
        />
        <DataAmbientLayer />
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
                <ViewTransition name="course-ds3500" share="morph" default="none">
                  <span
                    className="text-[13px] font-medium tracking-[0.22em] uppercase"
                    style={{ color: ACCENT_LIGHT }}
                  >
                    DS 3500
                  </span>
                </ViewTransition>
              </motion.div>

              <motion.h1
                custom={2}
                variants={fadeUp}
                className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
              >
                Advanced Programming
                <br />
                with Data
              </motion.h1>

              <motion.p
                custom={3}
                variants={fadeUp}
                className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
              >
                Software engineering for data work: Git workflow, config-driven
                cleaning pipelines, FastAPI services, SQLite storage, caching,
                and a team visualization project.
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
                <CourseLinks slug="ds3500" accent={courseAccent} />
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
            <SectionHeading>One cleaning module, three services.</SectionHeading>
            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                DS 3500 treats data work as software. The course covered Git
                and GitHub, command-line programs with argparse and logging,
                CSV, JSON, YAML, and .env files, pandas cleaning, pytest,
                REST APIs with FastAPI, SQL and SQLite, caching with fakeredis,
                and a Streamlit client.
              </p>
              <p className="mt-5 text-[17px] leading-[1.8] text-muted">
                I built three mini-prototypes in sequence: a command-line data
                pipeline, a REST API around it, and a SQLite and cache version.
                Each one reused the same cleaning code. That code then went into
                the team project, a Spotify genre explorer called Vibe Check.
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
                      style={{ backgroundColor: ACCENT_LIGHT }}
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
            <SectionHeading>Vibe Check, a Spotify genre explorer.</SectionHeading>

            <motion.article
              whileHover={{ y: -4, transition: { duration: 0.35 } }}
              className="glass-strong group relative mt-8 overflow-hidden rounded-3xl border p-6 sm:p-8 lg:p-14"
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
                className="inline-flex rounded-full border px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                style={{
                  borderColor: `rgba(${ACCENT_RGB}, 0.35)`,
                  backgroundColor: `rgba(${ACCENT_RGB}, 0.12)`,
                  color: ACCENT_LIGHT,
                }}
              >
                Team Final Project
              </span>

              <h3 className="mt-6 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.04em] text-foreground">
                Vibe Check
              </h3>
              <p
                className="mt-3 text-[18px] font-medium tracking-[-0.02em]"
                style={{ color: ACCENT_LIGHT }}
              >
                What does a genre sound like, and what makes a song popular?
              </p>
              <p className="mt-6 max-w-3xl text-[17px] leading-[1.8] text-muted">
                Vibe Check is for music listeners and playlist makers. It answers
                three questions: what is the mood of a genre, how do genres
                compare in sound, and which audio traits go with more popular
                songs. The data is a Kaggle Spotify Tracks dataset.
              </p>
              <p className="mt-5 max-w-3xl text-[17px] leading-[1.8] text-muted">
                A Streamlit front end calls a FastAPI back end, which checks a
                cache and then queries SQLite. The load script reuses the
                cleaning functions from my first prototype. Errors are explicit:
                422 for bad input, 404 for an unknown genre, and 503 when the
                database is not loaded. The team worked through pull requests
                with reviews.
              </p>
              <p className="mt-5 max-w-3xl text-[17px] leading-[1.8] text-muted">
                The app has three pages: Mood Map, Genre Profile, and Popularity
                Explorer. I built the Popularity Explorer, which shows average
                popularity across 10 ranges of one audio trait, with song counts.
                I also created the repo and project setup, wrote the data load
                script and the genres endpoint, and wrote the README and the
                home page.
              </p>

              <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {projectFacts.map((fact) => (
                  <div
                    key={fact.label}
                    className="glass rounded-2xl px-5 py-4"
                  >
                    <dt
                      className="text-[clamp(1.375rem,3vw,1.75rem)] font-semibold tracking-[-0.03em]"
                      style={{ color: ACCENT_LIGHT }}
                    >
                      {fact.value}
                    </dt>
                    <dd className="mt-1 text-[13px] leading-snug text-muted">
                      {fact.label}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <AccentLinkButton href={TEAM_REPO}>
                  View on GitHub
                </AccentLinkButton>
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
              <SectionHeading>Built with two classmates.</SectionHeading>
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
            variants={staggerContainer}
          >
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel>Prototypes</SectionLabel>
              <SectionHeading>Three builds on one cleaning module.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
              {prototypes.map((item, i) => (
                <motion.div
                  key={item.title}
                  custom={i + 1}
                  variants={fadeUp}
                  whileHover={{ y: -5, transition: { duration: 0.3 } }}
                  className="glass-strong flex h-full flex-col rounded-3xl p-7 sm:p-8"
                >
                  <p
                    className="text-[12px] font-semibold tracking-[0.16em] uppercase"
                    style={{ color: ACCENT_LIGHT }}
                  >
                    {item.step}
                  </p>
                  <h3 className="mt-3 text-[18px] font-semibold tracking-[-0.02em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-3 flex-1 text-[15px] leading-[1.7] text-muted">
                    {item.body}
                  </p>
                  <div
                    className="mt-6 rounded-2xl border px-4 py-3"
                    style={{
                      borderColor: `rgba(${ACCENT_RGB}, 0.25)`,
                      backgroundColor: `rgba(${ACCENT_RGB}, 0.06)`,
                    }}
                  >
                    <p className="text-[14px] font-medium text-foreground">
                      {item.stat}
                    </p>
                    <p className="mt-1 text-[13px] text-muted">{item.tests}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

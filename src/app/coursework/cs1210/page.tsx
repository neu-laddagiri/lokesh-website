"use client";

import type { CourseAccent } from "@/components/coursework/artifact-cards";
import { CourseLinks } from "@/components/coursework/course-credits";
import { SubpageFooter, SubpageNav } from "@/components/subpage-nav";
import { DOTS } from "@/lib/coop";
import { courseColors } from "@/lib/course-colors";
import { RESUME_PDF } from "@/lib/profile-links";
import { useMounted } from "@/lib/use-mounted";
import { motion } from "framer-motion";
import Link from "next/link";
import { ViewTransition } from "react";

const ACCENT = courseColors.cs1210.accent;
const ACCENT_LIGHT = courseColors.cs1210.light;
const ACCENT_RGB = courseColors.cs1210.rgb;
const ACCENT_GLOW = `rgba(${ACCENT_RGB}, 0.35)`;

const courseAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: ACCENT_LIGHT,
  accentRgb: ACCENT_RGB,
  accentGlow: ACCENT_GLOW,
};

const heroTags = [
  "CS 1210",
  "Khoury College",
  "Co-op Prep",
  "Resume",
  "Interviewing",
] as const;

const skills = [
  "Resume Writing",
  "Interviewing",
  "Networking",
  "Job Search Strategy",
  "Cover Letters",
  "Elevator Pitch",
  "Case Interviews",
  "LinkedIn",
  "Workplace Conduct",
] as const;

const workItems = [
  {
    tag: "Resume",
    title: "Resume draft and revision",
    body: "I built a one-page resume to the module spec and a resume checklist, then revised it after a TA review. The resume on this site is the later version.",
  },
  {
    tag: "Self-assessment",
    title: "Career roadmap",
    body: "A six-part plan covering my motivators, values, and strengths, with a gap analysis against a real job posting.",
  },
  {
    tag: "Communication",
    title: "Elevator pitch video",
    body: "A 30 to 60 second recorded pitch, written to be clear, personal, and short.",
  },
  {
    tag: "Writing",
    title: "Cover letter",
    body: "A one-page cover letter for a technology co-op posting. I cut it from about 480 words to 395 to fit one page.",
  },
  {
    tag: "Assessment",
    title: "Data science technical assessment",
    body: "I took the data science track of the CodeSignal technical interview preparation assessment.",
  },
  {
    tag: "Interviewing",
    title: "Mock case interview",
    body: "A live practice with a student consultant: a profitability case for a family-owned regional restaurant group, followed by a short behavioral portion.",
  },
] as const;

const courseTopics = [
  "Co-op policies and procedures",
  "Career self-assessment",
  "Resume building and ATS rules",
  "Job search channels",
  "Networking and outreach",
  "Elevator pitch and cover letters",
  "Behavioral and technical interviews",
  "Offers and salary negotiation",
  "Workplace challenges and reporting",
  "The Khoury Oath",
] as const;

const ambientParticles = [
  { top: "14%", left: "10%", size: 4, delay: 0 },
  { top: "32%", left: "88%", size: 3, delay: 0.8 },
  { top: "58%", left: "6%", size: 3, delay: 1.6 },
  { top: "72%", left: "92%", size: 4, delay: 2.2 },
  { top: "22%", left: "48%", size: 2, delay: 1.1 },
  { top: "84%", left: "38%", size: 3, delay: 3 },
] as const;

const EASE = [0.25, 0.4, 0.25, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.8, delay: i * 0.08, ease: EASE },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } },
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

function AmbientParticles() {
  return (
    <>
      {ambientParticles.map((particle, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            top: particle.top,
            left: particle.left,
            width: particle.size,
            height: particle.size,
            backgroundColor: ACCENT,
            boxShadow: `0 0 ${particle.size * 3}px rgba(${ACCENT_RGB}, 0.45)`,
          }}
          animate={{
            opacity: [0.12, 0.45, 0.12],
            y: [0, -14, 0],
          }}
          transition={{
            duration: 4.5 + i * 0.4,
            repeat: Infinity,
            ease: "easeInOut",
            delay: particle.delay,
          }}
          aria-hidden
        />
      ))}
    </>
  );
}

export default function CS1210Page() {
  const motionReady = useMounted();

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 z-0">
        <motion.div
          animate={{ opacity: [0.4, 0.65, 0.4] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-0 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full blur-[120px]"
          style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.08)` }}
        />
        <motion.div
          animate={{ opacity: [0.2, 0.4, 0.2] }}
          transition={{
            duration: 11,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 2,
          }}
          className="absolute right-0 bottom-1/4 h-[350px] w-[500px] rounded-full blur-[100px]"
          style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.05)` }}
        />
        <AmbientParticles />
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
                <ViewTransition name="course-cs1210" share="morph" default="none">
                  <span
                    className="text-[13px] font-medium tracking-[0.22em] uppercase"
                    style={{ color: ACCENT_LIGHT }}
                  >
                    CS 1210
                  </span>
                </ViewTransition>
              </motion.div>

              <motion.h1
                custom={2}
                variants={fadeUp}
                className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
              >
                Professional Development for Khoury Co-op
              </motion.h1>

              <motion.p
                custom={3}
                variants={fadeUp}
                className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
              >
                The required co-op preparation course. I used it to build my
                resume, practice interviewing, and run a real search that ended
                in a co-op offer from Verisk.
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
                <CourseLinks slug="cs1210" accent={courseAccent} />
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
            <SectionHeading>The course that gates a first co-op.</SectionHeading>
            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                CS 1210 is a one-credit course that meets weekly and is required
                before a first co-op at Khoury. It walks students through the
                co-op process, resumes, the job search, networking,
                interviewing, and workplace conduct, and clearing it is part of
                becoming eligible to search.
              </p>
              <p className="mt-5 text-[17px] leading-[1.8] text-muted">
                I took it in fall 2026 while searching for my first co-op. Each
                assignment had a real counterpart: the resume went to
                employers, and the search it prepared me for ended in an offer
                from Verisk&apos;s Technology Services Group, a January to June
                2027 co-op.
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
              <SectionHeading>What I practiced.</SectionHeading>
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
            variants={staggerContainer}
          >
            <motion.div variants={fadeUp} custom={0}>
              <SectionLabel>Work</SectionLabel>
              <SectionHeading>What I built and did for the course.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2 lg:gap-8">
              {workItems.map((item, i) => (
                <motion.article
                  key={item.title}
                  custom={i + 1}
                  variants={fadeUp}
                  whileHover={{ y: -6, transition: { duration: 0.35 } }}
                  className="glass-strong group relative flex flex-col overflow-hidden rounded-3xl border p-8 transition-shadow duration-500 hover:shadow-[0_28px_80px_rgba(0,0,0,0.5)] sm:p-10"
                  style={{ borderColor: `rgba(${ACCENT_RGB}, 0.22)` }}
                >
                  <div
                    className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full opacity-0 blur-3xl transition-opacity duration-700 group-hover:opacity-100"
                    style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.12)` }}
                  />
                  <span
                    className="inline-flex w-fit rounded-full border px-3.5 py-1.5 text-[11px] font-medium tracking-[0.1em] uppercase"
                    style={{
                      borderColor: `rgba(${ACCENT_RGB}, 0.25)`,
                      backgroundColor: `rgba(${ACCENT_RGB}, 0.1)`,
                      color: ACCENT_LIGHT,
                    }}
                  >
                    {item.tag}
                  </span>
                  <h3 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-[16px] leading-[1.75] text-muted">
                    {item.body}
                  </p>
                </motion.article>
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
            <SectionLabel>Documents</SectionLabel>
            <SectionHeading>My current resume.</SectionHeading>

            <div className="mt-6 flex justify-center">
              <motion.a
                href={RESUME_PDF}
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ y: -6, transition: { duration: 0.35 } }}
                className="glass-strong group relative flex w-full max-w-md flex-col overflow-hidden rounded-3xl p-7 transition-all duration-500 sm:p-8"
              >
                <div
                  className="pointer-events-none absolute -top-20 -right-20 h-40 w-40 rounded-full opacity-0 blur-3xl transition-opacity duration-700 group-hover:opacity-100"
                  style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.1)` }}
                />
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
                  Resume
                </h3>
                <p className="relative z-10 mt-3 flex-1 text-[15px] leading-[1.7] text-muted">
                  The one-page resume that grew out of this course&apos;s draft,
                  checklist, and TA review.
                </p>
                <span
                  className="relative z-10 mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border text-[14px] font-medium tracking-[-0.01em] text-foreground transition-all duration-300 group-hover:text-white"
                  style={{
                    borderColor: `rgba(${ACCENT_RGB}, 0.25)`,
                    backgroundColor: `rgba(${ACCENT_RGB}, 0.06)`,
                  }}
                >
                  Open PDF
                </span>
              </motion.a>
            </div>
          </motion.section>

          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={viewport}
            variants={fadeUp}
            custom={0}
          >
            <SectionLabel>Reflection</SectionLabel>
            <SectionHeading>What the mock case interview taught me.</SectionHeading>

            <motion.div
              className="glass-strong relative mt-8 overflow-hidden rounded-3xl border p-6 sm:p-8"
              style={{
                borderColor: `rgba(${ACCENT_RGB}, 0.3)`,
                boxShadow: `0 0 80px rgba(${ACCENT_RGB}, 0.1)`,
              }}
            >
              <div
                className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl"
                style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.08)` }}
              />
              <p className="relative text-[15px] leading-[1.7] text-foreground-secondary">
                Three things came out of the case practice. Take 60 to 90
                seconds to structure the answer before speaking. Lead with the
                recommendation first. And practice more repetitions.
              </p>
              <p className="relative mt-5 text-[15px] leading-[1.7] text-muted">
                The same search is on the{" "}
                <Link
                  href="/"
                  className="font-medium text-foreground underline underline-offset-4"
                  style={{ textDecorationColor: `rgba(${ACCENT_RGB}, 0.55)` }}
                >
                  home page
                </Link>
                : {DOTS.total} co-op applications, ending in the Verisk
                Technology Services Group co-op.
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
            <SectionLabel>Course Highlights</SectionLabel>
            <SectionHeading>What the course covered.</SectionHeading>

            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                Beyond the weekly sessions, the course included Talent Connect,
                alumni and employer panels, student panels, and TA workshops. It
                also covered personal finance, salary negotiation, and how to
                report discrimination and harassment at work.
              </p>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {courseTopics.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-4"
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ACCENT }}
                    />
                    <span className="text-[15px] text-foreground-secondary">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

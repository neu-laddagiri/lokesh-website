"use client";

import type { CourseAccent } from "@/components/coursework/artifact-cards";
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

/** Green: data science accent, page-local only */
const ACCENT = courseColors.ds3000.accent;
const ACCENT_LIGHT = courseColors.ds3000.light;
const ACCENT_RGB = courseColors.ds3000.rgb;
const ACCENT_GLOW = `rgba(${ACCENT_RGB}, 0.38)`;

const courseAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: ACCENT_LIGHT,
  accentRgb: ACCENT_RGB,
  accentGlow: ACCENT_GLOW,
};

const FINAL_REPORT = "/documents/ds3000-referee-final-report.pdf";

const heroTags = [
  "Python",
  "NumPy",
  "Pandas",
  "Regression",
  "scikit-learn",
] as const;

const skills = [
  "Python",
  "NumPy",
  "Pandas",
  "Matplotlib and seaborn",
  "JSON APIs",
  "Linear Algebra",
  "Hypothesis Testing",
  "Linear Regression",
  "Poisson Regression",
  "Bootstrap and Permutation Tests",
  "k-NN, SVM, and Random Forests",
  "Data Ethics",
] as const;

const covered = [
  {
    title: "Data wrangling",
    body: "Ingesting text, NumPy, pandas, web, and API data, exploratory analysis, missing data, transformation, and visualization with Matplotlib and seaborn.",
  },
  {
    title: "Linear algebra",
    body: "Vectors, norms, span, matrices, determinants, eigenvalues and eigenvectors, SVD, and gradient descent.",
  },
  {
    title: "Experimental design",
    body: "Hypothesis testing, type I and II errors, correlation, descriptive statistics, and outliers.",
  },
  {
    title: "Statistical modeling",
    body: "Linear regression, predictions and evaluation, and logistic regression.",
  },
  {
    title: "Machine learning",
    body: "k-nearest neighbors, decision trees, random forests, SVM, naive Bayes, clustering, dimensionality reduction, and model validation.",
  },
  {
    title: "Ethics",
    body: "Ethics in data, history of AI, bias and fairness in machine learning, and AI governance.",
  },
] as const;

const projectStats = [
  { value: "380", label: "matches, the full 2024-25 season" },
  { value: "760", label: "team-match rows" },
  { value: "1,649", label: "card events" },
  { value: "24", label: "referees" },
  { value: "20", label: "API requests" },
] as const;

const results = [
  {
    title: "Model 1: linear regression, coded by hand",
    body: "At equal fouls, possession, and halftime score, home teams got about 0.14 fewer yellow cards per match. The 95% interval runs from -0.30 to +0.04, so it crosses zero.",
  },
  {
    title: "Model 2: Poisson regression, scikit-learn",
    body: "Home teams got 6.5% fewer cards (rate ratio 0.935, 95% interval 0.863 to 1.019). It lands almost exactly on Model 1 and its interval also includes no difference.",
  },
  {
    title: "Does the gap depend on the referee?",
    body: "No reliable evidence it does. A permutation test across 19 referee groups gave p = 0.35, about what chance alone would produce.",
  },
  {
    title: "How well the models predict",
    body: "On 76 held-out matches, test MSE was 1.734 (Model 1) and 1.763 (Model 2), against 1.919 for always guessing the average. R2 was 0.085 and 0.069, so most of what drives bookings is not in the data.",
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

function ReportIcon() {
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

function DataAmbientLayer() {
  return (
    <svg
      className="absolute inset-0 h-full w-full opacity-[0.14]"
      aria-hidden
    >
      <defs>
        <pattern
          id="ds3000-grid"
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
      <rect width="100%" height="100%" fill="url(#ds3000-grid)" />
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

function DownloadCard({
  title,
  description,
  href,
  index,
}: {
  title: string;
  description: string;
  href: string;
  index: number;
}) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      custom={index}
      variants={fadeUp}
      whileHover={{ y: -5, transition: { duration: 0.3 } }}
      className="glass-strong group relative flex h-full flex-col overflow-hidden rounded-3xl p-7 transition-all duration-500 sm:p-8"
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = `0 24px 60px ${ACCENT_GLOW}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: `rgba(${ACCENT_RGB}, 0.12)`,
          color: ACCENT,
        }}
      >
        <ReportIcon />
      </span>
      <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
        {title}
      </h3>
      <p className="mt-3 flex-1 text-[15px] leading-[1.7] text-muted">
        {description}
      </p>
      <span
        className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border text-[14px] font-medium tracking-[-0.01em] text-foreground transition-all duration-300 group-hover:text-white"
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

export default function DS3000Page() {
  const motionReady = useMounted();
  const team = courseTeams.ds3000;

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
        <section className="px-6 pt-28 pb-10 lg:px-8 lg:pt-32 lg:pb-12">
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
                <span
                  className="text-[13px] font-medium tracking-[0.22em] uppercase"
                  style={{ color: ACCENT_LIGHT }}
                >
                  DS 3000
                </span>
              </motion.div>

              <motion.h1
                custom={2}
                variants={fadeUp}
                className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
              >
                Mathematical Foundations
                <br />
                of Artificial Intelligence
              </motion.h1>

              <motion.p
                custom={3}
                variants={fadeUp}
                className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
              >
                An online Python data science course: data wrangling, linear
                algebra, experimental design, statistical modeling, and machine
                learning.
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
                <CourseLinks slug="ds3000" accent={courseAccent} />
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
            <SectionHeading>Regression from first principles.</SectionHeading>
            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                The catalog lists DS 3000 as Mathematical Foundations of
                Artificial Intelligence. The course itself ran as Foundations of
                Data Science, taught in Python with NumPy, pandas, Matplotlib,
                and scikit-learn. It was online and asynchronous, built from
                Canvas modules, weekly assignments, four homeworks, and a
                three-stage group project.
              </p>
              <p className="mt-5 text-[17px] leading-[1.8] text-muted">
                The project asked whether Premier League referees favor the home
                team. We pulled a full season from a JSON API, coded one
                regression by hand with the normal equations in NumPy, and
                checked it against a Poisson regression in scikit-learn.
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
            <SectionHeading>
              Do Premier League referees favor the home team?
            </SectionHeading>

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
                Team Project
              </span>

              <h3 className="mt-6 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.04em] text-foreground">
                Premier League Referee Study
              </h3>
              <p
                className="mt-3 text-[18px] font-medium tracking-[-0.02em]"
                style={{ color: ACCENT_LIGHT }}
              >
                At equal fouls, possession, and halftime score, do away teams
                get more yellow cards?
              </p>
              <p className="mt-6 max-w-3xl text-[17px] leading-[1.8] text-muted">
                We collected every match of the 2024-25 Premier League from the
                API-Football v3 JSON API and flattened it into three tables:
                matches, team statistics, and card events. A raw first look
                showed away teams at 2.23 yellow cards per match against 1.97
                for home teams. The models test whether that gap survives once
                fouls, possession, and the halftime score are held fixed.
              </p>
              <p className="mt-5 max-w-3xl text-[17px] leading-[1.8] text-muted">
                My proposal was chosen as the group project. I built the data
                pipeline, the shared final notebook (Parts A and B, Model 1),
                the reproducibility setup of raw data, README, and requirements,
                and the Method section of the report.
              </p>

              <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {projectStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="glass rounded-2xl px-5 py-4"
                  >
                    <dt className="sr-only">{stat.label}</dt>
                    <dd>
                      <span
                        className="block text-[26px] font-semibold tracking-[-0.03em]"
                        style={{ color: ACCENT_LIGHT }}
                      >
                        {stat.value}
                      </span>
                      <span
                        className="mt-1 block text-[13px] leading-[1.5] text-muted"
                        aria-hidden
                      >
                        {stat.label}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>

              <h4 className="mt-10 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
                What we found
              </h4>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {results.map((item) => (
                  <div key={item.title} className="glass rounded-2xl p-6">
                    <h5 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
                      {item.title}
                    </h5>
                    <p className="mt-2 text-[15px] leading-[1.7] text-muted">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-8 max-w-3xl text-[17px] leading-[1.8] text-foreground-secondary">
                The honest reading is that the data leans toward home teams
                getting slightly fewer cards, but both intervals include zero, so
                one season does not prove a bias. The report calls this a
                pattern worth tracking over more seasons, not proof of bias, and
                draws conclusions about referees only as a group.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <AccentLinkButton href={FINAL_REPORT}>
                  View Final Report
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
              <SectionHeading>
                Built with two classmates.
              </SectionHeading>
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
              <SectionLabel>Coursework</SectionLabel>
              <SectionHeading>What the modules covered.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {covered.map((item, i) => (
                <motion.div
                  key={item.title}
                  custom={i + 1}
                  variants={fadeUp}
                  className="glass-strong rounded-3xl p-7"
                >
                  <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-[1.7] text-muted">
                    {item.body}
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
              <SectionHeading>The team report.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
              <DownloadCard
                title="Final Report"
                description="Eight-page team report: question, data, both models, results, limitations, and ethics of naming real referees."
                href={FINAL_REPORT}
                index={1}
              />
            </div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

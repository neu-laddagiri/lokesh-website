"use client";

import {
  type CourseAccent,
} from "@/components/coursework/artifact-cards";
import {
  CourseLinks,
  TeamCredits,
} from "@/components/coursework/course-credits";
import { SubpageFooter, SubpageNav } from "@/components/subpage-nav";
import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { courseColors } from "@/lib/course-colors";
import { courseTeams } from "@/lib/teams";
import { useMounted } from "@/lib/use-mounted";

/** Gold: databases accent, page-local only */
const ACCENT = courseColors.cs3200.accent;
const ACCENT_LIGHT = courseColors.cs3200.light;
const ACCENT_GLOW = "rgba(212, 165, 20, 0.38)";
const ACCENT_RGB = courseColors.cs3200.rgb;

const courseAccent: CourseAccent = {
  accent: ACCENT,
  accentLight: ACCENT_LIGHT,
  accentRgb: ACCENT_RGB,
  accentGlow: ACCENT_GLOW,
};

const HW2_POSTER = "/documents/cs3200-hw2-gene-disease-poster.pdf";

const heroTags = [
  "MySQL 8",
  "SQL",
  "ER Modeling",
  "Stored Programs",
  "Team Project",
] as const;

const skills = [
  "MySQL",
  "SQL Joins and Aggregation",
  "ER and EER Modeling",
  "MySQL Workbench",
  "Normalization",
  "Stored Procedures and Functions",
  "Triggers",
  "Data Loading and Validation",
  "Git Collaboration",
  "Research Posters",
] as const;

const projectStats = [
  { value: "3 of 10", label: "funds cut rate-sensitive weight from Dec. to June" },
  { value: "4 of 10", label: "after removing price moves" },
  { value: "3:2", label: "hedge funds split around the hike" },
  { value: "11", label: "tables, plus one stored function" },
  { value: "99,876", label: "holdings in the database" },
  { value: "170,876", label: "daily prices in the database" },
] as const;

const findings = [
  "The bond market saw it first. The 2-year Treasury yield moved above the Fed's rate in Q2 2026, about a quarter before the September 16 hike.",
  "Most funds did not de-risk. Only 3 of 10 cut rate-sensitive weight from December to June, and 4 of 10 once price moves were removed.",
  "Hedge funds did not move first. On average they were slightly more rate-exposed before the hike, while pension funds barely moved.",
  "Around the hike, all 5 pension funds were net sellers of rate-sensitive stocks. The 5 hedge funds split 3:2, with 3 moving money in.",
  "Housing stocks and long-term bond ETFs were the most rate-sensitive holdings, not tech, and both fund types held them.",
] as const;

const homework = [
  {
    code: "HW1",
    title: "Database Concepts",
    detail:
      "Concept questions, three file-based challenges on messy data, and setting up a banking database in Workbench.",
  },
  {
    code: "HW2",
    title: "Genes and Diseases",
    detail:
      "Nine SQL queries on the DisGeNET database (1,135,045 rows), plus a research poster on genetic overlap across brain disorders.",
  },
  {
    code: "HW3",
    title: "Conceptual and Logical Modeling",
    detail:
      "Crow's foot ER diagrams for a museum and for whale adoption, and a Twitter-style EER diagram with CREATE TABLE and INSERT statements.",
  },
  {
    code: "HW4",
    title: "Save the Whales",
    detail:
      "Fifteen JOIN queries on a whale adoption database, and a one-slide proposal for mandatory right whale slow zones.",
  },
  {
    code: "HW5",
    title: "Adverse Drug Events",
    detail:
      "Stored programs on a prescriptions database: a function, two procedures, and a trigger on pregnancy updates.",
  },
  {
    code: "HW6",
    title: "SceneSense, take-home final",
    detail:
      "A theater database: eleven relationships added to a given entity model, a setup script, and five queries.",
  },
] as const;

const projectPreviews = [
  {
    src: "/images/coursework/cs3200/cs3200-hw2-poster.png",
    title: "HW2 Research Poster",
    alt: "Research poster titled Shared Genes, Shared Drugs: Genetic Overlap Across Brain Disorders",
    caption:
      "The full poster: question, method, two figures, and conclusions on how brain disorders share genes.",
  },
  {
    src: "/images/coursework/cs3200/cs3200-hw2-fig1.png",
    title: "Shared Genes by Disorder Pair",
    alt: "Triangular heat map of genes shared by each pair of eight brain disorders, with Jaccard similarity",
    caption:
      "Genes shared by each pair of eight brain disorders, with Jaccard similarity. Schizophrenia, bipolar disorder, and depression overlap most.",
  },
  {
    src: "/images/coursework/cs3200/cs3200-hw2-fig2.png",
    title: "Hub Genes",
    alt: "Dot matrix of 11 hub genes linked to three or more disorders, with approved drugs",
    caption:
      "The 11 genes linked to three or more disorders; 7 of them already have approved drugs.",
  },
] as const;

const downloads = [
  {
    title: "HW2 Research Poster",
    description:
      "Shared Genes, Shared Drugs: how strongly supported genes overlap across eight psychiatric and neurological disorders in DisGeNET.",
    href: HW2_POSTER,
    actionLabel: "Open PDF",
    icon: "slides",
  },
] as const;

type GalleryImage = {
  src: string;
  alt: string;
  caption: string;
  title: string;
};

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

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function SlidesIcon() {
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
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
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
          id="db-grid"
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
      <rect width="100%" height="100%" fill="url(#db-grid)" />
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

function PreviewCard({
  item,
  index,
  onOpen,
}: {
  item: (typeof projectPreviews)[number];
  index: number;
  onOpen: (image: GalleryImage) => void;
}) {
  return (
    <motion.button
      type="button"
      custom={index}
      variants={fadeUp}
      whileHover={{ y: -5, transition: { duration: 0.3 } }}
      onClick={() =>
        onOpen({
          src: item.src,
          alt: item.alt,
          title: item.title,
          caption: item.caption,
        })
      }
      className="glass-strong group w-full overflow-hidden rounded-3xl text-left transition-shadow duration-500"
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = `0 24px 70px rgba(${ACCENT_RGB}, 0.18)`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <p className="border-b border-white/[0.06] px-5 py-4 text-[14px] font-medium tracking-[-0.01em] text-foreground">
        {item.title}
      </p>
      <div className="relative aspect-[16/10] overflow-hidden bg-white">
        <Image
          src={item.src}
          alt={item.alt}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-contain transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <p className="px-5 py-4 text-[14px] leading-relaxed text-muted">
        {item.caption}
      </p>
      <p
        className="px-5 pb-5 text-[12px] font-medium tracking-wide uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ color: ACCENT_LIGHT }}
      >
        Click to enlarge
      </p>
    </motion.button>
  );
}

function DownloadCard({
  item,
  index,
}: {
  item: (typeof downloads)[number];
  index: number;
}) {
  return (
    <motion.a
      href={item.href}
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
        <SlidesIcon />
      </span>
      <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.02em] text-foreground">
        {item.title}
      </h3>
      <p className="mt-3 flex-1 text-[15px] leading-[1.7] text-muted">
        {item.description}
      </p>
      <span
        className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full border text-[14px] font-medium tracking-[-0.01em] text-foreground transition-all duration-300 group-hover:text-white"
        style={{
          borderColor: `rgba(${ACCENT_RGB}, 0.25)`,
          backgroundColor: `rgba(${ACCENT_RGB}, 0.06)`,
        }}
      >
        {item.actionLabel}
      </span>
    </motion.a>
  );
}

function ImageLightbox({
  image,
  onClose,
}: {
  image: GalleryImage | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {image && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={image.alt}
        >
          <motion.button
            type="button"
            aria-label="Close lightbox"
            className="absolute inset-0 bg-black/88 backdrop-blur-xl"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="glass-strong relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl p-4 sm:p-6"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-black/50 text-foreground transition-colors hover:bg-border"
            >
              <CloseIcon />
            </button>
            <div className="relative mx-auto aspect-[16/10] max-h-[75vh] w-full overflow-hidden rounded-2xl bg-white">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(max-width: 1280px) 100vw, 1024px"
                className="object-contain"
                priority
              />
            </div>
            <p className="mt-4 text-center text-[15px] font-medium text-foreground">
              {image.title}
            </p>
            <p className="mt-2 text-center text-[15px] leading-relaxed text-foreground-secondary">
              {image.caption}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function CS3200Page() {
  const [lightboxImage, setLightboxImage] = useState<GalleryImage | null>(null);
  const motionReady = useMounted();

  const closeLightbox = useCallback(() => setLightboxImage(null), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
    };
    if (lightboxImage) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxImage, closeLightbox]);

  const team = courseTeams.cs3200;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <ImageLightbox image={lightboxImage} onClose={closeLightbox} />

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
                  CS 3200
                </span>
              </motion.div>

              <motion.h1
                custom={2}
                variants={fadeUp}
                className="mt-4 text-[clamp(2.25rem,6vw,4rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground"
              >
                Introduction
                <br />
                to Databases
              </motion.h1>

              <motion.p
                custom={3}
                variants={fadeUp}
                className="mt-6 max-w-3xl text-[clamp(1rem,2vw,1.25rem)] leading-[1.75] text-muted"
              >
                Database design and SQL on MySQL 8: querying, ER modeling,
                normalization, stored programs, and a team database project.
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
                <CourseLinks slug="cs3200" accent={courseAccent} />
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
            <SectionHeading>From a single table to a database of our own.</SectionHeading>
            <div className="glass-strong mt-8 rounded-2xl p-6 sm:p-10">
              <p className="text-[17px] leading-[1.8] text-foreground-secondary">
                CS 3200 covered SQL querying with aggregation, subqueries, and
                joins; creating tables and importing data; conceptual and logical
                modeling with crow&apos;s foot ER diagrams and the MySQL
                Workbench EER tool; normalization and indexing; stored
                procedures, functions, cursors, triggers, and events; and
                transactions, ACID, locking, and deadlocks. We worked in MySQL
                Server and Workbench 8.0.
              </p>
              <p className="mt-5 text-[17px] leading-[1.8] text-muted">
                The work was six homeworks and a six-person group project. The
                homeworks ran from a banking database setup to a gene-disease
                research poster to a take-home final on a theater database. The
                project, Rate Shifts, asked whether institutional funds saw the
                September 2026 Fed rate hike coming, and was built on an 11-table
                MySQL database.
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
              Did institutional funds see the 2026 Fed hike coming?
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
                Group Database Project
              </span>

              <h3 className="mt-6 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold tracking-[-0.04em] text-foreground">
                Rate Shifts
              </h3>
              <p
                className="mt-3 text-[18px] font-medium tracking-[-0.02em]"
                style={{ color: ACCENT_LIGHT }}
              >
                Did hedge funds and pension funds cut rate-sensitive stocks
                before the hike?
              </p>
              <p className="mt-6 max-w-3xl text-[17px] leading-[1.8] text-muted">
                We tracked 10 funds, 5 hedge funds and 5 pension funds, from Q4
                2025 to Q3 2026, around the Fed&apos;s September 16, 2026 rate
                hike. The data came from SEC 13F filings, OpenFIGI, Yahoo
                Finance, FRED Treasury yields, and Federal Reserve decisions.
                It lives in a MySQL database of 11 tables and one stored
                function, fund_rate_beta, holding 40 filings and 99,876
                positions. A loader script validated every CSV before it was
                loaded, and six queries answered the research question.
              </p>
              <p className="mt-5 max-w-3xl text-[17px] leading-[1.8] text-muted">
                My part was the schema, the rate data, and the EER diagram. I
                created the group&apos;s GitHub repository, built the database
                and EER diagram in Workbench, made the database backup and code
                archive, and presented the data and EER slide at the final
                presentation.
              </p>

              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {projectStats.map((stat) => (
                  <div
                    key={stat.value + stat.label}
                    className="glass rounded-2xl px-5 py-4"
                  >
                    <p
                      className="text-[clamp(1.375rem,3vw,1.75rem)] font-semibold tracking-[-0.03em]"
                      style={{ color: ACCENT_LIGHT }}
                    >
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[13px] leading-[1.5] text-muted">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              <h4 className="mt-10 text-[15px] font-semibold tracking-[-0.01em] text-foreground">
                What the data showed
              </h4>
              <ul className="mt-4 space-y-3">
                {findings.map((finding) => (
                  <li
                    key={finding}
                    className="flex gap-3 text-[15px] leading-[1.7] text-foreground-secondary"
                  >
                    <span
                      className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: ACCENT_LIGHT }}
                      aria-hidden
                    />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
              <p
                className="mt-6 max-w-3xl text-[17px] leading-[1.8] font-medium"
                style={{ color: ACCENT_LIGHT }}
              >
                The bond market anticipated the hike, but institutional stock
                portfolios mostly didn&apos;t.
              </p>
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
              <SectionHeading>Built with five classmates.</SectionHeading>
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
              <SectionLabel>Homework</SectionLabel>
              <SectionHeading>Six homeworks.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {homework.map((hw, i) => (
                <motion.div
                  key={hw.code}
                  custom={i + 1}
                  variants={fadeUp}
                  whileHover={{ y: -4, transition: { duration: 0.25 } }}
                  className="glass flex flex-col rounded-2xl p-6 transition-colors duration-300 hover:bg-card-hover"
                >
                  <span
                    className="text-[12px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: ACCENT_LIGHT }}
                  >
                    {hw.code}
                  </span>
                  <h3 className="mt-2 text-[16px] font-semibold tracking-[-0.02em] text-foreground">
                    {hw.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.7] text-muted">
                    {hw.detail}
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
              <SectionLabel>Project Preview</SectionLabel>
              <SectionHeading>The HW2 gene-disease poster.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projectPreviews.map((item, i) => (
                <PreviewCard
                  key={item.src}
                  item={item}
                  index={i + 1}
                  onOpen={setLightboxImage}
                />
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
              <SectionHeading>Poster and course files.</SectionHeading>
            </motion.div>

            <div className="mt-6 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2">
              {downloads.map((item, i) => (
                <DownloadCard key={item.title} item={item} index={i + 1} />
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
            <SectionLabel>Reflection</SectionLabel>
            <SectionHeading>What I owned in Rate Shifts.</SectionHeading>

            <motion.div
              className="glass-strong relative mt-8 overflow-hidden rounded-3xl border p-6 sm:p-8"
              style={{
                borderColor: `rgba(${ACCENT_RGB}, 0.28)`,
                boxShadow: `0 0 80px rgba(${ACCENT_RGB}, 0.08)`,
              }}
            >
              <div
                className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl"
                style={{ backgroundColor: `rgba(${ACCENT_RGB}, 0.1)` }}
              />
              <p className="relative text-[15px] leading-[1.7] text-foreground-secondary">
                The homeworks covered the pieces one at a time: a query, a
                diagram, a stored program. Rate Shifts put them together in one
                database. I built it and its EER diagram in MySQL Workbench,
                created the group&apos;s GitHub repository, and made the
                database backup and code archive.
              </p>
              <p className="relative mt-5 text-[15px] leading-[1.7] text-muted">
                At the December 4 presentations I presented the opening slide
                and the data and EER slide. The deck reports what the data
                showed: only 3 of 10
                funds cut rate-sensitive weight before the hike.
              </p>
            </motion.div>
          </motion.section>
        </div>
      </main>

      <SubpageFooter />
    </div>
  );
}

import type { CourseData } from "@/lib/course-schema";

/**
 * MGMT 3530, taken as MG 4057 at the American College of Greece, moved out of
 * src/app/coursework/mg4057/page.tsx. Every sentence below is the page's own,
 * with these edits:
 *   - House style: headings drop their closing periods, and document titles,
 *     image titles and h3 titles are sentence case.
 *   - "MG4057" becomes "MG 4057" in the first About paragraph.
 *   - The key metric "195 Days" says "working days": the schedule's 195 is a
 *     Microsoft Project duration (Mon Jun 1, 2026 to Sun Feb 28, 2027, which
 *     is 273 calendar days).
 *   - "55 Tasks" becomes 43 work tasks. 55 counts every row of the Gantt
 *     (public/images/coursework/mg4057/mg4057-gantt.png): 43 work tasks, 5
 *     milestones, 5 phase summaries, 1 project summary and 1 blank row.
 *
 * The plan is for a fictional hospital (Aegis General Hospital), so nothing
 * here may read as a real rollout. The page calls it an individual project
 * (projects.ts agrees; the resume says "with a project team"), so there is no
 * `refs.team`.
 *
 * The page spread the project over six sections. Here the Written Project is
 * `featured` (its highlights are the "My part" bullets, all his own since it
 * was solo), the Analysis insights are its titled `findings`, the WBS, Gantt
 * and two matrix images are the `gallery` (the Project Structure and Schedule
 * and Timeline section labels title the first two), and the Full Project
 * Report is a deliverable with a full-size PDF embed. The Governance and Risk
 * section's heading and lead sentence, which describe the two matrices, have
 * no field and sit in a `note` extra. Dropped: the "Scroll through..." line,
 * which told readers how to use the old inline reader, and the three
 * file-less Documents labels (Work Breakdown Structure, Gantt Schedule, Risk
 * Assessment), which name the gallery images and the report's contents.
 *
 * Known content problem, kept as the page has it: mg4057-risk-matrix.png is a
 * second stakeholder power-interest grid, not the governance framework its
 * title, alt and caption describe. The report's own risk figure is Figure 4,
 * the Probability-Impact Matrix.
 *
 * Typed rather than checked with `satisfies` for the same reason as af3116:
 * the layout set no description, and the route reads `metaDescription` off the
 * union of every course.
 */
export const mg4057: CourseData & { slug: "mg4057" } = {
  slug: "mg4057",
  code: "MGMT 3530",
  title: "Project Management",
  term: "summer-i-2026",
  transferNote: "Completed as MG 4057",

  summary:
    "Planning, scheduling, stakeholder coordination, and risk management for large-scale organizational projects.",

  about: {
    heading: "Delivering projects through structured planning and execution",
    paragraphs: [
      "MG 4057 introduced project management methodologies used to plan, execute, monitor, and close complex projects. The course emphasized scope definition, stakeholder engagement, scheduling, risk management, governance, and project delivery frameworks.",
      "Through the Smart Health Monitoring System (SHMS) implementation project, I developed practical experience creating work breakdown structures, project schedules, stakeholder analyses, risk assessments, and implementation plans.",
    ],
  },

  skills: [
    "Work Breakdown Structures",
    "Gantt Scheduling",
    "Stakeholder Analysis",
    "Risk Management",
    "Project Planning",
    "Scope Management",
    "Project Governance",
    "Resource Planning",
    "Implementation Strategy",
  ],

  featured: {
    id: "shms-rollout-plan",
    title: "Smart Health Monitoring System Rollout Plan",
    badge: "Individual Written Project",
    headline:
      "How do you successfully implement a hospital-wide smart health monitoring system?",
    situation: [
      "My individual written project planned the rollout of a Smart Health Monitoring System across ten inpatient wards at a fictional hospital, Aegis General Hospital. It covers scope, scheduling, responsibility assignment, stakeholder management, and a 10-item risk register.",
    ],
    role: [
      "Defined project scope and governance structure",
      "Created a detailed Work Breakdown Structure",
      "Built a full project schedule using Microsoft Project",
      "Developed stakeholder engagement strategies",
      "Conducted risk identification and prioritization",
      "Planned deployment, training, and go-live activities",
    ],
    keyNumbers: [
      { value: "195", label: "working days" },
      { value: "43", label: "work tasks" },
      { value: "5", label: "phases" },
      { value: "10", label: "risks" },
    ],
    findings: [
      {
        title: "Stakeholder alignment",
        body: "Successful projects require managing people and expectations as carefully as schedules and budgets.",
      },
      {
        title: "Risk awareness",
        body: "Early identification of high-impact risks improves project resilience and decision-making.",
      },
      {
        title: "Structured planning",
        body: "Breaking complex initiatives into manageable tasks creates clarity and improves execution.",
      },
    ],
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "This report contains the complete project plan, stakeholder analysis, risk assessment, work breakdown structure, implementation schedule, governance framework, and deployment strategy developed for the Smart Health Monitoring System case study.",
      href: "/documents/mg4057-shms-final-report.pdf",
      kind: "report",
      authorship: "mine",
      pages: 27,
      sizeBytes: 1417649,
    },
    {
      id: "syllabus",
      title: "Syllabus",
      href: "/documents/mg4057-syllabus.pdf",
      kind: "syllabus",
      authorship: "instructor",
      pages: 4,
      sizeBytes: 462911,
    },
  ],

  gallery: [
    {
      src: "/images/coursework/mg4057/mg4057-wbs.png",
      title: "Project structure",
      alt: "Work Breakdown Structure for SHMS implementation",
      caption:
        "Work Breakdown Structure defining all phases, deliverables, and implementation activities.",
      orientation: "square",
    },
    {
      src: "/images/coursework/mg4057/mg4057-gantt.png",
      title: "Schedule and timeline",
      alt: "Microsoft Project Gantt schedule for SHMS",
      caption:
        "Microsoft Project schedule showing dependencies, milestones, critical activities, and project timeline.",
      orientation: "landscape",
    },
    {
      src: "/images/coursework/mg4057/mg4057-stakeholder-matrix.png",
      title: "Stakeholder management",
      alt: "Stakeholder power-interest matrix for SHMS",
      caption:
        "Power-interest framework used to prioritize stakeholder engagement and communication strategies throughout the project lifecycle.",
      orientation: "square",
    },
    {
      src: "/images/coursework/mg4057/mg4057-risk-matrix.png",
      title: "Governance framework",
      alt: "Governance and risk framework for SHMS",
      caption:
        "Governance and oversight framework used to coordinate stakeholders, reporting structures, and project execution.",
      orientation: "landscape",
    },
  ],

  embeds: [
    {
      kind: "pdf",
      deliverable: "final-report",
      title: "SHMS implementation final report",
      size: "full",
    },
  ],

  refs: { instructors: "mg4057" },

  reflection: {
    heading: "What I carried forward from this course",
    paragraphs: [],
    points: [
      {
        title: "Projects succeed through planning",
        body: "Strong planning creates clarity, alignment, and accountability.",
      },
      {
        title: "Stakeholders drive outcomes",
        body: "Managing stakeholder expectations is critical to project success.",
      },
      {
        title: "Risk management creates resilience",
        body: "Projects perform better when risks are identified and addressed early.",
      },
    ],
  },

  headings: {
    gallery: { heading: "Building the project foundation" },
    documents: { heading: "Complete project documentation" },
  },

  extras: [
    {
      kind: "note",
      title: "Governance and risk, planned up front",
      body: "Stakeholder prioritization, governance structures, and oversight frameworks used to support communication, risk management, and decision-making throughout the SHMS implementation.",
    },
  ],
};

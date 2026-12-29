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
 * Report is a deliverable. The Governance and Risk
 * section's heading and lead sentence, which describe the two matrices, have
 * no field and sit in a `note` extra. Dropped: the "Scroll through..." line,
 * which told readers how to use the old inline reader, and the three
 * file-less Documents labels (Work Breakdown Structure, Gantt Schedule, Risk
 * Assessment), which name the gallery images and the report's contents.
 *
 * v5.23: the page's general sentences are replaced with facts from the report. mg4057-risk-matrix.png is left out: it is
 * a second copy of the stakeholder grid, and the old page called it a governance framework.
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
    "How a project is scoped, scheduled, staffed and controlled, worked through on the rollout of a hospital monitoring system.",

  about: {
    heading: "One hospital, planned from start to go-live",
    paragraphs: [
      "MG 4057 covers how projects are scoped, scheduled, staffed and controlled, with cases in class and computer labs on Microsoft Project. I took it in person at Deree, the American College of Greece, in May and June 2026.",
      "The main piece of work was an individual report. Mine plans the rollout of a Smart Health Monitoring System (SHMS) at a fictional hospital: a work breakdown structure, a schedule, a responsibility matrix for six roles, a stakeholder matrix, and a register of ten risks.",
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
  },

  deliverables: [
    {
      id: "final-report",
      title: "Final report",
      description:
        "The whole plan: scope, schedule, responsibilities, stakeholders and risks, with a conclusion and five appendices.",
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
      size: [720, 720],
      title: "Project structure",
      alt: "Work Breakdown Structure for SHMS implementation",
      caption:
        "The work breakdown structure: five phases, from initiation to support after go-live.",
      orientation: "square",
    },
    {
      src: "/images/coursework/mg4057/mg4057-gantt.png",
      size: [3127, 2112],
      title: "Schedule and timeline",
      alt: "Microsoft Project Gantt schedule for SHMS",
      caption:
        "The schedule in Microsoft Project: 43 work tasks with their dependencies, milestones and critical path.",
      orientation: "landscape",
    },
    {
      src: "/images/coursework/mg4057/mg4057-stakeholder-matrix.png",
      size: [642, 642],
      title: "Stakeholder management",
      alt: "Stakeholder power-interest matrix for SHMS",
      caption:
        "Who to manage closely, keep satisfied, keep informed, or monitor.",
      orientation: "square",
    },
  ],

  refs: { instructors: "mg4057" },

  reflection: {
    heading: "What the schedule showed",
    paragraphs: [],
    points: [
      {
        title: "Almost everything is critical",
        body: "34 of the 43 work tasks sit on the critical path. Only nine have slack, among them the five install blocks.",
      },
      {
        title: "Execution is more than half of it",
        body: "114 of the 195 working days are execution. Planning takes 43 days before that.",
      },
      {
        title: "Training is a phase of its own",
        body: "More than 100 healthcare professionals have to be trained, so training and go-live get 21 working days.",
      },
    ],
  },

  headings: {
    gallery: { heading: "The plan in three figures" },
    documents: { heading: "The report" },
  },

  extras: [
    {
      kind: "note",
      title: "Who does what, and what could go wrong",
      body: "The responsibility matrix gives six roles their part in 15 activities. The risk register holds ten risks, and three are rated high on both probability and impact: a failed EHR integration, GDPR non-compliance, and a cybersecurity breach. The plan answers them with early integration tests, compliance reviews and audits, and security controls with penetration testing.",
    },
  ],
};

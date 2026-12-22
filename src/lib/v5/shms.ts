/**
 * The Smart Health Monitoring System rollout plan (MG 4057, an individual written project): the facts the v5 model
 * and its story are built from.
 *
 * Framing, from src/lib/courses/mg4057.ts: the plan is for a fictional hospital (Aegis General Hospital), so nothing
 * may read as a real rollout. The model says "fictional" on its own title block, and its floor plan is schematic: the
 * report gives ten inpatient wards and no layout, so the wards are drawn as ten equal rooms on one corridor, numbered
 * so that the pairs the schedule installs together sit across the corridor from each other. "195" is a Microsoft
 * Project duration in working days (Mon Jun 1, 2026 to Sun Feb 28, 2027). Probability and impact are categories, not
 * scores.
 *
 * Sources:
 * - The schedule (five phases, 43 work tasks with their dates and critical flags), the totals and the risk register:
 *   src/lib/project-figures.ts (SHMS_PHASES, SHMS_TOTAL, SHMS_RISKS), which cites the report's Appendix B Gantt chart
 *   (public/images/coursework/mg4057/mg4057-gantt.png) and its section 5.4, Table 2. Counts shown on the model (tasks,
 *   critical tasks, high risks) are counted from those lists, never typed.
 * - Which wards get devices when: the five install tasks in SHMS_PHASES ("Install devices, wards 1 and 2" and so on);
 *   the ward numbers are read from the task names below.
 * - Everything else is quoted from the final report, /documents/mg4057-shms-final-report.pdf:
 *   - Introduction and 1.2: "deploying wearable monitoring devices across ten inpatient wards, integrating monitoring
 *     data with the hospital's Electronic Health Record (EHR) platform"; "provide training for more than 100
 *     healthcare professionals".
 *   - 2.2 and the Gantt's milestone rows: "Initiation Complete" (10 June 2026), "Planning Complete" (10 August 2026),
 *     "Execution Complete" (15 January 2027), "Training & Go-Live Complete" (15 February 2027), "Project Complete"
 *     (28 February 2027).
 *   - 2.3: "The SHMS schedule primarily uses Finish-to-Start dependencies".
 *   - 5.4, Table 2: each risk's response strategy.
 *   - The cover: "MG 4057 Project Management".
 */
import { SHMS_PHASES, SHMS_RISKS, SHMS_TOTAL, type ShmsTask } from "@/lib/project-figures";

export { SHMS_PHASES, SHMS_RISKS, SHMS_TOTAL };

export const SHMS = {
  report: "/documents/mg4057-shms-final-report.pdf",
  hospital: "Aegis General Hospital",
  course: "MG 4057 Project Management",
  devices: "wearable monitoring devices",
  /** Report 1.2. */
  trained: "more than 100 healthcare professionals",
  /** The milestone that closes each phase, in phase order (report 2.2; the Gantt's rows 11, 23, 39, 49 and 55). */
  milestones: [
    "Initiation complete",
    "Planning complete",
    "Execution complete",
    "Training and go-live complete",
    "Project complete",
  ],
  /** Report 5.4, Table 2: the response to each risk, by id. */
  responses: {
    R1: "Early integration testing",
    R2: "Compliance reviews and audits",
    R3: "Security controls and penetration testing",
    R4: "Stakeholder engagement and training",
    R5: "Contingency procurement planning",
    R6: "Flexible training schedules",
    R7: "Cost monitoring and reporting",
    R8: "Vendor warranties and testing",
    R9: "Calibration and validation procedures",
    R10: "Backup systems and recovery plans",
  } as Record<string, string>,
} as const;

export const TASKS: readonly ShmsTask[] = SHMS_PHASES.flatMap((p) => p.tasks);

/** The five install tasks, each with the two wards it covers, read from the task's own name. */
export const INSTALLS: readonly { task: ShmsTask; wards: readonly [number, number] }[] = TASKS.flatMap((task) => {
  const m = /^Install devices, wards (\d+) and (\d+)$/.exec(task.name);
  return m ? [{ task, wards: [Number(m[1]), Number(m[2])] as const }] : [];
});

/** The ten inpatient wards (report 1.2), as numbered by the install tasks. */
export const WARDS: readonly number[] = INSTALLS.flatMap((i) => i.wards).sort((a, b) => a - b);

/** "June 1, 2026"; `short` drops the year ("Jun 1"). */
export function dateText(iso: string, style: "long" | "short" | "medium" = "long") {
  const d = new Date(`${iso}T12:00:00Z`);
  if (style === "short") return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  if (style === "medium") return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

"use client";

import type { ReactNode } from "react";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { SHMS, SHMS_PHASES, SHMS_RISKS, SHMS_TOTAL, WARDS, dateText } from "@/lib/v5/shms";
import { BARS, CRITICAL, INSTALL_SPANS, PHASES, TOTAL_DAYS } from "./layout";
import { ShmsStage } from "./shms-stage";
import { STEP_COUNT } from "./steps";
import "./shms.css";

/*
 * Copy for each step. Every figure is counted or read from the plan's data (src/lib/v5/shms.ts, which cites the
 * report); the hospital is fictional and the floor plan schematic, and the first step says so.
 */

const Num = ({ children }: { children: ReactNode }) => <span className="sty-num">{children}</span>;
const task = (name: string) => BARS.find((b) => b.name === name)!;
const high = SHMS_RISKS.filter((r) => r.level === "High");
const slack = BARS.filter((b) => !b.critical);
const early = BARS.filter((b) => b.k <= 1);
const firstInstall = INSTALL_SPANS[0].task;
const lastInstall = INSTALL_SPANS[INSTALL_SPANS.length - 1].task;
const long = (iso: string) => dateText(iso);
const noYear = (iso: string) => long(iso).replace(/, \d{4}$/, "");

const STEPS: readonly StoryStep[] = [
  {
    id: "case",
    label: "The case",
    // The ten wards standing; the camera goes on to the title block from here.
    rest: 0.44,
    title: `${WARDS.length} inpatient wards at a fictional hospital`,
    body: (
      <>
        <p>
          My individual written project for MG 4057 plans the rollout of a Smart Health Monitoring System at Aegis General
          Hospital: wearable monitoring devices in <Num>{WARDS.length}</Num> inpatient wards, with their data integrated into
          the {"hospital's"} electronic health record (EHR).
        </p>
        <p className="sty-note">
          Aegis General is fictional, a course case, and its title block says so. The floor plan is schematic: the plan names{" "}
          {WARDS.length} wards, not a layout. The schedule and the risks are the {"plan's"} own.
        </p>
      </>
    ),
  },
  {
    id: "schedule",
    label: "Schedule",
    title: `${TOTAL_DAYS} working days in ${PHASES.length} phases`,
    body: (
      <p>
        The Microsoft Project schedule runs from {long(SHMS_TOTAL.start)} to {long(SHMS_TOTAL.end)}, one tick per working day:{" "}
        {PHASES.map((p, i) => (
          <span key={p.name}>
            {p.name} (<Num>{p.days}</Num>){i < PHASES.length - 2 ? ", " : i === PHASES.length - 2 ? " and " : ". "}
          </span>
        ))}
        Its <Num>{BARS.length}</Num> work tasks hand over finish to start, and each phase closes on a milestone.
      </p>
    ),
  },
  {
    id: "critical",
    label: "Critical path",
    title: `${CRITICAL.length} of ${BARS.length} tasks on the critical path`,
    body: (
      <p>
        The red string runs through every task that would move the {noYear(SHMS_TOTAL.end)} finish if it slipped. Only{" "}
        <Num>{slack.length}</Num> have slack: identifying stakeholders, ordering the devices and receiving the equipment, the{" "}
        {INSTALL_SPANS.length} install blocks and configuring the monitoring dashboards.
      </p>
    ),
  },
  {
    id: "risks",
    label: "Risks",
    title: `${SHMS_RISKS.length} risks, ${high.length} rated high`,
    body: (
      <p>
        The register rates each {"risk's"} probability and impact as categories, not scores, and gives each a response. EHR
        integration failure, GDPR non-compliance and a cybersecurity breach are high on both. The other{" "}
        <Num>{SHMS_RISKS.length - high.length}</Num> are rated medium overall, among them a system outage during deployment: low
        probability, high impact.
      </p>
    ),
  },
  {
    id: "planning",
    label: "Planning",
    // The playhead at the end of planning.
    rest: 0.86,
    title: `${noYear(SHMS_PHASES[0].start)} to ${noYear(SHMS_PHASES[1].end)}: initiation and planning`,
    body: (
      <p>
        <Num>{early.length}</Num> tasks come before the devices are ordered: a needs assessment, interviews with department
        heads, clinical and technical requirements, a vendor RFQ and selection, integration, compliance and risk planning, then
        the project management plan. Milestones close initiation on {noYear(SHMS_PHASES[0].end)} and planning on{" "}
        {long(SHMS_PHASES[1].end)}.
      </p>
    ),
  },
  {
    id: "wards",
    label: "Wards",
    title: "The devices go in two wards at a time",
    body: (
      <>
        <p>
          Execution opens on {noYear(SHMS_PHASES[2].start)} with ordering the devices (<Num>{task("Order SHMS devices").days}</Num>{" "}
          working days) and receiving the equipment (<Num>{task("Receive equipment").days}</Num>), while the network is prepared.
          Then the installs, <Num>{firstInstall.days}</Num> working days per pair of wards, from {noYear(firstInstall.start)} to{" "}
          {long(lastInstall.end)}.
        </p>
        <p>The critical path runs beside them, through configuring the software, then building and testing the EHR interface.</p>
        <p className="sty-note">A ward lights as its devices go in.</p>
      </>
    ),
  },
  {
    id: "golive",
    label: "Go-live",
    // The wards on.
    rest: 0.8,
    title: "Testing, training, a pilot, then go-live",
    body: (
      <>
        <p>
          System testing and user acceptance testing close Execution on {long(SHMS_PHASES[2].end)}. Then training: materials,
          user documentation and sessions for medical and nursing staff, toward the {"plan's"} goal of training {SHMS.trained}.
          A pilot, its fixes and go-live approval follow, by {noYear(SHMS_PHASES[3].end)}.
        </p>
        <p className="sty-note">On the model, the wards switch on at the go-live milestone.</p>
      </>
    ),
  },
  {
    id: "close",
    label: "Close",
    title: `Complete by ${long(SHMS_TOTAL.end)}`,
    body: (
      <>
        <p>
          <Num>{PHASES[PHASES.length - 1].days}</Num> working days of support: monitoring system performance, resolving
          operational issues, a final acceptance review and the project closure report.
        </p>
        <p>
          In all: <Num>{TOTAL_DAYS}</Num> working days, <Num>{BARS.length}</Num> work tasks, <Num>{PHASES.length}</Num> phases and{" "}
          <Num>{SHMS_RISKS.length}</Num> risks.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("SHMS story: steps and STEP_COUNT disagree");

export function ShmsStory() {
  return (
    <ScrollStory
      id="shms-model"
      label="The SHMS rollout plan as a model"
      steps={STEPS}
      stage={(clock, active) => <ShmsStage clock={clock} active={active} />}
    />
  );
}

/** The model at its last step, standing still: for the course page, which links here for the whole story. */
export function ShmsFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The SHMS rollout plan as a model, finished">
      {(clock, active) => <ShmsStage clock={clock} active={active} />}
    </FinalStage>
  );
}

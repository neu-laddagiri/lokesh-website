"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { CS1210, OFFER, SEARCH } from "@/lib/v5/cs1210";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";
import "./cs1210.css";

const Cs1210Scene = guarded(dynamic(() => import("./cs1210-scene"), { ssr: false }));

const num = (v: string | number) => <span className="sty-num">{typeof v === "number" ? v.toLocaleString("en-US") : v}</span>;

/** The busiest month of the search, for the step's title. */
const busiest = SEARCH.months.reduce((a, b) => (b.n > a.n ? b : a));
const accepted = OFFER.timeline[OFFER.timeline.length - 1];
/** "A, B, and C", as the copy lists things. */
const list = (items: readonly string[]) =>
  items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
/** "3 in September, 128 in October, and 1 in November". */
const byMonth = list(SEARCH.months.map((m) => `${m.n} in ${m.name}`));

/**
 * Copy for each step, in the course page's own words where it has them; the search's figures and the Verisk timeline
 * are the site's co-op data. src/lib/v5/cs1210.ts lists every source.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "course",
    label: "The course",
    title: "Required before a first co-op",
    body: (
      <>
        <p>
          {CS1210.code} is a one-credit course that meets weekly and is required before a first co-op at Khoury. It walks
          students through the co-op process, resumes, the job search, networking, interviewing, and workplace conduct.
        </p>
        <p>I took it in fall 2026 while searching for my first co-op, and each assignment had a real counterpart.</p>
        <p className="sty-note">The first card in the file lists the course&apos;s {num(CS1210.topics.length)} topics.</p>
      </>
    ),
  },
  {
    id: "resume",
    label: "The resume",
    title: "One page, revised after a TA review",
    body: (
      <>
        <p>
          I built a one-page resume to the module spec and a resume checklist, then revised it after a TA review. That
          resume went to employers.
        </p>
        <p className="sty-note">
          <a href={CS1210.resume} target="_blank" rel="noopener noreferrer">
            The resume on this site
          </a>{" "}
          is the later version.
        </p>
      </>
    ),
  },
  {
    id: "letter",
    label: "The cover letter",
    title: `About ${CS1210.letter.draft} words, cut to ${CS1210.letter.final}`,
    body: (
      <>
        <p>
          A one-page cover letter for a technology co-op posting. The draft ran about {num(CS1210.letter.draft)} words, past
          one page, and I cut it to {num(CS1210.letter.final)} to fit.
        </p>
        <p>
          The course also had me record a {CS1210.pitch.from} to {CS1210.pitch.to} second elevator pitch, written to be
          clear, personal, and short.
        </p>
        <p className="sty-note">Each bar on the letter stands for a word.</p>
      </>
    ),
  },
  {
    id: "search",
    label: "The search",
    title: `${SEARCH.applications} applications, ${busiest.n} in ${busiest.name}`,
    body: (
      <>
        <p>
          The search the course prepared me for ran from {SEARCH.first} to {SEARCH.last}: {num(SEARCH.applications)} co-op
          applications to {num(SEARCH.companies)} companies, with {num(SEARCH.tailored)} tailored resumes. I met{" "}
          {num(SEARCH.people)} people along the way.
        </p>
        <p className="sty-note">A card for each application, filed by month: {byMonth}.</p>
      </>
    ),
  },
  {
    id: "invites",
    label: "Interviews",
    title: `${SEARCH.invites} interview invites`,
    body: (
      <>
        <p>
          Of those applications, {num(SEARCH.invites)} led to interview invites. For interviews, the course had a data
          science technical assessment and a mock case interview with a student consultant: a profitability case for a
          family-owned regional restaurant group, then a short behavioral portion.
        </p>
        <p>
          Three things came out of the case practice: {CS1210.lessons[0]}, {CS1210.lessons[1]}, and {CS1210.lessons[2]}.
        </p>
        <p className="sty-note">
          When I accepted, {num(SEARCH.closed)} applications had ended in a rejection or a withdrawal, and{" "}
          {num(SEARCH.pending)} were still pending.
        </p>
      </>
    ),
  },
  {
    id: "verisk",
    label: OFFER.company,
    title: `${SEARCH.daysToOffer} days from application to offer`,
    body: (
      <ol className="c1210-steps">
        {OFFER.timeline.map((s) => (
          <li key={`${s.iso}-${s.label}`}>
            <time dateTime={s.iso}>{s.date}</time>
            <span>{s.label}</span>
          </li>
        ))}
      </ol>
    ),
  },
  {
    id: "offer",
    label: "The co-op",
    title: `${OFFER.company}, ${OFFER.months}`,
    body: (
      <>
        <p>
          I accepted on {OFFER.acceptedOn}, {num(SEARCH.daysToYes)} days after my first application. The co-op is in{" "}
          {OFFER.company}&apos;s {OFFER.team} in {OFFER.city}, {OFFER.dates}, {OFFER.summary.charAt(0).toLowerCase()}
          {OFFER.summary.slice(1)}
        </p>
        <p className="sty-note">
          On the desk: {num(SEARCH.applications)} applications, {num(SEARCH.invites)} interview invites, 1 yes ({accepted.date}).
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("CS 1210 story: steps and STEP_COUNT disagree");

const LABEL = `${CS1210.code}, ${CS1210.title}, as a model`;

function Stage({ clock }: { clock: StoryClock }) {
  return <ModelStage clock={clock} Scene={Cs1210Scene} labels={LABELS} />;
}

/** CS 1210 as a card file on the desk: the course's card, the resume and the letter, then the search a card at a time. */
export function Cs1210Story() {
  return <ScrollStory id="cs1210-model" label={LABEL} steps={STEPS} stage={(clock) => <Stage clock={clock} />} />;
}

/** The file as the story leaves it, standing still: for the course page's finished model. */
export function Cs1210Final() {
  return (
    <FinalStage steps={STEP_COUNT} label={`${LABEL}, finished`}>
      {(clock) => <Stage clock={clock} />}
    </FinalStage>
  );
}

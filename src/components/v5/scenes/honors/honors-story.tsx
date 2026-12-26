"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { BARRIERS, CONDITIONS, FIELDS, ORGS } from "@/lib/v5/honors";
import { HonorsStage } from "./honors-stage";
import { STEP_COUNT } from "./steps";
// Static, here too: course pages load HonorsFinal from this file, and a CSS file can't be imported dynamically.
import "./honors.css";

const list = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;

/*
 * Copy for each step, from the course page (src/lib/courses/honr1102.ts) and the reflection essay; every fact and its
 * source is listed in src/lib/v5/honors.ts. First person, as on the course page.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "project",
    label: "The project",
    title: "A StoryMap in three movements",
    body: (
      <>
        <p>
          My Honors Discovery capstone was an interactive Knight Lab StoryMap on youth mental health and digital access.
          It unfolds in three movements: my Honors student biography, the issue in depth, and the organizations creating
          change.
        </p>
        <p className="sty-note">
          The map is real: eastern Massachusetts at true proportions, cut along the state line, with the height of the land
          exaggerated. Every pin is a place from the StoryMap. Land heights: Mapzen, from U.S. Geological Survey and NOAA
          data. Coast and state line: OpenStreetMap contributors.
        </p>
      </>
    ),
  },
  {
    id: "me",
    label: "Biography",
    title: "My hometowns, then Northeastern",
    body: (
      <p>
        The StoryMap opens with my biography: the values, experiences and places that led me to youth mental health and
        digital access as an impact area. My hometowns, Weymouth and Milford, then Boston and Northeastern, where I study
        data science and business administration.
      </p>
    ),
  },
  {
    id: "issue",
    label: "The issue",
    title: "Geography matters when access is uneven",
    body: (
      <>
        <p>
          The second movement looks at who is affected. The barriers I saw growing up: {list(BARRIERS)}. Teens
          don’t choose where they live, or how easy it is to get to a clinic.
        </p>
        <p className="sty-note">
          On the model, each string runs from a hometown to Boston Children’s Hospital at the map’s scale. Digital
          access depends on more than a phone or Wi-Fi: on whether {CONDITIONS[0]} build it in, {CONDITIONS[1]} are trained
          to use it, {CONDITIONS[2]} trust it, and {CONDITIONS[3]} coordinate.
        </p>
      </>
    ),
  },
  {
    id: "orgs",
    label: "Organizations",
    title: "Organizations creating change",
    body: (
      <>
        <p>
          The third movement maps who is working on it. At Boston Children’s Hospital, {ORGS.bch}. Its Digital
          Wellness Lab {ORGS.dwl}.
        </p>
        <p>
          The Home for Little Wanderers {ORGS.home}. Minding Your Mind {ORGS.mym}.
        </p>
        <p className="sty-note">The lab’s pin stands beside the hospital’s: the StoryMap puts them at one spot.</p>
      </>
    ),
  },
  {
    id: "beyond",
    label: "And beyond",
    title: "Across Massachusetts and beyond",
    body: (
      <>
        <p>
          JED {ORGS.jed}. Crisis Text Line {ORGS.ctl}.
        </p>
        <p>
          Every organization I researched combined fields: {FIELDS.join(", ")}, and sometimes policy and law. One
          institution alone cannot solve this.
        </p>
        <p className="sty-note">
          The StoryMap pins JED and Crisis Text Line outside Massachusetts, so here they stand on the frame.
        </p>
      </>
    ),
  },
  {
    id: "next",
    label: "What\u2019s next",
    title: "Questions I still carry",
    body: (
      <>
        <p>
          How schools evaluate digital mental-health tools, how youth data privacy is protected, and how to make sure access
          reaches the students who need it most.
        </p>
        <p>
          Where I hope to contribute next: research at the Digital Wellness Lab, data roles at organizations like JED or
          Crisis Text Line, or co-ops in ed-tech.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Honors story: steps and STEP_COUNT disagree");

/** HONR 1102's Honors StoryMap as a map table: his places, the trip to care, and the organizations creating change. */
export function HonorsStory() {
  return (
    <ScrollStory
      id="honors-model"
      label="The Honors StoryMap as a map table"
      steps={STEPS}
      stage={(clock, active) => <HonorsStage clock={clock} active={active} />}
    />
  );
}

/** The finished map table with no scrolling, for the course page: the story's last step, held. */
export function HonorsFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="The Honors StoryMap as a map table, finished">
      {(clock, active) => <HonorsStage clock={clock} active={active} />}
    </FinalStage>
  );
}

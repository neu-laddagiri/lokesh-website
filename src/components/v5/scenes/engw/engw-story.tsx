"use client";

import { FinalStage } from "@/components/v5/story/final-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { STORYMAP } from "@/lib/v5/engw";
import { EngwStage } from "./engw-stage";
import { STEP_COUNT } from "./steps";
// Static, here too: course pages load EngwFinal from this file, and a CSS file can't be imported dynamically.
import "./engw.css";

const list = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;

/*
 * Copy for each step, from the course page (src/lib/courses/engw1111.ts) and the syllabus's course structure; every
 * fact and its source is listed in src/lib/v5/engw.ts. First person, as on the course page.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "project",
    label: "The project",
    title: "Six sites, one StoryMap",
    body: (
      <>
        <p>
          For {STORYMAP.course} I built an interactive Knight Lab StoryMap with six sites: {list(STORYMAP.pageOrder)}. It
          explores how these places have shaped Boston&apos;s identity, neighborhoods, history, and culture.
        </p>
        <p className="sty-note">
          The model is central Boston at 1:5,000, built from OpenStreetMap&apos;s buildings, streets, parks and water. Map
          data: OpenStreetMap contributors.
        </p>
      </>
    ),
  },
  {
    id: "course",
    label: "The course",
    title: "Reading the city as a story",
    body: (
      <>
        <p>
          The StoryMap closed the course&apos;s module on psychogeography: stories in the landscape, Boston as a palimpsest of
          the old and new, maps versus tours. It started as a list of sites and photos; then came an introduction, a draft
          for peer review, and a presentation in class.
        </p>
        <p className="sty-note">Each flag is a slide, numbered in the StoryMap&apos;s order.</p>
      </>
    ),
  },
  {
    id: "first",
    label: "Slides 1 and 2",
    title: "The Huntington Avenue Grounds, then Fenway Park",
    body: (
      <>
        <p>
          A StoryMap reads slide by slide. Each slide is pinned to one place and carries its own writing and media; the next
          slide flies the map along a line to the next site.
        </p>
        <p className="sty-note">The thread follows that line, flag to flag.</p>
      </>
    ),
  },
  {
    id: "gardens",
    label: "Slides 3 and 4",
    title: "Boston Garden, then TD Garden",
    body: (
      <p>
        The line&apos;s longest leg crosses the city to Boston Garden. Then the map hardly moves: the StoryMap pins TD Garden
        almost on the same spot.
      </p>
    ),
  },
  {
    id: "last",
    label: "Slides 5 and 6",
    title: "The Boston Marathon finish line, then Matthews Arena",
    body: (
      <>
        <p>Back across the city to the finish line, then south to Matthews Arena.</p>
        <p>
          Building it taught me that strong writing extends beyond the page into digital environments where readers explore
          ideas through maps, images, and place-based narrative.
        </p>
      </>
    ),
  },
  {
    id: "learned",
    label: "What it taught me",
    title: STORYMAP.reflection,
    body: (
      <>
        <p>
          Building the StoryMap changed how I think about writing for digital audiences. I had to organize a long-form
          narrative across slides, maps, and media, deciding what readers see first, how geography anchors each argument,
          and how visual storytelling keeps complex ideas accessible.
        </p>
        <p>
          Communicating Boston&apos;s sports history through Knight Lab meant balancing credibility, concision, and multimedia
          design, skills I now carry into data reports, project documentation, and this portfolio.
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("ENGW story: steps and STEP_COUNT disagree");

/** ENGW 1111's StoryMap as a city model: Boston at 1:5,000, a flag for each slide and the line between them. */
export function EngwStory() {
  return (
    <ScrollStory
      id="engw-model"
      label="More Than a Game as a city model"
      steps={STEPS}
      stage={(clock, active) => <EngwStage clock={clock} active={active} />}
    />
  );
}

/** The finished model with no scrolling, for the course page: the story's last step, held. */
export function EngwFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="More Than a Game as a city model, finished">
      {(clock, active) => <EngwStage clock={clock} active={active} />}
    </FinalStage>
  );
}

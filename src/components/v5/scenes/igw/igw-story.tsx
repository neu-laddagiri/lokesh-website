"use client";

import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { IgwStage } from "./igw-stage";
import { EXPORT } from "./layout";
import { STEP_COUNT } from "./steps";
import "./igw.css";

const num = (v: string) => <span className="sty-num">{v}</span>;

/** Copy for each step, from the project's own description. No real data: the counts are file counts of my test export. */
const STEPS: readonly StoryStep[] = [
  {
    id: "export",
    label: "The export",
    title: "Everything Instagram has on you, in one ZIP",
    body: (
      <>
        <p>
          Instagram lets you download your data as an export. The real one I tested the app on held{" "}
          {num(`${EXPORT.files.toLocaleString("en-US")} files`)}, about {num(`${EXPORT.mb} MB`)}.
        </p>
        <p className="sty-note">One tile per file. Nothing from that export is shown here.</p>
      </>
    ),
  },
  {
    id: "box",
    label: "The browser",
    title: "Opened where it already is",
    body: (
      <p>
        IG Wrapped unzips the export inside the browser with JSZip, on your own device. Nothing is uploaded to do it: the
        box closes over the phone and every file.
      </p>
    ),
  },
  {
    id: "read",
    label: "The read",
    title: `${EXPORT.json} JSON files read`,
    body: (
      <p>
        It reads the export&apos;s JSON files, in formats that vary by region and app version, and builds a social graph of
        follows, DMs and interactions, day-by-hour activity heatmaps and monthly timelines.
      </p>
    ),
  },
  {
    id: "stays",
    label: "What stays",
    title: "The raw export never leaves",
    body: <p>The ZIP, the media and the full message history stay on the device, inside the box.</p>,
  },
  {
    id: "optin",
    label: "Only if you opt in",
    title: "One slot, three switches, all off",
    body: (
      <>
        <p>
          Turn on cloud save and only the parsed analysis goes out to Supabase: never the ZIP, the media or the full message
          history.
        </p>
        <p>
          The analyst chat works from aggregated metrics by default; reading messages is opt-in, behind a disclaimer. Written
          summaries are off by default, behind a consent toggle.
        </p>
      </>
    ),
  },
  {
    id: "present",
    label: "Presentation mode",
    title: "Safe to share your screen",
    body: (
      <>
        <p>Presentation mode fails closed: while you share your screen, the identity, DM and search views are blocked.</p>
        <p className="sty-note">The views here are drawn, like the app&apos;s synthetic demo data. No real account is shown.</p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("IG Wrapped story: steps and STEP_COUNT disagree");

export function IgwStory() {
  return <ScrollStory id="igw-model" label="IG Wrapped as a model" steps={STEPS} stage={(clock) => <IgwStage clock={clock} />} />;
}

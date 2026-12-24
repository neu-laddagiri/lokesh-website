"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import type { StoryClock } from "@/components/v5/story/clock";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { INSIGHT, LAUNCH, MATCH, PRICES, SECTIONS, SIZING, millions, usd } from "@/lib/v5/spotifymatch";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const SpotifymatchScene = guarded(dynamic(() => import("./spotifymatch-scene"), { ssr: false }));

const num = (v: string) => <span className="sty-num">{v}</span>;
const pct = (share: number) => `${Math.round(share * 100)}%`;
/** Millions of dollars a year: 660 to "$660M a year". */
const perYear = (m: number) => `$${m}M a year`;

/*
 * Copy for each step. Every figure is the course page's (src/lib/courses/mktg2201.ts) or the deck's; each one's source
 * is listed in src/lib/v5/spotifymatch.ts. It is his own final exam presentation, so the story says "I". The sizing
 * is the deck's estimate and says so; nothing here is a result, and nothing suggests Spotify took part.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "pitch",
    label: "The pitch",
    title: "Your taste speaks first",
    body: (
      <>
        <p>
          My final exam presentation for {MATCH.code} pitched a new service idea for Spotify: {MATCH.title}, a dating feature built
          into Premium that matches people by their listening history. No swiping and no bios: what you play is your profile.
        </p>
        <p className="sty-note">
          {MATCH.title} is a class proposal. The record on the platter is the talk, a track for each of its {SECTIONS.length === 10 ? "ten" : SECTIONS.length}{" "}
          sections.
        </p>
      </>
    ),
  },
  {
    id: "match",
    label: "The match",
    title: "Two histories, one score",
    body: (
      <>
        <p>
          In the pitch, an algorithm compares two people&apos;s listening history, top genres, playlists and Wrapped data, and
          turns the overlap into a percentage: a compatibility score with people nearby. Shared taste stands in for the curated
          profile.
        </p>
        <p className="sty-note">
          Why music: Tinder&apos;s paying users had fallen from {num(`${INSIGHT.tinderPayingFrom}M`)} to {num(`${INSIGHT.tinderPayingTo}M`)}, while
          Spotify holds years of listening data on {num(millions(INSIGHT.listeners))} people.
        </p>
      </>
    ),
  },
  {
    id: "song",
    label: "First move",
    title: "A song instead of an opening line",
    body: (
      <>
        <p>
          A match would start with a song: you send one instead of an opening line, so the conversation begins on shared music.
          Then the pair would get a Blend, a shared playlist that keeps changing as both keep listening.
        </p>
        <p className="sty-note">Blend playlists already exist on Spotify; the pitch gives every match one.</p>
      </>
    ),
  },
  {
    id: "money",
    label: "The money",
    title: "Free with Premium",
    body: (
      <>
        <p>
          Match would cost nothing extra but need Premium, at {num(`${usd(PRICES.premium)} a month`)}: captive-product pricing,
          like a cheap printer and its ink. By the deck&apos;s own estimate, about {num(pct(SIZING.eligibleShare))} of{" "}
          {num(millions(SIZING.premium))} Premium subscribers are single and 18 to 34, and a {num(pct(SIZING.optInShare))} opt-in
          target makes {num(millions(SIZING.matchUsers))} Match users.
        </p>
        <p className="sty-note">
          The deck&apos;s bigger lever is upgrades: if Match moved just {pct(SIZING.upgradeShare)} of {millions(SIZING.free)} free
          users to Premium, that is {millions(SIZING.upgrades)} new subscribers and about {perYear(SIZING.upgradeRevenue)}, next to about{" "}
          {perYear(SIZING.directRevenue)} from power-ups at {usd(PRICES.powerUps[0])} to {usd(PRICES.powerUps[1])} a month. Each
          sleeve here is 1%.
        </p>
      </>
    ),
  },
  {
    id: "launch",
    label: "The launch",
    title: "One toggle, no new app",
    body: (
      <>
        <p>
          Match would live inside the app people already use, in {LAUNCH.markets} markets: no download, no new profile, no new
          photos, and it stays off until you opt in. The plan starts with a beta in {LAUNCH.betaMarkets === 3 ? "three" : LAUNCH.betaMarkets}{" "}
          college markets before full investment, with a pivot to &lsquo;{LAUNCH.pivot}&rsquo; if dating fades.
        </p>
        <p className="sty-note">
          The talk weighed five risks and answered each: user safety (photo verification, block and report, city-level location
          only), brand dilution, privacy (anonymous matching until both agree), classification as a dating service, and
          algorithmic fairness (regular audits).
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Spotify Match story: steps and STEP_COUNT disagree");

export function SpotifymatchStage({ clock }: { clock: StoryClock }) {
  return <ModelStage clock={clock} Scene={SpotifymatchScene} labels={LABELS} />;
}

/** MKTG 2201's Spotify Match pitch as a record player and its crates: the idea, the first move, the money, the launch. */
export function SpotifymatchStory() {
  return (
    <ScrollStory
      id="spotifymatch-model"
      label="Spotify Match as a model"
      steps={STEPS}
      stage={(clock) => <SpotifymatchStage clock={clock} />}
    />
  );
}

/** The same model finished (the story's last step) and still: for the MKTG 2201 course page. */
export function SpotifymatchFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="Spotify Match as a model, finished">
      {(clock) => <SpotifymatchStage clock={clock} />}
    </FinalStage>
  );
}

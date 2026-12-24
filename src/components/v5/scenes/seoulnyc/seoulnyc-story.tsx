"use client";

import dynamic from "next/dynamic";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { FinalStage } from "@/components/v5/story/final-stage";
import { ModelStage } from "@/components/v5/story/model-stage";
import { ScrollStory, type StoryStep } from "@/components/v5/story/scroll-story";
import { SEOUL_NYC as S } from "@/lib/v5/seoulnyc";
import { LABELS } from "./labels";
import { STEP_COUNT } from "./steps";

const SeoulnycScene = guarded(dynamic(() => import("./seoulnyc-scene"), { ssr: false }));

const num = (v: string) => <span className="sty-num">{v}</span>;
const n = (v: number) => num(v.toLocaleString("en-US"));
const WORDS = ["", "one", "two", "three", "four", "five", "six"];

const B = S.bukchon;

/**
 * Copy for each step. Every figure is the paper's or the deck's (src/lib/v5/seoulnyc.ts lists where each comes from).
 * The course page gives no conclusion and no role: the story says what the paper and deck found, as a team of five,
 * and never who wrote which part.
 */
const STEPS: readonly StoryStep[] = [
  {
    id: "question",
    label: "The question",
    title: "Two cities, one question",
    body: (
      <>
        <p>{S.question}</p>
        <p>
          We were a team of {WORDS[S.team] ?? S.team}. We compared how the two cities navigate the tension between welcoming
          visitors and preserving local quality of life: resident attitudes, policy responses, and the cultural norms that
          shape everyday interactions between hosts and guests.
        </p>
        <p className="sty-note">On the model: a lane in Seoul&apos;s Bukchon Hanok Village and a block in Brooklyn, one axis between them.</p>
      </>
    ),
  },
  {
    id: "roots",
    label: "Two histories",
    title: "Conditional hospitality, and resentment",
    body: (
      <>
        <p>
          Our deck traced each city&apos;s history. Seoul&apos;s runs from liberation in 1945 through the 1988 Olympics,
          when {n(S.olympics.displaced)}{" "}
          {"people were displaced, to the Korean Wave and today's overtourism: a timeline of conditional hospitality."}
        </p>
        <p>
          New York&apos;s runs from redlining in the 1940s through the fiscal crisis of the 1970s, when the city rebranded
          itself as a tourism product, to {S.nyVisitors.year}, when visitors passed {num(`${S.nyVisitors.millions} million`)},
          twice the figure of the 1990s: a timeline of resentment.
        </p>
        <p className="sty-note">For the Olympics, {n(S.olympics.homes)} homes were demolished, as the paper cites Park (2021).</p>
      </>
    ),
  },
  {
    id: "norms",
    label: "Norms",
    title: "Hofstede and Hall",
    body: (
      <>
        <p>
          Our deck read each city&apos;s norms through Hofstede and Hall. In Seoul, group harmony comes before individual
          rights, and tourists are expected to defer to elders and locals. In New York, each community defends its own
          turf, and no deference is expected.
        </p>
        <p>
          In Hall&apos;s terms Seoul is high-context: silence, eye contact and queue order carry weight that outsiders
          miss. New York is low-context, and resentment toward tourists is stated bluntly.
        </p>
        <p className="sty-note">Each tile carries the deck&apos;s words for its city.</p>
      </>
    ),
  },
  {
    id: "seoul",
    label: "Seoul",
    title: "A lane in Bukchon",
    body: (
      <>
        <p>
          In {B.year} Bukchon Hanok Village drew about {num(`${B.visitorsMillions} million`)} visitors, more than{" "}
          {n(B.times)} times its roughly {n(B.residents)} residents. Over {WORDS[B.declineYears]} years its population fell{" "}
          {num(`${B.declinePct}%`)}, and complaints to the district office rose from {n(B.complaints[0])} to{" "}
          {n(B.complaints[1])}.
        </p>
        <p>
          On one resident&apos;s street of {n(B.street.homes)} homes, only {WORDS[B.street.families]} local families
          remain.
        </p>
        <p className="sty-note">The crowd shows where visitors walk; its size is not a count.</p>
      </>
    ),
  },
  {
    id: "nyc",
    label: "New York",
    title: "A block in Brooklyn",
    body: (
      <>
        <p>
          In New York the pressure reached inside the homes. In Bedford-Stuyvesant, homesharing listings were &ldquo;driving
          up prices for renters and flooding the neighborhood with visitors.&rdquo; The rental vacancy rate hit a historic
          low of {num(`${S.vacancy2023}%`)} in early 2023.
        </p>
        <p>
          Among the hosts were homeowners, many of them Black and Latino families, who relied on short-term rental income
          to cover their mortgages.
        </p>
        <p className="sty-note">The key rack holds every short-term listing, as 100 tags.</p>
      </>
    ),
  },
  {
    id: "voice",
    label: "Who gets a voice",
    title: "Heard once the conflict began",
    body: (
      <>
        <p>
          New York had formal channels, public hearings and advocacy groups, but the say was uneven. Tenant advocates under
          the &ldquo;Tenants Not Tourists&rdquo; banner pushed to restrict short-term rentals; homeowners who hosted felt
          left out of the decision.
        </p>
        <p>
          Bukchon had less. It became a tourist site without resident input, and in 2018 residents protested that the
          government had designated their village a Hanok Conservation Area &ldquo;against our will and shifted the
          responsibility to us.&rdquo;
        </p>
        <p className="sty-note">In both cities, residents were included after problems escalated. {S.reflection}</p>
      </>
    ),
  },
  {
    id: "responses",
    label: "Responses",
    title: "Two responses, one pattern",
    body: (
      <>
        <p>
          In {S.curfew.year} Seoul put a visitor curfew on Bukchon, from {S.curfew.from} to {S.curfew.to}, and divided the
          village into color-coded zones. Late-night disturbance fell, but visitor numbers stayed high, and residents called
          the measures &ldquo;empty talk&rdquo;: hanok hotel guests were exempt.
        </p>
        <p>
          New York&apos;s {S.localLaw18.name}, enacted in {S.localLaw18.enacted}, cut Airbnb listings by over{" "}
          {num(`${S.localLaw18.listingsDropPct}%`)}. Rents kept rising and hotel prices went up; in the paper&apos;s words,
          &ldquo;market power shifted rather than housing supply expanded.&rdquo;
        </p>
        <p>Seoul treated behavior as the problem, New York housing supply. In neither city was the growth model reconsidered.</p>
        <p className="sty-note">
          <a href={S.paper.href}>Read the paper</a> ({S.paper.pages} pages) or <a href={S.deck.href}>see the slides</a> (
          {S.deck.pages}).
        </p>
      </>
    ),
  },
];

if (STEPS.length !== STEP_COUNT) throw new Error("Seoul and New York story: steps and STEP_COUNT disagree");

export function SeoulnycStory() {
  return (
    <ScrollStory
      id="seoulnyc-model"
      label="Tourism in Seoul and New York City as a model"
      steps={STEPS}
      stage={(clock) => <ModelStage clock={clock} Scene={SeoulnycScene} labels={LABELS} />}
    />
  );
}

/** The finished model, for the course page: the story's last step, standing still. */
export function SeoulnycFinal() {
  return (
    <FinalStage steps={STEP_COUNT} label="Tourism in Seoul and New York City as a model, finished">
      {(clock) => <ModelStage clock={clock} Scene={SeoulnycScene} labels={LABELS} />}
    </FinalStage>
  );
}

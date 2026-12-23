"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useDarkTheme, useDeskFonts, useNarrow } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose as CameraPose, type Shot } from "@/components/v5/story/camera";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { CS1210, SEARCH } from "@/lib/v5/cs1210";
import { Letter, Resume } from "./desk";
import { Cards, Clips, CourseCard, Follower, Guides, Stand, Tray, VeriskCard, courseTyped } from "./file";
import { useKit } from "./kit";
import { LABELS } from "./labels";
import {
  CARD,
  CLIPPED,
  CLIP_X,
  DRAFT,
  FLOOR,
  FRONT,
  IN_STAND,
  LEAN,
  LETTER_AT,
  REVISED,
  SHEET,
  SHOW,
  TAB,
  TAB_X,
  TRAY,
  onSheet,
  restZ,
  type V3,
} from "./layout";
import { wordsLeft } from "./letter";
import { useMats, usePrints } from "./look";
import { TOPIC_LINES } from "./paint";
import { CARD_FILINGS, STEP, clipAt, clipsOn, landed } from "./steps";

/* ---------------------------------------------------------------- the camera */

/** A pose round a point: dist from it, `bearing` degrees round from the front (+ toward +x), `elevation` degrees up. */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit: number): CameraPose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.sin(a) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(a) * Math.cos(e)],
    look,
    fit,
  };
}

/** The stage is about square beside the copy; shots stand back on narrower (phone) stages. */
const W = 1.05;
const COURSE_LOOK: V3 = [TRAY.x - 0.6, 6.2, FRONT - 0.6];
const RESUME_LOOK: V3 = [DRAFT.x + 0.7, 0, DRAFT.z + 0.4];
/** The letter left of centre, the file beside it on the right (its first card in view), not cut off at the edge. */
const LETTER_LOOK: V3 = [LETTER_AT.x + 3.5, 0, LETTER_AT.z - 2];
const FILE_LOOK: V3 = [TRAY.x, 3.4, TRAY.z - 1];
const SHOW_LOOK: V3 = [SHOW.x, SHOW.y + CARD.h / 2 - 1.2, SHOW.z];
/** The file and the stand, the letter at the left. */
const WHOLE: V3 = [13, 3, 2];
/** A wide stage (the course page's finished model) has room for the whole desk, the resume included. */
const DESK: V3 = [-5, 3, 2];
/** Stages at least this wide for their height get the whole desk at the end. */
const WIDE = 1.45;

/** Every step's shots; the last step's depend on how wide the stage is. */
const shotsFor = (wide: boolean): readonly Shot[] => [
  // The course: in close on the file's first card as its topics are typed.
  ...hold(STEP.course, aim(COURSE_LOOK, -16, 21, 46, W), aim(COURSE_LOOK, -9, 19, 43, W), 0, 0.97),
  // From above, over the resume as it prints, then over the letter as it is cut.
  ...hold(STEP.resume, aim(RESUME_LOOK, -8, 66, 70, W), aim(RESUME_LOOK, -2, 64, 68, W)),
  ...hold(STEP.letter, aim(LETTER_LOOK, -4, 62, 84, W), aim(LETTER_LOOK, -8, 60, 82, W)),
  // The file from the front left as it fills, then from the front right for the clips.
  ...hold(STEP.search, aim(FILE_LOOK, -32, 34, 86, W), aim(FILE_LOOK, -24, 32, 84, W)),
  ...hold(STEP.invites, aim(FILE_LOOK, 26, 30, 82, W), aim(FILE_LOOK, 19, 29, 80, W)),
  // Face on to the Verisk card as it is typed, held up over the file it came from.
  ...hold(STEP.verisk, aim(SHOW_LOOK, -8, 16, 41, 0.95), aim(SHOW_LOOK, -3, 15, 39, 0.95)),
  // As the story leaves it: the file and the offer, or on a wide stage everything on the desk.
  ...(wide
    ? hold(STEP.offer, aim(DESK, -14, 34, 86, 1.8), aim(DESK, -10, 33, 84, 1.8), 0.36, 0.97)
    : hold(STEP.offer, aim(WHOLE, -16, 33, 92, 1.12), aim(WHOLE, -11, 32, 90, 1.12), 0.36, 0.97)),
];
const SHOTS = shotsFor(false);
const SHOTS_WIDE = shotsFor(true);

/* ---------------------------------------------------------------- words on the model */

type Anchors = Map<string, V3>;

const topOf = (z: number): [number, number] => [FLOOR + CARD.h * Math.cos(LEAN), z - CARD.h * Math.sin(LEAN)];

function makeAnchors(): Anchors {
  const [ty, tz] = [FLOOR + (CARD.h + TAB.h) * Math.cos(LEAN) + 0.5, FRONT - (CARD.h + TAB.h) * Math.sin(LEAN)];
  const mid = Math.round(SEARCH.applications * 0.55);
  const [my, mz] = topOf(restZ.last(mid));
  // The invites' words ride the back of the row of clips, away from the stand's.
  const [cy, cz] = topOf(restZ.last(CLIPPED[CLIPPED.length - 1]));
  return new Map<string, V3>([
    ["topics", [TRAY.x + TAB_X[0], ty, tz]],
    ["page", onSheet(DRAFT, 0, SHEET.t, SHEET.d / 2 - 0.7)],
    ["review", onSheet(REVISED, 5.2, SHEET.t * 2, -SHEET.d / 2 + 1.1)],
    ["words", onSheet(LETTER_AT, 5.6, SHEET.t, -SHEET.d / 2 + 1.0)],
    ["fit", onSheet(LETTER_AT, 0, SHEET.t, SHEET.d / 2 - 0.6)],
    ["apps", [TRAY.x - 2.5, FLOOR + CARD.h + 1.2, 0]],
    ["invites", [TRAY.x + CLIP_X, FLOOR + CARD.h + 1.4, 0]],
    ["days", [SHOW.x, SHOW.y + CARD.h + 0.8, SHOW.z]],
    ["sumApps", [TRAY.x - 3, my + 1.3, mz]],
    ["sumInvites", [TRAY.x + CLIP_X, cy + 1.5, cz]],
    ["sumOffer", [IN_STAND.x, IN_STAND.y + CARD.h * Math.cos(IN_STAND.lean) + 0.9, IN_STAND.z - CARD.h * Math.sin(IN_STAND.lean)]],
  ]);
}

function setAnchor(a: Anchors, id: string, y: number, z: number) {
  const v = a.get(id);
  if (!v) return;
  v[1] = y;
  v[2] = z;
}

/** The latest card to start falling into the file at t (or the first, before any). */
function latestCard(t: number) {
  let k = 0;
  while (k + 1 < CARD_FILINGS.length && CARD_FILINGS[k + 1].at <= t) k++;
  return k;
}

/** The running counts' anchors ride with the latest card filed and the latest clip. */
function placeAnchors(a: Anchors, t: number) {
  const [ay, az] = topOf(restZ.filed(latestCard(t)));
  setAnchor(a, "apps", ay + 1.2, az);
  const c = Math.max(0, clipsOn(t) - 1);
  const [iy, iz] = topOf(restZ.closed(CLIPPED[c]));
  setAnchor(a, "invites", iy + 1.4, iz);
}

/** Cards from the start of the run to the start of month m. */
const before = (m: number) => SEARCH.months.slice(0, m).reduce((n, x) => n + x.n, 0);
const LAST_LANDS = CARD_FILINGS[CARD_FILINGS.length - 1].at + CARD_FILINGS[CARD_FILINGS.length - 1].each;

/** The filing count: month by month while the cards go in, then the whole run. */
function appsText(t: number) {
  if (t >= LAST_LANDS + 0.03) return `${SEARCH.applications} applications`;
  const k = latestCard(t);
  const m = CARD_FILINGS[k].month;
  const n = Math.max(0, Math.min(landed(t), before(m) + SEARCH.months[m].n) - before(m));
  return `${n} in ${SEARCH.months[m].name}`;
}

function labelText(id: string, t: number): string | null {
  switch (id) {
    case "topics": {
      let n = 0;
      for (let i = 0; i < TOPIC_LINES.count; i++) if (courseTyped(t, TOPIC_LINES.from + i) >= 0.5) n++;
      return `${n} ${n === 1 ? "topic" : "topics"}`;
    }
    case "words": {
      const n = wordsLeft(t);
      return n >= CS1210.letter.draft ? `About ${n} words` : `${n} words`;
    }
    case "apps":
      return appsText(t);
    case "invites": {
      const n = clipsOn(t);
      return `${n} interview ${n === 1 ? "invite" : "invites"}`;
    }
    default:
      return null;
  }
}

/* ---------------------------------------------------------------- the scene */

export default function Cs1210Scene({ stage, clock, onReady }: SceneProps) {
  // The canvas shows once the file has arrived, compiled and drawn (World calls onReady), not at the desk's first frame.
  return (
    <DeskCanvas stage={stage} className="cs1210-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock, onReady }: SceneProps) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const prints = usePrints(fonts, narrow);
  const mats = useMats(prints);
  const anchors = useMemo(() => makeAnchors(), []);
  const size = useThree((s) => s.size);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: size.width >= size.height * WIDE ? SHOTS_WIDE : SHOTS,
    labels: LABELS,
    anchors,
    name: "cs1210",
    warm: [fonts],
    text: labelText,
  });

  // The moving words' anchors, before the labels are placed this frame.
  useFrame(() => placeAnchors(anchors, clock.shown), -0.5);

  // Hidden until the prints are painted and every material has compiled off the main thread; then shown, and the stage
  // told once the frame that shows it has been drawn.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!fonts || shown) return;
    let live = true;
    const id = window.setTimeout(() => {
      const { scene, camera } = get();
      warmUp(gl, scene, camera).then(() => {
        if (live) setShown(true);
      });
    }, 0);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [fonts, shown, gl, get]);
  const announced = useRef(false);
  useEffect(() => {
    if (!shown || announced.current) return;
    let live = true;
    invalidate();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!live || announced.current) return;
        announced.current = true;
        onReady();
      }),
    );
    return () => {
      live = false;
    };
  }, [shown, invalidate, onReady]);

  return (
    <>
      {/* A front sun: the cards stand on end facing the reader, and a low sun from behind would leave their faces dark. */}
      <DeskLights dark={dark} pointer={pointer} areaW={92} areaH={64} sun={[-24, 66]} lampRest={() => [look.x, look.z]} />
      {/* By night the lamp sits behind what it lights: a soft fill from the front keeps the cards' faces readable. */}
      {/* Low, so it reaches the cards standing on end more than the paper lying flat. */}
      {dark ? <directionalLight position={[8, 38, 120]} intensity={0.8} color="#fff1dc" /> : null}
      <group visible={shown}>
        <Tray kit={kit} mats={mats} />
        <Follower kit={kit} mats={mats} clock={clock} />
        <Stand kit={kit} mats={mats} clock={clock} />
        <CourseCard kit={kit} mats={mats} clock={clock} />
        <Guides kit={kit} mats={mats} clock={clock} />
        <Cards kit={kit} mats={mats} clock={clock} />
        <VeriskCard kit={kit} mats={mats} clock={clock} />
        <Clips kit={kit} mats={mats} clock={clock} />
        <Resume mats={mats} clock={clock} />
        <Letter mats={mats} clock={clock} />
      </group>
    </>
  );
}

if (process.env.NODE_ENV !== "production" && CLIPPED.length !== SEARCH.invites) console.warn("cs1210: a clip for each invite");
if (process.env.NODE_ENV !== "production" && clipAt(SEARCH.invites - 1) > STEP.invites + 1) console.warn("cs1210: the clips run past their step");

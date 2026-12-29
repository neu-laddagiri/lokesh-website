"use client";

import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
  type ValueAnimationTransition,
} from "framer-motion";
import Image from "next/image";
import { flushSync } from "react-dom";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { useNarrow } from "@/components/v4/desk/kit/hooks";
import { PlayPause } from "@/components/v4/shell/swap";
import { RollNumber } from "@/components/v5/kit/roll-number";
import { DotVeil } from "./dot-veil";
import { type GalleryGroupId, type ResolvedPhoto } from "@/lib/greece-2026";
import { useMounted } from "@/lib/use-mounted";
import { ChevronIcon, GreeceLightbox, type Spot } from "./greece-lightbox";
import { GREECE_EASE } from "./motion-presets";
import { GreeceSectionHead } from "./section-label";

type GroupMeta = { id: GalleryGroupId; label: string; blurb: string };

type Props = {
  photos: readonly ResolvedPhoto[];
  groups: readonly GroupMeta[];
};

/** Degrees between neighbouring photos on the ring. */
const STEP_DEG = 26;
/**
 * Ring radius in card widths, chosen so neighbours sit a small gap apart:
 * the chord between two slots, 2r sin(step / 2), comes to 1.08 card widths.
 */
const RADIUS = 1.08 / (2 * Math.sin((STEP_DEG / 2) * (Math.PI / 180)));
/** How long each photo holds the front before the ring turns on its own. */
const DWELL_MS = 5000;
const TURN: ValueAnimationTransition = {
  duration: 0.95,
  ease: [0.65, 0, 0.35, 1] as const,
};

/**
 * Every measurement on the ring is a multiple of the card width, so this one
 * value scales the whole carousel. Height follows from the 9:16 cards and is
 * capped by the viewport in both directions.
 */
const STAGE_STYLE = {
  "--card-w": "min(72vw, calc(clamp(380px, 64vh, 620px) * 0.5625))",
  height: "calc(var(--card-w) * 16 / 9 + 72px)",
  maskImage:
    "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)",
  WebkitMaskImage:
    "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)",
} as CSSProperties;

/** Signed distance from the front of the ring, wrapped to [-count/2, count/2). */
function wrap(value: number, count: number) {
  return ((((value + count / 2) % count) + count) % count) - count / 2;
}

/**
 * Photos fade out before they reach the back of the ring, where they wrap
 * from one side to the other, so a small set never visibly pops.
 */
function fadeLimits(count: number) {
  const end = Math.min(3.2, count / 2 - 0.05);
  return { start: Math.max(0, Math.min(1.5, end - 0.8)), end };
}

function opacityAt(distance: number, start: number, end: number) {
  if (distance <= start) return 1;
  if (distance >= end) return 0;
  return 1 - (distance - start) / (end - start);
}

/** Places a card on the outside of a cylinder, facing out, `offset` slots from the front. */
function ringTransform(offset: number) {
  const degrees = offset * STEP_DEG;
  const radians = degrees * (Math.PI / 180);
  const x = Math.sin(radians) * RADIUS;
  const z = (Math.cos(radians) - 1) * RADIUS;
  return `translate(-50%, -50%) translate3d(calc(${x.toFixed(4)} * var(--card-w)), 0px, calc(${z.toFixed(4)} * var(--card-w))) rotateY(${degrees.toFixed(3)}deg)`;
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const pageIsVisible = () => document.visibilityState === "visible";
const assumeVisible = () => true;

const CONTROL_CLASS =
  "press flex h-11 w-11 items-center justify-center rounded-lg border border-rule bg-paper text-ink transition-colors duration-150 hover:bg-paper-2";

type RingCardProps = {
  photo: ResolvedPhoto;
  slot: number;
  count: number;
  position: MotionValue<number>;
  isFront: boolean;
  isHidden: boolean;
  /** The ring is within a screen of view: only then do the photos load. */
  near: boolean;
  /** Its photo is up in the viewer. */
  isOut: boolean;
  /** The photo comes up out of printing dots, this many ms after the front one; null when it is simply there. */
  veil: { deal: number; go: boolean; wait: number; ms: number } | null;
  onPress: (isFront: boolean, target: number, keyed: boolean) => void;
};

/**
 * One photo on the ring. Every visual property derives from the shared
 * position value, so all cards move along the same arc in the same frame and
 * none of this re-renders React while the ring turns.
 */
function RingCard({
  photo,
  slot,
  count,
  position,
  isFront,
  isHidden,
  near,
  isOut,
  veil,
  onPress,
}: RingCardProps) {
  const { start, end } = fadeLimits(count);
  const offset = useTransform(position, (p) => wrap(slot - p, count));
  const transform = useTransform(offset, ringTransform);
  const opacity = useTransform(offset, (o) => opacityAt(Math.abs(o), start, end));
  /** Side cards sink toward the page background, which works in both themes. */
  const shade = useTransform(offset, (o) => Math.min(Math.abs(o) * 0.3, 0.72));
  const zIndex = useTransform(offset, (o) => 100 - Math.round(Math.abs(o) * 10));
  const visibility = useTransform(offset, (o) =>
    Math.abs(o) >= end ? "hidden" : "visible",
  );

  return (
    <motion.button
      type="button"
      data-ring-card
      data-out={isOut || undefined}
      tabIndex={isFront ? 0 : -1}
      aria-hidden={isHidden || undefined}
      aria-label={
        isFront ? `Open full size: ${photo.caption}` : `Show ${photo.caption}`
      }
      onClick={(event) => onPress(isFront, Math.round(position.get() + offset.get()), event.detail === 0)}
      className={`absolute top-1/2 left-1/2 aspect-[9/16] overflow-hidden rounded-xl border border-rule bg-paper-2 shadow-pop ${
        isFront ? "cursor-zoom-in" : "cursor-pointer"
      }`}
      style={{ width: "var(--card-w)", transform, opacity, zIndex, visibility }}
    >
      {/* Contain, not cover: these are collages, and cropping cuts panels off. */}
      {near && (
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          draggable={false}
          sizes="(max-width: 640px) 72vw, 350px"
          className="object-contain"
        />
      )}
      {near && veil ? <DotVeil key={veil.deal} go={veil.go} wait={veil.wait} ms={veil.ms} /> : null}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-background"
        style={{ opacity: shade }}
      />
    </motion.button>
  );
}

export function GreeceGalleryCarousel({ photos, groups }: Props) {
  const [active, setActive] = useState<GalleryGroupId | "all">("all");
  /** Unbounded, so the ring can keep turning the same way forever. */
  const [index, setIndex] = useState(0);
  /** How the front photo was opened; null while it is on its card. */
  const [viewer, setViewer] = useState<"press" | "key" | null>(null);
  const [playing, setPlaying] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);

  const position = useMotionValue(0);
  const indexRef = useRef(0);
  const turnRef = useRef<AnimationPlaybackControls | null>(null);
  const dragRef = useRef({ start: 0, width: 300, moved: false });
  const stageRef = useRef<HTMLDivElement>(null);
  // Photos load once the ring is within a screen of view. Plain lazy loading started them at
  // the top of the page on slow connections (the browser widens its distance there), ahead of
  // everything a visitor sees first.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = stageRef.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  const mounted = useMounted();
  const reduceMotion = useReducedMotion();
  const inView = useInView(stageRef, { amount: 0.45 });
  /** The ring has been on the screen: its photos come up out of printing dots then, and again when a place is picked. */
  const met = useInView(stageRef, { amount: 0.3, once: true });
  const [deal, setDeal] = useState(0);
  /** A phone shows the front photo and an edge of the two beside it. */
  const beside = useNarrow() ? 1 : 2;
  const pageVisible = useSyncExternalStore(
    subscribeToVisibility,
    pageIsVisible,
    assumeVisible,
  );

  const visible =
    active === "all" ? photos : photos.filter((photo) => photo.group === active);
  const count = visible.length;
  const front = ((index % count) + count) % count;
  const current = visible[front];
  const place = groups.find((group) => group.id === current.group)?.label;
  const { end } = fadeLimits(count);

  /** Autoplay waits for hydration, so reduced-motion users never see it start. */
  const canAutoplay = mounted && !reduceMotion && count > 1;
  const running =
    canAutoplay &&
    playing &&
    inView &&
    pageVisible &&
    !dragging &&
    !keyboardFocus &&
    !viewer;

  const goTo = useCallback(
    (target: number, transition: ValueAnimationTransition = TURN) => {
      indexRef.current = target;
      setIndex(target);
      turnRef.current?.stop();
      turnRef.current = animate(
        position,
        target,
        reduceMotion ? { duration: 0 } : transition,
      );
    },
    [position, reduceMotion],
  );

  const step = useCallback(
    (delta: number, transition?: ValueAnimationTransition) => goTo(indexRef.current + delta, transition),
    [goTo],
  );
  /** The focus goes back to the photo that is in front now, which may be another one than was opened. */
  const closeLightbox = useCallback(() => {
    // At once: the card can take the focus only when it is there again and the page is no longer held.
    flushSync(() => setViewer(null));
    stageRef.current?.querySelector<HTMLElement>('[data-ring-card][tabindex="0"]')?.focus({ preventScroll: true });
  }, []);

  const selectGroup = (id: GalleryGroupId | "all") => {
    turnRef.current?.stop();
    position.jump(0);
    indexRef.current = 0;
    setIndex(0);
    setActive(id);
    setViewer(null);
    if (id !== active) setDeal((n) => n + 1);
  };

  /** The viewer takes the photo off the front card, and puts it back there. */
  const spot = useCallback((): Spot | null => {
    const stage = stageRef.current;
    const card = stage?.querySelector<HTMLElement>('[data-ring-card][tabindex="0"]');
    const img = card?.querySelector("img");
    if (!stage || !card || !img?.naturalWidth) return null;
    const s = stage.getBoundingClientRect();
    const ratio = img.naturalWidth / img.naturalHeight;
    const width = Math.min(card.offsetWidth, card.offsetHeight * ratio);
    const height = width / ratio;
    return { box: new DOMRect(s.left + (s.width - width) / 2, s.top + (s.height - height) / 2, width, height), src: img.currentSrc || img.src, ratio };
  }, []);

  const pressCard = (isFront: boolean, target: number, keyed: boolean) => {
    if (dragRef.current.moved) return;
    if (isFront) {
      turnRef.current?.complete();
      setViewer(keyed ? "key" : "press");
      return;
    }
    const distance = Math.min(Math.abs(target - position.get()), 3);
    goTo(target, { ...TURN, duration: 0.7 + 0.18 * distance });
  };

  /** Two fingers sideways on a trackpad turn the ring with them (the browser would have gone back a page). */
  const wheelRef = useRef({ base: 0, width: 300, rest: 0, upright: -1000 });
  const onWheel = useEffectEvent((event: WheelEvent) => {
    const wheel = wheelRef.current;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) {
      wheel.upright = event.timeStamp;
      return;
    }
    // A scroll down the page that drifts sideways stays one.
    if (viewer || count < 2 || (!wheel.rest && event.timeStamp - wheel.upright < 200)) return;
    // Kept from the page's own smooth scrolling too, or the drift would still move it.
    event.preventDefault();
    event.stopPropagation();
    if (!wheel.rest) {
      turnRef.current?.stop();
      wheel.base = Math.round(position.get());
      wheel.width = stageRef.current?.querySelector<HTMLElement>("[data-ring-card]")?.offsetWidth || 300;
      setDragging(true);
    }
    const by = (event.deltaX * (event.deltaMode === 1 ? 16 : 1)) / wheel.width;
    position.set(Math.max(wheel.base - 3, Math.min(wheel.base + 3, position.get() + by)));
    window.clearTimeout(wheel.rest);
    wheel.rest = window.setTimeout(() => {
      wheel.rest = 0;
      // A short swipe, or one notch of a wheel, is meant for the next photo.
      const moved = position.get() - wheel.base;
      const target = Math.abs(moved) > 0.15 && Math.abs(moved) < 0.5 ? wheel.base + Math.sign(moved) : Math.round(position.get());
      goTo(target, { type: "spring", stiffness: 140, damping: 26 });
      setDragging(false);
    }, 120);
  });
  useEffect(() => {
    const stage = stageRef.current;
    const wheel = wheelRef.current;
    if (!stage) return;
    // Not React's onWheel: that one may not stop the browser.
    const turn = (event: WheelEvent) => onWheel(event);
    stage.addEventListener("wheel", turn, { passive: false });
    return () => {
      stage.removeEventListener("wheel", turn);
      window.clearTimeout(wheel.rest);
      wheel.rest = 0;
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (viewer || count < 2) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    // A key is pressed again and again: the ring is there at once.
    step(event.key === "ArrowRight" ? 1 : -1, { ...TURN, duration: 0.3 });
    /** If focus was on the front card, keep it there as a new card takes the front. */
    if ((event.target as HTMLElement).hasAttribute("data-ring-card")) {
      window.setTimeout(() => {
        stageRef.current
          ?.querySelector<HTMLElement>('[data-ring-card][tabindex="0"]')
          ?.focus({ preventScroll: true });
      }, 0);
    }
  };

  /** Keyboard focus stops the rotation, as the carousel pattern requires. A mouse click does not. */
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (event.target.matches(":focus-visible")) setKeyboardFocus(true);
  };
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setKeyboardFocus(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <section id="gallery" className="section-pad scroll-mt-24" aria-labelledby="gallery-title">
        <div className="wrap">
          <GreeceSectionHead
            id="gallery-title"
            title="Five weeks, in pictures"
            intro={
              <p>
                {photos.length} sets from the trip. Drag or use the arrows to turn it, and click the front photo to
                open it full size.
              </p>
            }
          />

          {groups.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter photos by place">
              {[{ id: "all" as const, label: "All" }, ...groups].map((group) => {
                const isActive = active === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => selectGroup(group.id)}
                    aria-pressed={isActive}
                    className={`press relative isolate min-h-11 rounded-lg border px-4 text-[15px] font-medium transition-colors duration-150 ${
                      isActive ? "border-ink text-paper" : "border-rule text-graphite hover:border-rule-strong hover:text-ink"
                    }`}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="ring-place"
                        aria-hidden="true"
                        className="absolute -inset-px -z-10 bg-ink"
                        style={{ borderRadius: 8 }}
                        transition={{ type: "spring", stiffness: 360, damping: 38 }}
                      />
                    ) : null}
                    {group.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          className="mt-6"
          role="region"
          aria-roledescription="carousel"
          aria-label="Photos from the trip"
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          <motion.div
            ref={stageRef}
            className="relative touch-pan-y overflow-hidden select-none"
            style={STAGE_STYLE}
            onPanStart={() => {
              turnRef.current?.stop();
              const card =
                stageRef.current?.querySelector<HTMLElement>("[data-ring-card]");
              dragRef.current = {
                start: position.get(),
                width: card?.offsetWidth || 300,
                moved: true,
              };
              setDragging(true);
            }}
            onPan={(_, info) => {
              position.set(
                dragRef.current.start - info.offset.x / dragRef.current.width,
              );
            }}
            onPanEnd={(_, info) => {
              const { start, width } = dragRef.current;
              const velocity = -info.velocity.x / width;
              const base = Math.round(start);
              const target = Math.max(
                base - 3,
                Math.min(base + 3, Math.round(position.get() + velocity * 0.2)),
              );
              goTo(target, { type: "spring", stiffness: 140, damping: 26, velocity });
              setDragging(false);
              window.setTimeout(() => {
                dragRef.current.moved = false;
              }, 0);
            }}
          >
            {/* Perspective sits on the cards' direct parent: 3D does not pass through a fading wrapper. */}
            <motion.div
              key={active}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, ease: GREECE_EASE }}
              className="absolute inset-0"
              style={{ perspective: "calc(var(--card-w) * 5.5)" }}
            >
              {visible.map((photo, slot) => (
                <RingCard
                  key={photo.slug}
                  photo={photo}
                  slot={slot}
                  count={count}
                  position={position}
                  isFront={slot === front}
                  isHidden={Math.abs(wrap(slot - index, count)) >= end}
                  near={near}
                  isOut={viewer !== null && slot === front}
                  veil={
                    // The ring starts at its first photo each time: that one leads, the ones on either side follow.
                    mounted && !reduceMotion && Math.abs(wrap(slot, count)) <= beside
                      ? { deal, go: met, wait: Math.abs(wrap(slot, count)) * (deal ? 60 : 120), ms: deal ? 640 : 950 }
                      : null
                  }
                  onPress={pressCard}
                />
              ))}
            </motion.div>
          </motion.div>

          <div className="mx-auto mt-2 flex max-w-xl flex-col items-center px-6 text-center">
            <p className="pnum text-[14px] text-graphite">
              {place}, <RollNumber value={`${front + 1}`} className="[--roll:0.32s]" /> of {count}
            </p>

            <div
              className="mt-2 grid min-h-[3.25rem] w-full"
              aria-live={running ? "off" : "polite"}
            >
              {/* Both captions share one cell: the new one comes in while the old one goes. */}
              <AnimatePresence initial={false}>
                <motion.p
                  key={current.slug}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, transition: { duration: 0.2, ease: GREECE_EASE } }}
                  transition={{ duration: 0.3, ease: GREECE_EASE }}
                  className="[grid-area:1/1] text-[18px] leading-snug font-medium tracking-[-0.01em] text-ink"
                >
                  {current.caption}
                </motion.p>
              </AnimatePresence>
            </div>

            {count > 1 && (
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous photo"
                  className={CONTROL_CLASS}
                >
                  <ChevronIcon dir="left" />
                </button>

                {canAutoplay && (
                  <div className="flex items-center gap-2.5 px-1">
                    {/* The bar is the autoplay timer: the ring turns when it fills. */}
                    <span className="relative block h-[3px] w-24 overflow-hidden rounded-full bg-rule">
                      <span
                        key={`${active}-${index}`}
                        className="absolute inset-0 origin-left rounded-full"
                        style={{
                          backgroundColor: "var(--ink)",
                          animationName: "greece-carousel-progress",
                          animationDuration: `${DWELL_MS}ms`,
                          animationTimingFunction: "linear",
                          animationFillMode: "forwards",
                          animationPlayState: running ? "running" : "paused",
                        }}
                        onAnimationEnd={() => step(1)}
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => setPlaying((value) => !value)}
                      aria-label={playing ? "Pause slideshow" : "Play slideshow"}
                      className="press flex h-11 w-11 items-center justify-center rounded-lg text-graphite transition-colors duration-150 hover:bg-paper-2 hover:text-ink"
                    >
                      <PlayPause playing={playing} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next photo"
                  className={CONTROL_CLASS}
                >
                  <ChevronIcon dir="right" />
                </button>
              </div>
            )}
          </div>
        </div>

        {viewer ? (
          <GreeceLightbox
            photos={visible}
            index={front}
            keyed={viewer === "key"}
            spot={spot}
            onStep={(delta) => step(delta, { duration: 0 })}
            onClose={closeLightbox}
          />
        ) : null}
      </section>
    </MotionConfig>
  );
}

"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { holdPage, keepTab, lockScroll } from "@/components/shell/layer";
import type { ResolvedPhoto } from "@/lib/greece-2026";
import { useMounted } from "@/lib/use-mounted";

export function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

type Props = {
  photos: readonly ResolvedPhoto[];
  /** Which photo is open, or null while the lightbox is closed. */
  index: number | null;
  onClose: () => void;
  onStep: (delta: number) => void;
};

/**
 * Full-size view of one photo. It renders into document.body because the
 * carousel sits inside transformed and perspective containers, and any of
 * those would otherwise become the containing block for its fixed layout.
 */
export function GreeceLightbox({ photos, index, onClose, onStep }: Props) {
  const mounted = useMounted();
  const open = index !== null;
  const layerRef = useRef<HTMLDivElement>(null);
  /** Where a finger went down: a flick to the side goes to the next photo. */
  const down = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onStep(1);
      if (event.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    const unlock = lockScroll();
    const letGo = layerRef.current && holdPage(layerRef.current);
    return () => {
      window.removeEventListener("keydown", onKey);
      letGo?.();
      unlock();
    };
  }, [open, onClose, onStep]);

  // The focus goes in with the photo; the carousel takes it back when it closes.
  useEffect(() => {
    if (open) layerRef.current?.focus({ preventScroll: true });
  }, [open]);

  if (!mounted) return null;
  const current = index === null ? null : photos[index];

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {current && (
          <motion.div
            ref={layerRef}
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[160] flex flex-col items-center justify-center bg-black/94 p-4 outline-none sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={current.caption}
            onClick={onClose}
            onKeyDown={(event) => keepTab(event, layerRef.current)}
            onTouchStart={(event) => {
              const one = event.touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.01;
              down.current = one ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
            }}
            onTouchEnd={(event) => {
              const from = down.current;
              down.current = null;
              if (!from || photos.length < 2) return;
              const dx = event.changedTouches[0].clientX - from.x;
              const dy = event.changedTouches[0].clientY - from.y;
              if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) onStep(dx < 0 ? 1 : -1);
            }}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white"
            >
              <CloseIcon />
            </button>

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onStep(-1);
                  }}
                  aria-label="Previous photo"
                  className="absolute left-2 flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white sm:left-6"
                >
                  <ChevronIcon dir="left" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onStep(1);
                  }}
                  aria-label="Next photo"
                  className="absolute right-2 flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white sm:right-6"
                >
                  <ChevronIcon dir="right" />
                </button>
              </>
            )}

            <motion.div
              key={current.slug}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              className="relative flex max-h-[82vh] w-full max-w-4xl items-center justify-center"
              onClick={(event) => event.stopPropagation()}
            >
              <Image
                src={current.src}
                alt={current.alt}
                width={1200}
                height={1800}
                sizes="(max-width: 1024px) 92vw, 900px"
                className="h-auto max-h-[82vh] w-auto rounded-xl object-contain"
                loading="eager"
              />
            </motion.div>

            <div className="mt-4 max-w-xl text-center">
              <p className="text-[15px] font-medium text-white">
                {current.caption}
              </p>
              <p className="pnum mt-1 text-[13px] text-white/70">
                {(index ?? 0) + 1} of {photos.length}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

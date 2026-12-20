"use client";

import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import { useRef, useState, ViewTransition } from "react";
import { CountUp } from "@/components/motion/count-up";
import { ExhibitPreview } from "@/components/scenes/exhibit-preview";

export type FindingRow = {
  id: string;
  title: string;
  summary: string;
  href: string;
  /** "n ≈ " or "n = " */
  nPrefix: string;
  nValue: number;
  nUnit: string;
  /** A plain note on how strong the evidence is ("Interval includes zero"). */
  note?: string;
  links: readonly { label: string; href: string }[];
};

/**
 * The findings list. On pointer devices, hovering a row dims the others and
 * a small live figure follows the cursor; on phones the same figure sits in
 * the row. Each title morphs into its page's heading on navigation.
 */
export function FindingsList({ rows }: { rows: readonly FindingRow[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.7 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.7 });

  const onMove = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    x.set(event.clientX + 28);
    y.set(event.clientY - 90);
  };

  const hovered = rows.find((r) => r.id === hover);

  return (
    <div className="relative" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <ol ref={listRef} className="findings" data-hovering={hover ? "" : undefined}>
        {rows.map((row) => (
          <li
            key={row.id}
            className="finding-row"
            data-active={hover === row.id ? "" : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setHover(row.id);
            }}
          >
            <div className="min-w-0">
              <h3 className="finding-title">
                <Link href={row.href} transitionTypes={["nav-forward"]} className="finding-link">
                  <ViewTransition name={`finding-${row.id}`} share="morph">
                    <span>{row.title}</span>
                  </ViewTransition>
                </Link>
              </h3>
              <p className="finding-summary">{row.summary}</p>
              <ul className="finding-links">
                {row.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} target={link.href.endsWith(".pdf") ? "_blank" : undefined} rel="noopener noreferrer">
                      {link.label}
                      {link.href.endsWith(".pdf") ? <span className="sr-only"> (PDF, opens in a new tab)</span> : null}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="finding-n">
              <p className="finding-n-val">
                <span className="text-graphite">{row.nPrefix}</span>
                <CountUp value={row.nValue} />
              </p>
              <p className="finding-n-unit">{row.nUnit}</p>
              {row.note ? (
                <p className="finding-note">
                  <span aria-hidden className="finding-note-glyph" />
                  {row.note}
                </p>
              ) : null}
              <div className="finding-inline-fig" aria-hidden>
                <ExhibitPreview id={row.id} />
              </div>
            </div>
          </li>
        ))}
      </ol>

      <motion.div className="finding-float" style={{ x: sx, y: sy }} aria-hidden>
        <AnimatePresence mode="wait">
          {hovered ? (
            <motion.div
              key={hovered.id}
              initial={{ opacity: 0, scale: 0.94, rotate: -2 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="finding-float-card"
            >
              <ExhibitPreview id={hovered.id} />
              <span className="finding-float-cta">Click to open</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

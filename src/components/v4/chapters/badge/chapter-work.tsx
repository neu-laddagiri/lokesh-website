"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { useCoop, warmFilm } from "@/components/coop/coop-provider";
import { useDarkTheme, useDeskFonts, useReducedMotion, useWebGL } from "../../desk/kit/hooks";
import { guarded } from "../../desk/kit/scene-guard";
import { Chevron } from "@/components/v4/shell/chevron";
import { glideInPlace } from "@/components/v4/shell/scroll-place";
import { useMountAhead } from "@/components/v5/kit/mount-ahead";
import { COMPANIES, COOP_LINE, DAYS_TO_OFFER, FIRST_ROLE_YEAR, FIRST_YEAR, ROLES, TOTAL, WATCH } from "./badge-data";
import { RoleDetail, useNarrow } from "./role-detail";
import { sectionLabel } from "../order";
import "./badge.css";

const WorkScene = guarded(dynamic(() => import("./work-scene"), { ssr: false }));

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const NEWEST = ROLES[ROLES.length - 1].id;

/**
 * The home page's work history: every role along a steel rule, the newest the Verisk co-op. The co-op search is a
 * line here and the video (the hero's play button).
 */
export function ChapterWork() {
  const { playIntro } = useCoop();
  const section = useRef<HTMLElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const webgl = useWebGL(WorkScene);
  const reduced = useReducedMotion();
  const dark = useDarkTheme();
  const fonts = useDeskFonts(section);
  // The scene sets up in a pause before it is reached (a screen away at the latest), and lets go when far away.
  const near = useMountAhead(section, { near: 1 });
  const narrow = useNarrow();
  const roles = narrow ? [...ROLES].reverse() : ROLES;
  const [picked, setPicked] = useState<string>(NEWEST);
  const [hovered, setHovered] = useState<string | null>(null);
  const [landed, setLanded] = useState(false);
  // Pointing shows a role beside the desk; in the narrow list it would open under the pointer and push the rest down.
  const shown = (narrow ? null : hovered) ?? picked;
  const sceneOn = Boolean(webgl && fonts && near);
  const list = useRef<HTMLOListElement>(null);
  // On a phone a role opens under its name: the one tapped stays where it is while the open one above it closes.
  const pick = (id: string) => {
    if (id === picked) return;
    const row = list.current?.children[roles.findIndex((r) => r.id === id)];
    if (!narrow || !list.current || !row) {
      setPicked(id);
      return;
    }
    glideInPlace(() => setPicked(id), { list: list.current, fold: ".bdg-detail-wrap--inline", keep: row });
  };

  return (
    <section
      ref={section}
      className="bdg bdg--work"
      id="work"
      data-section={sectionLabel("badge")}
      data-motion={reduced ? "reduced" : "scroll"}
      data-gl={webgl === false ? "off" : "on"}
      aria-labelledby="bdg-work-title"
    >
      <div className="bdg-gl-track" aria-hidden="true">
        <div className="bdg-gl-wrap">
          {sceneOn && fonts && (
            <WorkScene
              section={section}
              work={work}
              fonts={fonts}
              dark={dark}
              reduced={reduced}
              activeRole={shown}
              onHoverRole={setHovered}
              onPickRole={pick}
              landed={landed}
              onLand={() => setLanded(true)}
            />
          )}
        </div>
      </div>

      <div className="bdg-after">
        <div ref={work} className="bdg-work">
          <div className="bdg-work__copy">
            <h2 id="bdg-work-title" className="bdg-h">
              {NUMBER_WORDS[ROLES.length] ?? ROLES.length} roles since {FIRST_ROLE_YEAR}, the newest at {COOP_LINE.company}
            </h2>
            <p className="bdg-lede">
              The {COOP_LINE.company} co-op came out of a fall {FIRST_YEAR} search: {TOTAL} applications to {COMPANIES}{" "}
              companies, one yes, {DAYS_TO_OFFER} days from application to offer.
            </p>
            <button
              type="button"
              className="bdg-watch"
              data-coop-watch-slot
              onPointerEnter={warmFilm}
              onFocus={warmFilm}
              onClick={(e) => playIntro(e.currentTarget)}
            >
              <span className="bdg-watch__glyph" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 12 12">
                  <path d="M3.2 1.6v8.8L10.4 6z" fill="currentColor" />
                </svg>
              </span>
              <span>Watch how I landed it</span>
              <span className="bdg-watch__time bdg-watch__time--wide" aria-hidden="true">
                ({WATCH.wide})
              </span>
              <span className="bdg-watch__time bdg-watch__time--narrow" aria-hidden="true">
                ({WATCH.narrow})
              </span>
            </button>
            <p className="bdg-note">
              {narrow
                ? "Down the rule by start date, newest first. The spacing is even, not to time scale. Tap a role for what I did there."
                : "Laid along the rule by start date, oldest first. The spacing is even, not to time scale. Hover or focus a role for what I did there."}
            </p>
            <div className="bdg-detail-wrap bdg-detail-wrap--side">
              {/* All of them in one place: the panel stays as tall as the longest, so a role passing under the pointer moves nothing. */}
              {ROLES.map((r) => (
                <RoleDetail key={r.id} role={r} off={r.id !== shown} />
              ))}
            </div>
          </div>
          <div className="bdg-work__desk">
            <span className="bdg-slot bdg-slot--rule" data-bdg-slot="rule" data-glides />
            <ol ref={list} className="bdg-roles">
              {roles.map((r) => (
                <li key={r.id} className="bdg-role" data-on={shown === r.id || undefined} data-coop={r.isCoop || undefined}>
                  <span className="bdg-slot bdg-slot--card" data-bdg-slot={`card-${r.id}`} />
                  <button
                    type="button"
                    className="bdg-role__btn"
                    aria-expanded={shown === r.id}
                    onClick={() => pick(r.id)}
                    onFocus={() => pick(r.id)}
                    onMouseEnter={() => setHovered(r.id)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <span className="bdg-role__start">{r.start}</span>
                    <span className="bdg-role__name">{r.role}</span>
                    <span className="bdg-role__org">{r.org}</span>
                    <Chevron />
                  </button>
                  {/* On a phone they are all here, so one can close while the next one opens (badge.css shows the one that is on). */}
                  {narrow || shown === r.id ? (
                    <div className="bdg-detail-wrap bdg-detail-wrap--inline row-in">
                      <RoleDetail role={r} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
          <span className="bdg-probe" data-bdg-probe aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import { useReducedMotion, useWebGL } from "@/components/v4/desk/kit/hooks";
import { guarded } from "@/components/v4/desk/kit/scene-guard";
import { Chevron } from "@/components/v4/shell/chevron";
import { glideInPlace } from "@/components/v4/shell/scroll-place";
import { Swap } from "@/components/v4/shell/swap";
import { PINS, PLACE_IDS } from "@/components/v5/scenes/places/places-data";
import { useSceneWake } from "@/components/v5/story/stage-still";
import type { greecePlaces } from "@/lib/greece-2026";

const Scene = guarded(dynamic(() => import("@/components/v5/scenes/places/places-scene"), { ssr: false }));

/** The table with the four reliefs, and the list that says where to look. One row is always open, with its photo. */
export function PlacesTable({ places }: { places: typeof greecePlaces }) {
  // The place looked at, from 1. It stays picked while the camera stands back to show the whole table.
  const [pick, setPick] = useState(1);
  const [all, setAll] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wake = useSceneWake(stage);
  const webgl = useWebGL(Scene);
  const still = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  // Without WebGL there is no table to look at: every row is open.
  const flat = webgl === false;
  const live = drawn && !flat;
  const onReady = useCallback(() => setDrawn(true), []);

  const go = (n: number) => {
    const row = list.current?.children[n - 1];
    const box = frame.current?.getBoundingClientRect();
    if (flat || !row || !box) return;
    // With the list under the table, the tapped row stays under the finger as the open one above it closes. The table
    // must not move for it either, so the page only takes back what has gone by since the table stuck to the top.
    const above = row.getBoundingClientRect().left < box.right;
    const gone = parseFloat(getComputedStyle(frame.current!).top) - frame.current!.parentElement!.getBoundingClientRect().top;
    glideInPlace(
      () => {
        setPick(n);
        setAll(false);
      },
      {
        list: list.current!,
        fold: ".pl-panel",
        keep: above ? row : undefined,
        most: Math.max(0, gone),
        then: () => row.scrollIntoView({ block: "nearest", behavior: still ? "instant" : "smooth" }),
      },
    );
  };

  return (
    <div className="pl" data-flat={flat || undefined}>
      <div ref={frame} className="pl-stage">
        <div ref={stage} className="mdl-stage" data-live={live || undefined}>
          {wake && !flat ? <Scene stage={stage} pick={pick} all={all} onReady={onReady} /> : null}
          {/* For the pointer only: the list does the same from the keyboard. */}
          <div className="pl-pins" aria-hidden="true">
            {PINS.map((pin) => {
              const n = PLACE_IDS.findIndex((id) => id === pin.id) + 1 || PLACE_IDS.length;
              return (
                <button key={pin.id} type="button" tabIndex={-1} className="pl-pin" data-pin={pin.id} data-picked={PLACE_IDS[pick - 1] === pin.id || undefined} onClick={() => go(n)}>
                  <span>{pin.name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <button type="button" className="pl-all" onClick={() => setAll(!all)}>
          <Swap fit on={all} a="See all four maps" b={`Back to ${places[pick - 1].name.replace(/^The /, "the ")}`} />
        </button>
      </div>

      <ul ref={list} className="pl-list">
        {places.map((place, i) => {
          const open = !flat && pick === i + 1;
          return (
            <li key={place.id} className="pl-item" data-open={open || undefined}>
              <h3 className="pl-name">
                <button type="button" aria-expanded={flat || open} aria-disabled={flat || (open && !all) || undefined} aria-controls={`place-${place.id}`} onClick={() => go(i + 1)}>
                  <span>{place.name}</span> <span className="pl-region">{place.region}</span>
                  <Chevron />
                </button>
              </h3>
              <div id={`place-${place.id}`} className="pl-panel">
                <p>{place.note}</p>
                <figure className="pl-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small static crops, already at their size */}
                  <img src={`/v5/greece/places/${place.id}.webp`} width={480} height={360} alt={place.photo} loading={drawn ? "eager" : "lazy"} decoding="async" />
                </figure>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

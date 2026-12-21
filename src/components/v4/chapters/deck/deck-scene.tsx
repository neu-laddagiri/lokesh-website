"use client";

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { DeskCanvas, DeskLights, useTopDownCamera, type PointerState } from "../../desk/kit/stage";
import type { DeskFonts } from "../../desk/paint";
import { DECK, matches, type FilterId } from "./deck-data";
import { CARD, type DeckGeometry } from "./deck-layout";
import { DeckMotion, type Card } from "./deck-motion";
import { useDeckObjects, type SheenState } from "./deck-objects";

export type DeckGate = { deckSeen: boolean; revealed: number };
export type DeckSceneApi = {
  /** Something on the page changed (scroll gate): run a frame. */
  poke(): void;
  /** Lift a card for the keyboard or the list (-1 for none). */
  focus(i: number): void;
  dealAgain(): void;
};

export type DeckSceneProps = {
  /** The section: pointer events come from here. */
  section: RefObject<HTMLElement | null>;
  /** The element the canvas fills (it is not at the viewport's origin). */
  wrap: RefObject<HTMLDivElement | null>;
  readGeometry(): DeckGeometry | null;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  filter: FilterId;
  /** The deck was dealt before this canvas mounted: place the cards, no deal. */
  restore: boolean;
  gate: RefObject<DeckGate>;
  apiRef: MutableRefObject<DeckSceneApi | null>;
  /** A card is hovered (-1: none), with its top and bottom edge on the canvas, px. */
  onHover(i: number, x: number, y: number, yb: number): void;
  onOpen(i: number, newTab: boolean): void;
  onDeckCount(n: number): void;
  onDealStart(): void;
};

const N = DECK.length;
/** Toward the sun (kit: upper left), on the table plane. */
const LIGHT_X = -0.64;
const LIGHT_Z = -0.77;

function setCursor(el: HTMLElement | null, cursor: string) {
  if (el) el.style.cursor = cursor;
}

/** Pointer over the canvas in NDC, for the kit's sun lean and night lamp. */
function useWrapPointer(section: RefObject<HTMLElement | null>, wrap: RefObject<HTMLDivElement | null>) {
  const pointer = useRef<PointerState>({ x: 0, y: 0, active: false });
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const w = wrap.current;
      if (!w || e.pointerType !== "mouse") return;
      const r = w.getBoundingClientRect();
      // The lamp follows the pointer but stays over the desk, so the cards never go dark.
      pointer.current.x = Math.max(-0.8, Math.min(0.8, ((e.clientX - r.left) / r.width) * 2 - 1));
      pointer.current.y = Math.max(-0.8, Math.min(0.8, -((e.clientY - r.top) / r.height) * 2 + 1));
      pointer.current.active = true;
      invalidate();
    };
    const leave = () => {
      pointer.current.active = false;
      invalidate();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [section, wrap, invalidate]);
  return pointer;
}

function sheenOf(c: Card, hovered: boolean): SheenState {
  // The band lies across the light; tilting the card toward the sun slides it over the coating.
  const cy = Math.cos(c.yaw);
  const sy = Math.sin(c.yaw);
  const bandX = LIGHT_X * cy - LIGHT_Z * sy;
  const bandZ = LIGHT_X * sy + LIGHT_Z * cy;
  const offset = (-c.tiltZ * LIGHT_X + c.tiltX * LIGHT_Z) * 7 + 0.18;
  return {
    bandX,
    bandZ,
    offset,
    amount: c.sheen,
    hotX: c.aimX,
    hotZ: c.aimZ,
    hot: hovered ? c.sheen : 0,
  };
}

function World(props: DeckSceneProps) {
  const { section, wrap, readGeometry, fonts, dark, reduced, filter, gate, apiRef } = props;
  const { onHover, onOpen, onDeckCount, onDealStart } = props;
  const prints = useMemo(() => DECK.map((d) => d.print), []);
  const kit = useDeckObjects(fonts, prints);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const setEvents = useThree((s) => s.setEvents);
  const pointer = useWrapPointer(section, wrap);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const engine = useRef<DeckMotion | null>(null);
  const geo = useRef<DeckGeometry | null>(null);
  const seen = useRef({ count: -1, started: false, tipX: NaN, tipY: NaN, tipI: -1 });
  // Whether the deck was dealt before this canvas mounted, fixed at mount.
  const [restore] = useState(props.restore);

  const scale = useMemo(() => readGeometry()?.scale ?? 19, [readGeometry, width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  useTopDownCamera(scale);

  // DeskCanvas maps clientX / width with no offset, which only holds for a
  // canvas at the viewport's top left. This one sits further down the page.
  useEffect(() => {
    setEvents({
      compute: (event, state) => {
        const el = wrap.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        state.pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
      },
    });
  }, [setEvents, wrap]);

  // The arrangement follows the page.
  useEffect(() => {
    const g = readGeometry();
    if (!g) return;
    geo.current = g;
    if (!engine.current) engine.current = new DeckMotion(N);
    engine.current.setSpec(g);
    invalidate();
  }, [readGeometry, width, height, invalidate]);

  // The filter: first placement, then every change.
  const primed = useRef(false);
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.reduced = reduced;
    const m = DECK.map((d) => matches(filter, d.entry));
    if (!primed.current) {
      primed.current = true;
      if (restore || reduced) e.placeAll(m);
      else e.prime(m);
    } else if (e.started || reduced) e.setFilter(m);
    else e.prime(m);
    invalidate();
  }, [filter, reduced, restore, invalidate]);

  useEffect(() => {
    kit.setSheenGain(dark ? 0.5 : 1);
    invalidate();
  }, [kit, dark, invalidate]);

  useEffect(() => {
    apiRef.current = {
      poke: () => invalidate(),
      focus: (i) => {
        engine.current?.focus(i);
        invalidate();
      },
      dealAgain: () => {
        engine.current?.dealAgain();
        invalidate();
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, invalidate]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __deck?: DeckMotion | null }).__deck = engine.current;
  });

  const proj = useMemo(() => new THREE.Vector3(), []);

  const toWorld = (g: DeckGeometry) => [(g.ox - g.width / 2) / g.scale, (g.oy - g.height / 2) / g.scale] as const;

  useFrame((_, delta) => {
    const e = engine.current;
    const g = geo.current;
    if (!e || !g) return;
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __deckFrames?: number };
      w.__deckFrames = (w.__deckFrames ?? 0) + 1;
    }
    const gt = gate.current;
    if (gt) {
      e.deckSeen = gt.deckSeen;
      e.revealed = gt.revealed;
      if (!e.started && gt.deckSeen) e.deal();
    }
    const moving = e.tick(Math.min(delta, 1 / 30));
    if (e.started && !seen.current.started) {
      seen.current.started = true;
      onDealStart();
    }

    const [offX, offZ] = toWorld(g);
    for (const c of e.cards) {
      const grp = groups.current[c.i];
      if (!grp) continue;
      grp.position.set(c.x + offX, c.y + c.liftNow, c.z + offZ);
      grp.rotation.set(c.tiltX, c.yaw, c.tiltZ, "XZY");
      kit.setSheen(c.i, sheenOf(c, e.hovered === c.i));
    }

    if (e.stack.length !== seen.current.count) {
      seen.current.count = e.stack.length;
      onDeckCount(e.stack.length);
    }

    // The note follows the hovered card; a card that leaves the spread drops the hover.
    const h = e.hovered;
    if (h >= 0 && !e.hoverable(h)) {
      e.hover(-1);
      seen.current.tipI = -1;
      onHover(-1, 0, 0, 0);
      setCursor(section.current, "");
    } else if (h >= 0) {
      const c = e.cards[h];
      const lift = c.y + c.liftNow + CARD.t;
      proj.set(c.x + offX, lift, c.z + offZ - CARD.d / 2).project(camera);
      const x = ((proj.x + 1) / 2) * g.width;
      const y = ((1 - proj.y) / 2) * g.height;
      proj.set(c.x + offX, lift, c.z + offZ + CARD.d / 2).project(camera);
      const yb = ((1 - proj.y) / 2) * g.height;
      const s = seen.current;
      if (s.tipI !== h || Math.abs(s.tipX - x) > 0.5 || Math.abs(s.tipY - y) > 0.5) {
        s.tipI = h;
        s.tipX = x;
        s.tipY = y;
        onHover(h, x, y, yb);
      }
    }
    if (moving) invalidate();
  });

  const aimAt = (i: number, p: THREE.Vector3) => {
    const e = engine.current;
    const g = geo.current;
    if (!e || !g) return;
    const [offX, offZ] = toWorld(g);
    const c = e.cards[i];
    e.aim(i, (p.x - offX - c.x) / (CARD.w / 2), (p.z - offZ - c.z) / (CARD.d / 2));
  };

  const leave = (i: number) => {
    const e = engine.current;
    if (!e || e.hovered !== i) return;
    e.hover(-1);
    seen.current.tipI = -1;
    onHover(-1, 0, 0, 0);
    setCursor(section.current, "");
    invalidate();
  };

  return (
    <>
      <DeskLights
        dark={dark}
        pointer={pointer}
        areaW={width / scale}
        areaH={height / scale}
        lampRest={() => {
          const g = geo.current;
          if (!g) return [0, 0] as const;
          const [offX, offZ] = toWorld(g);
          return [g.spread.x + g.spread.w / 2 + offX, g.spread.y + g.spread.h / 2 + offZ] as const;
        }}
      />
      {DECK.map((d, i) => (
        <group
          key={d.entry.id}
          ref={(el) => {
            groups.current[i] = el;
          }}
          onPointerOver={(ev: ThreeEvent<PointerEvent>) => {
            ev.stopPropagation();
            const e = engine.current;
            if (!e || !e.hoverable(i)) return;
            e.hover(i);
            aimAt(i, ev.point);
            setCursor(section.current, "pointer");
            invalidate();
          }}
          onPointerMove={(ev: ThreeEvent<PointerEvent>) => {
            ev.stopPropagation();
            const e = engine.current;
            if (!e) return;
            if (e.hovered !== i) {
              if (!e.hoverable(i)) return;
              e.hover(i);
              setCursor(section.current, "pointer");
            }
            aimAt(i, ev.point);
            invalidate();
          }}
          onPointerOut={() => leave(i)}
          onClick={(ev: ThreeEvent<MouseEvent>) => {
            ev.stopPropagation();
            const e = engine.current;
            if (!e || ev.delta > 8) return;
            const c = e.cards[i];
            if (c.place === "spread") {
              const n = ev.nativeEvent;
              onOpen(i, n.metaKey || n.ctrlKey || n.shiftKey);
            } else if (!e.started || e.queue.length) {
              // A click on a waiting deck deals it now.
              e.ungate();
              invalidate();
            }
          }}
        >
          <primitive object={kit.bodies[i]} />
          <primitive object={kit.sheens[i]} />
        </group>
      ))}
    </>
  );
}

export default function DeckScene(props: DeckSceneProps) {
  return (
    <DeskCanvas stage={props.section}>
      <World {...props} />
    </DeskCanvas>
  );
}

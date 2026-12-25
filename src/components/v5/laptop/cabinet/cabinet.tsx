"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import type { PointerState } from "@/components/v4/desk/kit/stage";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { useDarkTheme, useNarrow, useReducedMotion } from "@/components/v4/desk/kit/hooks";
import { useStepped } from "@/components/v4/desk/kit/stepped";
import { setCursor } from "@/components/v5/kit/cursor";
import { onTap } from "@/components/v5/kit/on-tap";
import { uploadInTurns } from "@/components/v5/kit/warm-up";
import { ROWS } from "../laptop-data";
import type { LaptopStore } from "../laptop-store";
import { FILE_DRAWERS, PLACE_OF } from "./cabinet-data";
import { createCabinet, type CabinetView, type FileCabinet, type ScreenFrame } from "./cabinet-model";
import { paintDrawerLabel, paintFileCard } from "./cabinet-paint";

const CABINET_GLB = "/v5/models/project-cabinet.glb";

/** Frees what a build holds a tick after its component goes: React's development remount would free it in between. */
const leaving = new WeakMap<object, number>();

function useKept(cabinet: FileCabinet) {
  useEffect(() => {
    window.clearTimeout(leaving.get(cabinet));
    return () => {
      leaving.set(
        cabinet,
        window.setTimeout(() => cabinet.dispose(), 0),
      );
    };
  }, [cabinet]);
}

function stand(cabinet: FileCabinet, at: THREE.Vector3, turn: number) {
  cabinet.root.position.copy(at);
  cabinet.root.rotation.y = turn;
  cabinet.root.userData.home = at.x;
}

/** The printed cards come after the cabinet: it stands on the desk while they are painted, a card at a time. */
function FileCards({ cabinet, fonts }: { cabinet: FileCabinet; fonts: DeskFonts }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const px = useNarrow() ? 54 : 80;
  const canvases = useStepped(`file-cards:${px}:${fonts.display}|${fonts.mono}`, async (step) => {
    const out: HTMLCanvasElement[] = [];
    for (const [row, r] of ROWS.entries()) out.push(await step(() => paintFileCard(fonts, r, row, FILE_DRAWERS[PLACE_OF[row].drawer], px)));
    return out;
  });
  useEffect(() => {
    let live = true;
    cabinet.setCards(canvases);
    void uploadInTurns(gl, cabinet.root, () => live).then(() => invalidate());
    return () => {
      live = false;
    };
  }, [cabinet, canvases, gl, invalidate]);
  return null;
}

/**
 * The filing cabinet beside the laptop. As the opener scrolls, every project's card leaves its row on the screen and
 * files itself in the drawer of its kind; after that the drawers open under the pointer, a tap or the page's buttons,
 * and a card in an open drawer opens its project. `view` tells the scene where the camera should be.
 */
export function Cabinet({
  stage,
  fonts,
  store,
  screen,
  pointer,
  view,
  apart,
  room,
  at,
  turn,
  onOpen,
  onAim,
}: {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  /** Where the laptop's screen is right now, in the world. */
  screen: () => ScreenFrame;
  pointer: RefObject<PointerState>;
  view: CabinetView;
  /** 0 to 1: how far the laptop has come apart. */
  apart: () => number;
  /** How far it slides aside for that (cm). */
  room: number;
  at: THREE.Vector3;
  turn: number;
  onOpen: (row: number, from: "card") => void;
  /** A project is being pointed at: its page can be fetched. */
  onAim: (row: number) => void;
}) {
  const reduced = useReducedMotion();
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const model = useGLTF(CABINET_GLB, false, true).scene;
  const labels = useStepped(`file-labels:${fonts.display}|${fonts.mono}`, async (step) => {
    const out: HTMLCanvasElement[] = [];
    for (const [i, d] of FILE_DRAWERS.entries()) out.push(await step(() => paintDrawerLabel(fonts, d, i)));
    return out;
  });
  const cabinet = useMemo(() => createCabinet(model, gl, labels), [model, gl, labels]);
  useKept(cabinet);
  useEffect(() => {
    stand(cabinet, at, turn);
    invalidate();
  }, [cabinet, at, turn, invalidate]);
  const dark = useDarkTheme();
  useEffect(() => {
    cabinet.setNight(dark);
    invalidate();
  }, [cabinet, dark, invalidate]);

  const aim = useMemo(() => ({ ray: new THREE.Raycaster(), ndc: new THREE.Vector2() }), []);
  const aimed = useRef(-1);

  // A tap on the cabinet comes before the laptop's: a card opens its project, a drawer opens or shuts, and with one
  // open a tap anywhere else goes back to the laptop.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    return onTap(
      el,
      (e) => {
        const { camera, gl: renderer } = get();
        const r = renderer.domElement.getBoundingClientRect();
        aim.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        aim.ray.setFromCamera(aim.ndc, camera);
        const { drawer: open, apart: opened, dive } = store.read();
        if (dive >= 0) return;
        const hit = opened ? null : cabinet.pick(aim.ray.ray);
        if (!hit && open < 0) return;
        e.stopPropagation();
        if (hit && hit.row >= 0) {
          store.setCard(hit.row);
          onOpen(hit.row, "card");
        } else if (hit && hit.drawer >= 0) store.setDrawer(hit.drawer === open ? -1 : hit.drawer);
        else if (!hit) store.setDrawer(-1);
      },
      true,
    );
  }, [stage, get, aim, cabinet, store, onOpen]);

  useFrame((_, dt) => {
    const p = pointer.current;
    const s = store.read();
    // Once the camera dives into a project the pointer changes nothing any more.
    const active = p.active && s.dive < 0;
    if (active) {
      aim.ndc.set(p.x, p.y);
      aim.ray.setFromCamera(aim.ndc, get().camera);
    }
    const { moving, hover } = cabinet.tick(
      { filed: s.out, open: s.drawer, peek: s.peek, card: s.card, skill: s.skill, ray: active ? aim.ray.ray : null, screen: screen(), apart: apart(), room, dive: s.dive >= 0 && s.diveFrom === "card", reduced },
      view,
      dt,
    );
    if (hover) setCursor(stage.current, hover.drawer >= 0 ? "pointer" : "");
    const row = hover?.row ?? -1;
    if (row !== aimed.current) {
      aimed.current = row;
      if (row >= 0) onAim(row);
    }
    if (moving) invalidate();
  });

  return (
    <>
      <primitive object={cabinet.root} />
      <Suspense fallback={null}>
        <FileCards cabinet={cabinet} fonts={fonts} />
      </Suspense>
    </>
  );
}

useGLTF.preload(CABINET_GLB, false, true);

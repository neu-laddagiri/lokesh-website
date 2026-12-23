"use client";

/**
 * Every object on the "Off the field" desks is built here, and only here:
 * geometry, materials, printed textures, and the Blender models. Scenes ask
 * for a panel's assets and place them; they never construct a mesh.
 *
 * To swap in a Blender model later, add its URL to FIELD_MODELS and render
 * <Model url=... /> where the procedural part is used today. Parts that are
 * procedural for now: the cards, the notebook, the clipboard and its clip,
 * the folded map, and the pencil. Units are centimetres; y is up.
 */

import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { rectSlab } from "../../desk/kit/geometry";
import { useNarrow } from "../../desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { useStepped } from "../../desk/kit/stepped";
import {
  DESK_COLORS,
  matte,
  metal,
  paper,
  plastic,
  printTexture,
  withFibres,
  withGrain,
} from "../../desk/kit/materials";
import { SHEET, type Pt } from "./field-geo";
import * as P from "./field-paint";

/** Models made in Blender (tools/blender, exported to public/v4/models). */
export const FIELD_MODELS = {
  whistle: "/v4/models/whistle.glb",
  ball: "/v4/models/ball.glb",
} as const;

/** Real sizes, in centimetres. */
export const SIZES = {
  card: { w: 8, d: 11, t: 0.07 },
  notebook: { w: 9, d: 13, t: 0.85 },
  whistle: { w: 8.1, d: 3.5 },
  ballRadius: 3.35,
  clipboard: { w: 23, d: 32, t: 0.3 },
  sheet: { w: 21.6, d: 27.9 },
  map: { w: SHEET.w, d: SHEET.h },
  pencil: { length: 17.6, radius: 0.36 },
} as const;

/** A Blender-made object, every mesh casting and catching shadows. */
export function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url, false);
  const copy = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);
  return <primitive object={copy} />;
}

// No module-level preload: the trip desk opening /greece-2026 imports this file too and never
// draws the whistle or the ball. The kit and court desks fetch them as they mount, near the viewport.

function disposeAssets(assets: { g: object; m: object }) {
  const seen = new Set<unknown>();
  const visit = (v: unknown) => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    if (v instanceof THREE.BufferGeometry || v instanceof THREE.Texture) {
      v.dispose();
    } else if (v instanceof THREE.Material) {
      for (const value of Object.values(v)) if (value instanceof THREE.Texture) value.dispose();
      v.dispose();
    } else if (!(v instanceof THREE.Object3D)) {
      for (const value of Object.values(v)) visit(value);
    }
  };
  visit(assets.g);
  visit(assets.m);
  if (process.env.NODE_ENV !== "production") {
    const w = window as unknown as { __fieldDisposed?: number };
    w.__fieldDisposed = (w.__fieldDisposed ?? 0) + 1;
  }
}

const pendingDisposal = new WeakMap<object, number>();

/**
 * Free a desk's GPU memory when its canvas unmounts: every geometry, material,
 * and texture its asset hook made (the map's print alone is 2464 x 1456).
 * Shared detail tiles are clones, so disposing them leaves the cache intact.
 * The disposal waits a tick and is cancelled if the same assets mount again,
 * so React's development double mount never frees what is still compiling.
 */
export function useDisposeOnUnmount(assets: { g: object; m: object }) {
  useEffect(() => {
    const pending = pendingDisposal.get(assets);
    if (pending !== undefined) {
      window.clearTimeout(pending);
      pendingDisposal.delete(assets);
    }
    return () => {
      pendingDisposal.set(
        assets,
        window.setTimeout(() => {
          pendingDisposal.delete(assets);
          disposeAssets(assets);
        }, 0),
      );
    };
  }, [assets]);
}

/* ---------- the kit: two referee cards and a match notebook ---------- */

export type KitText = { back: P.CardBackText; label: Parameters<typeof P.paintNotebook>[1] };

export function useKitAssets(fonts: P.Fonts, text: KitText) {
  const gl = useThree((s) => s.gl);
  const { card, notebook } = SIZES;
  // The prints and shapes, one per task (see useStepped).
  const parts = useStepped(`kit:${fonts.display}|${fonts.mono}|${JSON.stringify(text)}`, async (step) => ({
    back: await step(() => P.paintCardBack(fonts, text.back)),
    cover: await step(() => P.paintNotebook(fonts, text.label)),
    g: await step(() => ({
      /** Half a card; two back to back make one, each face with its own print. */
      cardHalf: rectSlab(card.w, card.d, card.t / 2, 0.5, 0.012),
      cardFull: rectSlab(card.w, card.d, card.t, 0.5, 0.02),
      notebook: rectSlab(notebook.w, notebook.d, notebook.t, 0.42, 0.07),
      elastic: rectSlab(0.72, notebook.d + 0.16, 0.07, 0.03, 0.02),
    })),
  }));
  return useMemo(() => {
    const back = printTexture(parts.back, gl);
    const cover = printTexture(parts.cover, gl);
    return {
      g: parts.g,
      m: {
        yellow: withGrain(plastic(DESK_COLORS.yellow), card.w, card.d),
        yellowBack: withGrain(plastic(DESK_COLORS.yellow, back), card.w, card.d),
        red: withGrain(plastic(DESK_COLORS.red), card.w, card.d),
        cover: new THREE.MeshPhysicalMaterial({
          map: cover,
          roughness: 0.62,
          sheen: 0.3,
          sheenColor: new THREE.Color("#ffffff"),
        }),
        pages: withFibres(paper(), notebook.w, notebook.t * 4),
        elastic: new THREE.MeshPhysicalMaterial({
          color: "#121214",
          roughness: 0.45,
          clearcoat: 0.4,
          clearcoatRoughness: 0.4,
        }),
      },
    };
  }, [gl, parts, card, notebook]);
}

/* ---------- the court: a coach's clipboard ---------- */

export type CourtText = Parameters<typeof P.paintClipboard>[1];

export function useCourtAssets(fonts: P.Fonts, text: CourtText) {
  const gl = useThree((s) => s.gl);
  const { clipboard, sheet } = SIZES;
  // The print and shapes, one per task (see useStepped).
  const parts = useStepped(`court:${fonts.display}|${fonts.mono}|${JSON.stringify(text)}`, async (step) => ({
    sheet: await step(() => P.paintClipboard(fonts, text)),
    g: await step(() => ({
      board: rectSlab(clipboard.w, clipboard.d, clipboard.t, 1.1, 0.05),
      sheet: rectSlab(sheet.w, sheet.d, 0.012, 0.05),
      // A low-profile clip: a riveted plate, a rounded jaw over the paper, the
      // spring roll behind it, and a flat lever standing up off the roll.
      plate: rectSlab(11, 3.6, 0.12, 0.7, 0.04),
      jaw: rectSlab(10.2, 2.3, 0.4, 0.62, 0.15),
      roll: new THREE.CylinderGeometry(0.34, 0.34, 10.6, 32, 1).rotateZ(Math.PI / 2),
      lever: rectSlab(7.4, 1.9, 0.1, 0.75, 0.035),
      rivet: new THREE.SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    })),
  }));
  return useMemo(() => {
    const sheetTex = printTexture(parts.sheet, gl);
    return {
      g: parts.g,
      m: {
        board: withGrain(
          new THREE.MeshStandardMaterial({ color: "#7b5434", roughness: 0.5 }),
          clipboard.w,
          clipboard.d,
        ),
        boardEdge: new THREE.MeshStandardMaterial({ color: "#5f3f25", roughness: 0.7 }),
        sheet: withFibres(paper(sheetTex), sheet.w, sheet.d),
        sheetEdge: withFibres(paper(), sheet.w, sheet.d),
        steel: metal("#d3d6da", 0.3),
        lever: metal("#c4c8cc", 0.38),
      },
    };
  }, [gl, parts, clipboard, sheet]);
}

/* ---------- the trip: a folded map, the pencil, and its lines ---------- */

const PANELS_U = 4;
const PANELS_V = 2;

/**
 * How far the opened map stands off the desk at a point of the sheet (cm).
 * It was folded in four across (an accordion) and once down the middle, so
 * the outer creases stand up, the middle one sits down, each panel sags a
 * little, and the long edges curl up from the centre fold.
 */
export function mapHeight(u: number, v: number) {
  const pw = SHEET.w / PANELS_U;
  const i = Math.min(PANELS_U - 1, Math.max(0, Math.floor(u / pw)));
  const t = Math.min(1, Math.max(0, (u - i * pw) / pw));
  const peaks = [0.08, 1.15, 0.14, 1.15, 0.1];
  let h = peaks[i] + (peaks[i + 1] - peaks[i]) * t - 0.13 * Math.sin(Math.PI * t);
  const dv = Math.min(1, Math.abs(v - SHEET.h / 2) / (SHEET.h / 2));
  h = h * (0.7 + 0.3 * (1 - dv)) + 0.55 * Math.pow(dv, 1.5);
  return Math.max(0.012, h);
}

/** The opened map: eight panels with their own normals, so the creases stay crisp. */
function foldedMap() {
  const pw = SHEET.w / PANELS_U;
  const ph = SHEET.h / PANELS_V;
  const nx = 24;
  const nz = 28;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const e = 0.02;
  for (let pu = 0; pu < PANELS_U; pu++) {
    for (let pv = 0; pv < PANELS_V; pv++) {
      const base = pos.length / 3;
      const u0 = pu * pw;
      const v0 = pv * ph;
      for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
          const u = u0 + (pw * i) / nx;
          const v = v0 + (ph * j) / nz;
          pos.push(u - SHEET.w / 2, mapHeight(u, v), v - SHEET.h / 2);
          uv.push(u / SHEET.w, 1 - v / SHEET.h);
          // Slope from inside this panel only.
          const ua = Math.max(u0, u - e);
          const ub = Math.min(u0 + pw, u + e);
          const va = Math.max(v0, v - e);
          const vb = Math.min(v0 + ph, v + e);
          const du = (mapHeight(ub, v) - mapHeight(ua, v)) / (ub - ua);
          const dv = (mapHeight(u, vb) - mapHeight(u, va)) / (vb - va);
          const n = new THREE.Vector3(-du, 1, -dv).normalize();
          nor.push(n.x, n.y, n.z);
        }
      }
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const a = base + j * (nx + 1) + i;
          const b = a + 1;
          const c = a + nx + 1;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Points per pencil line; the drawn part advances one segment at a time. */
export const LINE_POINTS = 360;

/** A pencil line lying on the map: a thin strip following the paper's folds. */
export function pencilLine(pts: readonly Pt[], width = 0.13) {
  // Even spacing so the drawn length tracks the pencil.
  const lens = [0];
  for (let i = 1; i < pts.length; i++)
    lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[lens.length - 1] || 1;
  const even: Pt[] = [];
  let s = 0;
  for (let k = 0; k < LINE_POINTS; k++) {
    const target = (total * k) / (LINE_POINTS - 1);
    while (s < pts.length - 2 && lens[s + 1] < target) s++;
    const f = Math.min(1, Math.max(0, (target - lens[s]) / (lens[s + 1] - lens[s] || 1)));
    even.push([pts[s][0] + (pts[s + 1][0] - pts[s][0]) * f, pts[s][1] + (pts[s + 1][1] - pts[s][1]) * f]);
  }
  const pos = new Float32Array(LINE_POINTS * 2 * 3);
  const uv = new Float32Array(LINE_POINTS * 2 * 2);
  const idx: number[] = [];
  for (let k = 0; k < LINE_POINTS; k++) {
    const a = even[Math.max(0, k - 1)];
    const b = even[Math.min(LINE_POINTS - 1, k + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const nz = (b[0] - a[0]) / l;
    // Pencil pressure: a touch heavier mid-stroke.
    const w = width * (0.85 + 0.15 * Math.sin((Math.PI * k) / (LINE_POINTS - 1)));
    for (let side = 0; side < 2; side++) {
      const sgn = side === 0 ? -1 : 1;
      const u = even[k][0] + nx * (w / 2) * sgn;
      const v = even[k][1] + nz * (w / 2) * sgn;
      const o = (k * 2 + side) * 3;
      pos[o] = u - SHEET.w / 2;
      pos[o + 1] = mapHeight(u, v) + 0.02;
      pos[o + 2] = v - SHEET.h / 2;
      const t = (k * 2 + side) * 2;
      uv[t] = (k / (LINE_POINTS - 1)) * total * 1.6;
      uv[t + 1] = side;
    }
    if (k < LINE_POINTS - 1) {
      const p = k * 2;
      idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Graphite grain along a stroke: the paper's tooth skips a little. */
function graphiteGrain() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 16;
  const g = pen(c);
  const img = g.createImageData(c.width, c.height);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let y = 0; y < c.height; y++) {
    const edge = 1 - Math.pow(Math.abs(y - c.height / 2 + 0.5) / (c.height / 2), 3);
    for (let x = 0; x < c.width; x++) {
      const v = Math.max(0, Math.min(255, (0.62 + r() * 0.5) * edge * 255));
      const o = (y * c.width + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** The pencil from the hero, rebuilt with its point at the origin and its body along -x. */
function pencilParts() {
  const tipX = 8.86;
  const along = (geo: THREE.BufferGeometry, z: number, x: number) => {
    geo.rotateZ(z);
    geo.translate(x - tipX, 0, 0);
    return geo;
  };
  return {
    body: along(new THREE.CylinderGeometry(0.36, 0.36, 13.4, 6, 1), Math.PI / 2, 0.2),
    ferrule: along(new THREE.CylinderGeometry(0.375, 0.375, 1.0, 32, 4), Math.PI / 2, -7.0),
    eraser: along(new THREE.CapsuleGeometry(0.34, 0.5, 6, 24), Math.PI / 2, -7.75),
    cone: along(new THREE.ConeGeometry(0.36, 1.9, 6, 1), -Math.PI / 2, 7.85),
    tip: along(new THREE.ConeGeometry(0.12, 0.48, 16, 1), -Math.PI / 2, 8.62),
  };
}

/** A small square lying on the map at a sheet point, tilted to the paper there, showing cell `i` of `n`. */
function jotted(at: Pt, i: number, n: number, size = 1.05) {
  const geo = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / n);
  const e = 0.05;
  const du = (mapHeight(at[0] + e, at[1]) - mapHeight(at[0] - e, at[1])) / (2 * e);
  const dv = (mapHeight(at[0], at[1] + e) - mapHeight(at[0], at[1] - e)) / (2 * e);
  const normal = new THREE.Vector3(-du, 1, -dv).normalize();
  return {
    geo,
    position: new THREE.Vector3(at[0] - SHEET.w / 2, mapHeight(at[0], at[1]) + 0.03, at[1] - SHEET.h / 2),
    quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal),
  };
}

export function useTripAssets(
  fonts: P.Fonts,
  text: P.MapText,
  lines: readonly (readonly Pt[])[],
  labels: readonly Pt[],
) {
  const gl = useThree((s) => s.gl);
  // A phone shows the map at about 20 px per cm, so half of the 56 px print is still plenty.
  const d = useNarrow() ? 0.5 : 1;
  // The print, the numerals and the shapes, one per task (see useStepped).
  const parts = useStepped(
    `trip:${fonts.display}|${fonts.mono}|${d}|${JSON.stringify(text)}|${lines.length}|${labels.length}`,
    async (step) => ({
      print: await step(() => P.paintMap(fonts, text, d)),
      numerals: await step(() => P.paintNumerals(fonts, labels.length)),
      map: await step(() => foldedMap()),
      lines: await step(() => lines.map((pts) => pencilLine(pts))),
      labels: await step(() => labels.map((at, i) => jotted(at, i, labels.length))),
      pencil: await step(() => pencilParts()),
    }),
  );
  return useMemo(() => {
    const print = printTexture(parts.print, gl);
    const mapPaper = withFibres(paper(print), SHEET.w, SHEET.h, 0.45);
    // A single sheet: let it cast a shadow from either side.
    mapPaper.shadowSide = THREE.DoubleSide;
    const grain = graphiteGrain();
    const numerals = printTexture(parts.numerals, gl);
    return {
      g: {
        map: parts.map,
        lines: parts.lines,
        labels: parts.labels,
        pencil: parts.pencil,
      },
      m: {
        numerals: new THREE.MeshStandardMaterial({
          color: "#2a2b30",
          map: numerals,
          roughness: 0.45,
          metalness: 0.4,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
        map: mapPaper,
        graphite: new THREE.MeshStandardMaterial({
          color: "#2a2b30",
          roughness: 0.42,
          metalness: 0.45,
          alphaMap: grain,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        pencilPaint: new THREE.MeshPhysicalMaterial({
          color: DESK_COLORS.pencil,
          roughness: 0.42,
          clearcoat: 0.6,
          clearcoatRoughness: 0.2,
        }),
        wood: matte("#e2c08f", 0.8),
        lead: new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.4, metalness: 0.35 }),
        ferrule: metal("#c9c2b2"),
        eraser: matte("#e78c93", 0.9),
      },
    };
  }, [gl, parts]);
}

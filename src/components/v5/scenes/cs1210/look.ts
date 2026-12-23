import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { SHEET } from "./layout";
import {
  TAB_TEXT,
  cardCanvas,
  labelCanvas,
  paintCourseCard,
  paintGrain,
  paintLabel,
  paintResume,
  paintTab,
  paintVeriskCard,
  resumeCanvas,
  tabCanvas,
  type Fonts,
} from "./paint";
import { glTFPrint, inkMaterial, useLease } from "./parts";

/** Pressboard for the guide cards: the course's own stone colour, a little lighter. */
export const BOARD = "#bcae9e";

/** Every print on the model: canvases made at full size from the start, painted again once the fonts are in. */
export type Prints = ReturnType<typeof makePrints>;

function repeating(c: HTMLCanvasElement, gl: THREE.WebGLRenderer, x: number, y: number) {
  const t = printTexture(c, gl);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

function makePrints(gl: THREE.WebGLRenderer, narrow: boolean) {
  // Crisp where the camera comes closest (the cards' typed lines); less on phones.
  const cardPpc = narrow ? 70 : 104;
  const pagePpc = narrow ? 30 : 44;
  const course = cardCanvas(cardPpc);
  const verisk = cardCanvas(cardPpc);
  const resume = resumeCanvas(pagePpc);
  const tabs = TAB_TEXT.map(() => tabCanvas());
  tabs.forEach((c, i) => paintTab(c, TAB_TEXT[i], null, BOARD));
  const label = labelCanvas();
  paintLabel(label, null);
  return {
    canvases: { course, verisk, resume, tabs, label },
    // These three map onto quads built here, so they keep three's own flipY.
    course: printTexture(course, gl),
    verisk: printTexture(verisk, gl),
    resume: printTexture(resume, gl),
    tabs: tabs.map((c) => glTFPrint(c, gl)),
    label: glTFPrint(label, gl),
    // The tray's UVs run along its grain, 20 cm to a unit.
    grain: repeating(paintGrain(), gl, 0.85, 0.85),
  };
}

function repaint(p: Prints, f: Fonts) {
  paintCourseCard(p.canvases.course, f);
  paintVeriskCard(p.canvases.verisk, f);
  paintResume(p.canvases.resume, f);
  p.canvases.tabs.forEach((c, i) => paintTab(c, TAB_TEXT[i], f, BOARD));
  paintLabel(p.canvases.label, f);
  for (const t of [p.course, p.verisk, p.resume, p.label, ...p.tabs]) t.needsUpdate = true;
}

export function usePrints(fonts: Fonts | null, narrow: boolean) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const prints = useMemo(() => makePrints(gl, narrow), [gl, narrow]);
  useLease(prints, disposePrints);
  useEffect(() => {
    if (!fonts) return;
    repaint(prints, fonts);
    invalidate();
  }, [fonts, prints, invalidate]);
  return prints;
}

function disposePrints(v: object) {
  const p = v as Prints;
  for (const t of [p.course, p.verisk, p.resume, p.label, p.grain, ...p.tabs]) t.dispose();
}

/**
 * The materials, by the kit's role names and a few the site adds. A material is never shared between plain and
 * instanced meshes: each needs its own program.
 */
export type Mats = ReturnType<typeof makeMats>;

function makeMats(p: Prints) {
  const std = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness });
  return {
    Birch: new THREE.MeshStandardMaterial({ color: "#ecdcbd", map: p.grain, roughness: 0.6 }),
    EndGrain: std("#d1b184", 0.74),
    // Satin steel: part metal, so faces that mirror the studio's dark horizon keep some grey.
    Steel: new THREE.MeshPhysicalMaterial({ color: "#d3d7db", metalness: 0.7, roughness: 0.3 }),
    LabelPrint: new THREE.MeshStandardMaterial({ map: p.label, roughness: 0.8 }),
    /** The single cards (the course's, Verisk's). */
    Card: std("#fcfaf4", 0.84),
    /** The application cards, instanced, each toned by its instance colour. */
    CardInst: std("#ffffff", 0.86),
    Board: std(BOARD, 0.84),
    TabFaces: p.tabs.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 })),
    /** The clips, instanced. */
    Accent: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.14 }),
    Graphite: new THREE.MeshPhysicalMaterial({ color: "#4a5260", metalness: 0.5, roughness: 0.42 }),
    Paper: withFibres(std("#fdfcf8", 0.86), SHEET.w, SHEET.d, 0.32),
    CourseInk: inkMaterial(p.course),
    VeriskInk: inkMaterial(p.verisk),
    ResumeInk: inkMaterial(p.resume, 0.85),
    /** The letter's words and the cuts' highlights, instanced. */
    Word: new THREE.MeshStandardMaterial({ color: "#3b3732", roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    Mark: new THREE.MeshStandardMaterial({ color: "#ffd21f", roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  };
}

export function useMats(prints: Prints) {
  const mats = useMemo(() => makeMats(prints), [prints]);
  useLease(mats, disposeMats);
  return mats;
}

function disposeMats(v: object) {
  const m = v as Mats;
  const { TabFaces, ...single } = m;
  // The paper's fibres are its own copy of the shared tile.
  m.Paper.normalMap?.dispose();
  for (const mat of [...Object.values(single), ...TabFaces]) mat.dispose();
}

/** The material for a kit role. */
export const matFor = (mats: Mats, role: string): THREE.Material =>
  ((mats as unknown as Record<string, THREE.Material>)[role] ?? mats.Steel) as THREE.Material;

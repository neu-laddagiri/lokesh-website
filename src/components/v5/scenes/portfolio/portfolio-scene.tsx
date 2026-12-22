"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useDarkTheme, useDeskFonts } from "@/components/v4/desk/kit/hooks";
import { printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { hold, type Shot } from "@/components/v5/story/camera";
import { ease, settle, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { coursesCompleted, documentsPublished, termsCompleted } from "@/lib/site-facts";
import { RESUME_LINK } from "./covers";
import { LABELS } from "./labels";
import { CARD, LETTER, PRINTOUTS, RESUME, SOURCE, TERMS, cardSpot, countFor } from "./layout";
import { paintSourceCard, paintTermCard } from "./paint";
import { FILE, STEP, fileAt, filed } from "./steps";

type Fonts = { display: string; mono: string };

const ATLAS = "/v5/textures/doc-covers.jpg";
const RESUME_TEX = "/v5/textures/resume-cover.jpg";

/** Where the resume's link is on the desk (its page lies flat, top toward the far side). */
const LINK_AT = (() => {
  const [x0, y0, x1, y1] = RESUME_LINK ?? [0.6, 0.1, 0.77, 0.12];
  return {
    x: RESUME.x - LETTER.w / 2 + ((x0 + x1) / 2) * LETTER.w,
    z: RESUME.z - LETTER.d / 2 + ((y0 + y1) / 2) * LETTER.d,
    w: (x1 - x0) * LETTER.w,
    d: (y1 - y0) * LETTER.d,
  };
})();

const W = 1.9;
const SHOTS: readonly Shot[] = [
  ...hold(STEP.link, { pos: [-38, 50, 20], look: [-39, 0, -16], fit: 1.25 }, { pos: [-35, 48, 22], look: [-38, 0, -16], fit: 1.25 }, 0, 0.86),
  ...hold(STEP.documents, { pos: [0, 104, 92], look: [0, 0, 3], fit: W }, { pos: [6, 100, 96], look: [0, 0, 3], fit: W }),
  ...hold(STEP.source, { pos: [8, 62, 66], look: [2, 0, 3], fit: 1.6 }, { pos: [2, 60, 68], look: [2, 0, 3], fit: 1.6 }),
  ...hold(STEP.built, { pos: [-8, 100, 96], look: [0, 0, 3], fit: W }, { pos: [-14, 96, 100], look: [0, 0, 3], fit: W }, 0.18, 0.95),
];

const ANCHORS: ReadonlyMap<string, readonly [number, number, number]> = new Map([
  ["link", [LINK_AT.x, 0.6, LINK_AT.z - 0.6]],
  ["count", [0, 4, -32]],
  ["source", [SOURCE.x, 0.8, SOURCE.z - CARD.d / 2]],
]);

export default function PortfolioScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="pf-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

function World({ stage, clock }: Pick<SceneProps, "stage" | "clock">) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors: ANCHORS,
    name: "portfolio",
    text: (id, t) => {
      if (id !== "count") return null;
      const n = filed(t, PRINTOUTS.length);
      return `${n} ${n === 1 ? "document" : "documents"}`;
    },
  });
  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={120} areaH={80} lampRest={() => [look.x, look.z]} />
      <Resume clock={clock} />
      <Printouts clock={clock} />
      {fonts ? <Cards fonts={fonts} clock={clock} /> : null}
      <Threads clock={clock} />
    </>
  );
}

/** A loaded image used as print: colour space and the sharpest filtering at a slant. */
function printed(t: THREE.Texture, gl: THREE.WebGLRenderer) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = gl.capabilities.getMaxAnisotropy();
}

/* ---------------------------------------------------------------- the resume and its one link */

function Resume({ clock }: { clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const page = useTexture(RESUME_TEX);
  const ref = useRef<THREE.Group>(null);
  const mark = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => {
    printed(page, gl);
    const geo = new THREE.BoxGeometry(LETTER.w, 0.02, LETTER.d);
    const face = withFibres(new THREE.MeshStandardMaterial({ map: page, roughness: 0.85 }), LETTER.w, LETTER.d, 0.3);
    const edge = new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.9 });
    // A highlighter stroke over the link: grows from the left.
    const stroke = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    const ink = new THREE.MeshBasicMaterial({ color: "#ffd21f", transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    return { geo, face, edge, stroke, ink };
  }, [page, gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.stroke.dispose();
      for (const m of [parts.face, parts.edge, parts.ink]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    poseResume(ref.current, mark.current, clock.shown);
  });
  return (
    <group ref={ref} position={[RESUME.x, 0, RESUME.z]} visible={false}>
      <mesh geometry={parts.geo} material={[parts.edge, parts.edge, parts.face, parts.edge, parts.edge, parts.edge]} position={[0, 0.01, 0]} castShadow receiveShadow />
      <mesh
        ref={mark}
        geometry={parts.stroke}
        material={parts.ink}
        position={[LINK_AT.x - RESUME.x - LINK_AT.w / 2 - 0.25, 0.022, LINK_AT.z - RESUME.z]}
        renderOrder={2}
        visible={false}
      />
    </group>
  );
}

function poseResume(g: THREE.Group | null, mark: THREE.Mesh | null, t: number) {
  if (!g || !mark) return;
  const drop = settle(t, STEP.link + 0.02, STEP.link + 0.22);
  g.visible = drop > 0.001;
  g.position.y = (1 - drop) * 10;
  g.rotation.y = (1 - drop) * 0.25;
  const k = ease(t, STEP.link + 0.3, STEP.link + 0.5);
  mark.visible = k > 0.001;
  mark.scale.set(Math.max(0.001, (LINK_AT.w + 0.5) * k), 1, LINK_AT.d + 0.35);
}

/* ---------------------------------------------------------------- every document, a printout */

/** A box for a printout whose top face shows its first page from the atlas (v up). */
function printoutGeometry(w: number, t: number, d: number, uv: readonly [number, number, number, number]) {
  const g = new THREE.BoxGeometry(w, t, d);
  const pos = g.attributes.position;
  const uvs = g.attributes.uv as THREE.BufferAttribute;
  const [u0, v0, u1, v1] = uv;
  // Box vertices 8 to 11 are the top face.
  for (let i = 8; i < 12; i++) {
    const x = pos.getX(i) / w + 0.5;
    const z = pos.getZ(i) / d + 0.5;
    uvs.setXY(i, u0 + x * (u1 - u0), v1 - z * (v1 - v0));
  }
  uvs.needsUpdate = true;
  return g;
}

function Printouts({ clock }: { clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const atlas = useTexture(ATLAS);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => {
    printed(atlas, gl);
    const cover = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.8 });
    const edge = new THREE.MeshStandardMaterial({ color: "#f2efe7", roughness: 0.92 });
    const geos = PRINTOUTS.map((p) => printoutGeometry(p.w, p.t, p.d, p.uv));
    return { cover, edge, geos, mats: [edge, edge, cover, edge, edge, edge] };
  }, [atlas, gl]);
  useEffect(
    () => () => {
      for (const g of parts.geos) g.dispose();
      parts.cover.dispose();
      parts.edge.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    PRINTOUTS.forEach((p, k) => flyPrintout(refs.current[k], p, t));
  });
  return (
    <>
      {PRINTOUTS.map((p, k) => (
        <mesh
          key={p.file}
          ref={(m) => {
            refs.current[k] = m;
          }}
          geometry={parts.geos[k]}
          material={parts.mats}
          castShadow
          receiveShadow
          visible={false}
        />
      ))}
    </>
  );
}

function flyPrintout(m: THREE.Mesh | null, p: (typeof PRINTOUTS)[number], t: number) {
  if (!m) return;
  const f0 = fileAt(p.i, PRINTOUTS.length);
  m.visible = t >= f0;
  if (!m.visible) return;
  // Out of the link, up in an arc, turning to land square-ish on its pile.
  const k = ease(t, f0, f0 + FILE.each);
  const grow = settle(t, f0, f0 + FILE.each * 0.5);
  const x = LINK_AT.x + (p.x - LINK_AT.x) * k;
  const z = LINK_AT.z + (p.z - LINK_AT.z) * k;
  const y = 0.3 + (p.y + p.t / 2 - 0.3) * k + Math.sin(k * Math.PI) * 18;
  m.position.set(x, y, z);
  m.rotation.set(Math.sin(k * Math.PI) * 0.5, p.ry + (1 - k) * 1.2, 0);
  const s = 0.08 + 0.92 * grow;
  m.scale.set(s, 1, s);
}

/* ---------------------------------------------------------------- term cards and the source of truth */

function Cards({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const terms = useRef<(THREE.Mesh | null)[]>([]);
  const source = useRef<THREE.Mesh>(null);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 40 : 64;
    const geo = new THREE.BoxGeometry(CARD.w, CARD.t, CARD.d);
    const edge = new THREE.MeshStandardMaterial({ color: "#f7f5ef", roughness: 0.85 });
    const face = (c: HTMLCanvasElement) => withFibres(new THREE.MeshStandardMaterial({ map: printTexture(c, gl), roughness: 0.82 }), CARD.w, CARD.d, 0.3);
    const termFaces = TERMS.map((tm, k) => face(paintTermCard(tm.label, countFor(k), fonts, ppc)));
    const sourceFace = face(paintSourceCard({ docs: documentsPublished, courses: coursesCompleted, terms: termsCompleted }, fonts, ppc));
    return { geo, edge, termFaces, sourceFace };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.edge.dispose();
      for (const m of [...parts.termFaces, parts.sourceFace]) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    TERMS.forEach((_, k) => {
      // A term's card lands with its first printout.
      const first = PRINTOUTS.find((p) => p.term === k);
      const at = first ? fileAt(first.i, PRINTOUTS.length) + FILE.each * 0.6 : STEP.documents;
      popCard(terms.current[k], settle(t, at, at + 0.08));
    });
    popCard(source.current, settle(t, STEP.source + 0.08, STEP.source + 0.28));
  });
  const m = (face: THREE.Material) => [parts.edge, parts.edge, face, parts.edge, parts.edge, parts.edge];
  return (
    <>
      {TERMS.map((tm, k) => {
        const at = cardSpot(k);
        return (
          <mesh
            key={tm.id}
            ref={(el) => {
              terms.current[k] = el;
            }}
            geometry={parts.geo}
            material={m(parts.termFaces[k])}
            position={[at.x, CARD.t / 2, at.z]}
            castShadow
            receiveShadow
            visible={false}
          />
        );
      })}
      <mesh ref={source} geometry={parts.geo} material={m(parts.sourceFace)} position={[SOURCE.x, CARD.t / 2, SOURCE.z]} castShadow receiveShadow visible={false} />
    </>
  );
}

function popCard(m: THREE.Mesh | null, k: number) {
  if (!m) return;
  m.visible = k > 0.001;
  m.position.y = CARD.t / 2 + (1 - k) * 6;
  m.rotation.y = (1 - k) * -0.4;
}

/* ---------------------------------------------------------------- threads: every count is read from one card */

/** Each thread is strung in an arc over the piles, from the source card to a term's card. */
const SEGMENTS = 48;
const RADIAL = 6;

function Threads({ clock }: { clock: StoryClock }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const { geos, mat } = useMemo(() => {
    const a = new THREE.Vector3(SOURCE.x, 0.15, SOURCE.z);
    const geos = TERMS.map((_, k) => {
      const to = cardSpot(k);
      const b = new THREE.Vector3(to.x, 0.15, to.z);
      const c = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 7, 0));
      return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), SEGMENTS, 0.06, RADIAL);
    });
    return { geos, mat: new THREE.MeshStandardMaterial({ color: "#c8372d", roughness: 0.6 }) };
  }, []);
  useEffect(
    () => () => {
      for (const g of geos) g.dispose();
      mat.dispose();
    },
    [geos, mat],
  );
  useFrame(() => {
    const t = clock.shown;
    TERMS.forEach((_, k) => drawThread(refs.current[k], ease(t, STEP.source + 0.3 + k * 0.06, STEP.source + 0.55 + k * 0.06)));
  });
  return (
    <>
      {TERMS.map((tm, k) => (
        <mesh
          key={tm.id}
          ref={(el) => {
            refs.current[k] = el;
          }}
          geometry={geos[k]}
          material={mat}
          castShadow
          visible={false}
        />
      ))}
    </>
  );
}

/** Draws the first fraction g of a thread, from the source card outward. */
function drawThread(m: THREE.Mesh | null, g: number) {
  if (!m) return;
  m.visible = g > 0.001;
  const per = RADIAL * 6;
  m.geometry.setDrawRange(0, Math.round(g * SEGMENTS) * per);
}

useTexture.preload(ATLAS);
useTexture.preload(RESUME_TEX);

"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useDarkTheme, useDeskFonts, useNarrow } from "@/components/v4/desk/kit/hooks";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { RATES } from "@/lib/v5/rates";
import { partGeometries, partGeometry, useKit, useLease, type Kit } from "./kit";
import { LABELS } from "./labels";
import {
  BOARD_CX,
  BOARD_CZ,
  DB,
  DESTINATION,
  FILM,
  FIN,
  FIN_CZ,
  FLAG,
  FUNDS,
  HIKE_X,
  LANES,
  PIECE,
  PIN,
  QUARTERS,
  ROWS,
  STRIP,
  STRIPS,
  TABLES,
  TOP,
  TRAY,
  TRAYS,
  holeX,
  isHedge,
  laneZ,
  quarterX,
  socketX,
  socketZ,
  xAt,
} from "./layout";
import { boardCanvas, cardCanvas, flagCanvas, paintBoard, paintCard, paintFlag, type Fonts } from "./paint";
import { CARDS_IN, DB_IN, FILM_IN, FIN_UP, FLAG_IN, FLY, PIECES_IN, PINS, SPREAD, STEP, STRIPS_IN, THREAD, TRAYS_IN, cardAt, flyAt, pinAt } from "./steps";

type V3 = readonly [number, number, number];

/* ---------------------------------------------------------------- the camera */

/** A pose round a point: dist from it, az degrees round from the front (+ toward +x), el degrees up. */
function orbit(look: V3, dist: number, az: number, el: number, fit: number): Pose {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.sin(a) * Math.cos(e), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(a) * Math.cos(e)],
    look,
    fit,
  };
}

const SHOTS: readonly Shot[] = [
  // The pieces, their lanes and the fin: the front band and the trays' margin are still empty, so they stay out.
  ...hold(STEP.question, orbit([-1.5, 2, -4], 142, -14, 56, 1.05), orbit([-1.5, 2, -4], 142, -9, 55, 1.05), 0, 0.97),
  // The database at the back corner and the grid of filings filling in.
  ...hold(STEP.data, orbit([-6, 3, -7], 140, -20, 52, 1.05), orbit([-6, 3, -7], 140, -15, 51, 1.05)),
  // From the front right: the flag in Q2, the thread to the fin's face.
  ...hold(STEP.bond, orbit([16, 4.5, -10], 80, 16, 31, 1.05), orbit([16, 4.5, -10], 80, 11, 32, 1.05)),
  // The film over December to June, the strips in front, room on the right for the counts.
  ...hold(STEP.derisk, orbit([5.5, 2, 10], 86, -6, 60, 1.05), orbit([5.5, 2, 10], 86, -2, 59, 1.05)),
  ...hold(STEP.hike, orbit([32, 3, 0.5], 76, 28, 42, 1.05), orbit([32, 3, 0.5], 76, 22, 43, 1.05)),
  // The whole board, finished, from high in front.
  ...hold(STEP.part, orbit([-1, 2, 3], 176, -18, 62, 1.05), orbit([-1, 2, 3], 176, -12, 62, 1.05), 0.3, 0.97),
];

/**
 * The finished board on a course page: its stage is about twice as wide as it is tall, so the board can come closer
 * than in the story's squarer stage; on a narrower stage (a phone) the camera stands back to keep its width.
 */
const FINAL_SHOTS: readonly Shot[] = [{ at: 0, ...orbit([1, 2.5, 1.5], 112, 2, 47, 2.1) }];
/** On a phone the finished board is seen corner on, from the front right: its length runs across the tall stage diagonally. */
const FINAL_SHOTS_NARROW: readonly Shot[] = [{ at: 0, ...orbit([2, 2, 0], 252, 50, 62, 0) }];

/* ---------------------------------------------------------------- words on the model */

const capTop = (spread: number) => TOP + DB.base.h + DB.collar + (TABLES - 1) * (DB.pitch + (DB.spread - DB.pitch) * spread) + DB.disc.h + 0.06 + DB.cap.h;
const FLAG_TOP: V3 = [FLAG.x, TOP + FLAG.h - 0.5, FLAG.z];
const FIN_CORNER: V3 = [HIKE_X, TOP + FIN.h - 0.08, FIN.z0 + 0.75];
const THREAD_SAG = 1.1;
const threadAt = (u: number): V3 => [
  FLAG_TOP[0] + (FIN_CORNER[0] - FLAG_TOP[0]) * u,
  FLAG_TOP[1] + (FIN_CORNER[1] - FLAG_TOP[1]) * u - THREAD_SAG * 4 * u * (1 - u),
  FLAG_TOP[2] + (FIN_CORNER[2] - FLAG_TOP[2]) * u,
];
const hikeAnchor: V3 = [HIKE_X, TOP + FIN.h + 0.5, FIN_CZ];
/** Beside a strip's right end, level with it. */
const cutAnchor = (s: number): V3 => [STRIP.cx + STRIP.w / 2 + 6.6, TOP + 0.4, STRIPS[s].z + 0.7];

const ANCHORS: ReadonlyMap<string, V3> = new Map<string, V3>([
  ["funds", [PIECE.x, TOP + PIECE.h + 1.4, laneZ(0) - 1.2]],
  ["hike", hikeAnchor],
  // In front of the grid, so the count never covers a card or the database's label.
  ["filings", [quarterX(1.5), TOP + 0.5, LANES.z1 + 3.4]],
  ["tables", [DB.x, capTop(0) + 0.3, DB.z]],
  ["yield", [FLAG.x + FLAG.gap + FLAG.len / 2, TOP + FLAG.y1 + 0.3, FLAG.z]],
  ["early", threadAt(0.62)],
  ["hike2", hikeAnchor],
  ["cut", cutAnchor(0)],
  // In front of the second strip, under its yellow pins: beside it there is no room on a phone.
  ["net", [holeX(1.5), TOP + 0.1, STRIPS[1].z + STRIP.d / 2 + 2]],
  // Around the hike the trays' labels stand by the fin's front: this one goes to its back end.
  ["hike3", [HIKE_X, TOP + FIN.h + 0.5, FIN.z0 + 2.5]],
  ["sold", [TRAY.cx, TOP + TRAY.h + 1.6, TRAYS.sold.z - TRAY.d / 2]],
  ["in", [TRAY.cx, TOP + TRAY.h + 1.6, TRAYS.in.z - TRAY.d / 2]],
  ["cut2", cutAnchor(0)],
  ["hike4", hikeAnchor],
  ["tables2", [DB.x, capTop(1) + 0.3, DB.z]],
  // On the rate band between the flag and the fin, clear of the database's label.
  ["rate", [xAt(9.4), TOP + 0.4, ROWS.rate + 2]],
]);

const CARD_STEP = (CARDS_IN.to - CARDS_IN.from - CARDS_IN.each) / (RATES.filings - 1);

/** How many filing cards have landed by story time t. */
function landedCards(t: number) {
  const n = Math.floor((t - CARDS_IN.from - CARDS_IN.each) / CARD_STEP) + 1;
  return Math.max(0, Math.min(RATES.filings, n));
}

function labelText(id: string, t: number) {
  if (id !== "filings") return null;
  const n = landedCards(t);
  return n >= RATES.filings ? `${RATES.filings} filings, ${RATES.positions.toLocaleString("en-US")} positions` : `${n} filings`;
}

/* ---------------------------------------------------------------- the scene */

export default function RatesScene(props: SceneProps) {
  return <RatesCanvas {...props} shots={SHOTS} />;
}

/** The same scene framed for a course page's wide stage (RatesFinal). */
export function RatesFinalScene(props: SceneProps) {
  const narrow = useNarrow();
  return <RatesCanvas {...props} shots={narrow ? FINAL_SHOTS_NARROW : FINAL_SHOTS} />;
}

function RatesCanvas({ stage, clock, onReady, shots }: SceneProps & { shots: readonly Shot[] }) {
  // The canvas shows once the board has arrived, compiled and drawn (World calls onReady), not at the desk's first frame.
  return (
    <DeskCanvas stage={stage} className="rts-canvas sty-canvas">
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} onReady={onReady} shots={shots} />
      </Suspense>
    </DeskCanvas>
  );
}

/** A print for the kit's own UVs (glTF: v runs down the image). */
function glTFPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

type Prints = {
  board: { canvas: HTMLCanvasElement; texture: THREE.Texture; ppc: number };
  cards: { canvas: HTMLCanvasElement; texture: THREE.Texture; ppc: number }[];
  flag: { canvas: HTMLCanvasElement; texture: THREE.Texture; ppc: number };
};

/** Every print at its final size, blank until the faces load (a texture's storage is allocated once). */
function makePrints(gl: THREE.WebGLRenderer, narrow: boolean): Prints {
  const bp = narrow ? 20 : 32;
  const cp = narrow ? 48 : 72;
  const fp = narrow ? 56 : 84;
  const board = boardCanvas(bp);
  paintBoard(board, null, bp);
  const flag = flagCanvas(fp);
  paintFlag(flag, null, fp);
  return {
    board: { canvas: board, texture: glTFPrint(board, gl), ppc: bp },
    cards: QUARTERS.map((q) => {
      const c = cardCanvas(cp);
      paintCard(c, q, null, cp);
      return { canvas: c, texture: glTFPrint(c, gl), ppc: cp };
    }),
    flag: { canvas: flag, texture: glTFPrint(flag, gl), ppc: fp },
  };
}

function paintPrints(p: Prints, fonts: Fonts) {
  paintBoard(p.board.canvas, fonts, p.board.ppc);
  p.board.texture.needsUpdate = true;
  p.cards.forEach((c, i) => {
    paintCard(c.canvas, QUARTERS[i], fonts, c.ppc);
    c.texture.needsUpdate = true;
  });
  paintFlag(p.flag.canvas, fonts, p.flag.ppc);
  p.flag.texture.needsUpdate = true;
}

function disposePrints(v: object) {
  const p = v as Prints;
  p.board.texture.dispose();
  p.flag.texture.dispose();
  p.cards.forEach((c) => c.texture.dispose());
}

function World({ stage, clock, onReady, shots }: SceneProps & { shots: readonly Shot[] }) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const narrow = useNarrow();
  const kit = useKit();
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const prints = useMemo(() => makePrints(gl, narrow), [gl, narrow]);
  useLease(prints, disposePrints);
  const cardTextures = useMemo(() => prints.cards.map((c) => c.texture), [prints]);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots,
    labels: LABELS,
    anchors: ANCHORS,
    name: "rates",
    warm: [fonts],
    text: labelText,
  });

  // The prints, once the faces have loaded.
  useEffect(() => {
    if (!fonts) return;
    paintPrints(prints, fonts);
    invalidate();
  }, [fonts, prints, invalidate]);

  // The board stays out of every frame until its shaders have compiled off the main thread and its prints are
  // uploaded: a frame that drew it sooner would compile each shader on first use, inside that frame.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!fonts || shown) return;
    let live = true;
    const id = window.setTimeout(() => {
      const { scene, camera } = get();
      Promise.all([warmUp(gl, scene, camera), warmShadows(gl, scene, camera, prints.board.texture)]).then(() => {
        if (live) setShown(true);
      });
    }, 0);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [fonts, shown, gl, get, prints]);
  // Then the canvas shows, once a frame has drawn the board.
  const announced = useRef(false);
  useEffect(() => {
    if (!shown || announced.current) return;
    let live = true;
    invalidate();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!live || announced.current) return;
        announced.current = true;
        onReady();
      }),
    );
    return () => {
      live = false;
    };
  }, [shown, invalidate, onReady]);

  return (
    <>
      {/* A high sun in front: the fin, the flag and the spindle face the camera, and a sun from behind would leave them dark. */}
      <DeskLights dark={dark} pointer={pointer} areaW={104} areaH={60} sun={[-38, 46]} lampRest={() => [look.x, look.z]} />
      {/* By night the lamp hangs behind and left of what it lights: a soft fill from the front, without shadows. */}
      {dark ? <directionalLight position={[10, 60, 130]} intensity={0.45} color="#ffe6c2" /> : null}
      <group visible={shown}>
        <Board kit={kit} texture={prints.board.texture} />
        <Cards kit={kit} textures={cardTextures} clock={clock} />
        <Pieces kit={kit} clock={clock} />
        <Fin kit={kit} clock={clock} />
        <Flag kit={kit} texture={prints.flag.texture} clock={clock} />
        <Thread clock={clock} />
        <Film clock={clock} />
        <Tallies kit={kit} clock={clock} />
        <Trays kit={kit} clock={clock} />
        <Database kit={kit} clock={clock} />
      </group>
    </>
  );
}

/**
 * The shadow pass draws casters with three's own depth material, built on first use, inside a frame. Compiles the
 * same programs ahead (a depth material for plain parts and one for printed parts, back faces, into a render target,
 * under the scene's lights) so the board's first frame finds them ready.
 */
async function warmShadows(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, map: THREE.Texture) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mats = [new THREE.MeshDepthMaterial({ side: THREE.BackSide }), new THREE.MeshDepthMaterial({ side: THREE.BackSide, map })];
  const temp = new THREE.Scene();
  for (const m of mats) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    temp.add(mesh);
  }
  const was = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const done = gl.compileAsync(temp, camera, scene);
  gl.setRenderTarget(was);
  await done.catch(() => undefined);
  target.dispose();
  geo.dispose();
  // A program goes when its last material does: these stay until the shadow pass has taken the programs up.
  window.setTimeout(() => mats.forEach((m) => m.dispose()), 5000);
}

/* ---------------------------------------------------------------- shared pose helpers */

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const ps = new THREE.Vector3();
const sc = new THREE.Vector3(1, 1, 1);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Writes instance i's matrix: at (x, y, z), turned by (rx, ry, rz). */
function setPose(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  m4.compose(ps.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz)), sc);
  m.setMatrixAt(i, m4);
}

function hideAt(m: THREE.InstancedMesh, i: number) {
  m.setMatrixAt(i, HIDDEN);
}

function commit(...ms: (THREE.InstancedMesh | null)[]) {
  for (const m of ms) if (m) m.instanceMatrix.needsUpdate = true;
}

/** A drop onto the board: the height above rest at time t for a fall across [t0, t0 + each], or null before it. */
function drop(t: number, t0: number, each: number, from: number) {
  if (t < t0) return null;
  return (1 - settle(t, t0, t0 + each)) * from;
}

/** Places a group for a drop (or hides it before its turn). */
function dropGroup(g: THREE.Object3D | null, t: number, t0: number, each: number, from: number, x: number, y: number, z: number) {
  if (!g) return;
  const h = drop(t, t0, each, from);
  g.visible = h !== null;
  g.position.set(x, y + (h ?? 0), z);
}

/* ---------------------------------------------------------------- the board */

function Board({ kit, texture }: { kit: Kit; texture: THREE.Texture }) {
  const mats = useMemo(
    () => ({
      top: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }),
      ply: new THREE.MeshStandardMaterial({ color: "#dfc597", roughness: 0.78 }),
      plyDark: new THREE.MeshStandardMaterial({ color: "#bf9c6a", roughness: 0.8 }),
    }),
    [texture],
  );
  useLease(mats);
  const byRole: Record<string, THREE.Material> = { BoardPrint: mats.top, Ply: mats.ply, PlyDark: mats.plyDark };
  return (
    <group position={[BOARD_CX, 0, BOARD_CZ]}>
      {partGeometries(kit, "Proto_Board").map((p) => (
        <mesh key={p.role} geometry={p.geometry} material={byRole[p.role] ?? mats.ply} receiveShadow castShadow />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- the 40 filings */

/** Card i in loading order: a quarter at a time, its ten lanes back to front. */
const cardSlot = (i: number) => ({ q: Math.floor(i / FUNDS), k: i % FUNDS });

function poseCards(prints: (THREE.InstancedMesh | null)[], edge: THREE.InstancedMesh | null, t: number) {
  if (!edge) return;
  for (let i = 0; i < RATES.filings; i++) {
    const { q, k } = cardSlot(i);
    const print = prints[q];
    const h = drop(t, cardAt(i, RATES.filings), CARDS_IN.each, 7);
    if (h === null) {
      hideAt(edge, i);
      if (print) hideAt(print, k);
      continue;
    }
    const turn = (h / 7) * (k % 2 ? 0.35 : -0.35);
    setPose(edge, i, quarterX(q), TOP + h, laneZ(k), 0, turn, 0);
    if (print) setPose(print, k, quarterX(q), TOP + h, laneZ(k), 0, turn, 0);
  }
  commit(edge, ...prints);
}

function Cards({ kit, textures, clock }: { kit: Kit; textures: THREE.Texture[]; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      edge: new THREE.MeshStandardMaterial({ color: "#b7ab96", roughness: 0.88 }),
      prints: textures.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.82 })),
    }),
    [textures],
  );
  useLease(mats);
  const edgeGeo = partGeometry(kit, "Proto_Card", "CardEdge");
  const printGeo = partGeometry(kit, "Proto_Card", "CardPrint");
  const edgeRef = useRef<THREE.InstancedMesh>(null);
  const printRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useFrame(() => poseCards(printRefs.current, edgeRef.current, clock.shown));
  return (
    <>
      <instancedMesh ref={edgeRef} args={[edgeGeo, mats.edge, RATES.filings]} castShadow receiveShadow frustumCulled={false} />
      {mats.prints.map((m, q) => (
        <instancedMesh
          key={q}
          ref={(r) => {
            printRefs.current[q] = r;
          }}
          args={[printGeo, m, FUNDS]}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the ten funds' pieces */

/** The order the pieces leave around the hike: the pension funds first, then the hedge funds. */
const flightOrder = (k: number) => (isHedge(k) ? 5 + k : k - 5);

function piecePose(k: number, t: number): [number, number, number, number, number] | null {
  // Arriving on its lane.
  const arrive = PIECES_IN.from + k * PIECES_IN.gap;
  const h = drop(t, arrive, PIECES_IN.each, 14);
  if (h === null) return null;
  const f0 = flyAt(flightOrder(k));
  const home: V3 = [PIECE.x, TOP, laneZ(k)];
  if (t < f0) return [home[0], home[1] + h, home[2], 0, 0];
  // Around the hike: up over the board and the fin, into its tray.
  const d = DESTINATION[k];
  const end: V3 = [socketX(d.slot), TOP + TRAY.floor, socketZ(d.tray, isHedge(k))];
  const u = ease(t, f0, f0 + FLY.each);
  const x = home[0] + (end[0] - home[0]) * u;
  const z = home[2] + (end[2] - home[2]) * u;
  const y = home[1] + (end[1] - home[1]) * u + Math.sin(u * Math.PI) * 13;
  // Leaning into the flight.
  const lean = Math.sin(u * Math.PI) * 0.45;
  return [x, y, z, lean, Math.atan2(end[2] - home[2], end[0] - home[0])];
}

const across = new THREE.Vector3();

function posePieces(hedge: THREE.InstancedMesh | null, pension: THREE.InstancedMesh | null, t: number) {
  if (!hedge || !pension) return;
  for (let k = 0; k < FUNDS; k++) {
    const m = isHedge(k) ? hedge : pension;
    const i = isHedge(k) ? k : k - 5;
    const p = piecePose(k, t);
    if (!p) {
      hideAt(m, i);
      continue;
    }
    const [x, y, z, lean, heading] = p;
    // Leaning into the flight: a turn about the level axis square to the heading.
    across.set(Math.sin(heading), 0, -Math.cos(heading));
    m4.compose(ps.set(x, y, z), qt.setFromAxisAngle(across, lean), sc);
    m.setMatrixAt(i, m4);
  }
  commit(hedge, pension);
}

function Pieces({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      hedge: new THREE.MeshPhysicalMaterial({ color: "#2f3237", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      pension: new THREE.MeshPhysicalMaterial({ color: "#f1ede4", roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    }),
    [],
  );
  useLease(mats);
  const geo = partGeometry(kit, "Proto_Piece");
  const hedge = useRef<THREE.InstancedMesh>(null);
  const pension = useRef<THREE.InstancedMesh>(null);
  useFrame(() => posePieces(hedge.current, pension.current, clock.shown));
  return (
    <>
      <instancedMesh ref={hedge} args={[geo, mats.hedge, 5]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={pension} args={[geo, mats.pension, 5]} castShadow receiveShadow frustumCulled={false} />
    </>
  );
}

/* ---------------------------------------------------------------- the hike: a red fin */

function poseFin(plate: THREE.Object3D | null, all: THREE.Object3D | null, t: number) {
  if (!plate || !all) return;
  const r = settle(t, FIN_UP.from, FIN_UP.to);
  all.visible = t >= FIN_UP.from;
  plate.scale.y = Math.max(0.002, r);
}

function Fin({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      acrylic: new THREE.MeshPhysicalMaterial({ color: "#c8372d", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }),
      steel: metal("#c3c7cb", 0.3),
    }),
    [],
  );
  useLease(mats);
  const all = useRef<THREE.Group>(null);
  const plate = useRef<THREE.Group>(null);
  useFrame(() => poseFin(plate.current, all.current, clock.shown));
  // The kit's fin runs along Blender's Y, which is the site's Z: across the lanes as it stands.
  return (
    <group ref={all} position={[HIKE_X, TOP, FIN_CZ]} visible={false}>
      <group ref={plate}>
        {partGeometries(kit, "Proto_Fin", "Acrylic").map((p, i) => (
          <mesh key={i} geometry={p.geometry} material={mats.acrylic} castShadow receiveShadow />
        ))}
      </group>
      {partGeometries(kit, "Proto_Fin", "Steel").map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={mats.steel} castShadow receiveShadow />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- the bond market: a flag in Q2, and a thread */

function poseFlag(g: THREE.Object3D | null, t: number) {
  dropGroup(g, t, FLAG_IN.from, FLAG_IN.to - FLAG_IN.from, 16, FLAG.x, TOP, FLAG.z);
  if (!g) return;
  // Planted: a small sway that dies away.
  const w = span(t, FLAG_IN.to - 0.04, FLAG_IN.to + 0.16);
  g.rotation.z = Math.sin(w * Math.PI * 3) * 0.05 * (1 - w);
}

function Flag({ kit, texture, clock }: { kit: Kit; texture: THREE.Texture; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      steel: metal("#c3c7cb", 0.3),
      print: new THREE.MeshStandardMaterial({ map: texture, roughness: 0.72 }),
      back: new THREE.MeshStandardMaterial({ color: "#f3c514", roughness: 0.74 }),
    }),
    [texture],
  );
  useLease(mats);
  const byRole: Record<string, THREE.Material> = { Steel: mats.steel, FlagPrint: mats.print, FlagBack: mats.back };
  const ref = useRef<THREE.Group>(null);
  useFrame(() => poseFlag(ref.current, clock.shown));
  return (
    <group ref={ref} visible={false}>
      {partGeometries(kit, "Proto_Flag").map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={byRole[p.role] ?? mats.steel} castShadow receiveShadow />
      ))}
    </group>
  );
}

const THREAD_SEGMENTS = 72;
const THREAD_SIDES = 6;

function poseThread(m: THREE.Mesh | null, t: number) {
  if (!m) return;
  const g = ease(t, THREAD.from, THREAD.to);
  m.visible = g > 0.001;
  m.geometry.setDrawRange(0, Math.round(g * THREAD_SEGMENTS) * THREAD_SIDES * 6);
}

function Thread({ clock }: { clock: StoryClock }) {
  const parts = useMemo(() => {
    const pts = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...threadAt(i / 24)));
    return {
      geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), THREAD_SEGMENTS, 0.045, THREAD_SIDES, false),
      mat: new THREE.MeshStandardMaterial({ color: "#e8b400", roughness: 0.62 }),
    };
  }, []);
  useLease(parts);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => poseThread(ref.current, clock.shown));
  return <mesh ref={ref} geometry={parts.geo} material={parts.mat} castShadow visible={false} />;
}

/* ---------------------------------------------------------------- December to June: a sheet of yellow film */

function poseFilm(m: THREE.Mesh | null, t: number) {
  if (!m) return;
  const h = drop(t, FILM_IN.from, FILM_IN.to - FILM_IN.from, 6);
  m.visible = h !== null;
  m.position.y = FILM.y + (h ?? 0);
  m.rotation.z = (h ?? 0) * 0.008;
}

function Film({ clock }: { clock: StoryClock }) {
  const parts = useMemo(() => {
    const geo = new THREE.PlaneGeometry(FILM.x1 - FILM.x0, FILM.z1 - FILM.z0);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: "#ffd21f", roughness: 0.3, transparent: true, opacity: 0.2, depthWrite: false });
    return { geo, mat };
  }, []);
  useLease(parts);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => poseFilm(ref.current, clock.shown));
  return (
    <mesh
      ref={ref}
      geometry={parts.geo}
      material={parts.mat}
      position={[(FILM.x0 + FILM.x1) / 2, FILM.y, (FILM.z0 + FILM.z1) / 2]}
      renderOrder={2}
      visible={false}
    />
  );
}

/* ---------------------------------------------------------------- the counts: two strips of pins */

/** The pins, strip by strip: the yellow ones (funds that cut) first, so no pin stands for any one fund. */
const PIN_LIST = STRIPS.flatMap((s, strip) => Array.from({ length: 10 }, (_, hole) => ({ strip, hole, cut: hole < s.cut })));
const YELLOW = PIN_LIST.filter((p) => p.cut).length;

function poseTallies(strips: (THREE.Object3D | null)[], shafts: THREE.InstancedMesh | null, yellow: THREE.InstancedMesh | null, white: THREE.InstancedMesh | null, t: number) {
  STRIPS.forEach((s, j) => dropGroup(strips[j], t, STRIPS_IN.from + j * STRIPS_IN.gap, STRIPS_IN.each, 6, STRIP.cx, TOP, s.z));
  if (!shafts || !yellow || !white) return;
  let y = 0;
  let w = 0;
  PIN_LIST.forEach((p, i) => {
    const heads = p.cut ? yellow : white;
    const hi = p.cut ? y++ : w++;
    const h = drop(t, pinAt(p.strip, p.hole), PINS.each, 6);
    if (h === null) {
      hideAt(shafts, i);
      hideAt(heads, hi);
      return;
    }
    const at: V3 = [holeX(p.hole), TOP + STRIP.h - PIN.sink + h, STRIPS[p.strip].z];
    setPose(shafts, i, ...at);
    setPose(heads, hi, ...at);
  });
  commit(shafts, yellow, white);
}

function Tallies({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      wood: new THREE.MeshStandardMaterial({ color: "#e3cb9d", roughness: 0.7 }),
      steel: metal("#c3c7cb", 0.3),
      yellow: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.08 }),
      white: new THREE.MeshPhysicalMaterial({ color: "#f4f2ec", roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.08 }),
    }),
    [],
  );
  useLease(mats);
  const parts = { strip: partGeometries(kit, "Proto_Strip"), shaft: partGeometry(kit, "Proto_Pin", "Steel"), head: partGeometry(kit, "Proto_Pin", "PinHead"), ...mats };
  const strips = useRef<(THREE.Group | null)[]>([]);
  const shafts = useRef<THREE.InstancedMesh>(null);
  const yellow = useRef<THREE.InstancedMesh>(null);
  const white = useRef<THREE.InstancedMesh>(null);
  useFrame(() => poseTallies(strips.current, shafts.current, yellow.current, white.current, clock.shown));
  return (
    <>
      {STRIPS.map((s, j) => (
        <group
          key={j}
          ref={(g) => {
            strips.current[j] = g;
          }}
          visible={false}
        >
          {parts.strip.map((p, i) => (
            <mesh key={i} geometry={p.geometry} material={parts.wood} castShadow receiveShadow />
          ))}
        </group>
      ))}
      <instancedMesh ref={shafts} args={[parts.shaft, parts.steel, PIN_LIST.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={yellow} args={[parts.head, parts.yellow, YELLOW]} castShadow frustumCulled={false} />
      <instancedMesh ref={white} args={[parts.head, parts.white, PIN_LIST.length - YELLOW]} castShadow frustumCulled={false} />
    </>
  );
}

/* ---------------------------------------------------------------- around the hike: two trays */

function poseTrays(trays: (THREE.Object3D | null)[], t: number) {
  (["sold", "in"] as const).forEach((tray, j) => dropGroup(trays[j], t, TRAYS_IN.from + j * TRAYS_IN.gap, TRAYS_IN.each, 6, TRAY.cx, TOP, TRAYS[tray].z));
}

function Trays({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const mats = useMemo(() => ({ wood: new THREE.MeshStandardMaterial({ color: "#dcc293", roughness: 0.72 }) }), []);
  useLease(mats);
  const parts = { geos: partGeometries(kit, "Proto_Tray"), wood: mats.wood };
  const trays = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => poseTrays(trays.current, clock.shown));
  return (
    <>
      {[0, 1].map((j) => (
        <group
          key={j}
          ref={(g) => {
            trays.current[j] = g;
          }}
          visible={false}
        >
          {parts.geos.map((p, i) => (
            <mesh key={i} geometry={p.geometry} material={parts.wood} castShadow receiveShadow />
          ))}
        </group>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the database: 11 tables and a function */

/** Disc i's resting height: stacked, or spread up the spindle in the last step. */
function discY(i: number, spread: number) {
  return TOP + DB.base.h + DB.collar + i * (DB.pitch + (DB.spread - DB.pitch) * spread);
}

function poseDatabase(base: THREE.Object3D | null, discs: THREE.InstancedMesh | null, cap: THREE.Object3D | null, t: number) {
  const [b0, b1] = DB_IN.base;
  dropGroup(base, t, b0, b1 - b0, 10, DB.x, TOP, DB.z);
  const spread = ease(t, SPREAD.from, SPREAD.to);
  if (discs) {
    for (let i = 0; i < TABLES; i++) {
      const t0 = DB_IN.disc + i * DB_IN.gap;
      if (t < t0) {
        hideAt(discs, i);
        continue;
      }
      // Threaded onto the spindle from above its tip, sliding down to rest.
      const rest = discY(i, spread);
      const from = TOP + DB.spindle.h + 1.5;
      const y = from + (rest - from) * settle(t, t0, t0 + DB_IN.each);
      setPose(discs, i, DB.x, y, DB.z, 0, i * 0.7, 0);
    }
    commit(discs);
  }
  if (cap) {
    const [c0, c1] = DB_IN.cap;
    const rest = discY(TABLES - 1, spread) + DB.disc.h + 0.06;
    const k = settle(t, c0, c1);
    cap.visible = t >= c0;
    cap.position.set(DB.x, rest + (1 - k) * 6, DB.z);
    // Screwed down: a turn and a half as it lands.
    cap.rotation.y = (1 - k) * Math.PI * 3;
  }
}

function Database({ kit, clock }: { kit: Kit; clock: StoryClock }) {
  const mats = useMemo(
    () => ({
      ply: new THREE.MeshStandardMaterial({ color: "#dfc597", roughness: 0.74 }),
      steel: metal("#c3c7cb", 0.28),
      white: new THREE.MeshPhysicalMaterial({ color: "#f3f2ee", roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.06 }),
      yellow: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    }),
    [],
  );
  useLease(mats);
  const parts = { base: partGeometries(kit, "Proto_Base"), disc: partGeometry(kit, "Proto_Disc"), cap: partGeometries(kit, "Proto_Cap"), ...mats };
  const base = useRef<THREE.Group>(null);
  const discs = useRef<THREE.InstancedMesh>(null);
  const cap = useRef<THREE.Group>(null);
  useFrame(() => poseDatabase(base.current, discs.current, cap.current, clock.shown));
  return (
    <>
      <group ref={base} visible={false}>
        {parts.base.map((p, i) => (
          <mesh key={i} geometry={p.geometry} material={p.role === "Steel" ? parts.steel : parts.ply} castShadow receiveShadow />
        ))}
      </group>
      <instancedMesh ref={discs} args={[parts.disc, parts.white, TABLES]} castShadow receiveShadow frustumCulled={false} />
      <group ref={cap} visible={false}>
        {parts.cap.map((p, i) => (
          <mesh key={i} geometry={p.geometry} material={parts.yellow} castShadow receiveShadow />
        ))}
      </group>
    </>
  );
}


"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { DESK_COLORS, metal, plastic, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { floatCopy } from "@/components/v5/kit/gltf";
import { hold, type Pose, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { ratioText } from "@/lib/v5/teslaford";
import { LABELS } from "./labels";
import {
  BAL,
  FILING,
  FILINGS,
  LINE,
  PIN,
  PIVOT_Y,
  REPORT,
  ROW,
  SEAT,
  SHEET,
  STATEMENTS,
  THREADS,
  hookAt,
  pinPoint,
  sheetTop,
  wireY,
  type StatementId,
} from "./layout";
import { blank, paintDial, paintEdge, paintFiling, paintReport, paintStatement, type Fonts } from "./paint";
import { FLIGHT, PAIRS, STEP, W, beamAngle, flightAt, pairAt, ratioAt, weightLift } from "./steps";

const KIT = "/v5/models/teslaford-kit.glb";
const PIN_GLB = "/v5/models/map-pin.glb";

/*
 * Units: centimetres on the desk. The balance stands at the middle, the statements hang behind it, the filings lie
 * in front. Wide shots fit the stage's width (fit); on a narrower stage the camera stands back.
 */

type V3 = readonly [number, number, number];

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the look point (degrees) and its distance (cm). */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit = 1.15): Pose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

const BALANCE_LOOK: V3 = [BAL.x, 17.5, BAL.z];
const SHOTS: readonly Shot[] = [
  // Two filings in front of an empty balance and an empty line.
  ...hold(STEP.filings, aim([0, 19, 6], -13, 24, 168), aim([0, 19, 6], -9, 23, 164), 0, 0.97),
  // The statements come out of Tesla's filing and hang on the line: from high enough that the balance stays below them.
  ...hold(STEP.statements, aim([0, 35, -20], -6, 20, 142), aim([0, 35, -20], -2, 19, 138)),
  // Close on the links.
  ...hold(STEP.linked, aim([0, 36.5, -24], -7, 16, 88), aim([0, 36.5, -24], -3, 16, 86)),
  // The scale, low and square on, so the beam's turn reads true; both pans in, even on a phone.
  ...hold(STEP.profit, aim(BALANCE_LOOK, -7, 9, 98, 1.32), aim(BALANCE_LOOK, -4, 9, 95, 1.32)),
  ...hold(STEP.turnover, aim(BALANCE_LOOK, 6, 10, 97, 1.32), aim(BALANCE_LOOK, 3, 10, 94, 1.32)),
  ...hold(STEP.leverage, aim(BALANCE_LOOK, -5, 9, 98, 1.32), aim(BALANCE_LOOK, -2, 9, 95, 1.32)),
  // Everything, the report between the filings.
  ...hold(STEP.report, aim([0, 18, 8], -14, 27, 172), aim([0, 18, 8], -10, 26, 168), 0.24, 0.97),
];

export default function TeslafordScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="tf-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- the kit */

type Part = { geometry: THREE.BufferGeometry; role: string }[];
type Kit = Map<string, Part>;

/** Every Proto_ part of the kit at its true size (cm), one geometry per material. */
function useKit(): Kit {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out: Kit = new Map();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A part with several materials loads as a group Proto_X of meshes Proto_X_1...: walk up to the part.
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

/* ---------------------------------------------------------------- materials by role */

function glTFPrint(canvas: HTMLCanvasElement, gl: THREE.WebGLRenderer) {
  const t = printTexture(canvas, gl);
  // The kit's UVs follow glTF: v runs down the image.
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

function makeRoles(gl: THREE.WebGLRenderer) {
  const edgeMap = new THREE.CanvasTexture(paintEdge());
  edgeMap.wrapS = edgeMap.wrapT = THREE.RepeatWrapping;
  edgeMap.colorSpace = THREE.SRGBColorSpace;
  // A filing's 1.6 cm edge shows a line per sheet: 32 lines per 0.32 cm tile.
  edgeMap.repeat.set(1, FILING.h / 0.32);
  // Hanging paper catches the light at a slant, so its fibres stay faint.
  const sheet = () => withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f5f2ea"), gl), roughness: 0.84 }), SHEET.w, SHEET.h, 0.16);
  return {
    Ply: new THREE.MeshStandardMaterial({ color: "#e6d1a6", roughness: 0.74 }),
    PlyDark: new THREE.MeshStandardMaterial({ color: "#c7a674", roughness: 0.78 }),
    // Satin, not mirror: a fully metallic part shows the studio's dark walls, and a thin upright one reads as black.
    Steel: new THREE.MeshPhysicalMaterial({ color: "#c9cdd1", metalness: 0.5, roughness: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.3 }),
    PanSteel: new THREE.MeshPhysicalMaterial({ color: "#dcdfe2", metalness: 0.55, roughness: 0.2, clearcoat: 0.45, clearcoatRoughness: 0.15 }),
    // The balance's column and beam in white enamel, a presentation model's white.
    Enamel: new THREE.MeshPhysicalMaterial({ color: "#f0eee8", roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.2 }),
    Graphite: new THREE.MeshPhysicalMaterial({ color: "#3d4148", metalness: 0.35, roughness: 0.42, clearcoat: 0.3 }),
    // Satin graphite: dark against the paper and the mat by day, still clear of the mat at night.
    Weight: new THREE.MeshPhysicalMaterial({ color: "#34383e", metalness: 0.55, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
    Accent: new THREE.MeshPhysicalMaterial({ color: DESK_COLORS.yellow, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    Cord: new THREE.MeshStandardMaterial({ color: "#2a2723", roughness: 0.9 }),
    DialPrint: new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f2efe6"), gl), roughness: 0.55 }),
    ClipBlack: new THREE.MeshPhysicalMaterial({ color: "#1c1d20", metalness: 0.3, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    Paper: withFibres(new THREE.MeshStandardMaterial({ color: "#f3f0e8", roughness: 0.86 }), SHEET.w, SHEET.h, 0.35),
    SheetPrint: sheet(),
    ReportPrint: withFibres(new THREE.MeshStandardMaterial({ map: glTFPrint(blank("#f7f5ee"), gl), roughness: 0.85 }), SHEET.w, SHEET.h, 0.35),
    // One print per statement; the kit's SheetPrint role is swapped for these by id.
    income: sheet(),
    balance: sheet(),
    cash: sheet(),
    // The filings are drawn here, as boxes: a printed cover, the paper's edge, a plain back.
    teslaCover: withFibres(new THREE.MeshStandardMaterial({ map: printTexture(blank("#f6f3ec"), gl), roughness: 0.82 }), FILING.w, FILING.d, 0.35),
    fordCover: withFibres(new THREE.MeshStandardMaterial({ map: printTexture(blank("#f6f3ec"), gl), roughness: 0.82 }), FILING.w, FILING.d, 0.35),
    Edge: new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.9 }),
    Thread: new THREE.MeshStandardMaterial({ color: "#c8372d", roughness: 0.62 }),
    PinHead: plastic(DESK_COLORS.red),
    PinNeedle: metal("#cfd2d6", 0.22),
  };
}
type Roles = ReturnType<typeof makeRoles>;

/** The model's materials. Disposed a tick after unmount, and not at all if the same set mounts again at once (React's
 * development double mount): the scene compiles them off the main thread, and a disposed one would break that. */
function useRoles() {
  const gl = useThree((s) => s.gl);
  const roles = useMemo(() => makeRoles(gl), [gl]);
  const pending = useRef<{ of: object; timer: number } | null>(null);
  useEffect(() => {
    if (pending.current?.of === roles) {
      window.clearTimeout(pending.current.timer);
      pending.current = null;
    }
    return () => {
      pending.current = { of: roles, timer: window.setTimeout(() => disposeRoles(roles), 0) };
    };
  }, [roles]);
  return roles;
}

function disposeRoles(roles: Roles) {
  for (const m of Object.values(roles)) {
    (m as THREE.MeshStandardMaterial).map?.dispose();
    m.dispose();
  }
}

/** Swaps a print in for its stand-in. The stand-in's storage on the GPU is one pixel and cannot grow, so the texture
 * is released first and allocated again at the print's size on its next upload. */
function setPrint(t: THREE.Texture | null, canvas: HTMLCanvasElement) {
  if (!t) return;
  t.dispose();
  t.image = canvas;
  t.needsUpdate = true;
}

/** Paints the prints into their materials, one per task, so the scene never holds the main thread for long. */
async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean) {
  const px = narrow ? 26 : 40;
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    [roles.income.map, () => paintStatement("income", fonts, px)],
    [roles.balance.map, () => paintStatement("balance", fonts, px)],
    [roles.cash.map, () => paintStatement("cash", fonts, px)],
    [roles.DialPrint.map, () => paintDial(fonts, narrow ? 100 : 150)],
    [roles.teslaCover.map, () => paintFiling("Tesla, Inc.", fonts, narrow ? 20 : 28)],
    [roles.fordCover.map, () => paintFiling("Ford Motor Company", fonts, narrow ? 20 : 28)],
    [roles.ReportPrint.map, () => paintReport(fonts, narrow ? 22 : 32)],
  ];
  for (const [tex, paint] of jobs) {
    await yieldToMain();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

const mat = (roles: Roles, role: string) => (roles as unknown as Record<string, THREE.Material>)[role] ?? roles.Paper;

function PartMesh({ part, roles, swap, shadows = true }: { part: Part | undefined; roles: Roles; swap?: Record<string, THREE.Material>; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <mesh key={k} geometry={prim.geometry} material={swap?.[prim.role] ?? mat(roles, prim.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the world */

/** Anchors that move with the model (the beam's ends) are arrays the frame loop rewrites before the labels read them. */
function makeAnchors() {
  const a = new Map<string, [number, number, number]>();
  const fl = (i: 0 | 1): [number, number, number] => [FILINGS[i].x, FILING.h + 0.6, FILINGS[i].z - FILING.d / 2 + 3.5];
  a.set("tsla10k", fl(0));
  a.set("f10k", fl(1));
  for (const s of STATEMENTS) a.set(s.id, [s.x, wireY(s.x) + 1.6, LINE.z]);
  // Labels sit above their anchors: these stand clear of the rows they name.
  a.set("ni", pinPoint(0, -(SHEET.w / 2 - PIN.inset), ROW.netIncome - 0.65, PIN.out + 0.6));
  a.set("eq", pinPoint(-24.3, SHEET.w / 2 - PIN.inset - 4.5, ROW.equity + 1.55, 0.5));
  a.set("cfo", pinPoint(24.3, SHEET.w / 2 - 3.2, ROW.cashOps, 0.5));
  a.set("ratio", [BAL.x, PIVOT_Y + 8.6, BAL.z]);
  a.set("tesla", [BAL.x - 20, PIVOT_Y + 3, BAL.z]);
  a.set("ford", [BAL.x + 20, PIVOT_Y + 3, BAL.z]);
  a.set("report", [REPORT.x, 0.4, REPORT.z - 6]);
  return a;
}

/** The labels over the beam's ends ride with it. */
function moveEndAnchors(anchors: Map<string, [number, number, number]>, t: number) {
  const a = beamAngle(t);
  for (const [id, s] of [["tesla", -1], ["ford", 1]] as const) {
    const [x, y] = hookAt(s, a);
    const p = anchors.get(id);
    if (!p) continue;
    p[0] = BAL.x + x;
    p[1] = y + 4.2;
    p[2] = BAL.z;
  }
}

function World({ stage, clock }: Pick<SceneProps, "stage" | "clock">) {
  const dark = useDarkTheme();
  const narrow = useNarrow();
  const fonts = useDeskFonts(stage);
  const kit = useKit();
  const roles = useRoles();
  const anchors = useMemo(() => makeAnchors(), []);
  const { pointer, look } = useStoryWorld({
    stage,
    clock,
    shots: SHOTS,
    labels: LABELS,
    anchors,
    name: "teslaford",
    warm: [fonts],
    text: (id, t) => {
      if (id !== "ratio" && id !== "tesla" && id !== "ford") return null;
      const p = PAIRS[ratioAt(t)].ratio;
      if (id === "ratio") return p.name;
      return id === "tesla" ? `Tesla ${ratioText(p.tesla)}` : `Ford ${ratioText(p.ford)}`;
    },
  });
  // Before the labels are placed (they run at priority 0), after the clock has moved (-1).
  useFrame(() => moveEndAnchors(anchors, clock.shown), -0.5);
  useEffect(() => {
    if (!fonts) return;
    let live = true;
    paintPrints(roles, fonts, narrow, () => live);
    return () => {
      live = false;
    };
  }, [fonts, roles, narrow]);
  return (
    <>
      {/* A high sun in front: the sheets hang facing the camera, and a low sun from behind would leave their prints in shadow. */}
      <DeskLights dark={dark} pointer={pointer} areaW={100} areaH={92} sun={[-34, 58]} lampRest={() => [look.x, look.z]} />
      {/* A soft fill from the front, as a studio would hang one: the studio's light comes from above, and the hanging
          sheets face the camera (at night the lamp stands behind them). No shadows of its own. */}
      <directionalLight position={[12, 46, 120]} intensity={dark ? 0.42 : 0.95} color={dark ? "#ffe6c2" : "#fffaf2"} />
      <Balance kit={kit} roles={roles} clock={clock} />
      <Line kit={kit} roles={roles} clock={clock} />
      <Filings roles={roles} />
      <Report kit={kit} roles={roles} clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- the balance */

type BalanceHandles = {
  beam: THREE.Group | null;
  pans: (THREE.Group | null)[];
  weights: (THREE.Group | null)[];
};

function poseBalance(h: BalanceHandles, t: number) {
  const a = beamAngle(t);
  if (h.beam) h.beam.rotation.z = a;
  const k = pairAt(t);
  ([-1, 1] as const).forEach((s, i) => {
    const pan = h.pans[i];
    const w = h.weights[i];
    if (pan) {
      const [x, y] = hookAt(s, a);
      pan.position.set(x, y, 0);
    }
    if (!w) return;
    w.visible = k >= 0;
    if (k < 0) return;
    w.position.y = SEAT + weightLift(k, t);
    w.scale.y = PAIRS[k].heights[i];
  });
}

function Balance({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const h = useRef<BalanceHandles>({ beam: null, pans: [null, null], weights: [null, null] });
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    poseBalance(h.current, t);
  });
  const pan = kit.get("Proto_Pan");
  const weight = kit.get("Proto_Weight");
  return (
    <group position={[BAL.x, 0, BAL.z]}>
      <PartMesh part={kit.get("Proto_Plinth")} roles={roles} />
      <PartMesh part={kit.get("Proto_Pillar")} roles={roles} swap={{ Steel: roles.Enamel }} />
      <group
        ref={(g) => {
          h.current.beam = g;
        }}
        position={[0, PIVOT_Y, 0]}
      >
        <PartMesh part={kit.get("Proto_Beam")} roles={roles} swap={{ Steel: roles.Enamel }} />
      </group>
      {[0, 1].map((i) => (
        <group
          key={i}
          ref={(g) => {
            h.current.pans[i] = g;
          }}
          position={[i === 0 ? -20.1 : 20.1, PIVOT_Y - 1.45, 0]}
        >
          <PartMesh part={pan} roles={roles} />
          <group
            ref={(g) => {
              h.current.weights[i] = g;
            }}
            visible={false}
          >
            <PartMesh part={weight} roles={roles} />
          </group>
        </group>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- the line: posts, wire, clips, statements, links */

const FILING_T = FILINGS[0];
const pa = new THREE.Vector3();
const pb = new THREE.Vector3();

/** A statement's top edge and turn at t: lying flat inside Tesla's filing, pulled out of its far edge, then carried up
 * to its clip, where it swings a little and hangs still. False before it leaves. */
function placeSheet(g: THREE.Object3D, order: number, x: number, t: number) {
  const f0 = flightAt(order);
  const s = (t - f0) / FLIGHT;
  g.visible = s > 0;
  if (s <= 0) return;
  const [hx, hy, hz] = sheetTop(x);
  if (s >= 1) {
    const k = t - (f0 + FLIGHT);
    g.position.set(hx, hy, hz);
    g.rotation.set(0.17 * Math.exp(-k * 26) * Math.sin(k * 64), 0, 0.03 * Math.exp(-k * 26) * Math.sin(k * 41));
    return;
  }
  // In the filing's frame: the top edge starts just inside the far edge, half way up the stack.
  const c = Math.cos(FILING_T.yaw);
  const n = Math.sin(FILING_T.yaw);
  const local = (lz: number): [number, number] => [FILING_T.x + lz * n, FILING_T.z + lz * c];
  const slide = 13 * ease(s, 0, 0.3);
  const [sx, sz] = local(-FILING.d / 2 + 0.6 - slide);
  if (s < 0.3) {
    g.position.set(sx, FILING.h * 0.55, sz);
    g.rotation.set(-Math.PI / 2, FILING_T.yaw, 0, "YXZ");
    return;
  }
  const k = ease(s, 0.3, 1);
  pa.set(sx, FILING.h * 0.55, sz);
  pb.set(hx, hy, hz);
  pa.lerp(pb, k);
  // Carried in an arc, a little higher than where it hangs.
  pa.y += Math.sin(k * Math.PI) * 9;
  g.position.copy(pa);
  g.rotation.set(-Math.PI / 2 * (1 - settle(s, 0.3, 0.95)), FILING_T.yaw * (1 - k), Math.sin(k * Math.PI) * 0.12, "YXZ");
}

/** A pin pushed into a sheet over [a, b]: comes in from the front and stops with its needle through the paper. */
function placePin(g: THREE.Object3D, at: readonly [number, number, number], w: readonly [number, number], t: number) {
  const k = settle(t, w[0], w[1]);
  g.visible = t >= w[0];
  // The pin's needle runs along -Y in its own frame: turned to point into the sheet (-Z).
  g.position.set(at[0], at[1], at[2] + PIN.out - 2.15 + (1 - k) * 5);
}

/** Draws the first fraction of a thread, from the income statement outward. */
function drawThread(m: THREE.Mesh | null, g: number, segments: number, radial: number) {
  if (!m) return;
  m.visible = g > 0.002;
  m.geometry.setDrawRange(0, Math.round(g * segments) * radial * 6);
}

const THREAD_SEG = 40;
const THREAD_RAD = 6;

function Line({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const sheets = useRef<(THREE.Group | null)[]>([]);
  const pins = useRef<(THREE.Group | null)[]>([]);
  const threads = useRef<(THREE.Mesh | null)[]>([]);
  const last = useRef(Number.NaN);
  const { scene: pinScene } = useGLTF(PIN_GLB, false, true);
  const parts = useMemo(() => {
    const half = LINE.postX - LINE.eyeX;
    const pts = Array.from({ length: 25 }, (_, i) => {
      const x = -half + (2 * half * i) / 24;
      return new THREE.Vector3(x, wireY(x), LINE.z);
    });
    const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.08, 6);
    // The four pins: the income statement's two, then the balance sheet's and the cash flow's.
    const pinAt = THREADS.flatMap((th) => [th.from, th.to]).map((p) => pinPoint(p.sheet, p.across, p.row, 0));
    const tie = (p: { sheet: number; across: number; row: number }) => {
      const [x, y, z] = pinPoint(p.sheet, p.across, p.row, PIN.tie);
      return new THREE.Vector3(x, y, z);
    };
    const threadGeos = THREADS.map((th) => {
      const a = tie(th.from);
      const b = tie(th.to);
      // Taut between the pins, with a little sag.
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.35, 0.25));
      return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), THREAD_SEG, 0.06, THREAD_RAD);
    });
    return { wire, pinAt, threadGeos };
  }, []);
  useEffect(
    () => () => {
      parts.wire.dispose();
      for (const g of parts.threadGeos) g.dispose();
    },
    [parts],
  );
  const pinModels = useMemo(
    () =>
      parts.pinAt.map(() => {
        const c = pinScene.clone(true);
        c.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
            o.material = role === "Metal" ? roles.PinNeedle : roles.PinHead;
            o.castShadow = true;
          }
        });
        return c;
      }),
    [pinScene, roles, parts],
  );
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    STATEMENTS.forEach((s, i) => {
      const g = sheets.current[i];
      if (g) placeSheet(g, s.flight, s.x, t);
    });
    parts.pinAt.forEach((at, i) => {
      const g = pins.current[i];
      // Pins 0 and 2 are the income statement's; 1 and 3 are at the far ends.
      if (g) placePin(g, at, i % 2 === 0 ? W.pinsNear : W.pinsFar, t);
    });
    W.threads.forEach((w, i) => drawThread(threads.current[i], span(t, w[0], w[1]), THREAD_SEG, THREAD_RAD));
  });
  const post = kit.get("Proto_Post");
  const clip = kit.get("Proto_Clip");
  const sheet = kit.get("Proto_Sheet");
  return (
    <group>
      <group position={[-LINE.postX, 0, LINE.z]}>
        <PartMesh part={post} roles={roles} />
      </group>
      <group position={[LINE.postX, 0, LINE.z]} rotation-y={Math.PI}>
        <PartMesh part={post} roles={roles} />
      </group>
      <mesh geometry={parts.wire} material={roles.Steel} castShadow />
      {STATEMENTS.map((s) => (
        <group key={s.id} position={[s.x, wireY(s.x), LINE.z]}>
          <PartMesh part={clip} roles={roles} />
        </group>
      ))}
      {STATEMENTS.map((s, i) => (
        <group
          key={s.id}
          ref={(g) => {
            sheets.current[i] = g;
          }}
          visible={false}
        >
          <PartMesh part={sheet} roles={roles} swap={{ SheetPrint: roles[s.id as StatementId] }} />
        </group>
      ))}
      {pinModels.map((p, i) => (
        <group
          key={i}
          ref={(g) => {
            pins.current[i] = g;
          }}
          rotation-x={Math.PI / 2}
          visible={false}
        >
          <primitive object={p} />
        </group>
      ))}
      {parts.threadGeos.map((g, i) => (
        <mesh
          key={i}
          ref={(m) => {
            threads.current[i] = m;
          }}
          geometry={g}
          material={roles.Thread}
          castShadow
          visible={false}
        />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- the filings and the report */

function Filings({ roles }: { roles: Roles }) {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(FILING.w, FILING.h, FILING.d);
    g.translate(0, FILING.h / 2, 0);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  // Box faces: +x, -x, +y (the cover), -y, +z, -z.
  const mats = useMemo(
    () => [
      [roles.Edge, roles.Edge, roles.teslaCover, roles.Paper, roles.Edge, roles.Edge],
      [roles.Edge, roles.Edge, roles.fordCover, roles.Paper, roles.Edge, roles.Edge],
    ],
    [roles],
  );
  return (
    <>
      {FILINGS.map((f, i) => (
        <mesh key={f.id} geometry={geo} material={mats[i]} position={[f.x, 0, f.z]} rotation-y={f.yaw} castShadow receiveShadow />
      ))}
    </>
  );
}

function placeReport(g: THREE.Object3D, t: number) {
  const s = span(t, W.report[0], W.report[1]);
  g.visible = s > 0;
  // Set down flat; paper drifts a little on the way.
  const k = settle(s, 0, 1);
  g.position.set(REPORT.x + Math.sin(s * Math.PI * 2) * 0.8 * (1 - s), (1 - k) * 12, REPORT.z + (1 - k) * 3);
  g.rotation.set((1 - k) * 0.22, REPORT.yaw + (1 - k) * 0.35, 0);
}

function Report({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) placeReport(ref.current, clock.shown);
  });
  return (
    <group ref={ref} visible={false}>
      <PartMesh part={kit.get("Proto_Report")} roles={roles} />
    </group>
  );
}

useGLTF.preload(KIT, false, true);

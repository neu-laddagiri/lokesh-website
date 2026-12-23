"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useDarkTheme, useDeskFonts, useNarrow, yieldToMain } from "@/components/v4/desk/kit/hooks";
import { DeskCanvas, DeskLights } from "@/components/v4/desk/kit/stage";
import { floatCopy } from "@/components/v5/kit/gltf";
import { hold, type Pose as CamPose, type Shot } from "@/components/v5/story/camera";
import { settle, type StoryClock } from "@/components/v5/story/clock";
import type { SceneProps } from "@/components/v5/story/model-stage";
import { useStoryWorld } from "@/components/v5/story/use-story-world";
import { SEOUL_NYC as S } from "@/lib/v5/seoulnyc";
import {
  GUESTS,
  PROTESTERS,
  RESIDENTS_SEOUL,
  VISITORS_DESKTOP,
  VISITORS_PHONE,
  familiesHome,
  familyPose,
  guestPose,
  hanokDrop,
  innDrop,
  protesterPose,
  rowRise,
  visitorPose,
  type Pose,
} from "./crowd";
import { Dial, Norms, Rack, Timelines, cursorYear, eventText, onPlate, type Anchor } from "./instruments";
import { LABELS } from "./labels";
import {
  BROWNSTONES,
  BUILD_LINE,
  CARD,
  CONTEXT,
  CONTOURS,
  CROSS,
  DIAL,
  GROUND,
  INN,
  INN_LOT,
  LANE,
  LANE_LEN,
  LISTED,
  LOT,
  LOTS,
  NORMS,
  PLATE,
  RACK,
  SITES,
  STAYING,
  STREET,
  TOP,
  TOWER,
  YEARS,
  hill,
  laneAt,
  levelAt,
  yearX,
  type HanokKind,
} from "./layout";
import { paintDial, paintPlate, paintTile, type Fonts } from "./paint";
import { HIDDEN, Instanced, PartMesh, place, setPrint, useRoles, writeInstances, type Kit, type Roles } from "./parts";
import { STEP, W } from "./steps";

const KIT = "/v5/models/seoulnyc-kit.glb";

/*
 * Units: centimetres on the desk. The plinth's top is at TOP; both sites' street level at GROUND. Wide shots fit the
 * stage's width (fit); on a narrower stage the camera stands back.
 */

type V3 = readonly [number, number, number];

/** A pose from what it looks at, the camera's bearing (degrees; 0 is straight in front, negative from the left), its
 * height above the look point (degrees) and its distance (cm). */
function aim(look: V3, bearing: number, elevation: number, dist: number, fit = 1.2): CamPose {
  const a = (bearing * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return {
    pos: [look[0] + dist * Math.cos(e) * Math.sin(a), look[1] + dist * Math.sin(e), look[2] + dist * Math.cos(e) * Math.cos(a)],
    look,
    fit,
  };
}

const WHOLE: V3 = [0, 5, -4];
const LANE_LOOK: V3 = [-21.5, 6.2, -4];
const STREET_LOOK: V3 = [21, 7, -6];
const PROTESTS: V3 = [0.6, 5.4, 8.4];
const SHOTS: readonly Shot[] = [
  // The whole board: two sites on one plinth, the rail between them.
  ...hold(STEP.question, aim(WHOLE, -12, 38, 150, 1.3), aim(WHOLE, -8, 37, 146, 1.3), 0, 0.97),
  // Along the timeline rail at the plinth's front edge: Seoul's plate, then New York's, as each cursor runs.
  ...hold(STEP.roots, aim([-20, 5.0, 29.4], -4, 25, 56, 1.0), aim([20, 5.0, 29.4], 4, 25, 56, 1.0), 0.12, 0.97),
  // Over the axis: the deck's norms, a pair of tiles to a row.
  ...hold(STEP.norms, aim([3.5, 4.6, 20], -6, 52, 64, 1.2), aim([3.5, 4.6, 20], -2, 52, 62, 1.2)),
  // Up the Bukchon lane from its foot, high enough to see into the courtyards.
  ...hold(STEP.seoul, aim(LANE_LOOK, -10, 44, 80, 0.95), aim(LANE_LOOK, -6, 43, 77, 0.95)),
  // Up the Brooklyn street, the key rack to the right.
  ...hold(STEP.nyc, aim(STREET_LOOK, 10, 32, 86, 0.95), aim(STREET_LOOK, 6, 32, 83, 0.95)),
  // The front of both sites, either side of the axis, where the protests gather.
  ...hold(STEP.voice, aim(PROTESTS, -5, 31, 47, 1.0), aim(PROTESTS, 1, 31, 45, 1.0)),
  // Everything: the curfew dial on the left, the rack on the right.
  ...hold(STEP.responses, aim([0, 5, -1], 8, 38, 152, 1.3), aim([0, 5, -1], 4, 37, 148, 1.3), 0.2, 0.97),
];

export default function SeoulnycScene({ stage, clock, onReady }: SceneProps) {
  return (
    <DeskCanvas stage={stage} className="snyc-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- the kit */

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

/** Paints the prints into their materials, one per task, so the scene never holds the main thread for long. */
async function paintPrints(roles: Roles, fonts: Fonts, narrow: boolean, alive: () => boolean) {
  const px = narrow ? 30 : 46;
  const jobs: [THREE.Texture | null, () => HTMLCanvasElement][] = [
    [roles.plateSeoul.map, () => paintPlate("seoul", fonts, px)],
    [roles.plateNyc.map, () => paintPlate("nyc", fonts, px)],
    [roles.dial.map, () => paintDial(fonts, narrow ? 56 : 90)],
    // The norms' tiles, row by row: Seoul's, then New York's (the order of roles.norm0 to norm5).
    ...S.norms.flatMap((row, r) =>
      [row.seoul, row.nyc].map(([word, note], k): [THREE.Texture | null, () => HTMLCanvasElement] => [
        (roles[`norm${r * 2 + k}` as keyof Roles] as THREE.MeshStandardMaterial).map,
        () => paintTile(word, note, fonts, px),
      ]),
    ),
  ];
  for (const [tex, paint] of jobs) {
    await yieldToMain();
    if (!alive()) return;
    setPrint(tex, paint());
  }
}

/* ---------------------------------------------------------------- the world */

function makeAnchors() {
  const a = new Map<string, Anchor>();
  const mid = laneAt(LANE_LEN * 0.62);
  a.set("seoul", [mid.x, GROUND + 6.2, mid.z]);
  a.set("nyc", [TOWER.x, TOP + CARD + TOWER.h + 2.2, TOWER.z]);
  a.set("tlSeoul", onPlate(yearX("seoul", YEARS.from), PLATE.h / 2 + 0.7, 0.6));
  a.set("tlNyc", onPlate(yearX("nyc", YEARS.from), PLATE.h / 2 + 0.7, 0.6));
  // Right of New York's tiles, where the plinth is clear.
  const rowLabelX = NORMS.gap + NORMS.len + 4.0;
  a.set("coll", [rowLabelX, TOP + 1.0, NORMS.rows[0]]);
  a.set("power", [rowLabelX, TOP + 1.0, NORMS.rows[1]]);
  a.set("context", [rowLabelX, TOP + 1.0, NORMS.rows[2]]);
  // Between the two homes whose families stay.
  const [a0, a1] = STAYING.map((i) => LOTS[i]);
  a.set("street", [(a0.x + a1.x) / 2, GROUND + Math.max(a0.level, a1.level) + 3.0, (a0.z + a1.z) / 2]);
  const far = laneAt(LANE_LEN * 0.66);
  a.set("visitors", [far.x, GROUND + 5.4, far.z]);
  a.set("listings", [RACK.x, TOP + 13.2, RACK.z - 1.5]);
  const home = BROWNSTONES[LISTED[1]];
  a.set("guests", [home.x, GROUND + 6.3, home.z]);
  a.set("protest", [-6.6, GROUND + 2.2, 9.6]);
  a.set("tenants", [4.3, GROUND + 3.0, 9.2]);
  a.set("owners", [8.8, GROUND + 1.9, 10.0]);
  a.set("innGuests", [INN.x, GROUND + INN.level + 3.2, INN.z]);
  a.set("curfew", [DIAL.x, TOP + 5.8, DIAL.z - 2]);
  a.set("ll18", [RACK.x, TOP + 13.6, RACK.z - 2]);
  a.set("hotel", [TOWER.x, TOP + CARD + TOWER.h + 2.2, TOWER.z]);
  return a;
}

/** The timeline labels ride their cursors. */
function moveAnchors(anchors: Map<string, Anchor>, t: number) {
  const s = anchors.get("tlSeoul");
  const n = anchors.get("tlNyc");
  if (s) s[0] = yearX("seoul", cursorYear("seoul", t));
  if (n) n[0] = yearX("nyc", cursorYear("nyc", t));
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
    name: "seoulnyc",
    warm: [fonts],
    text: (id, t) => {
      if (id === "tlSeoul") return eventText("seoul", t);
      if (id === "tlNyc") return eventText("nyc", t);
      if (id === "street") return familiesHome(t) > 2 ? "One street, 30 homes" : "30 homes, 2 local families";
      return null;
    },
  });
  // Before the labels are placed (they run at priority 0), after the clock has moved (-1).
  useFrame(() => moveAnchors(anchors, clock.shown), -0.5);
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
      {/* A high sun in front: the tower and the houses face the camera, and a low sun from behind would leave them dark. */}
      <DeskLights dark={dark} pointer={pointer} areaW={88} areaH={80} sun={[-36, 56]} lampRest={() => [look.x, look.z]} />
      {/* By night the lamp hangs behind what it lights: a soft fill from the front keeps the fronts readable. */}
      {dark ? <directionalLight position={[-20, 60, 130]} intensity={0.85} color="#ffe8c6" /> : null}
      <Base kit={kit} roles={roles} />
      <Timelines roles={roles} clock={clock} />
      <Hill roles={roles} />
      <Brooklyn roles={roles} />
      <Hanoks kit={kit} roles={roles} clock={clock} />
      <Rows kit={kit} roles={roles} clock={clock} />
      <People kit={kit} roles={roles} clock={clock} narrow={narrow} />
      <Norms roles={roles} clock={clock} />
      <Dial roles={roles} clock={clock} />
      <Rack roles={roles} clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- the plinth and the rail */

function Base({ kit, roles }: { kit: Kit; roles: Roles }) {
  return (
    <>
      <PartMesh part={kit.get("Proto_Plinth")} set={roles.plain} />
      <group position={[0, TOP, 0]}>
        <PartMesh part={kit.get("Proto_Rail")} set={roles.plain} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- Seoul's hillside: the site card, the contours, the lane */

/** The contour at `level` as the edge of the region uphill of it: z of the edge for each x, or null where the whole
 * column is below it. Rising toward -z, so the region is z <= edge. */
function contourEdge(level: number, x: number) {
  const { z0, z1 } = SITES.seoul;
  if (hill(x, z0) < level) return null;
  if (hill(x, z1) >= level) return z1;
  let lo: number = z0;
  let hi: number = z1;
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    if (hill(x, mid) >= level) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** One card per contour, cut along its edge, stacked from the site's base card. */
function hillGeometry() {
  const { x0, x1, z0, z1 } = SITES.seoul;
  const geos: THREE.BufferGeometry[] = [];
  const base = new THREE.BoxGeometry(x1 - x0, CARD, z1 - z0).translate((x0 + x1) / 2, TOP + CARD / 2, (z0 + z1) / 2);
  geos.push(base.toNonIndexed());
  base.dispose();
  for (let k = 1; k <= CONTOURS; k++) {
    const level = k * CARD;
    const pts: [number, number][] = [];
    let xEnd: number = x1;
    for (let x: number = x0; x <= x1 + 1e-6; x += 0.5) {
      const e = contourEdge(level, x);
      if (e === null) {
        // Find where the edge meets the back of the site, between the last column and this one.
        let lo = x - 0.5;
        let hi = x;
        for (let i = 0; i < 24; i++) {
          const mid = (lo + hi) / 2;
          if (hill(mid, z0) >= level) lo = mid;
          else hi = mid;
        }
        xEnd = lo;
        break;
      }
      pts.push([x, e]);
    }
    if (pts.length < 2) continue;
    // The shape lies in (x, -z): extruded upward once turned.
    const shape = new THREE.Shape();
    shape.moveTo(x0, -z0);
    shape.lineTo(xEnd, -z0);
    for (let i = pts.length - 1; i >= 0; i--) shape.lineTo(pts[i][0], -pts[i][1]);
    shape.closePath();
    // ExtrudeGeometry is already non-indexed.
    const g = new THREE.ExtrudeGeometry(shape, { depth: CARD, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, GROUND + (k - 1) * CARD, 0);
    geos.push(g);
  }
  const out = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return out;
}

/** The lane's paving: small cells along it, each on the contour under it, so it steps up with the hill. */
function pavingGeometry() {
  const pos: number[] = [];
  const corner = (s: number, u: number) => laneAt(s, u);
  const step = 0.36;
  for (let s = -0.15; s < LANE_LEN + 0.4; s += step) {
    for (const [u0, u1] of [
      [-LANE.half, 0],
      [0, LANE.half],
    ]) {
      const c = corner(s + step / 2, (u0 + u1) / 2);
      const y = GROUND + levelAt(c.x, c.z) + 0.014;
      const a = corner(s, u0);
      const b = corner(s, u1);
      const cc = corner(s + step, u1);
      const d = corner(s + step, u0);
      pos.push(a.x, y, a.z, b.x, y, b.z, cc.x, y, cc.z, a.x, y, a.z, cc.x, y, cc.z, d.x, y, d.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // Both triangles of a cell face up whichever way they were wound.
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

function Hill({ roles }: { roles: Roles }) {
  const parts = useMemo(() => ({ hill: hillGeometry(), paving: pavingGeometry() }), []);
  useEffect(
    () => () => {
      parts.hill.dispose();
      parts.paving.dispose();
    },
    [parts],
  );
  return (
    <>
      <mesh geometry={parts.hill} material={roles.Card} castShadow receiveShadow />
      <mesh geometry={parts.paving} material={roles.Paving} receiveShadow />
    </>
  );
}

/* ---------------------------------------------------------------- Brooklyn: the site card and the streets */

function brooklynGeometry() {
  const { x0, x1, z0, z1 } = SITES.nyc;
  const base = new THREE.BoxGeometry(x1 - x0, CARD, z1 - z0).translate((x0 + x1) / 2, TOP + CARD / 2, (z0 + z1) / 2);
  const slab = (ax: number, bx: number, az: number, bz: number, h: number, lift = 0) =>
    new THREE.BoxGeometry(bx - ax, h, bz - az).translate((ax + bx) / 2, GROUND + lift + h / 2, (az + bz) / 2);
  const cz0 = CROSS.z0 - CROSS.w;
  const roads = [
    // The street, from the site's front to the far side of the cross street, and the cross street.
    slab(STREET.x - STREET.road / 2, STREET.x + STREET.road / 2, cz0, z1, 0.012),
    slab(x0, x1, cz0 + 0.6, CROSS.z0 - 0.6, 0.012),
  ];
  const walks = [
    // Sidewalks along both sides of the street, raised a curb's height.
    slab(BUILD_LINE[0], STREET.x - STREET.road / 2, CROSS.z0 - 0.6, z1, 0.07),
    slab(STREET.x + STREET.road / 2, BUILD_LINE[1], CROSS.z0 - 0.6, z1, 0.07),
    // And along the cross street, the hotel's side and the rows' side.
    slab(x0, STREET.x - STREET.road / 2, CROSS.z0 - 0.6, CROSS.z0, 0.07),
    slab(STREET.x + STREET.road / 2, x1, CROSS.z0 - 0.6, CROSS.z0, 0.07),
    slab(x0, x1, cz0, cz0 + 0.6, 0.07),
  ];
  // The neighbouring blocks, as plain massing.
  const context = CONTEXT.map((b) => slab(b.x0, b.x1, b.z0, b.z1, b.h));
  const merge = (list: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(list);
    for (const l of list) l.dispose();
    return g;
  };
  return { base, roads: merge(roads), walks: merge(walks), context: merge(context) };
}

function Brooklyn({ roles }: { roles: Roles }) {
  const parts = useMemo(() => brooklynGeometry(), []);
  useEffect(
    () => () => {
      parts.base.dispose();
      parts.roads.dispose();
      parts.walks.dispose();
      parts.context.dispose();
    },
    [parts],
  );
  return (
    <>
      <mesh geometry={parts.base} material={roles.Card} castShadow receiveShadow />
      <mesh geometry={parts.context} material={roles.Massing} castShadow receiveShadow />
      <mesh geometry={parts.roads} material={roles.Road} receiveShadow />
      <mesh geometry={parts.walks} material={roles.Walk} receiveShadow />
    </>
  );
}

/* ---------------------------------------------------------------- the hanoks */

const BY_KIND: Record<HanokKind, number[]> = { A: [], B: [], C: [] };
for (const lot of LOTS) BY_KIND[lot.kind].push(lot.i);

function hanokPose(kind: HanokKind, i: number, t: number, m: THREE.Matrix4) {
  const lot = LOTS[BY_KIND[kind][i]];
  const drop = hanokDrop(lot.order, t);
  if (drop < 0) return false;
  place(m, lot.x, GROUND + lot.level + drop, lot.z, lot.yaw);
  return true;
}

/** Where the hill falls away under a lot, a stone base fills down to the lowest contour. */
function footingPose(i: number, t: number, m: THREE.Matrix4) {
  const lot = LOTS[i];
  const drop = hanokDrop(lot.order, t);
  const h = lot.level - lot.base;
  if (drop < 0 || h <= 0) return false;
  place(m, lot.x, GROUND + lot.base + drop, lot.z, lot.yaw, LOT.w * 0.94, h + 0.02, LOT.d * 0.94);
  return true;
}

function Hanoks({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const inn = useRef<THREE.Group>(null);
  const footing = useRef<THREE.InstancedMesh>(null);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), []);
  useEffect(() => () => box.dispose(), [box]);
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    dropInn(inn.current, t);
    const f = footing.current;
    if (f) writeInstances([f], LOTS.length, (i, m) => footingPose(i, t, m));
  });
  return (
    <>
      {(["A", "B", "C"] as const).map((kind) => (
        <Instanced
          key={kind}
          part={kit.get(`Proto_Hanok${kind}`)}
          set={roles.inst}
          depth={roles.Depth}
          count={BY_KIND[kind].length}
          clock={clock}
          pose={(i, t, m) => hanokPose(kind, i, t, m)}
        />
      ))}
      <instancedMesh
        ref={(el) => {
          footing.current = el;
          if (el) el.customDepthMaterial = roles.Depth;
        }}
        args={[box, roles.inst.Stone, LOTS.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <group ref={inn} position={[INN.x, GROUND + INN.level, INN.z]} rotation-y={INN.yaw} visible={false}>
        <PartMesh part={kit.get("Proto_HanokInn")} set={roles.plain} />
        {INN.level > INN.base ? (
          <mesh material={roles.plain.Stone} position={[0, -(INN.level - INN.base) / 2, 0]} receiveShadow>
            <boxGeometry args={[INN_LOT.w * 0.96, INN.level - INN.base + 0.02, INN_LOT.d * 0.96]} />
          </mesh>
        ) : null}
      </group>
    </>
  );
}

function dropInn(g: THREE.Group | null, t: number) {
  if (!g) return;
  const d = innDrop(t);
  g.visible = d >= 0;
  g.position.y = GROUND + INN.level + Math.max(0, d);
}

/* ---------------------------------------------------------------- the brownstones and the hotel tower */

function rowPose(i: number, t: number, m: THREE.Matrix4) {
  const b = BROWNSTONES[i];
  const k = rowRise(b.order, t);
  if (k <= 0) return false;
  place(m, b.x, GROUND, b.z, b.yaw, 1, Math.max(0.02, k), 1);
  return true;
}

function Rows({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const tower = useRef<THREE.Group>(null);
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    raiseTower(tower.current, t);
  });
  return (
    <>
      <Instanced part={kit.get("Proto_Brownstone")} set={roles.inst} depth={roles.Depth} count={BROWNSTONES.length} clock={clock} pose={rowPose} />
      <group ref={tower} position={[TOWER.x, GROUND, TOWER.z]} visible={false}>
        <PartMesh part={kit.get("Proto_Tower")} set={roles.plain} />
      </group>
    </>
  );
}

function raiseTower(g: THREE.Group | null, t: number) {
  if (!g) return;
  const k = settle(t, W.tower[0], W.tower[1]);
  g.visible = k > 0;
  g.scale.set(1, Math.max(0.01, k), 1);
}

/* ---------------------------------------------------------------- the people */

const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, scale: 1 };
const m4 = new THREE.Matrix4();

function People({ kit, roles, clock, narrow }: { kit: Kit; roles: Roles; clock: StoryClock; narrow: boolean }) {
  const yellow = useRef<THREE.InstancedMesh>(null);
  const graphite = useRef<THREE.InstancedMesh>(null);
  const signs = useRef<THREE.InstancedMesh>(null);
  const fig = kit.get("Proto_Figure")?.[0]?.geometry;
  const sign = useMemo(() => {
    const board = new THREE.BoxGeometry(0.38, 0.27, 0.025).translate(0, 0.86, 0.02);
    const stick = new THREE.BoxGeometry(0.03, 0.42, 0.03).translate(0, 0.56, 0.02);
    const g = mergeGeometries([board, stick]);
    board.dispose();
    stick.dispose();
    return g;
  }, []);
  useEffect(() => () => sign.dispose(), [sign]);
  const nVisitors = narrow ? VISITORS_PHONE : VISITORS_DESKTOP;
  const nYellow = nVisitors + GUESTS.length;
  const nGraphite = RESIDENTS_SEOUL + PROTESTERS.length;
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writePeople(yellow.current, graphite.current, signs.current, nVisitors, t);
  });
  if (!fig) return null;
  return (
    <>
      <instancedMesh
        key={`y${nYellow}`}
        ref={(el) => {
          yellow.current = el;
          if (el) el.customDepthMaterial = roles.Depth;
        }}
        args={[fig, roles.Visitor, nYellow]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={(el) => {
          graphite.current = el;
          if (el) el.customDepthMaterial = roles.Depth;
        }}
        args={[fig, roles.Resident, nGraphite]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={(el) => {
          signs.current = el;
          if (el) el.customDepthMaterial = roles.Depth;
        }}
        args={[sign, roles.Sign, PROTESTERS.length]}
        castShadow
        frustumCulled={false}
      />
    </>
  );
}

function figureMatrix(m: THREE.Matrix4, p: Pose) {
  place(m, p.x, p.y, p.z, p.yaw, p.scale, p.scale, p.scale);
}

function writePeople(yellow: THREE.InstancedMesh | null, graphite: THREE.InstancedMesh | null, signs: THREE.InstancedMesh | null, nVisitors: number, t: number) {
  if (yellow) {
    for (let i = 0; i < nVisitors; i++) {
      if (visitorPose(i, t, pose)) figureMatrix(m4, pose);
      else m4.copy(HIDDEN);
      yellow.setMatrixAt(i, m4);
    }
    for (let i = 0; i < GUESTS.length; i++) {
      if (guestPose(i, t, pose)) figureMatrix(m4, pose);
      else m4.copy(HIDDEN);
      yellow.setMatrixAt(nVisitors + i, m4);
    }
    yellow.instanceMatrix.needsUpdate = true;
  }
  if (graphite) {
    for (let i = 0; i < RESIDENTS_SEOUL; i++) {
      if (familyPose(i, t, pose)) figureMatrix(m4, pose);
      else m4.copy(HIDDEN);
      graphite.setMatrixAt(i, m4);
    }
    for (let i = 0; i < PROTESTERS.length; i++) {
      const held = protesterPose(i, t, pose);
      if (held >= 0) figureMatrix(m4, pose);
      else m4.copy(HIDDEN);
      graphite.setMatrixAt(RESIDENTS_SEOUL + i, m4);
      if (signs) {
        if (held >= 0) place(m4, pose.x, pose.y - (1 - held) * 0.3, pose.z, pose.yaw);
        else m4.copy(HIDDEN);
        signs.setMatrixAt(i, m4);
      }
    }
    graphite.instanceMatrix.needsUpdate = true;
    if (signs) signs.instanceMatrix.needsUpdate = true;
  }
}

useGLTF.preload(KIT, false, true);

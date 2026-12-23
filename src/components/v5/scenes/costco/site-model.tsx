"use client";

import * as THREE from "three";
import { floatCopy } from "@/components/v5/kit/gltf";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { compileVariants } from "@/components/v4/desk/kit/compile-ahead";
import { metal, plastic } from "@/components/v4/desk/kit/materials";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import * as L from "./site-layout";
import { standInKit } from "./stand-in-kit";
import { STEP, WINDOWS } from "./steps";

export const KIT = "/v5/models/costco-kit.glb";

/** 1:500: the kit is in metres, the desk in centimetres. */
const SCALE = 0.2;

/* ---------------------------------------------------------------- materials by role */

function useRoles() {
  const roles = useMemo(() => {
    const card = (color: string, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness });
    return {
      White: card("#f3f1eb"),
      Shell: card("#f3f1eb"), // walls and roof: fades for the X-ray
      Graphite: new THREE.MeshStandardMaterial({ color: "#4f5358", roughness: 0.5, metalness: 0.35 }),
      Steel: new THREE.MeshStandardMaterial({ color: "#4f5358", roughness: 0.5, metalness: 0.35 }), // joists and girders: fade with the X-ray
      Concrete: card("#d3cec4", 0.92),
      Glass: new THREE.MeshPhysicalMaterial({ color: "#7f97a4", roughness: 0.12, metalness: 0.1, clearcoat: 1 }),
      Solar: new THREE.MeshPhysicalMaterial({ color: "#18212e", roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }),
      Rubber: card("#2b2b2b", 0.7),
      Accent: plastic("#ffd21f"),
      Metal: metal("#c4c7cb", 0.3),
      Asphalt: card("#9a978f", 0.95),
      Line: card("#fbfaf6", 0.7),
      Board: card("#e2ddd2", 0.92),
    };
  }, []);
  useEffect(() => () => Object.values(roles).forEach((m) => m.dispose()), [roles]);
  return roles;
}
type Roles = ReturnType<typeof useRoles>;

/* ---------------------------------------------------------------- kit parts as instanced meshes */

type Part = { geometry: THREE.BufferGeometry; role: string }[];

/** The kit's parts by name. The compressed kit stores positions as normalized integers: see floatCopy. */
function useKit() {
  const { scene } = useGLTF(KIT, false, true);
  const parts = useMemo(() => {
    const out = new Map<string, Part>();
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // A multi-material part loads as a group named Proto_X with child meshes Proto_X_1, Proto_X_2...: walk up to
      // the node whose name is exactly Proto_ and a part name.
      let proto: THREE.Object3D | null = o;
      while (proto && !/^Proto_[A-Za-z]+$/.test(proto.name)) proto = proto.parent;
      if (!proto) return;
      // The compressed kit dequantizes through each node's transform: bake it into a copy of the geometry, so an
      // instance placed at the origin is the part at its true size and position (metres).
      const g = floatCopy(o.geometry as THREE.BufferGeometry);
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name || "White");
      const list = out.get(proto.name) ?? [];
      list.push({ geometry: g, role });
      out.set(proto.name, list);
    });
    return out;
  }, [scene]);
  useEffect(() => () => parts.forEach((part) => part.forEach((p) => p.geometry.dispose())), [parts]);
  return parts;
}

type Pose = (p: L.Place, local: number, m: THREE.Matrix4) => boolean;

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/** Standard pose: placed and turned, scaled in from nothing (with a little overshoot) as local goes 0 to 1. */
const popIn: Pose = (p, local, m) => {
  if (local <= 0) return false;
  // Settles in with a slight overshoot.
  const k = local >= 1 ? 1 : settle(local, 0, 1) * (1 + 0.15 * Math.sin(local * Math.PI));
  m.compose(pos.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.ry, 0)), scl.set(p.sx * k, k, k));
  return true;
};

/** Grows up from the ground (columns, racks, tanks). */
const rise: Pose = (p, local, m) => {
  if (local <= 0) return false;
  const k = settle(local, 0, 1);
  m.compose(pos.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.ry, 0)), scl.set(p.sx, Math.max(0.001, k), 1));
  return true;
};

/** Drops in from above (roof strips, joists, solar, pallets, cars). */
const drop =
  (height: number): Pose =>
  (p, local, m) => {
    if (local <= 0) return false;
    const k = settle(local, 0, 1);
    m.compose(pos.set(p.x, p.y + (1 - k) * height, p.z), q.setFromEuler(e.set(0, p.ry, 0)), scl.set(p.sx, 1, 1));
    return true;
  };

/** Tilt-up: the panel lies flat inside the footprint and swings up about its bottom edge, to a parapet height. */
const tiltUp: Pose = (p, local, m) => {
  if (local <= 0) return false;
  const k = ease(local, 0, 1);
  // Lying flat means rotated 90 degrees about its own x axis, top toward the inside (-z in its own frame).
  q.setFromEuler(e.set(-(1 - k) * (Math.PI / 2), p.ry, 0, "YXZ"));
  m.compose(pos.set(p.x, p.y, p.z), q, scl.set(p.sx, L.LEVELS.wallScale, 1));
  return true;
};

/**
 * One kit part, instanced at every placement. Each instance plays its own short window of the group's progress
 * (`progress(t)` 0 to 1, staggered by the placement's order). Matrices are rewritten only when progress changes.
 */
function Instances({
  part,
  places,
  roles,
  progress,
  pose = popIn,
  spread = 0.18,
  role,
  shadows = true,
  clock,
}: {
  part: Part | undefined;
  places: readonly L.Place[];
  roles: Roles;
  progress: (t: number) => number;
  pose?: Pose;
  /** How much of the group's progress each instance takes to play (1: all at once). */
  spread?: number;
  /** Override every primitive's material (for example "Shell" or "Line"). */
  role?: keyof Roles;
  shadows?: boolean;
  clock: StoryClock;
}) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(-1);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const hidden = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame(() => {
    const P = progress(clock.shown);
    if (Math.abs(P - last.current) < 1e-4) return;
    last.current = P;
    const list = meshes.current;
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      const local = spread >= 1 ? P : (P - p.order * (1 - spread)) / spread;
      const on = pose(p, Math.min(1, local), m);
      for (const im of list) im?.setMatrixAt(i, on ? m : hidden);
    }
    for (const im of list) {
      if (!im) continue;
      im.instanceMatrix.needsUpdate = true;
      im.visible = P > 0;
      im.computeBoundingSphere();
    }
  });

  if (!part) return null;
  return (
    <>
      {part.map((prim, k) => (
        <instancedMesh
          key={k}
          ref={(el) => {
            meshes.current[k] = el;
          }}
          args={[prim.geometry, roles[(role ?? prim.role) as keyof Roles] ?? roles.White, places.length]}
          castShadow={shadows}
          receiveShadow
          visible={false}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the site */

/** The site from the Blender kit, or from plain stand-ins while the kit is being modelled. */
type SiteProps = { clock: StoryClock; anchors: Map<string, THREE.Vector3> };

export function SiteModel({ standIn = false, ...props }: SiteProps & { standIn?: boolean }) {
  return standIn ? <SiteStandInKit {...props} /> : <SiteFromKit {...props} />;
}

function SiteFromKit(props: SiteProps) {
  return <Site {...props} kit={useKit()} />;
}

function SiteStandInKit(props: SiteProps) {
  const kit = useMemo(() => standInKit(), []);
  useEffect(() => () => kit.forEach((part) => part.forEach((p) => p.geometry.dispose())), [kit]);
  return <Site {...props} kit={kit} />;
}

/** What the X-ray does to a material (opacity and depth writes need no program of their own). */
function xray(m: THREE.Material) {
  m.transparent = true;
  m.depthWrite = false;
}

/** A point on the site (metres) as a point on the desk (cm). */
const desk = (x: number, y: number, z: number) => new THREE.Vector3(x * SCALE, y * SCALE, z * SCALE);

function Site({ clock, kit, anchors }: SiteProps & { kit: Map<string, Part> }) {
  const roles = useRoles();
  const root = useRef<THREE.Group>(null);
  const get = useThree((s) => s.get);
  // The X-ray below makes the walls and roof transparent mid-story: their transparent programs are built now, in the
  // background, or the step would build them inside its first frame (over 100 ms).
  useEffect(() => {
    const g = root.current;
    if (!g) return;
    const { gl, scene, camera } = get();
    return compileVariants(gl, scene, camera, g, [roles.Shell, roles.Steel], xray);
  }, [get, roles]);
  useEffect(() => {
    anchors.set("lot", desk(0, 3, L.LOT.maxZ));
    anchors.set("footprint", desk((L.BUILDING.minX + L.BUILDING.maxX) / 2, 4, (L.BUILDING.minZ + L.BUILDING.maxZ) / 2));
    anchors.set("stalls", desk(0, 9, 76));
    anchors.set("staff", desk(L.ENTRANCE_X, 7, L.BUILDING.maxZ + 3));
    anchors.set("reserve", desk(RESERVE.x, 14, RESERVE.z));
    anchors.set("risk", desk(CUBES.small.x, CUBES.small.side + 6, CUBES.small.z));
    anchors.set("cash", desk(CUBES.big.x, CUBES.big.side, CUBES.big.z + CUBES.big.side / 2));
  }, [anchors]);
  const plan = useMemo(() => {
    const stalls = L.stalls();
    const panels = L.wallPanels();
    const bays = L.rackBays();
    return {
      stalls,
      panels,
      bays,
      pallets: L.pallets(bays),
      cars: L.cars(stalls),
      ev: L.evChargers(stalls),
      trucks: L.trucks(panels),
      columns: L.columns(),
      girders: L.girders(),
      joists: L.joists(),
      roof: L.roofStrips(),
      solar: L.solarPanels(),
      hvac: L.hvac(),
      trees: L.trees(),
      staff: L.staff(),
      stakes: L.stakes(),
      checkouts: L.checkouts(),
      tables: L.foodTables(),
      plain: panels.filter((p) => p.kind === 0),
      docks: panels.filter((p) => p.kind === 1),
      entry: panels.filter((p) => p.kind === 2),
    };
  }, []);

  // The X-ray: walls and roof thin out to show the inside during the "inside" and "stock" steps.
  useFrame(() => {
    const t = clock.shown;
    const x = Math.max(
      Math.min(ease(t, STEP.inside + 0.02, STEP.inside + 0.18), 1 - ease(t, STEP.inside + 0.85, STEP.inside + 0.98)),
      Math.min(ease(t, STEP.stock + 0.02, STEP.stock + 0.18), 1 - ease(t, STEP.stock + 0.88, STEP.stock + 0.99)),
    );
    const fade = (mat: THREE.Material, want: number) => {
      if (Math.abs(mat.opacity - want) < 1e-3) return;
      const was = mat.transparent;
      mat.opacity = want;
      mat.transparent = want < 0.999;
      mat.depthWrite = want > 0.6;
      if (was !== mat.transparent) mat.needsUpdate = true;
    };
    fade(roles.Shell, 1 - 0.84 * x);
    fade(roles.Steel, 1 - 0.92 * x);
  });

  const k = (n: string) => kit.get(`Proto_${n}`);
  const B = STEP.building;
  const at = (a: number, b: number) => (t: number) => span(t, a, b);

  return (
    <group ref={root} scale={SCALE}>
      <Ground clock={clock} roles={roles} />
      <Survey clock={clock} roles={roles} />
      {/* 2027: survey stakes mark the footprint. */}
      <Instances clock={clock} part={k("Stake")} places={plan.stakes} roles={roles} progress={(t) => (t < B + 0.5 ? span(t, STEP.land + 0.25, STEP.land + 0.7) : 1 - span(t, B + 0.5, B + 0.6))} />
      {/* 2028 to 2029: the building. */}
      <Slab clock={clock} roles={roles} />
      <Instances clock={clock} part={k("Column")} places={plan.columns} roles={roles} progress={at(B + 0.12, B + 0.36)} pose={rise} />
      <Instances clock={clock} part={k("Girder")} places={plan.girders} roles={roles} progress={at(B + 0.3, B + 0.46)} pose={drop(14)} role="Steel" />
      <Instances clock={clock} part={k("Joist")} places={plan.joists} roles={roles} progress={at(B + 0.38, B + 0.6)} pose={drop(12)} spread={0.08} role="Steel" />
      <Instances clock={clock} part={k("WallPanel")} places={plan.plain} roles={roles} progress={at(B + 0.48, B + 0.84)} pose={tiltUp} role="Shell" />
      <Instances clock={clock} part={k("WallPanelDock")} places={plan.docks} roles={roles} progress={at(B + 0.6, B + 0.84)} pose={tiltUp} />
      <Instances clock={clock} part={k("WallPanelEntry")} places={plan.entry} roles={roles} progress={at(B + 0.5, B + 0.7)} pose={tiltUp} />
      <Instances clock={clock} part={k("RoofStrip")} places={plan.roof} roles={roles} progress={at(B + 0.74, B + 0.97)} pose={drop(10)} role="Shell" />
      <Instances clock={clock} part={k("HVAC")} places={plan.hvac} roles={roles} progress={at(B + 0.9, B + 0.99)} />
      <Crane clock={clock} kit={kit} roles={roles} />
      {/* Parking, utilities and landscaping. */}
      <Stalls clock={clock} roles={roles} stalls={plan.stalls} />
      <Instances clock={clock} part={k("StallStop")} places={plan.stalls} roles={roles} progress={at(STEP.site + 0.2, STEP.site + 0.78)} spread={0.05} shadows={false} />
      <Instances clock={clock} part={k("Tree")} places={plan.trees} roles={roles} progress={at(STEP.site + 0.5, STEP.site + 0.92)} />
      {/* Inside: racking, refrigeration, kitchens, checkouts. */}
      <Instances clock={clock} part={k("RackBay")} places={plan.bays} roles={roles} progress={at(STEP.inside + 0.15, STEP.inside + 0.55)} pose={rise} spread={0.1} />
      <Instances clock={clock} part={k("Cooler")} places={L.COOLERS} roles={roles} progress={at(STEP.inside + 0.4, STEP.inside + 0.6)} />
      <Instances clock={clock} part={k("Checkout")} places={plan.checkouts} roles={roles} progress={at(STEP.inside + 0.5, STEP.inside + 0.75)} />
      {/* Made for Chile. */}
      <Instances clock={clock} part={k("Canopy")} places={[L.CANOPY]} roles={roles} progress={at(STEP.chile + 0.1, STEP.chile + 0.3)} pose={drop(8)} />
      <Instances clock={clock} part={k("FoodTable")} places={plan.tables} roles={roles} progress={at(STEP.chile + 0.25, STEP.chile + 0.55)} />
      <Instances clock={clock} part={k("LockerBank")} places={L.LOCKERS} roles={roles} progress={at(STEP.chile + 0.4, STEP.chile + 0.6)} />
      {/* Solar, water, EV. */}
      <Instances clock={clock} part={k("SolarPanel")} places={plan.solar} roles={roles} progress={at(STEP.green + 0.08, STEP.green + 0.78)} pose={drop(3)} spread={0.04} />
      <Instances clock={clock} part={k("Tank")} places={L.TANKS} roles={roles} progress={at(STEP.green + 0.6, STEP.green + 0.85)} pose={rise} />
      <Instances clock={clock} part={k("EVCharger")} places={plan.ev} roles={roles} progress={at(STEP.green + 0.7, STEP.green + 0.95)} />
      {/* About 300 staff (they go inside when the doors open). */}
      <Instances clock={clock} part={k("Figure")} places={plan.staff} roles={roles} progress={(t) => (t < STEP.open ? span(t, WINDOWS.staff.from, WINDOWS.staff.to) : 1 - span(t, STEP.open, STEP.open + 0.15))} spread={WINDOWS.staff.spread} />
      {/* Opening stock. */}
      <Instances clock={clock} part={k("Pallet")} places={plan.pallets} roles={roles} progress={at(STEP.stock + 0.15, STEP.stock + 0.8)} pose={drop(4)} spread={0.03} />
      <Instances clock={clock} part={k("Truck")} places={plan.trucks} roles={roles} progress={at(STEP.stock + 0.05, STEP.stock + 0.5)} pose={drop(0)} />
      {/* Open: the lot fills. */}
      <Instances clock={clock} part={k("Car")} places={plan.cars} roles={roles} progress={at(STEP.open + 0.1, STEP.open + 0.8)} pose={drop(2)} spread={0.05} />
      {/* The reserve, as US$1M crates: 15 solid, 5 more drawn in outline for the top of the range. */}
      <Reserve clock={clock} roles={roles} />
      {/* Under 1%: capital at risk against a year of operating cash flow, as cubes of equal-value volume. */}
      <Cubes clock={clock} roles={roles} />
    </group>
  );
}


/* ---------------------------------------------------------------- ground, slab, stalls, crane */

/** The model's base board and, from the parking step, the asphalt. */
function Ground({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const asphalt = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = asphalt.current;
    if (!g) return;
    const k = ease(clock.shown, STEP.site + 0.02, STEP.site + 0.18);
    g.visible = k > 0;
    g.scale.set(1, Math.max(0.001, k), 1);
  });
  const w = L.LOT.maxX - L.LOT.minX;
  const d = L.LOT.maxZ - L.LOT.minZ;
  return (
    <group>
      <mesh material={roles.Board} position={[0, -1.25, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 8, 2.5, d + 8]} />
      </mesh>
      <group ref={asphalt} visible={false}>
        {/* Front lot, east lot, fire lane and truck court. */}
        <mesh material={roles.Asphalt} position={[0, 0.03, 72.5]} receiveShadow>
          <boxGeometry args={[296, 0.06, 53]} />
        </mesh>
        <mesh material={roles.Asphalt} position={[111, 0.03, -9]} receiveShadow>
          <boxGeometry args={[66, 0.06, 92]} />
        </mesh>
        <mesh material={roles.Asphalt} position={[0, 0.03, 42]} receiveShadow>
          <boxGeometry args={[296, 0.06, 8]} />
        </mesh>
        <mesh material={roles.Asphalt} position={[0, 0.03, -81]} receiveShadow>
          <boxGeometry args={[200, 0.06, 38]} />
        </mesh>
      </group>
    </group>
  );
}

function Slab({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const k = settle(clock.shown, STEP.building + 0.02, STEP.building + 0.14);
    m.visible = k > 0;
    m.scale.set(k, 1, k);
  });
  const { minX, maxX, minZ, maxZ } = L.BUILDING;
  return (
    <mesh ref={ref} material={roles.Concrete} position={[(minX + maxX) / 2, 0.12, (minZ + maxZ) / 2]} receiveShadow visible={false}>
      <boxGeometry args={[maxX - minX, 0.25, maxZ - minZ]} />
    </mesh>
  );
}

/** Painted stall lines: one line on each stall's left side, drawn row by row as the step plays. */
function Stalls({ clock, roles, stalls }: { clock: StoryClock; roles: Roles; stalls: readonly L.Place[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(0.12, 0.02, L.STALL.d), []);
  const last = useRef(-1);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const im = ref.current;
    if (!im) return;
    const P = span(clock.shown, WINDOWS.stalls.from, WINDOWS.stalls.to);
    if (Math.abs(P - last.current) < 1e-4) return;
    last.current = P;
    const w = WINDOWS.stalls.spread;
    for (let i = 0; i < stalls.length; i++) {
      const s = stalls[i];
      const local = Math.min(1, Math.max(0, (P - s.order * (1 - w)) / w));
      const off = -L.STALL.w / 2;
      const c = Math.cos(s.ry);
      const sn = Math.sin(s.ry);
      // The line sits on the stall's left edge, along its depth; it is painted from the aisle end.
      m.compose(
        pos.set(s.x + off * c, 0.075, s.z - off * sn),
        q.setFromEuler(e.set(0, s.ry, 0)),
        scl.set(1, 1, Math.max(0.0001, local)),
      );
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.visible = P > 0;
  });
  return <instancedMesh ref={ref} args={[geo, roles.Line, stalls.length]} visible={false} frustumCulled={false} receiveShadow />;
}

/** The tower crane: stands through the build, slews its jib, and goes once the roof is on. */
function Crane({ clock, kit, roles }: { clock: StoryClock; kit: Map<string, Part>; roles: Roles }) {
  const root = useRef<THREE.Group>(null);
  const jib = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.shown;
    const B = STEP.building;
    const up = settle(t, B - 0.05, B + 0.1);
    const down = ease(t, B + 0.96, STEP.site + 0.05);
    const g = root.current;
    if (!g) return;
    g.visible = up > 0 && down < 1;
    g.scale.setScalar(Math.max(0.001, up * (1 - down)));
    if (jib.current) jib.current.rotation.y = -0.6 + span(t, B, B + 1) * 2.4;
  });
  const mast = kit.get("Proto_CraneMast");
  const j = kit.get("Proto_CraneJib");
  const hook = kit.get("Proto_CraneHook");
  if (!mast || !j) return null;
  return (
    <group ref={root} position={[L.CRANE.x, 0, L.CRANE.z]} visible={false}>
      {mast.map((p, i) => (
        <mesh key={`m${i}`} geometry={p.geometry} material={roles[p.role as keyof Roles] ?? roles.Accent} castShadow />
      ))}
      <group ref={jib} position={[0, 30, 0]}>
        {j.map((p, i) => (
          <mesh key={`j${i}`} geometry={p.geometry} material={roles[p.role as keyof Roles] ?? roles.Accent} castShadow />
        ))}
        {hook?.map((p, i) => (
          <mesh key={`h${i}`} geometry={p.geometry} material={roles[p.role as keyof Roles] ?? roles.Graphite} position={[30, 0.5, 0]} castShadow />
        ))}
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- the survey, the reserve, the cubes */

/**
 * 2027: the 6 ha lot and the building's footprint laid out in string between stakes, as a model maker would mark
 * them (drawn far thicker than real string, so they read at 1:500).
 */
function Survey({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const group = useRef<THREE.Group>(null);
  const lines = useMemo(() => {
    const rect = (minX: number, maxX: number, minZ: number, maxZ: number, order: number) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      return [
        { x: (minX + maxX) / 2, z: minZ, len: w, ry: 0, order },
        { x: maxX, z: (minZ + maxZ) / 2, len: d, ry: Math.PI / 2, order: order + 0.1 },
        { x: (minX + maxX) / 2, z: maxZ, len: w, ry: 0, order: order + 0.2 },
        { x: minX, z: (minZ + maxZ) / 2, len: d, ry: Math.PI / 2, order: order + 0.3 },
      ];
    };
    return [...rect(L.LOT.minX, L.LOT.maxX, L.LOT.minZ, L.LOT.maxZ, 0), ...rect(L.BUILDING.minX, L.BUILDING.maxX, L.BUILDING.minZ, L.BUILDING.maxZ, 0.45)];
  }, []);
  const corners = useMemo(
    () => [
      ...[L.LOT.minX, L.LOT.maxX].flatMap((x) => [L.LOT.minZ, L.LOT.maxZ].map((z) => ({ x, z }))),
      ...[L.BUILDING.minX, L.BUILDING.maxX].flatMap((x) => [L.BUILDING.minZ, L.BUILDING.maxZ].map((z) => ({ x, z }))),
    ],
    [],
  );
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const stakes = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.shown;
    const g = group.current;
    if (!g) return;
    const out = ease(t, STEP.building + 0.45, STEP.building + 0.6);
    g.visible = t > STEP.land && out < 1;
    if (!g.visible) return;
    lines.forEach((l, i) => {
      const m = refs.current[i];
      if (!m) return;
      const k = ease(t, STEP.land + 0.3 + l.order * 0.5, STEP.land + 0.42 + l.order * 0.5);
      m.scale.set(Math.max(0.001, k), 1 - out, 1);
      m.visible = k > 0;
    });
    corners.forEach((_, i) => {
      const st = stakes.current[i];
      if (!st) return;
      const k = settle(t, STEP.land + 0.26 + (i >= 4 ? 0.25 : 0), STEP.land + 0.36 + (i >= 4 ? 0.25 : 0));
      st.scale.setScalar(Math.max(0.001, k * (1 - out)));
      st.visible = k > 0;
    });
  });
  return (
    <group ref={group} visible={false}>
      {lines.map((l, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          material={i < 4 ? roles.Rubber : roles.Accent}
          position={[l.x, 0.35, l.z]}
          rotation-y={l.ry}
          castShadow
        >
          <boxGeometry args={[l.len, 0.5, 0.5]} />
        </mesh>
      ))}
      {corners.map((c, i) => (
        <group
          key={i}
          ref={(el) => {
            stakes.current[i] = el;
          }}
          position={[c.x, 0, c.z]}
        >
          <mesh material={roles.Graphite} position={[0, 2, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.35, 4, 10]} />
          </mesh>
          <mesh material={roles.Accent} position={[0, 4.2, 0]} castShadow>
            <sphereGeometry args={[0.9, 16, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Where the reserve's crates stand: on the truck court's west end, clear of the trucks. */
const RESERVE = { x: -92, z: -80, size: 7 } as const;

/** US$15-20M for early losses: one crate per million, 15 solid and 5 in outline (the range). */
function Reserve({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const crates = useMemo(() => {
    const out: { x: number; y: number; z: number; ghost: boolean }[] = [];
    const s = RESERVE.size;
    for (let i = 0; i < 20; i++) {
      const layer = Math.floor(i / 8);
      const k = i % 8;
      out.push({ x: RESERVE.x + (k % 4) * (s + 0.6) - 1.5 * (s + 0.6), y: layer * (s + 0.3) + s / 2, z: RESERVE.z + Math.floor(k / 4) * (s + 0.6), ghost: i >= 15 });
    }
    return out;
  }, []);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(RESERVE.size, RESERVE.size, RESERVE.size)), []);
  const box = useMemo(() => new THREE.BoxGeometry(RESERVE.size, RESERVE.size, RESERVE.size), []);
  const ink = useMemo(() => new THREE.LineBasicMaterial({ color: "#1d1d1d" }), []);
  useEffect(
    () => () => {
      edges.dispose();
      box.dispose();
      ink.dispose();
    },
    [edges, box, ink],
  );
  const lineRefs = useRef<(THREE.LineSegments | null)[]>([]);
  useFrame(() => {
    const t = clock.shown;
    crates.forEach((c, i) => {
      const k = settle(t, STEP.reserve + 0.15 + i * 0.022, STEP.reserve + 0.27 + i * 0.022);
      const gone = ease(t, STEP.next - 0.2, STEP.next - 0.02);
      const obj = c.ghost ? lineRefs.current[i] : refs.current[i];
      if (!obj) return;
      obj.visible = k > 0 && gone < 1;
      obj.position.set(c.x, c.y + (1 - k) * 18, c.z);
    });
  });
  return (
    <group>
      {crates.map((c, i) =>
        c.ghost ? (
          <lineSegments
            key={i}
            ref={(el) => {
              lineRefs.current[i] = el;
            }}
            geometry={edges}
            material={ink}
            visible={false}
          />
        ) : (
          <mesh
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            geometry={box}
            material={roles.Accent}
            castShadow
            receiveShadow
            visible={false}
          />
        ),
      )}
    </group>
  );
}

/**
 * Capital at risk (US$107.3M at the top of the range) against Costco's US$15.8B of FY2026 operating cash flow, as
 * two cubes whose volumes keep that ratio (0.68%). The large cube is as wide as the lot.
 */
const BIG_SIDE = L.LOT.maxX - L.LOT.minX;
const SMALL_SIDE = BIG_SIDE * Math.cbrt(107.3 / 15_800);
const CUBES = {
  big: { side: BIG_SIDE, x: L.LOT.maxX + 40 + BIG_SIDE / 2, z: 0 },
  small: { side: SMALL_SIDE, x: L.LOT.maxX + 20 + 0, z: L.LOT.maxZ - SMALL_SIDE / 2 - 10 },
} as const;

function Cubes({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const big = useRef<THREE.LineSegments>(null);
  const small = useRef<THREE.Mesh>(null);
  const geo = useMemo(
    () => ({
      big: new THREE.EdgesGeometry(new THREE.BoxGeometry(BIG_SIDE, BIG_SIDE, BIG_SIDE)),
      small: new THREE.BoxGeometry(SMALL_SIDE, SMALL_SIDE, SMALL_SIDE),
      ink: new THREE.LineBasicMaterial({ color: "#1d1d1d" }),
    }),
    [],
  );
  useEffect(
    () => () => {
      geo.big.dispose();
      geo.small.dispose();
      geo.ink.dispose();
    },
    [geo],
  );
  useFrame(() => {
    const t = clock.shown;
    const gone = ease(t, STEP.next - 0.2, STEP.next - 0.02);
    const s = settle(t, STEP.scale + 0.12, STEP.scale + 0.3);
    const b = ease(t, STEP.scale + 0.3, STEP.scale + 0.6);
    if (small.current) {
      small.current.visible = s > 0 && gone < 1;
      small.current.scale.setScalar(Math.max(0.001, s));
    }
    if (big.current) {
      big.current.visible = b > 0 && gone < 1;
      big.current.scale.set(1, Math.max(0.001, b), 1);
    }
  });
  return (
    <group>
      <mesh ref={small} geometry={geo.small} material={roles.Accent} position={[CUBES.small.x, SMALL_SIDE / 2, CUBES.small.z]} castShadow visible={false} />
      <group position={[CUBES.big.x, 0, CUBES.big.z]}>
        <lineSegments ref={big} geometry={geo.big} material={geo.ink} position={[0, BIG_SIDE / 2, 0]} visible={false} />
      </group>
    </group>
  );
}

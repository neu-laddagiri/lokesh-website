"use client";

import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ComponentProps } from "react";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import {
  API,
  API_PLATE,
  ASKED,
  BASE,
  CAB,
  CAB_FROM,
  CACHE,
  CAR,
  CARD,
  CARDS_TOP,
  CARTRIDGE,
  DRAWER,
  EYE,
  FLOOR,
  GENRES,
  GENRES_PORT,
  LOADER,
  MID,
  MID_Y,
  NAMEPLATE,
  PAGES,
  PORTS,
  PULLEY,
  RANGES,
  README,
  SHELF_FROM,
  SLIDER,
  STOP,
  TESTS,
  TEST_BLOCK,
  TOP,
  TOP_Y,
  API_TOP,
  pinX,
  pinZ,
  rangeX,
  slotX,
  slotY,
  type V3,
} from "./layout";
import { decal, drawerMat, labelTint, lightPort, mat, part, prim, type Kit, type Part, type Roles } from "./kit";
import { CELLS, CHART, chartColumnX } from "./paint";
import {
  FLAG_ORDER,
  HANDED,
  HIT,
  HIT_HANDED,
  HOP,
  STORE,
  W,
  carY,
  drawerPose,
  flagUp,
  knobRange,
  lidOpen,
  pageIn,
  pinIn,
  pinAt,
  portGlow,
  scanGlow,
  sliderIn,
  type DrawerPose,
  type FlagId,
} from "./steps";

/* ---------------------------------------------------------------- shared pieces */

function PartMesh({ part: p, roles, shadows = true, override }: { part: Part; roles: Roles; shadows?: boolean; override?: Record<string, THREE.Material> }) {
  return (
    <>
      {p.map((pr, k) => (
        <mesh key={k} geometry={pr.geometry} material={override?.[pr.role] ?? mat(roles, pr.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

/** A flat print from the atlas: w x h cm, facing +z, centred on its position. */
function Decal({ cell, material, ...props }: { cell: keyof typeof CELLS; material: THREE.Material } & Omit<ComponentProps<"mesh">, "material">) {
  const c = CELLS[cell];
  const geo = useMemo(() => decal(c.w, c.h, c.at), [c]);
  return <mesh geometry={geo} material={material} {...props} />;
}

/* ---------------------------------------------------------------- the base, the rack, the top shelf */

export function Base({ kit, roles }: { kit: Kit; roles: Roles }) {
  return (
    <>
      <PartMesh part={part(kit, "Proto_Base")} roles={roles} />
      <Decal cell="repo" material={roles.inkMetal} position={[NAMEPLATE.x, NAMEPLATE.y, BASE.z1 + 0.072]} />
    </>
  );
}

export function Rack({ kit, roles }: { kit: Kit; roles: Roles }) {
  return <PartMesh part={part(kit, "Proto_Rack")} roles={roles} />;
}

/** A clear shelf: drawn after what is under it, casting no shadow. */
function Shelf({ kit, roles, y }: { kit: Kit; roles: Roles; y: number }) {
  return (
    <group position={[0, y, 0]}>
      {part(kit, "Proto_Shelf").map((pr, k) => (
        <mesh key={k} geometry={pr.geometry} material={mat(roles, pr.role)} renderOrder={3} />
      ))}
    </group>
  );
}

export function TopShelf({ kit, roles }: { kit: Kit; roles: Roles }) {
  return <Shelf kit={kit} roles={roles} y={TOP} />;
}

export function Readme({ kit, roles }: { kit: Kit; roles: Roles }) {
  return (
    <group position={[README.x, FLOOR, README.z]} rotation-y={README.yaw}>
      <PartMesh part={part(kit, "Proto_Readme")} roles={roles} />
      <Decal cell="readme" material={roles.ink} position={[0, README.t + 0.004, 0]} rotation-x={-Math.PI / 2} receiveShadow />
    </group>
  );
}

/* ---------------------------------------------------------------- the front end: four screens */

function dropPage(g: THREE.Object3D | null, i: number, t: number) {
  if (!g) return;
  const k = pageIn(i, t);
  g.visible = t >= W.pages[i].from;
  g.position.y = TOP_Y + (1 - k) * 16;
}

function poseSlider(g: THREE.Object3D | null, knob: THREE.Object3D | null, bar: THREE.Object3D | null, glow: THREE.MeshBasicMaterial, t: number) {
  if (!g || !knob || !bar) return;
  const k = sliderIn(t);
  g.visible = t >= W.slider.from;
  g.position.y = TOP_Y + (1 - k) * 10;
  // The knob steps through the ten ranges, then goes back to the first; the chart's range lights with it.
  const r = knobRange(t);
  const back = ease(t, W.sweep.to + 0.01, W.sweep.to + 0.07);
  const at = r * (1 - back);
  knob.position.x = rangeX(at) - SLIDER.x;
  const on = t >= W.sweep.from - 0.01 && t < W.sweep.to + 0.05;
  bar.visible = on;
  glow.opacity = on ? 0.5 * Math.min(span(t, W.sweep.from - 0.01, W.sweep.from + 0.01), 1 - span(t, W.sweep.to, W.sweep.to + 0.04)) : 0;
  bar.position.x = chartColumnX(Math.round(r)) - CARD.w / 2;
}

export function Pages({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const slider = useRef<THREE.Group>(null);
  const knob = useRef<THREE.Group>(null);
  const bar = useRef<THREE.Mesh>(null);
  const barGeo = useMemo(() => new THREE.PlaneGeometry((CHART.x1 - CHART.x0) / RANGES - 0.03, CHART.y1 - CHART.y0 - 0.04), []);
  useFrame(() => {
    const t = clock.shown;
    PAGES.forEach((_, i) => dropPage(refs.current[i], i, t));
    poseSlider(slider.current, knob.current, bar.current, roles.highlight, t);
  });
  const card = part(kit, "Proto_Card");
  const stand = part(kit, "Proto_Stand");
  return (
    <>
      {PAGES.map((p, i) => (
        <group
          key={p.id}
          ref={(g) => {
            refs.current[i] = g;
          }}
          position={[p.x, TOP_Y, 0]}
          visible={false}
        >
          <group position={[0, 0, CARD.z]}>
            <PartMesh part={stand} roles={roles} />
          </group>
          <group position={[0, CARD.standH - CARD.slot, CARD.z]} rotation-x={-CARD.tilt}>
            <PartMesh part={card} roles={roles} override={{ CardPrint: roles.screens[p.id] }} />
            {p.id === "explorer" ? (
              <mesh ref={bar} geometry={barGeo} material={roles.highlight} position={[0, (CHART.y0 + CHART.y1) / 2, CARD.t / 2 + 0.006]} visible={false} renderOrder={4} />
            ) : null}
          </group>
        </group>
      ))}
      <group ref={slider} position={[SLIDER.x, TOP_Y, SLIDER.z]} visible={false}>
        <PartMesh part={part(kit, "Proto_Slider")} roles={roles} />
        <group ref={knob} position={[rangeX(0) - SLIDER.x, SLIDER.h - 0.16, 0]}>
          <PartMesh part={part(kit, "Proto_Knob")} roles={roles} />
        </group>
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the back end: shelf, block, ports, cache */

function slideIn(g: THREE.Object3D | null, t: number, from: number, to: number, dist: number) {
  if (!g) return;
  const k = settle(t, from, to);
  g.visible = t >= from;
  g.position.z = -dist * (1 - k);
}

function poseBackEnd(lid: THREE.Object3D | null, ports: readonly THREE.MeshStandardMaterial[], t: number) {
  if (lid) lid.rotation.x = -1.15 * lidOpen(t);
  ports.forEach((m, k) => lightPort(m, portGlow(k, t, GENRES_PORT)));
}

export function BackEnd({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const g = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = clock.shown;
    slideIn(g.current, t, W.mid.from, W.mid.to, SHELF_FROM);
    poseBackEnd(lid.current, roles.ports, t);
  });
  const port = part(kit, "Proto_Port");
  const cx = (CACHE.x0 + CACHE.x1) / 2;
  return (
    <group ref={g} visible={false}>
      <Shelf kit={kit} roles={roles} y={MID} />
      <group position={[0, MID_Y, 0]}>
        <PartMesh part={part(kit, "Proto_Api")} roles={roles} />
        {part(kit, "Proto_Cache").map((pr, k) => (
          <mesh key={k} geometry={pr.geometry} material={mat(roles, pr.role)} renderOrder={pr.role === "Acrylic" ? 4 : 0} castShadow={pr.role !== "Acrylic"} />
        ))}
      </group>
      {PORTS.x.map((x, k) => (
        <group key={k} position={[x, PORTS.y, PORTS.z]}>
          <PartMesh part={port} roles={roles} shadows={false} override={{ PortLight: roles.ports[k] }} />
        </group>
      ))}
      <Decal cell="api" material={roles.inkMetal} position={[API_PLATE.x, API_PLATE.y, API.z1 + 0.105]} />
      <group ref={lid} position={[cx, MID_Y + CACHE.h, CACHE.z0 - 0.12]}>
        {part(kit, "Proto_CacheLid").map((pr, k) => (
          <mesh key={k} geometry={pr.geometry} material={mat(roles, pr.role)} renderOrder={4} />
        ))}
      </group>
      <Decal cell="cache" material={roles.ink} position={[cx, MID_Y + 3.35, CACHE.z1 + 0.012]} renderOrder={5} />
    </group>
  );
}

/* ---------------------------------------------------------------- SQLite: the cabinet and its 114 drawers */

export function Cabinet({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const g = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  useFrame(() => slideIn(inner.current, clock.shown, W.cabinet.from, W.cabinet.to, CAB_FROM));
  return (
    <group ref={g} position={[0, FLOOR, 0]}>
      <group ref={inner} visible={false}>
        <PartMesh part={part(kit, "Proto_Cabinet")} roles={roles} />
      </group>
    </group>
  );
}

const DRAWER_ROLES = ["Ply", "Steel", "Label", "DrawerBox", "CardStock"] as const;
const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const ps = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const none = new THREE.Vector3(0, 0, 0);
const tint = new THREE.Color();
const pose: DrawerPose = { visible: false, x: 0, y: 0, z: 0, pitch: 0 };

/** Writes every drawer's place (and its label's tint) into the five instanced meshes; skipped when t has not moved. */
function writeDrawers(meshes: (THREE.InstancedMesh | null)[], label: THREE.InstancedMesh | null, t: number) {
  for (let c = 0; c < CAB.cols; c++) {
    for (let r = 0; r < CAB.rows; r++) {
      const i = c * CAB.rows + r;
      drawerPose(c, r, t, pose);
      m4.compose(ps.set(pose.x, pose.y, pose.z), qt.setFromEuler(eu.set(pose.pitch, 0, 0)), pose.visible ? one : none);
      for (const m of meshes) m?.setMatrixAt(i, m4);
      label?.setColorAt(i, labelTint(tint, scanGlow(c, t)));
    }
  }
  for (const m of meshes) if (m) m.instanceMatrix.needsUpdate = true;
  if (label?.instanceColor) label.instanceColor.needsUpdate = true;
}

export function Drawers({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(Number.NaN);
  // Colours from the start, so the labels' material compiles with instance colours.
  useLayoutEffect(() => {
    last.current = Number.NaN;
    writeDrawers(refs.current, refs.current[2], clock.shown);
  }, [clock]);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writeDrawers(refs.current, refs.current[2], t);
  });
  return (
    <>
      {DRAWER_ROLES.map((role, k) => (
        <instancedMesh
          key={role}
          ref={(m) => {
            refs.current[k] = m;
          }}
          args={[prim(kit, "Proto_Drawer", role), drawerMat(roles, role), GENRES]}
          castShadow={role !== "Label"}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the load script */

function poseLoader(g: THREE.Object3D | null, cart: THREE.Object3D | null, t: number) {
  if (!g || !cart) return;
  const k = settle(t, W.loader.from, W.loader.to);
  g.visible = t >= W.loader.from;
  g.position.x = LOADER.x - 36 * (1 - k);
  const c = settle(t, W.cartridge.from, W.cartridge.to);
  cart.visible = t >= W.cartridge.from;
  cart.position.y = LOADER.h - 0.8 + (1 - c) * 9;
}

export function Loader({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const g = useRef<THREE.Group>(null);
  const cart = useRef<THREE.Group>(null);
  useFrame(() => poseLoader(g.current, cart.current, clock.shown));
  return (
    <group ref={g} position={[LOADER.x, FLOOR, LOADER.z]} visible={false}>
      <PartMesh part={part(kit, "Proto_Loader")} roles={roles} />
      <Decal cell="loader" material={roles.inkMetal} position={[0, 3.6, LOADER.d / 2 + 0.105]} />
      <group ref={cart} position={[CARTRIDGE.x - LOADER.x, LOADER.h - 0.8, CARTRIDGE.z - LOADER.z]} visible={false}>
        <PartMesh part={part(kit, "Proto_Cartridge")} roles={roles} />
        <Decal cell="cartridge" material={roles.ink} position={[0, 1.6, CARTRIDGE.t / 2 + 0.008]} />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- the lift and the answers it carries */

/** Where a card lies in the car's floor, at car height y. */
const inCar = (y: number): V3 => [CAR.x, y + CAR.floor + 0.03, CAR.z + 0.25];
/** The asked drawer's cards, pulled out. */
const IN_DRAWER: V3 = [slotX(ASKED.c), slotY(ASKED.r) + CARDS_TOP + 0.03, CAB.z1 + DRAWER.out - 2.6];
/** The copy standing in the cache, and where a copy taken from it starts. */
const CACHED: V3 = [(CACHE.x0 + CACHE.x1) / 2, MID_Y + 0.25 + 0.92, (CACHE.z0 + CACHE.z1) / 2 - 0.4];
const STAND = -Math.PI / 2 + 0.12;

/** A card's flight from a to b with an arc of height h, turning from pitch pa to pb. */
function fly(o: THREE.Object3D, a: V3, b: V3, k: number, h: number, pa: number, pb: number) {
  const s = ease(k, 0, 1);
  o.position.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + Math.sin(Math.PI * s) * h, a[2] + (b[2] - a[2]) * s);
  o.rotation.set(pa + (pb - pa) * s, 0, 0);
}

function poseCards(hop: THREE.Object3D | null, store: THREE.Object3D | null, hit: THREE.Object3D | null, t: number) {
  if (!hop || !store || !hit) return;
  const y = carY(t);
  // The answer: out of the drawer, into the car, up with it, handed to the page.
  hop.visible = t >= HOP.from && t < HANDED.to;
  if (hop.visible) {
    if (t < HOP.to) fly(hop, IN_DRAWER, inCar(STOP.db), span(t, HOP.from, HOP.to), 2.6, 0, 0);
    else {
      hop.position.set(...inCar(y));
      hop.rotation.set(0, 0, 0);
    }
    hop.scale.setScalar(1 - ease(t, HANDED.from, HANDED.to) * 0.999);
  }
  // A copy into the cache, which keeps it.
  store.visible = t >= STORE.from;
  if (store.visible) fly(store, inCar(STOP.mid), CACHED, span(t, STORE.from, STORE.to), 3.4, 0, STAND);
  // The repeat: a copy out of the cache into the car, kept until the next request is made.
  hit.visible = t >= HIT.from && t < HIT_HANDED.to;
  if (hit.visible) {
    if (t < HIT.to) fly(hit, CACHED, inCar(STOP.mid), span(t, HIT.from, HIT.to), 3.4, STAND, 0);
    else {
      hit.position.set(...inCar(y));
      hit.rotation.set(0, 0, 0);
    }
    hit.scale.setScalar(1 - ease(t, HIT_HANDED.from, HIT_HANDED.to) * 0.999);
  }
}

function poseLift(car: THREE.Object3D | null, cable: THREE.Object3D | null, t: number) {
  if (!car || !cable) return;
  const y = carY(t);
  car.position.y = y;
  // The cable hangs from the pulley to the car's eye.
  const eye = y + EYE.y;
  const len = Math.max(0.01, PULLEY[1] - eye);
  cable.position.set(PULLEY[0], eye + len / 2, PULLEY[2]);
  cable.scale.set(1, len, 1);
}

export function Lift({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const car = useRef<THREE.Group>(null);
  const cable = useRef<THREE.Mesh>(null);
  const hop = useRef<THREE.Group>(null);
  const store = useRef<THREE.Group>(null);
  const hit = useRef<THREE.Group>(null);
  const cableGeo = useMemo(() => new THREE.CylinderGeometry(0.035, 0.035, 1, 8), []);
  useFrame(() => {
    const t = clock.shown;
    poseLift(car.current, cable.current, t);
    poseCards(hop.current, store.current, hit.current, t);
  });
  const card = part(kit, "Proto_IndexCard");
  return (
    <>
      <group ref={car} position={[CAR.x, STOP.top, CAR.z]}>
        <PartMesh part={part(kit, "Proto_Car")} roles={roles} />
      </group>
      <mesh ref={cable} geometry={cableGeo} material={roles.Steel} />
      <group ref={hop} visible={false}>
        <PartMesh part={card} roles={roles} />
      </group>
      <group ref={store} visible={false}>
        <PartMesh part={card} roles={roles} />
      </group>
      <group ref={hit} visible={false}>
        <PartMesh part={card} roles={roles} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the tests: 51 pins */

const pinM = new THREE.Matrix4();
const pinP = new THREE.Vector3();
const pinQ = new THREE.Quaternion();

function writePins(meshes: (THREE.InstancedMesh | null)[], t: number) {
  for (let i = 0; i < TESTS.n; i++) {
    const k = pinIn(i, t);
    const shown = t >= pinAt(i);
    pinM.compose(pinP.set(pinX(i), FLOOR + TESTS.h + (1 - k) * 7, pinZ(i)), pinQ, shown ? one : none);
    for (const m of meshes) m?.setMatrixAt(i, pinM);
  }
  for (const m of meshes) if (m) m.instanceMatrix.needsUpdate = true;
}

export function Tests({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef(Number.NaN);
  useLayoutEffect(() => {
    last.current = Number.NaN;
    writePins(refs.current, clock.shown);
  }, [clock]);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    writePins(refs.current, t);
  });
  const pin = part(kit, "Proto_Pin");
  return (
    <>
      <group position={[TEST_BLOCK.x, FLOOR, TEST_BLOCK.z]}>
        <PartMesh part={part(kit, "Proto_TestBlock")} roles={roles} />
      </group>
      {pin.map((pr, k) => (
        <instancedMesh
          key={pr.role}
          ref={(m) => {
            refs.current[k] = m;
          }}
          args={[pr.geometry, mat(roles, pr.role), TESTS.n]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- his flags */

/**
 * Where each of his parts gets its flag, and how it arrives: dropped in from above like a pin, or, under the top shelf,
 * swung up from lying flat. Flags are larger than life, so they read in the wide shots.
 */
const FLAG_AT: Record<FlagId, { at: V3; drop: number; scale: number }> = {
  explorer: { at: [PAGES[3].x + 2.75, TOP_Y + CARD.standH, CARD.z + 0.55], drop: 11, scale: 1.7 },
  home: { at: [PAGES[0].x - 2.75, TOP_Y + CARD.standH, CARD.z + 0.55], drop: 11, scale: 1.7 },
  repo: { at: [BASE.x1 - 3.6, FLOOR, BASE.z1 - 3.0], drop: 11, scale: 1.7 },
  loader: { at: [LOADER.x + 2.9, FLOOR + LOADER.h, LOADER.z + 2.3], drop: 11, scale: 1.7 },
  port: { at: [PORTS.x[GENRES_PORT], API_TOP, API.z1 - 0.7], drop: 0, scale: 1.3 },
  readme: { at: [README.x + 3.7, FLOOR, README.z + 3.4], drop: 11, scale: 1.7 },
};

function poseFlag(g: THREE.Object3D | null, i: number, t: number) {
  if (!g) return;
  const id = FLAG_ORDER[i];
  const f = FLAG_AT[id];
  const k = flagUp(i, t);
  g.visible = k > 0;
  if (f.drop === 0) {
    // Swung up from lying toward the viewer, with a small overshoot.
    const up = settle(k, 0, 0.8);
    g.rotation.x = (Math.PI / 2) * (1 - up) - Math.sin(span(k, 0.55, 1) * Math.PI) * 0.12;
    return;
  }
  // Dropped in like a pin: falls, then shivers as it stops.
  const fall = Math.min(1, k / 0.6);
  const shiver = span(k, 0.6, 1);
  g.position.y = f.at[1] + f.drop * (1 - fall * fall);
  g.rotation.z = Math.sin(shiver * Math.PI * 3) * 0.07 * (1 - shiver);
}

export function Flags({ kit, roles, clock }: { kit: Kit; roles: Roles; clock: StoryClock }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = clock.shown;
    FLAG_ORDER.forEach((_, i) => poseFlag(refs.current[i], i, t));
  });
  const flag = part(kit, "Proto_Flag");
  return (
    <>
      {FLAG_ORDER.map((id, i) => (
        <group
          key={id}
          ref={(g) => {
            refs.current[i] = g;
          }}
          position={FLAG_AT[id].at as [number, number, number]}
          rotation-y={id === "home" ? Math.PI : 0}
          scale={FLAG_AT[id].scale}
          visible={false}
        >
          <PartMesh part={flag} roles={roles} />
        </group>
      ))}
    </>
  );
}

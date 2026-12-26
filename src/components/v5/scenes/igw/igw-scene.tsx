"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { use, Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { rectSlab } from "@/components/v4/desk/kit/geometry";
import { useDarkTheme, useDeskFonts, writeStyle } from "@/components/v4/desk/kit/hooks";
import { showLabel } from "@/components/v5/story/declutter";
import { metal, printTexture, withFibres } from "@/components/v4/desk/kit/materials";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { paintPhone, phoneShot } from "@/components/v4/desk/paint";
import { warmUp } from "@/components/v5/kit/warm-up";
import { hold, placeCamera, type Shot } from "@/components/v5/story/camera";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import { LABELS } from "./labels";
import { BOX, CARD, EXPORT, GRID_MID, PHONE, PLATE, SHEET, SLOT, SWITCHES, TILE, TILES, TRAY, VIEWS, switchX } from "./layout";
import { paintCard, paintPlate, paintTray, paintView } from "./paint";
import { STEP, landAt, landed } from "./steps";

type Fonts = { display: string; mono: string };

/* Wide shots fit the stage's width; close-ups do not. */
const W = 1.95;
const SHOTS: readonly Shot[] = [
  ...hold(STEP.export, { pos: [-8, 42, 44], look: [-7, 0, 6], fit: 1.35 }, { pos: [-4, 40, 46], look: [-6, 0, 6], fit: 1.35 }, 0, 0.97),
  ...hold(STEP.box, { pos: [6, 56, 66], look: [5, 2, 3], fit: W }, { pos: [2, 54, 68], look: [5, 2, 3], fit: W }),
  ...hold(STEP.read, { pos: [4, 48, 34], look: [3, 1, -6], fit: 1.4 }, { pos: [7, 47, 35], look: [3, 1, -6], fit: 1.4 }),
  ...hold(STEP.stays, { pos: [-6, 46, 58], look: [-2, 2, 4], fit: 1.8 }, { pos: [-2, 45, 59], look: [-2, 2, 4], fit: 1.8 }),
  ...hold(STEP.optin, { pos: [30, 42, 52], look: [24, 1, 3], fit: 1.45 }, { pos: [26, 41, 54], look: [24, 1, 3], fit: 1.45 }),
  ...hold(STEP.present, { pos: [3, 54, 32], look: [3, 1, -7], fit: 1.4 }, { pos: [0, 53, 34], look: [3, 1, -7], fit: 1.4 }, 0.14, 0.97),
];

type Props = { stage: RefObject<HTMLDivElement | null>; clock: StoryClock; onReady: () => void };

export default function IgwScene({ stage, clock, onReady }: Props) {
  return (
    <DeskCanvas stage={stage} className="igw-canvas sty-canvas" onFirstFrame={onReady}>
      <Suspense fallback={null}>
        <World stage={stage} clock={clock} />
      </Suspense>
    </DeskCanvas>
  );
}

const ANCHORS: ReadonlyMap<string, readonly [number, number, number]> = new Map([
  ["files", [GRID_MID.x, 1.4, GRID_MID.z]],
  ["json", [2.5, 2.2, -8]],
  ["stays", [GRID_MID.x, 1.4, GRID_MID.z]],
  ["leaves", [TRAY.x, 1.2, TRAY.z - 1]],
  ["blocked", [2.5, 2.2, -4.4]],
]);

function World({ stage, clock }: { stage: RefObject<HTMLDivElement | null>; clock: StoryClock }) {
  const dark = useDarkTheme();
  const fonts = useDeskFonts(stage);
  const pointer = usePointer(stage);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const moving = useRef(false);
  const look = useMemo(() => new THREE.Vector3(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const labels = useRef<HTMLElement[]>([]);
  const halves = useRef(new Map<HTMLElement, number>());

  useEffect(() => clock.subscribe(() => invalidate()), [clock, invalidate]);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  // Compile everything once the world (and its late parts) is here, so nothing compiles mid-scroll.
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => {
      warmUp(gl, scene, camera).then(() => {
        if (live) invalidate();
      });
    }, 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [gl, scene, camera, invalidate, fonts]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __igw?: unknown }).__igw = get();
  }, [get]);
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 1;
    cam.far = 900;
    cam.updateProjectionMatrix();
  }, [get]);
  useEffect(() => {
    labels.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-label]") ?? [])];
  }, [stage]);
  useEffect(() => {
    for (const el of labels.current) halves.current.set(el, el.offsetWidth / 2);
  }, [size.width]);

  // The clock moves first (priority -1), so every part reads this frame's story time, not last frame's.
  useFrame((_, dt) => {
    moving.current = clock.advance(Math.min(dt, 0.05));
  }, -1);

  useFrame(() => {
    const t = clock.shown;
    const p = pointer.current;
    const wantYaw = p.active ? p.x * 0.07 : 0;
    const wantPitch = p.active ? -p.y * 0.035 : 0;
    orbit.current.yaw += (wantYaw - orbit.current.yaw) * 0.08;
    orbit.current.pitch += (wantPitch - orbit.current.pitch) * 0.08;
    const turning = Math.abs(wantYaw - orbit.current.yaw) > 1e-4 || Math.abs(wantPitch - orbit.current.pitch) > 1e-4;
    placeCamera(camera, SHOTS, t, orbit.current, look);
    camera.updateMatrixWorld();

    for (const el of labels.current) {
      const id = el.dataset.label!;
      const def = LABELS.find((l) => l.id === id);
      const at = ANCHORS.get(id);
      if (!def || !at) continue;
      const o = Math.min(span(t, def.from - 0.05, def.from + 0.2), 1 - span(t, def.until - 0.25, def.until - 0.05));
      v.set(at[0], at[1], at[2]).project(camera);
      if (id === "files" && o > 0) {
        const n = landed(t, EXPORT.files);
        const text = n >= EXPORT.files ? `${EXPORT.files.toLocaleString("en-US")} files, about ${EXPORT.mb} MB` : `${n.toLocaleString("en-US")} files`;
        if (writeText(el, text)) halves.current.set(el, el.offsetWidth / 2);
      }
      const half = halves.current.get(el) ?? 0;
      const x = Math.min(Math.max((v.x * 0.5 + 0.5) * size.width, half + 6), size.width - half - 6);
      const y = (-v.y * 0.5 + 0.5) * size.height;
      showLabel(el, v.z < 1 ? o : 0);
      writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
    }

    if (moving.current || turning) invalidate();
  });

  return (
    <>
      <DeskLights dark={dark} pointer={pointer} areaW={84} areaH={56} lampRest={() => [look.x, look.z]} />
      {fonts ? (
        <>
          <Phone fonts={fonts} clock={clock} />
          <Views fonts={fonts} clock={clock} />
          <Switches fonts={fonts} clock={clock} />
          <Card fonts={fonts} clock={clock} />
        </>
      ) : null}
      <Tiles clock={clock} />
      <Box clock={clock} />
      <Frost clock={clock} />
    </>
  );
}

/* ---------------------------------------------------------------- the phone (the one on the home desk) */

/** It opens the story standing on its lower edge, turned to the reader, and lies down before the first file leaves it. */
const STANDS = { tilt: 1.16, turn: -0.3, from: 0.02, until: 0.2 } as const;

function lie(phone: THREE.Group | null, t: number) {
  if (!phone) return;
  const k = Math.min(1, Math.max(0, (t - STANDS.from) / (STANDS.until - STANDS.from)));
  const up = 1 - k * k * (3 - 2 * k);
  phone.rotation.set(up * STANDS.tilt, up * STANDS.turn, 0, "YXZ");
}

function Phone({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const phone = useRef<THREE.Group>(null);
  useFrame(() => lie(phone.current, clock.shown));
  const gl = useThree((s) => s.gl);
  const app = use(phoneShot());
  const parts = useMemo(() => {
    const k = typeof window !== "undefined" && window.innerWidth < 761 ? 0.5 : 0.8;
    const screen = printTexture(paintPhone(fonts, app, k), gl);
    return {
      body: rectSlab(PHONE.w, PHONE.d, PHONE.t, 1.05, 0.24),
      face: rectSlab(6.6, 14.1, 0.004, 0.86),
      glass: new THREE.MeshPhysicalMaterial({ color: "#07070a", roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }),
      frame: new THREE.MeshPhysicalMaterial({ color: "#3b3c40", metalness: 0.85, roughness: 0.32 }),
      screen: new THREE.MeshPhysicalMaterial({
        map: screen,
        emissiveMap: screen,
        emissive: new THREE.Color("#ffffff"),
        emissiveIntensity: 0.32,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
      }),
    };
  }, [fonts, gl, app]);
  useEffect(
    () => () => {
      parts.body.dispose();
      parts.face.dispose();
      parts.screen.map?.dispose();
      for (const m of [parts.glass, parts.frame, parts.screen]) m.dispose();
    },
    [parts],
  );
  return (
    // It turns on the edge nearest the reader.
    <group ref={phone} position={[PHONE.x, 0, PHONE.z + PHONE.d / 2]}>
      <group position={[0, 0, -PHONE.d / 2]}>
        <mesh geometry={parts.body} material={[parts.glass, parts.frame]} castShadow receiveShadow />
        <mesh geometry={parts.face} material={[parts.screen, parts.glass]} position={[0, PHONE.t + 0.001, 0]} receiveShadow />
      </group>
    </group>
  );
}

/* ---------------------------------------------------------------- the export's files */

const m4 = new THREE.Matrix4();
const qt = new THREE.Quaternion();
const eu = new THREE.Euler();
const ps = new THREE.Vector3();
const sc = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const JSON_INDEX = (() => {
  const out = new Map<number, number>();
  let j = 0;
  for (const f of TILES) if (f.json) out.set(f.i, j++);
  return out;
})();

/** When a JSON tile lifts off for its view, and when it gets there. */
const readAt = (j: number) => STEP.read + 0.12 + (j / EXPORT.json) * 0.42;

function tilePose(f: (typeof TILES)[number], t: number) {
  const l0 = landAt(f.i, EXPORT.files);
  if (t < l0) return false;
  // Out of the phone's screen in an arc, flipping once, onto its spot in the grid.
  const k = settle(t, l0, l0 + 0.12);
  const sx = PHONE.x + 1.6;
  const sz = PHONE.z - 2;
  let x = sx + (f.x - sx) * k;
  let z = sz + (f.z - sz) * k;
  let y = 1.1 + (TILE.t / 2 - 1.1) * k + Math.sin(k * Math.PI) * 5;
  let s = 1;
  let flip = (1 - k) * Math.PI;
  if (f.json) {
    // Read: lifts, then flies to its view and is taken into it.
    const r0 = readAt(JSON_INDEX.get(f.i) ?? 0);
    const up = settle(t, r0, r0 + 0.08);
    const go = ease(t, r0 + 0.06, r0 + 0.26);
    if (go >= 1) return false;
    const view = VIEWS[f.view];
    y += up * 1.8 * (1 - go) + Math.sin(go * Math.PI) * 3;
    x += (view.x - x) * go;
    z += (view.z - z) * go;
    s = 1 - go * go;
    flip += go * Math.PI;
  }
  m4.compose(ps.set(x, y, z), qt.setFromEuler(eu.set(flip, 0, 0)), sc.set(s, s, s));
  return true;
}

function Tiles({ clock }: { clock: StoryClock }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const lit = useRef(-1);
  const { geo, mat } = useMemo(
    () => ({
      geo: new THREE.BoxGeometry(TILE.w, TILE.t, TILE.d),
      mat: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.62 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = clock.shown;
    for (const f of TILES) m.setMatrixAt(f.i, tilePose(f, t) ? m4 : HIDDEN);
    m.instanceMatrix.needsUpdate = true;
    // The JSON files light up as the read begins (and go back if the reader scrolls up).
    const on = t >= STEP.read + 0.03 ? 1 : 0;
    if (on !== lit.current) {
      lit.current = on;
      colourTiles(m, on === 1);
    }
  });
  return <instancedMesh ref={ref} args={[geo, mat, TILES.length]} castShadow receiveShadow frustumCulled={false} />;
}

const CREAM = new THREE.Color("#f2efe7");
const AMBER = new THREE.Color("#ffd21f");
function colourTiles(m: THREE.InstancedMesh, json: boolean) {
  for (const f of TILES) m.setColorAt(f.i, json && f.json ? AMBER : CREAM);
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

/* ---------------------------------------------------------------- the views the analysis builds */

function Views({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 44 : 72;
    const geo = rectSlab(SHEET.w, SHEET.d, SHEET.t, 0.18);
    const edge = new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.85 });
    const faces = VIEWS.map((v) => withFibres(new THREE.MeshStandardMaterial({ map: printTexture(paintView(v.id, v.title, fonts, ppc), gl), roughness: 0.82 }), SHEET.w, SHEET.d, 0.3));
    return { geo, edge, faces };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.edge.dispose();
      for (const m of parts.faces) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    VIEWS.forEach((_, k) => popView(refs.current[k], ease(t, STEP.read + 0.22 + k * 0.05, STEP.read + 0.5 + k * 0.05)));
  });
  return (
    <>
      {VIEWS.map((v, k) => (
        <group
          key={v.id}
          ref={(g) => {
            refs.current[k] = g;
          }}
          position={[v.x, 0, v.z]}
          visible={false}
        >
          <mesh geometry={parts.geo} material={[parts.faces[k], parts.edge]} castShadow receiveShadow />
        </group>
      ))}
    </>
  );
}

function popView(g: THREE.Group | null, k: number) {
  if (!g) return;
  g.visible = k > 0.001;
  const s = 0.86 + 0.14 * k;
  g.scale.set(s, 1, s);
  g.position.y = (1 - k) * 1.2;
}

/* ---------------------------------------------------------------- the box */

function Box({ clock }: { clock: StoryClock }) {
  const ref = useRef<THREE.Group>(null);
  const latch = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const { x0, x1, z0, z1, h, wall } = BOX;
    const W2 = x1 - x0 + wall * 2;
    const D2 = z1 - z0 + wall * 2;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const acrylic = new THREE.MeshPhysicalMaterial({
      color: "#eaf4f6",
      transparent: true,
      opacity: 0.09,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edge = new THREE.MeshPhysicalMaterial({ color: "#cfe6ea", transparent: true, opacity: 0.55, roughness: 0.1, clearcoat: 1, depthWrite: false });
    const dark = new THREE.MeshStandardMaterial({ color: "#1b1c1f", roughness: 0.6 });
    // The lid is what the camera looks through: thinner still, so the inside stays clear.
    const lid = acrylic.clone();
    lid.opacity = 0.04;
    const brass = new THREE.MeshPhysicalMaterial({ color: "#c49a45", metalness: 0.55, roughness: 0.38, clearcoat: 0.4 });
    const panels: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [
      { geo: new THREE.BoxGeometry(W2, wall, D2), pos: [cx, h + wall / 2, cz] }, // lid
      { geo: new THREE.BoxGeometry(W2, h, wall), pos: [cx, h / 2, z0 - wall / 2] },
      { geo: new THREE.BoxGeometry(W2, h, wall), pos: [cx, h / 2, z1 + wall / 2] },
      { geo: new THREE.BoxGeometry(wall, h, D2 - wall * 2), pos: [x0 - wall / 2, h / 2, cz] },
      { geo: new THREE.BoxGeometry(wall, h, D2 - wall * 2), pos: [x1 + wall / 2, h / 2, cz] },
    ];
    // Bright edges, so the box reads as a box.
    const e = 0.32;
    const edges: { geo: THREE.BufferGeometry; pos: [number, number, number] }[] = [];
    const X0 = x0 - wall;
    const X1 = x1 + wall;
    const Z0 = z0 - wall;
    const Z1 = z1 + wall;
    const H = h + wall;
    for (const z of [Z0, Z1]) for (const y of [0, H]) edges.push({ geo: new THREE.BoxGeometry(X1 - X0, e, e), pos: [cx, y, z] });
    for (const x of [X0, X1]) for (const y of [0, H]) edges.push({ geo: new THREE.BoxGeometry(e, e, Z1 - Z0), pos: [x, y, cz] });
    for (const x of [X0, X1]) for (const z of [Z0, Z1]) edges.push({ geo: new THREE.BoxGeometry(e, H, e), pos: [x, H / 2, z] });
    const slot = new THREE.BoxGeometry(0.12, 0.22, SLOT.w);
    const latchPlate = new THREE.BoxGeometry(2.4, 1.4, 0.16);
    const latchHasp = new THREE.BoxGeometry(1.2, 2.2, 0.12);
    latchHasp.translate(0, -1.1, 0);
    return { acrylic, lid, edge, dark, brass, panels, edges, slot, latchPlate, latchHasp };
  }, []);
  useEffect(
    () => () => {
      for (const p of [...parts.panels, ...parts.edges]) p.geo.dispose();
      parts.slot.dispose();
      parts.latchPlate.dispose();
      parts.latchHasp.dispose();
      for (const m of [parts.acrylic, parts.lid, parts.edge, parts.dark, parts.brass]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    poseBox(ref.current, latch.current, t);
  });
  return (
    <group ref={ref} visible={false}>
      {parts.panels.map((p, k) => (
        <mesh key={`p${k}`} geometry={p.geo} material={k === 0 ? parts.lid : parts.acrylic} position={p.pos} renderOrder={3} />
      ))}
      {parts.edges.map((p, k) => (
        <mesh key={`e${k}`} geometry={p.geo} material={parts.edge} position={p.pos} renderOrder={3} />
      ))}
      <mesh geometry={parts.slot} material={parts.dark} position={[BOX.x1 + BOX.wall + 0.04, SLOT.y + 0.6, SLOT.z]} />
      {/* The latch on the front of the lid: it closes when the story says what stays. */}
      <mesh geometry={parts.latchPlate} material={parts.brass} position={[-2, BOX.h - 0.5, BOX.z1 + BOX.wall + 0.1]} castShadow />
      <group ref={latch} position={[-2, BOX.h + BOX.wall + 0.1, BOX.z1 + BOX.wall + 0.2]}>
        <mesh geometry={parts.latchHasp} material={parts.brass} castShadow />
      </group>
    </group>
  );
}

function poseBox(g: THREE.Group | null, latch: THREE.Group | null, t: number) {
  if (!g || !latch) return;
  const down = settle(t, STEP.box + 0.1, STEP.box + 0.55);
  g.visible = down > 0.001;
  g.position.y = (1 - down) * 34;
  // The hasp swings down over the plate.
  const shut = settle(t, STEP.stays + 0.15, STEP.stays + 0.4);
  latch.rotation.x = -(1 - shut) * 2.2;
}

/* ---------------------------------------------------------------- presentation mode: frosted shutters */

function Frost({ clock }: { clock: StoryClock }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const { geo, mat } = useMemo(
    () => ({
      geo: new THREE.BoxGeometry(SHEET.w + 0.4, 0.12, SHEET.d + 0.4),
      mat: new THREE.MeshPhysicalMaterial({ color: "#f3f5f6", roughness: 0.95, transparent: true, opacity: 0, depthWrite: false }),
    }),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const shut = VIEWS.filter((v) => v.privateView);
  useFrame(() => {
    const t = clock.shown;
    shut.forEach((_, k) => frost(refs.current[k], ease(t, STEP.present + 0.12 + k * 0.07, STEP.present + 0.42 + k * 0.07)));
    setOpacity(mat, 0.9 * ease(t, STEP.present + 0.12, STEP.present + 0.45));
  });
  return (
    <>
      {shut.map((v, k) => (
        <mesh
          key={v.id}
          ref={(m) => {
            refs.current[k] = m;
          }}
          geometry={geo}
          material={mat}
          position={[v.x, 0.6, v.z]}
          renderOrder={2}
          visible={false}
        />
      ))}
    </>
  );
}

function setOpacity(m: THREE.Material, o: number) {
  m.opacity = o;
}

/** Sets a label's text if it changed; true when it did. */
function writeText(el: HTMLElement, text: string) {
  if (el.textContent === text) return false;
  el.textContent = text;
  return true;
}

function frost(m: THREE.Mesh | null, k: number) {
  if (!m) return;
  m.visible = k > 0.001;
  m.position.y = 0.45 + (1 - k) * 4;
}

/* ---------------------------------------------------------------- the opt-in switches */

function Switches({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const levers = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 40 : 64;
    const plate = rectSlab(PLATE.w, PLATE.d, PLATE.t, 0.35, 0.08);
    const face = withFibres(new THREE.MeshStandardMaterial({ map: printTexture(paintPlate(fonts, ppc), gl), roughness: 0.6 }), PLATE.w, PLATE.d, 0.2);
    const side = new THREE.MeshStandardMaterial({ color: "#d9d6ce", roughness: 0.7 });
    const base = rectSlab(1.9, 1.2, 0.35, 0.25, 0.06);
    const baseMat = new THREE.MeshPhysicalMaterial({ color: "#26272a", roughness: 0.35, clearcoat: 0.6 });
    const lever = new THREE.CylinderGeometry(0.13, 0.16, 1.5, 16);
    lever.translate(0, 0.75, 0);
    const knob = new THREE.SphereGeometry(0.26, 20, 12);
    knob.translate(0, 1.55, 0);
    const steel = metal("#c4c7cb", 0.25);
    const off = new THREE.MeshPhysicalMaterial({ color: "#3a3b3f", roughness: 0.3, clearcoat: 1 });
    const on = new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.3, clearcoat: 1 });
    return { plate, face, side, base, baseMat, lever, knob, steel, off, on };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      for (const g of [parts.plate, parts.base, parts.lever, parts.knob]) g.dispose();
      parts.face.map?.dispose();
      for (const m of [parts.face, parts.side, parts.baseMat, parts.steel, parts.off, parts.on]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    const t = clock.shown;
    // Only cloud save is turned on in the story; the other two stay off, as they are by default.
    const flip = settle(t, STEP.optin + 0.12, STEP.optin + 0.26);
    SWITCHES.forEach((_, k) => throwLever(levers.current[k], k === 0 ? flip : 0, k === 0 && flip > 0.5 ? parts.on : parts.off));
  });
  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={parts.plate} material={[parts.face, parts.side]} position={[PLATE.x, 0, PLATE.z]} castShadow receiveShadow />
      {SWITCHES.map((s, k) => (
        <group key={s.id} position={[switchX(k), PLATE.t, PLATE.z - 0.35]}>
          <mesh geometry={parts.base} material={parts.baseMat} castShadow />
          <group
            ref={(g) => {
              levers.current[k] = g;
            }}
            position={[0, 0.35, 0]}
          >
            <mesh geometry={parts.lever} material={parts.steel} castShadow />
            <mesh geometry={parts.knob} material={parts.off} castShadow />
          </group>
        </group>
      ))}
    </group>
  );
}

function throwLever(g: THREE.Group | null, k: number, knob: THREE.Material) {
  if (!g) return;
  // Off leans left, on leans right.
  g.rotation.z = 0.62 - 1.24 * k;
  const m = g.children[1] as THREE.Mesh | undefined;
  if (m && m.material !== knob) m.material = knob;
}

/* ---------------------------------------------------------------- the one card that may leave */

function Card({ fonts, clock }: { fonts: Fonts; clock: StoryClock }) {
  const gl = useThree((s) => s.gl);
  const ref = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const ppc = typeof window !== "undefined" && window.innerWidth < 761 ? 50 : 80;
    const geo = rectSlab(CARD.w, CARD.d, CARD.t, 0.2);
    const face = withFibres(new THREE.MeshStandardMaterial({ map: printTexture(paintCard(fonts, ppc), gl), roughness: 0.7 }), CARD.w, CARD.d, 0.2);
    const edge = new THREE.MeshStandardMaterial({ color: "#fffdf6", roughness: 0.8 });
    const tray = rectSlab(TRAY.w, TRAY.d, 0.5, 0.6, 0.12);
    const trayFace = new THREE.MeshStandardMaterial({ map: printTexture(paintTray(fonts, ppc), gl), roughness: 0.75 });
    const traySide = new THREE.MeshStandardMaterial({ color: "#cfcac0", roughness: 0.8 });
    return { geo, face, edge, tray, trayFace, traySide };
  }, [fonts, gl]);
  useEffect(
    () => () => {
      parts.geo.dispose();
      parts.tray.dispose();
      parts.face.map?.dispose();
      parts.trayFace.map?.dispose();
      for (const m of [parts.face, parts.edge, parts.trayFace, parts.traySide]) m.dispose();
    },
    [parts],
  );
  useFrame(() => {
    moveCard(ref.current, clock.shown);
  });
  return (
    <>
      <mesh geometry={parts.tray} material={[parts.trayFace, parts.traySide]} position={[TRAY.x, 0, TRAY.z]} castShadow receiveShadow />
      <group ref={ref} visible={false}>
        <mesh geometry={parts.geo} material={[parts.face, parts.edge]} castShadow receiveShadow />
      </group>
    </>
  );
}

function moveCard(g: THREE.Group | null, t: number) {
  if (!g) return;
  // Printed from the views, carried to the slot, out through it, and down onto the tray.
  const rise = settle(t, STEP.optin + 0.26, STEP.optin + 0.4);
  const out = ease(t, STEP.optin + 0.38, STEP.optin + 0.72);
  const drop = settle(t, STEP.optin + 0.7, STEP.optin + 0.82);
  g.visible = rise > 0.001;
  const startX = 12.5;
  const slotY = SLOT.y + 0.6 - CARD.t / 2;
  g.position.set(startX + (TRAY.x - startX) * out, 0.1 + (slotY - 0.1) * rise + (0.5 - slotY) * drop, SLOT.z);
  g.scale.setScalar(0.4 + 0.6 * rise);
}

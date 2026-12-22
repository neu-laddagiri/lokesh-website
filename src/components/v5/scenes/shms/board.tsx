"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { metal, plastic, printTexture } from "@/components/v4/desk/kit/materials";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { ease, settle, span, type StoryClock } from "@/components/v5/story/clock";
import { roleOf, type Part, type Roles } from "./kit";
import {
  BARS,
  BOARD,
  CRITICAL_RED,
  MONTHS,
  PHASES,
  PHASE_COLORS,
  PLACE,
  RISK_CARD,
  RISK_PINS,
  STRING,
  TOTAL_DAYS,
  rowZ,
  xAt,
  type Bar,
} from "./layout";
import { riskDrop } from "./labels";
import { paintBoard, paintRisk } from "./print";
import { BUILD, playhead, playheadOn } from "./steps";

/*
 * The schedule board, in board coordinates (its centre at the origin, its face at y = BOARD.h): a ply strip with the
 * timeline printed on it, a tick per working day, the five phases as violet card bars, a block per work task, a
 * diamond per milestone, the critical path in red string, the playhead on two rails, and the risk card's pins.
 */

const PIN = "/v5/models/map-pin.glb";
const YELLOW = new THREE.Color("#ffd21f");

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const col = new THREE.Color();

/* ---------------------------------------------------------------- mutations (kept out of the hooks) */

function show(o: THREE.Object3D | null, on: boolean) {
  if (o) o.visible = on;
}

function setUniform(u: { value: number }, v: number) {
  u.value = v;
}

function placeAt(o: THREE.Object3D | null, x: number, y: number, z: number, s = 1) {
  if (!o) return;
  o.position.set(x, y, z);
  o.scale.setScalar(Math.max(0.001, s));
}

function commit(im: THREE.InstancedMesh, colors = false) {
  im.instanceMatrix.needsUpdate = true;
  if (colors && im.instanceColor) im.instanceColor.needsUpdate = true;
}

/** A little overshoot as a piece lands (0 to 1). */
const pop = (x: number) => (x >= 1 ? 1 : settle(x, 0, 1) * (1 + 0.16 * Math.sin(x * Math.PI)));

/* ---------------------------------------------------------------- the board and its prints */

function Meshes({ part, roles, shadows = true }: { part: Part | undefined; roles: Roles; shadows?: boolean }) {
  if (!part) return null;
  return (
    <>
      {part.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={roleOf(roles, p.role)} castShadow={shadows} receiveShadow />
      ))}
    </>
  );
}

function Prints({ kit, fonts, narrow }: { kit: Map<string, Part>; fonts: DeskFonts; narrow: boolean }) {
  const gl = useThree((s) => s.gl);
  const made = useMemo(() => {
    const unflipped = (c: HTMLCanvasElement) => {
      const t = printTexture(c, gl);
      t.flipY = false;
      return t;
    };
    const board = unflipped(paintBoard(fonts, narrow ? 40 : 64));
    const risk = unflipped(paintRisk(fonts, narrow ? 64 : 96));
    return {
      board,
      risk,
      boardMat: new THREE.MeshStandardMaterial({ map: board, roughness: 0.84 }),
      riskMat: new THREE.MeshStandardMaterial({ map: risk, roughness: 0.8 }),
    };
  }, [fonts, gl, narrow]);
  useEffect(() => () => Object.values(made).forEach((v) => v.dispose()), [made]);
  const b = kit.get("Print_Board")?.[0];
  const r = kit.get("Print_Risk")?.[0];
  return (
    <>
      {b ? <mesh geometry={b.geometry} material={made.boardMat} receiveShadow /> : null}
      {r ? <mesh geometry={r.geometry} material={made.riskMat} receiveShadow /> : null}
    </>
  );
}

/* ---------------------------------------------------------------- ticks: one per working day */

const MONTH_START = new Set(MONTHS.map((m) => m.i));
const TICK_LEN = Array.from({ length: TOTAL_DAYS }, (_, i) => (MONTH_START.has(i) ? 0.62 : i % 5 === 0 ? 0.44 : 0.27));

/** The comb counts out left to right; each tick grows to its length as the count passes it. */
function layTicks(im: THREE.InstancedMesh, p: number) {
  const head = p * (TOTAL_DAYS + 10);
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const k = settle(Math.min(1, Math.max(0, (head - i) / 10)), 0, 1);
    m4.makeScale(1, 1, Math.max(0.0001, TICK_LEN[i] * k));
    m4.setPosition(xAt(i), BOARD.h, BOARD.tickZ);
    im.setMatrixAt(i, m4);
  }
  im.visible = p > 0;
  commit(im);
}

function Ticks({ clock, roles }: { clock: StoryClock; roles: Roles }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(0.036, 0.024, 1).translate(0, 0.012, 0.5), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const last = useRef(-1);
  useFrame(() => {
    const p = span(clock.shown, BUILD.ticks[0], BUILD.ticks[1]);
    if (!ref.current || Math.abs(p - last.current) < 1e-4) return;
    last.current = p;
    layTicks(ref.current, p);
  });
  return <instancedMesh ref={ref} args={[geo, roles.Graphite, TOTAL_DAYS]} visible={false} frustumCulled={false} receiveShadow />;
}

/* ---------------------------------------------------------------- the phases: violet card bars */

function PhaseBars({ clock }: { clock: StoryClock }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const bars = useMemo(
    () =>
      PHASES.map((p) => {
        const len = p.days * BOARD.day - 0.06;
        const geo = new RoundedBoxGeometry(len, BOARD.phaseH, BOARD.phaseD, 2, 0.025).translate(len / 2, BOARD.phaseH / 2, 0);
        const mat = new THREE.MeshStandardMaterial({ color: PHASE_COLORS[p.k], roughness: 0.74 });
        return { geo, mat, x: xAt(p.s) + 0.03 };
      }),
    [],
  );
  useEffect(
    () => () =>
      bars.forEach((b) => {
        b.geo.dispose();
        b.mat.dispose();
      }),
    [bars],
  );
  useFrame(() => {
    const t = clock.shown;
    const [a, b] = BUILD.phases;
    const each = (b - a) / PHASES.length;
    refs.current.forEach((m, k) => {
      // Each bar is laid like tape, from the phase's first day to its last.
      const x = ease(t, a + k * each, a + (k + 1.4) * each);
      if (!m) return;
      m.visible = x > 0;
      m.scale.set(Math.max(0.001, x), 1, 1);
    });
  });
  return (
    <>
      {bars.map((b, k) => (
        <mesh
          key={k}
          ref={(el) => {
            refs.current[k] = el;
          }}
          geometry={b.geo}
          material={b.mat}
          position={[b.x, BOARD.h, BOARD.phaseZ]}
          castShadow
          receiveShadow
          visible={false}
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the tasks: a block each, coloured by phase */

type BlockSet = { days: number; bars: Bar[]; geo: THREE.BufferGeometry };

const PHASE_COLOR = PHASE_COLORS.map((c) => new THREE.Color(c));

/** How much the playhead is over a task (0 to 1, with soft edges): it lights the task. */
const under = (b: Bar, day: number) => ease(day, b.s - 0.3, b.s + 0.3) * (1 - ease(day, b.e - 0.3, b.e + 0.3));

/** Hidden until built, coloured by phase from the start: the colour buffer exists before the shaders compile. */
function initBlocks(im: THREE.InstancedMesh | null, set: BlockSet) {
  if (!im || im.instanceColor) return;
  m4.makeScale(0, 0, 0);
  set.bars.forEach((b, i) => {
    im.setMatrixAt(i, m4);
    im.setColorAt(i, PHASE_COLOR[b.k]);
  });
}

function layBlocks(im: THREE.InstancedMesh, set: BlockSet, p: number, day: number, on: boolean) {
  const n = BARS.length;
  const spread = 0.14;
  for (let i = 0; i < set.bars.length; i++) {
    const b = set.bars[i];
    const local = Math.min(1, (p - (b.row / n) * (1 - spread)) / spread);
    if (local <= 0) {
      m4.makeScale(0, 0, 0);
    } else {
      const k = pop(local);
      m4.compose(pos.set((xAt(b.s) + xAt(b.e)) / 2, BOARD.h, rowZ(b.row)), q.identity(), scl.set(Math.max(0.001, k), k, k));
    }
    im.setMatrixAt(i, m4);
    col.copy(PHASE_COLOR[b.k]).lerp(YELLOW, on ? 0.85 * under(b, day) : 0);
    im.setColorAt(i, col);
  }
  im.visible = p > 0;
  commit(im, true);
}

function Blocks({ clock }: { clock: StoryClock }) {
  const sets = useMemo<BlockSet[]>(() => {
    const byDays = new Map<number, Bar[]>();
    for (const b of BARS) byDays.set(b.days, [...(byDays.get(b.days) ?? []), b]);
    return [...byDays].map(([days, bars]) => {
      const len = days * BOARD.day - BOARD.gap;
      const geo = new RoundedBoxGeometry(len, BOARD.blockH, BOARD.blockD, 2, 0.035).translate(0, BOARD.blockH / 2, 0);
      return { days, bars, geo };
    });
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.66 }), []);
  useEffect(
    () => () => {
      sets.forEach((s) => s.geo.dispose());
      mat.dispose();
    },
    [sets, mat],
  );
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const last = useRef({ p: -1, day: -1, on: false });
  useFrame(() => {
    const t = clock.shown;
    const p = span(t, BUILD.blocks[0], BUILD.blocks[1]);
    const day = playhead(t);
    const on = playheadOn(t);
    const l = last.current;
    if (Math.abs(p - l.p) < 1e-4 && Math.abs(day - l.day) < 1e-3 && on === l.on) return;
    l.p = p;
    l.day = day;
    l.on = on;
    sets.forEach((s, i) => {
      const im = refs.current[i];
      if (im) layBlocks(im, s, p, day, on);
    });
  });
  return (
    <>
      {sets.map((s, i) => (
        <instancedMesh
          key={s.days}
          ref={(el) => {
            refs.current[i] = el;
            initBlocks(el, s);
          }}
          args={[s.geo, mat, s.bars.length]}
          visible={false}
          frustumCulled={false}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- milestones: a diamond at each phase's end */

function layMilestones(list: THREE.InstancedMesh[], t: number, day: number, on: boolean) {
  const [a, b] = BUILD.milestones;
  for (const im of list) {
    PHASES.forEach((p, k) => {
      const local = span(t, a + (k / PHASES.length) * (b - a) * 0.7, a + ((k + 1.5) / PHASES.length) * (b - a));
      // A beat as the playhead reaches it.
      const beat = on ? Math.sin(Math.min(1, Math.max(0, (day - p.e + 0.2) / 2.5)) * Math.PI) * 0.6 : 0;
      const s = local <= 0 ? 0 : pop(local) * (1 + beat);
      m4.compose(pos.set(xAt(p.e), BOARD.h + BOARD.phaseH, BOARD.phaseZ), q.identity(), scl.setScalar(Math.max(0.0001, s)));
      im.setMatrixAt(k, m4);
    });
    im.visible = t > a;
    commit(im);
  }
}

function Milestones({ clock, kit, roles }: { clock: StoryClock; kit: Map<string, Part>; roles: Roles }) {
  const part = kit.get("Proto_Milestone");
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useFrame(() => {
    const t = clock.shown;
    const list = refs.current.filter((m): m is THREE.InstancedMesh => !!m);
    layMilestones(list, t, playhead(t), playheadOn(t));
  });
  if (!part) return null;
  return (
    <>
      {part.map((p, i) => (
        <instancedMesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[p.geometry, roleOf(roles, p.role), PHASES.length]}
          visible={false}
          frustumCulled={false}
          castShadow
          receiveShadow
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the critical path, in red string */

/** The string's runs and drops as one mesh: thin open tubes along each critical task and down each hand-over. */
function stringGeometry() {
  const r = BOARD.stringR;
  const y = BOARD.h + BOARD.stringY;
  const parts: THREE.BufferGeometry[] = [];
  for (const run of STRING.runs) {
    const len = run.x1 - run.x0;
    parts.push(new THREE.CylinderGeometry(r, r, len, 7, 1, true).rotateZ(Math.PI / 2).translate((run.x0 + run.x1) / 2, y, run.z));
  }
  for (const d of STRING.drops) {
    const len = d.z1 - d.z0;
    if (len < 1e-3) continue;
    parts.push(new THREE.CylinderGeometry(r, r, len, 7, 1, true).rotateX(Math.PI / 2).translate(d.x, y, (d.z0 + d.z1) / 2));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** The string draws in along the schedule: everything left of `uDraw` (working days) shows. */
function stringMaterial(draw: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ color: CRITICAL_RED, roughness: 0.62, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uDraw = draw;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vDay;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvDay = (position.x - (${BOARD.x0.toFixed(4)})) / ${BOARD.day.toFixed(4)};`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uDraw;\nvarying float vDay;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vDay > uDraw) discard;");
  };
  m.customProgramCacheKey = () => "shms-string";
  return m;
}

/** How far the string has drawn (working days) at story time t; past the build it stays drawn. */
export const stringDrawn = (t: number) => (t < BUILD.string[0] ? -1 : (TOTAL_DAYS + 2) * ease(t, BUILD.string[0], BUILD.string[1]));

function layPins(list: THREE.InstancedMesh[], drawn: number) {
  for (const im of list) {
    STRING.pins.forEach((p, i) => {
      const local = Math.min(1, Math.max(0, (drawn - p.day + 0.5) / 5));
      if (local <= 0) m4.makeScale(0, 0, 0);
      else m4.compose(pos.set(p.x, BOARD.h + (1 - settle(local, 0, 1)) * 1.2, p.z), q.identity(), scl.setScalar(1));
      im.setMatrixAt(i, m4);
    });
    im.visible = drawn > 0;
    commit(im);
  }
}

function CriticalString({ clock, kit, roles }: { clock: StoryClock; kit: Map<string, Part>; roles: Roles }) {
  const mesh = useRef<THREE.Mesh>(null);
  const pins = useRef<(THREE.InstancedMesh | null)[]>([]);
  const made = useMemo(() => {
    const draw = { value: -1 };
    return { draw, geo: stringGeometry(), mat: stringMaterial(draw) };
  }, []);
  useEffect(
    () => () => {
      made.geo.dispose();
      made.mat.dispose();
    },
    [made],
  );
  const last = useRef(-2);
  useFrame(() => {
    const drawn = stringDrawn(clock.shown);
    if (Math.abs(drawn - last.current) < 1e-3) return;
    last.current = drawn;
    setUniform(made.draw, drawn);
    show(mesh.current, drawn > 0);
    layPins(
      pins.current.filter((m): m is THREE.InstancedMesh => !!m),
      drawn,
    );
  });
  const pin = kit.get("Proto_StringPin");
  return (
    <>
      {/* No shadow: the shadow pass would not know how far the string has drawn. */}
      <mesh ref={mesh} geometry={made.geo} material={made.mat} visible={false} />
      {pin?.map((p, i) => (
        <instancedMesh
          key={i}
          ref={(el) => {
            pins.current[i] = el;
          }}
          args={[p.geometry, roleOf(roles, p.role), STRING.pins.length]}
          visible={false}
          frustumCulled={false}
          castShadow
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- the playhead */

const RAIL_X = (BOARD.x0 + BOARD.x1) / 2;
const BAR_Z0 = BOARD.rails[0] + 0.3;
const BAR_Z1 = BOARD.rails[1] - 0.3;

function Playhead({ clock, kit, roles }: { clock: StoryClock; kit: Map<string, Part>; roles: Roles }) {
  const top = useRef<THREE.Group>(null);
  const bottom = useRef<THREE.Group>(null);
  const bar = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const len = BAR_Z1 - BAR_Z0;
    return {
      bar: new RoundedBoxGeometry(0.32, 0.07, len, 2, 0.02),
      hair: new THREE.BoxGeometry(0.03, 0.01, len - 0.1),
      acrylic: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.78 }),
      ink: new THREE.MeshStandardMaterial({ color: "#2a2a2a", roughness: 0.6 }),
    };
  }, []);
  useEffect(() => () => Object.values(made).forEach((v) => v.dispose()), [made]);
  useFrame(() => {
    const x = xAt(playhead(clock.shown));
    placeAt(top.current, x, BOARD.h, BOARD.rails[0]);
    placeAt(bottom.current, x, BOARD.h, BOARD.rails[1]);
    placeAt(bar.current, x, BOARD.h + BOARD.railY - 0.03, (BAR_Z0 + BAR_Z1) / 2);
  });
  const rail = kit.get("Proto_Rail");
  const slider = kit.get("Proto_Slider");
  return (
    <>
      {BOARD.rails.map((z) => (
        <group key={z} position={[RAIL_X, BOARD.h, z]}>
          <Meshes part={rail} roles={roles} />
        </group>
      ))}
      <group ref={top}>
        <Meshes part={slider} roles={roles} />
      </group>
      <group ref={bottom}>
        <Meshes part={slider} roles={roles} />
      </group>
      <group ref={bar}>
        <mesh geometry={made.bar} material={made.acrylic} castShadow />
        <mesh geometry={made.hair} material={made.ink} position={[0, 0.04, 0]} />
      </group>
    </>
  );
}

/* ---------------------------------------------------------------- the risks: a pin each on the card */

const PIN_SCALE = 0.72;

function dropRisk(g: THREE.Object3D, x: number, z: number, lift: number, visible: boolean, tilt: number) {
  g.visible = visible;
  g.position.set(x, BOARD.h + RISK_CARD.h - 0.08 + lift, z);
  g.rotation.set(tilt * 0.6, 0, tilt);
}

function RiskPins({ clock }: { clock: StoryClock }) {
  const { scene } = useGLTF(PIN, false, true);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const pins = useMemo(() => {
    const mats = { high: plastic(CRITICAL_RED), medium: plastic("#ffd21f"), needle: metal("#c9ccd0", 0.25) };
    const list = RISK_PINS.map((r) => {
      const c = scene.clone(true);
      c.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
          o.material = role === "Metal" ? mats.needle : r.high ? mats.high : mats.medium;
          o.castShadow = true;
        }
      });
      return { r, c, tilt: (((r.order * 7919) % 13) / 13 - 0.5) * 0.14 };
    });
    return { list, mats };
  }, [scene]);
  useEffect(() => () => Object.values(pins.mats).forEach((m) => m.dispose()), [pins]);
  useFrame(() => {
    const t = clock.shown;
    pins.list.forEach((p, i) => {
      const g = refs.current[i];
      if (!g) return;
      const from = riskDrop(p.r.order);
      const s = span(t, from, from + 0.07);
      const fall = 1 - s;
      const bounce = s >= 1 ? Math.sin(span(t, from + 0.07, from + 0.11) * Math.PI) * 0.25 : 0;
      dropRisk(g, p.r.x, p.r.z, 9 * fall * fall + bounce, t >= from, p.tilt);
    });
  });
  return (
    <>
      {pins.list.map((p, i) => (
        <group
          key={p.r.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <primitive object={p.c} scale={PIN_SCALE} />
        </group>
      ))}
    </>
  );
}

useGLTF.preload(PIN, false, true);

/* ---------------------------------------------------------------- shader warm-up */

function warmColor(im: THREE.InstancedMesh | null) {
  if (im && !im.instanceColor) im.setColorAt(0, YELLOW);
}

/**
 * Three tiny casters sealed inside the board's ply (and far below a pixel before the board shows). The shadow and
 * contact-shadow passes compile a depth shader per kind of part (plain, instanced, instanced with colours) the first
 * time one is drawn; the scene shows these one per frame before the model, so no frame compiles them all at once and
 * none compiles mid-story when the first blocks and pins land.
 */
export function WarmUp() {
  const made = useMemo(() => ({ geo: new THREE.BoxGeometry(0.002, 0.002, 0.002), mat: new THREE.MeshBasicMaterial({ color: "#000000" }) }), []);
  useEffect(
    () => () => {
      made.geo.dispose();
      made.mat.dispose();
    },
    [made],
  );
  return (
    <group position={[0, BOARD.h * 0.4, PLACE.boardZ]}>
      <mesh name="shms-warm-0" geometry={made.geo} material={made.mat} castShadow visible={false} />
      <instancedMesh name="shms-warm-1" args={[made.geo, made.mat, 1]} castShadow frustumCulled={false} visible={false} />
      <instancedMesh name="shms-warm-2" ref={warmColor} args={[made.geo, made.mat, 1]} castShadow frustumCulled={false} visible={false} />
    </group>
  );
}

/* ---------------------------------------------------------------- the whole board */

export function Board({
  clock,
  kit,
  roles,
  fonts,
  narrow,
}: {
  clock: StoryClock;
  kit: Map<string, Part>;
  roles: Roles;
  fonts: DeskFonts;
  narrow: boolean;
}) {
  return (
    <group position={[0, 0, PLACE.boardZ]}>
      <Meshes part={kit.get("Proto_Board")} roles={roles} />
      <Meshes part={kit.get("Proto_RiskCard")} roles={roles} />
      <Prints kit={kit} fonts={fonts} narrow={narrow} />
      <Ticks clock={clock} roles={roles} />
      <PhaseBars clock={clock} />
      <Blocks clock={clock} />
      <Milestones clock={clock} kit={kit} roles={roles} />
      <CriticalString clock={clock} kit={kit} roles={roles} />
      <Playhead clock={clock} kit={kit} roles={roles} />
      <RiskPins clock={clock} />
    </group>
  );
}

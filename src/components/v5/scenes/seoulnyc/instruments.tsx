import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useEffect, useMemo, useRef } from "react";
import { ease, settle, type StoryClock } from "@/components/v5/story/clock";
import { SEOUL_NYC as S } from "@/lib/v5/seoulnyc";
import { DIAL, HEAP, NORMS, PLATE, RACK, SLOPE, TOP, TRAIL, YEARS, yearX } from "./layout";
import { PLATE_ROWS, dialAngle, plateSize } from "./paint";
import { UP, writeInstances, type Roles } from "./parts";
import { W, hourAt } from "./steps";

/*
 * The model's instruments: each city's timeline on the rail along the plinth's front edge, the deck's norms as word
 * tiles across the axis, the curfew dial and the key rack of listings.
 */

const eu = new THREE.Euler();
const sc = new THREE.Vector3();

/** A city's timeline year at story time t: 1915 to 2030 across its cursor's window. */
export function cursorYear(which: "seoul" | "nyc", t: number) {
  const w = which === "seoul" ? W.cursorSeoul : W.cursorNyc;
  return YEARS.from + ease(t, w[0], w[1]) * (YEARS.to - YEARS.from);
}

/** The last event a city's cursor has passed: "1988: Olympics, 720,000 displaced". */
export function eventText(which: "seoul" | "nyc", t: number) {
  const y = cursorYear(which, t);
  const list = which === "seoul" ? S.timelines.seoul : S.timelines.nyc;
  let text: string = which === "seoul" ? "Seoul" : "New York City";
  for (const e of list) if (y >= e.year) text = `${e.when}: ${e.what}`;
  return text;
}

export type Anchor = [number, number, number];

/* ---------------------------------------------------------------- the timelines on the plinth's front edge */

/** The plates' frame: x along the rail, y up the sloping face, z out of it. */
const PLATE_UP = new THREE.Vector3(0, Math.sin(SLOPE), -Math.cos(SLOPE));
const PLATE_OUT = new THREE.Vector3(0, Math.cos(SLOPE), Math.sin(SLOPE));
const PLATE_MID = new THREE.Vector3(0, TOP + (TRAIL.low + TRAIL.high) / 2, (TRAIL.front + TRAIL.back) / 2).addScaledVector(PLATE_OUT, PLATE.t / 2 + 0.004);

/** A point in a plate's frame (x on the desk; y up the slope from the plate's middle; z out of it) to the desk. */
export function onPlate(x: number, ly: number, lz: number): Anchor {
  return [x, PLATE_MID.y + PLATE_UP.y * ly + PLATE_OUT.y * lz, PLATE_MID.z + PLATE_UP.z * ly + PLATE_OUT.z * lz];
}

/** The rule's height on a plate, from its middle (the print's rows run down from its top edge). */
const AXIS_LY = PLATE.h / 2 - PLATE_ROWS.axis;

function railGeometry() {
  const T = TRAIL;
  const profile = new THREE.Shape([new THREE.Vector2(T.front, 0), new THREE.Vector2(T.front, T.low), new THREE.Vector2(T.back, T.high), new THREE.Vector2(T.back, 0)]);
  // The profile lies in (z, height); extruded along x, then turned so its first axis is z.
  const g = new THREE.ExtrudeGeometry(profile, { depth: T.x * 2, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2);
  g.translate(T.x, TOP, 0);
  return g;
}

export function Timelines({ roles, clock }: { roles: Roles; clock: StoryClock }) {
  const cursors = useRef<(THREE.Group | null)[]>([]);
  const pins = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(() => {
    const plates = (["seoul", "nyc"] as const).map((which) => {
      const { w, h } = plateSize(which);
      return { which, w, h, geo: new THREE.BoxGeometry(w, h, PLATE.t) };
    });
    // A slider: a yellow grip over the rail's top edge, a clear window down the plate with an index line to the rule.
    const grip = new THREE.BoxGeometry(0.9, 0.9, 0.55).translate(0, PLATE.h / 2 + 0.2, 0.22);
    const glass = new THREE.BoxGeometry(1.5, PLATE.h - 0.9, 0.06).translate(0, 0.45, 0.1);
    const index = new THREE.BoxGeometry(0.05, PLATE.h - 1.3, 0.02).translate(0, 0.62, 0.14);
    const pin = new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
    return { plates, rail: railGeometry(), grip, glass, index, pin };
  }, []);
  useEffect(
    () => () => {
      for (const p of parts.plates) p.geo.dispose();
      for (const g of [parts.rail, parts.grip, parts.glass, parts.index, parts.pin]) g.dispose();
    },
    [parts],
  );
  const events = useMemo(
    () => [
      ...S.timelines.seoul.map((e) => ({ which: "seoul" as const, year: e.year + (e.decade ? 5 : 0), at: e.year })),
      ...S.timelines.nyc.map((e) => ({ which: "nyc" as const, year: e.year + (e.decade ? 5 : 0), at: e.year })),
    ],
    [],
  );
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    moveCursors(cursors.current, pins.current, events, t);
  });
  const tilt = -(Math.PI / 2 - SLOPE);
  return (
    <group>
      <mesh geometry={parts.rail} material={roles.plain.PlyDark} castShadow receiveShadow />
      {parts.plates.map((p) => {
        const x0 = p.which === "seoul" ? PLATE.seoul[0] : PLATE.nyc[0];
        const face = p.which === "seoul" ? roles.plateSeoul : roles.plateNyc;
        // Box faces: +x, -x, +y, -y, +z (the print), -z.
        const mats = [roles.PlateEdge, roles.PlateEdge, roles.PlateEdge, roles.PlateEdge, face, roles.PlateEdge];
        return <mesh key={p.which} geometry={p.geo} material={mats} position={[x0 + p.w / 2, PLATE_MID.y, PLATE_MID.z]} rotation-x={tilt} receiveShadow />;
      })}
      {(["seoul", "nyc"] as const).map((which, i) => (
        <group
          key={which}
          ref={(g) => {
            cursors.current[i] = g;
          }}
          position={[yearX(which, YEARS.from), PLATE_MID.y, PLATE_MID.z]}
          rotation-x={tilt}
          visible={false}
        >
          <mesh geometry={parts.grip} material={roles.Cursor} castShadow />
          <mesh geometry={parts.glass} material={roles.Clear} />
          <mesh geometry={parts.index} material={roles.Index} />
        </group>
      ))}
      {events.map((e, i) => (
        <mesh
          key={i}
          ref={(m) => {
            pins.current[i] = m;
          }}
          geometry={parts.pin}
          material={roles.Pin}
          position={onPlate(yearX(e.which, e.year), AXIS_LY, PLATE.t / 2)}
          rotation-x={tilt}
          visible={false}
        />
      ))}
    </group>
  );
}

function moveCursors(cursors: (THREE.Group | null)[], pins: (THREE.Mesh | null)[], events: { which: "seoul" | "nyc"; at: number }[], t: number) {
  (["seoul", "nyc"] as const).forEach((which, i) => {
    const g = cursors[i];
    if (!g) return;
    const w = which === "seoul" ? W.cursorSeoul : W.cursorNyc;
    const k = settle(t, w[0] - 0.05, w[0] + 0.01);
    g.visible = t >= w[0] - 0.05;
    g.position.x = yearX(which, cursorYear(which, t));
    // It clips on from above.
    g.position.y = PLATE_MID.y + (1 - k) * 4;
  });
  events.forEach((e, i) => {
    const p = pins[i];
    if (!p) return;
    const reached = settle(cursorYear(e.which, t), e.at, e.at + 3);
    p.visible = reached > 0;
    p.scale.setScalar(Math.max(0.001, reached));
  });
}

/* ---------------------------------------------------------------- the deck's norms across the axis */

/** The six tiles: row r (0 to 2, back to front), Seoul's (side -1) then New York's (side 1), and each one's print. */
const NORM_TILES = [0, 1, 2].flatMap((row) =>
  ([-1, 1] as const).map((side) => ({ row, side, mat: `norm${row * 2 + (side < 0 ? 0 : 1)}` as keyof Roles })),
);

/** Where tile i lies: its row's z, its side of the rail. */
const tileAt = (row: number, side: -1 | 1): [number, number, number] => [side * (NORMS.gap + NORMS.len / 2), TOP + NORMS.t / 2, NORMS.rows[row]];

/**
 * The deck's norms as words on tiles, a row each, either side of the rail: each tile lies face down and turns face
 * up, Seoul's first. Every tile is the same size; only the words differ (no score is drawn).
 */
export function Norms({ roles, clock }: { roles: Roles; clock: StoryClock }) {
  const tiles = useRef<(THREE.Group | null)[]>([]);
  const geo = useMemo(() => new THREE.BoxGeometry(NORMS.len, NORMS.t, NORMS.depth), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    turnTiles(tiles.current, t);
  });
  return (
    <group>
      {NORM_TILES.map((tile, i) => (
        <group
          key={i}
          ref={(g) => {
            tiles.current[i] = g;
          }}
          position={tileAt(tile.row, tile.side)}
          visible={false}
        >
          {/* Box faces: +x, -x, +y (the print), -y, +z, -z. */}
          <mesh
            geometry={geo}
            material={[roles.Tile, roles.Tile, roles[tile.mat] as THREE.Material, roles.Tile, roles.Tile, roles.Tile]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
    </group>
  );
}

/** When tile i starts to turn: its row's window, New York's a little after Seoul's. */
function tileStart(i: number) {
  const { row, side } = NORM_TILES[i];
  return W.norms[row][0] + (side < 0 ? 0 : 0.06);
}

function turnTiles(tiles: (THREE.Group | null)[], t: number) {
  tiles.forEach((g, i) => {
    if (!g) return;
    const { row, side } = NORM_TILES[i];
    const a = tileStart(i);
    const k = ease(t, a, W.norms[row][1] - (side < 0 ? 0.06 : 0));
    g.visible = t >= a;
    // Turned over like a card: face down, lifted, laid face up.
    g.rotation.x = Math.PI * (1 - k);
    g.position.y = TOP + NORMS.t / 2 + Math.sin(Math.PI * k) * 1.8;
  });
}

/* ---------------------------------------------------------------- the curfew dial */

/** The dial's disc: its centre's height, so the lower (front) edge just clears the plinth. */
const DISC_T = 0.6;
const DISC_Y = DIAL.r * Math.sin(DIAL.tilt) + DISC_T / 2 + DIAL.lift;

/** A prism under the disc's back half, its top following the disc's underside. */
function wedgeGeometry() {
  const c = Math.cos(DIAL.tilt);
  const n = Math.sin(DIAL.tilt);
  const under = (z: number) => DISC_Y - (DISC_T / 2) * c - (z + (DISC_T / 2) * n) * Math.tan(DIAL.tilt);
  const zf = 0.6;
  const zb = -DIAL.r * c * 0.82;
  const w = DIAL.r * 0.9;
  const profile = new THREE.Shape([new THREE.Vector2(zf, 0), new THREE.Vector2(zf, under(zf)), new THREE.Vector2(zb, under(zb)), new THREE.Vector2(zb, 0)]);
  // The profile lies in (z, y); extruded along x, then turned so its first axis is z.
  const g = new THREE.ExtrudeGeometry(profile, { depth: w, bevelEnabled: false });
  g.rotateY(-Math.PI / 2);
  g.translate(w / 2, 0, 0);
  return g;
}

export function Dial({ roles, clock }: { roles: Roles; clock: StoryClock }) {
  const body = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    const disc = new THREE.CylinderGeometry(DIAL.r, DIAL.r, DISC_T, 72);
    const face = new THREE.CircleGeometry(DIAL.r * 0.97, 72).rotateX(-Math.PI / 2);
    // The hand points along -z (noon) before it turns; it pivots at its hub.
    const needle = new THREE.BoxGeometry(0.16, 0.08, DIAL.r * 0.84).translate(0, 0, -DIAL.r * 0.84 * 0.5 + 0.5);
    const hub = new THREE.CylinderGeometry(0.38, 0.38, 0.18, 24);
    const stand = wedgeGeometry();
    return { disc, face, needle, hub, stand };
  }, []);
  useEffect(
    () => () => {
      for (const g of Object.values(parts)) g.dispose();
    },
    [parts],
  );
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    turnDial(body.current, hand.current, t);
  });
  return (
    <group ref={body} position={[DIAL.x, TOP, DIAL.z]} visible={false}>
      <mesh geometry={parts.stand} material={roles.plain.Ply} castShadow receiveShadow />
      <group position={[0, DISC_Y, 0]} rotation-x={DIAL.tilt}>
        <mesh geometry={parts.disc} material={roles.plain.Ply} castShadow receiveShadow />
        <mesh geometry={parts.face} material={roles.dial} position={[0, DISC_T / 2 + 0.005, 0]} receiveShadow />
        <group ref={hand} position={[0, DISC_T / 2 + 0.06, 0]}>
          <mesh geometry={parts.needle} material={roles.Hand} castShadow />
          <mesh geometry={parts.hub} material={roles.Hook} castShadow />
        </group>
      </group>
    </group>
  );
}

function turnDial(body: THREE.Group | null, hand: THREE.Group | null, t: number) {
  if (!body || !hand) return;
  const k = settle(t, W.dial[0], W.dial[1]);
  body.visible = t >= W.dial[0];
  body.position.y = TOP + (1 - k) * 10;
  hand.rotation.y = -dialAngle(hourAt(t));
}

/* ---------------------------------------------------------------- the key rack: every listing, as a tag */

/** The rack's frame: at its foot on the plinth, turned toward the middle, the board leaning back. */
const RACK_FRAME = (() => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(RACK.x, TOP, RACK.z), new THREE.Quaternion().setFromAxisAngle(UP, RACK.yaw), new THREE.Vector3(1, 1, 1));
  const board = new THREE.Matrix4().compose(new THREE.Vector3(0, RACK.foot, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-RACK.lean, 0, 0)), new THREE.Vector3(1, 1, 1));
  return m.multiply(board);
})();

/** A hook's place on the board (the board's frame: x across, y up its face from its foot, z out of it). */
const hookLocal = (i: number) => {
  const col = i % RACK.n;
  const row = Math.floor(i / RACK.n);
  const half = ((RACK.n - 1) * RACK.pitch) / 2;
  return new THREE.Vector3(-half + col * RACK.pitch, RACK.board - 0.95 - row * RACK.pitch, 0.32);
};

/** Which tags stay on the rack: nine of a hundred, scattered. */
const STAYS = new Set([3, 17, 28, 41, 55, 62, 76, 84, 98]);
if (STAYS.size !== RACK.left) throw new Error("Seoul and New York: the rack keeps RACK.left tags");

type TagScript = { hook: THREE.Matrix4; hookPos: THREE.Vector3; rest: THREE.Vector3; restYaw: number; onAt: number; offAt: number; stays: boolean };

const TAGS: readonly TagScript[] = (() => {
  let s = 1834;
  const r = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out: TagScript[] = [];
  const n = RACK.n * RACK.n;
  const falling = [...Array(n).keys()].filter((i) => !STAYS.has(i));
  for (let i = 0; i < n; i++) {
    const local = hookLocal(i);
    const hook = RACK_FRAME.clone().multiply(new THREE.Matrix4().makeTranslation(local.x, local.y, local.z));
    const hookPos = new THREE.Vector3().setFromMatrixPosition(hook);
    // Where it lands: a loose heap on the plinth, in front of the rack and to its left.
    const rest = new THREE.Vector3(HEAP.x + (r() - 0.5) * HEAP.w, TOP + 0.04 + r() * 0.05, HEAP.z + (r() - 0.5) * HEAP.d);
    const rank = falling.indexOf(i);
    out.push({
      hook,
      hookPos,
      rest,
      restYaw: r() * Math.PI * 2,
      onAt: W.tags[0] + (i / (n - 1)) * (W.tags[1] - W.tags[0] - 0.05),
      offAt: rank < 0 ? Infinity : W.tagsOff[0] + (rank / (falling.length - 1)) * (W.tagsOff[1] - W.tagsOff[0] - 0.06),
      stays: rank < 0,
    });
  }
  return out;
})();

const FALL = 0.06;
const tq = new THREE.Quaternion();
const tq2 = new THREE.Quaternion();
const tv = new THREE.Vector3();

function tagPose(i: number, t: number, m: THREE.Matrix4) {
  const g = TAGS[i];
  if (t < g.onAt) return false;
  if (t < g.offAt) {
    // Hung on its hook from a little above.
    const k = settle(t, g.onAt, g.onAt + 0.04);
    m.copy(g.hook);
    m.elements[13] += (1 - k) * 2.5;
    return true;
  }
  const k = Math.min(1, (t - g.offAt) / FALL);
  // Off the hook in an arc to the plinth, tumbling flat.
  tv.lerpVectors(g.hookPos, g.rest, k);
  tv.y = g.hookPos.y + (g.rest.y - g.hookPos.y) * k * k + Math.sin(Math.PI * k) * 1.2;
  tq.setFromRotationMatrix(g.hook);
  tq2.setFromEuler(eu.set(-Math.PI / 2, g.restYaw, 0, "YXZ"));
  tq.slerp(tq2, settle(k, 0, 1));
  m.compose(tv, tq, sc.set(1, 1, 1));
  return true;
}

function tagGeometry() {
  // A rounded tag with a hole near its top, hanging from its ring: its top at y = 0.
  const w = 0.62;
  const h = 0.86;
  const r = 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h);
  shape.lineTo(w / 2 - r, -h);
  shape.quadraticCurveTo(w / 2, -h, w / 2, -h + r);
  shape.lineTo(w / 2, -0.26);
  shape.lineTo(0, -0.08);
  shape.lineTo(-w / 2, -0.26);
  shape.lineTo(-w / 2, -h + r);
  shape.quadraticCurveTo(-w / 2, -h, -w / 2 + r, -h);
  const hole = new THREE.Path();
  hole.absarc(0, -0.27, 0.07, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const tag = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 6 });
  const ring = new THREE.TorusGeometry(0.12, 0.022, 6, 16).translate(0, -0.15, 0.025);
  // An extrusion is built without an index already; only the torus needs unrolling before the merge.
  const tagN = tag.index ? tag.toNonIndexed() : tag;
  const ringN = ring.toNonIndexed();
  const g = mergeGeometries([tagN.deleteAttribute("uv"), ringN.deleteAttribute("uv")]);
  for (const x of new Set([tag, ring, tagN, ringN])) x.dispose();
  return g;
}

export function Rack({ roles, clock }: { roles: Roles; clock: StoryClock }) {
  const rack = useRef<THREE.Group>(null);
  const tags = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => {
    const board = new THREE.BoxGeometry(RACK.board, RACK.board, 0.5).translate(0, RACK.board / 2, -0.25);
    const hooks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < RACK.n * RACK.n; i++) {
      const p = hookLocal(i);
      hooks.push(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8).rotateX(Math.PI / 2).translate(p.x, p.y, 0.16));
    }
    const hookGeo = mergeGeometries(hooks);
    for (const h of hooks) h.dispose();
    // The stand: a ply foot and a strut behind the board.
    const foot = new THREE.BoxGeometry(RACK.board + 0.6, RACK.foot, 4.2).translate(0, RACK.foot / 2, -0.9);
    return { board, hookGeo, foot, tag: tagGeometry() };
  }, []);
  useEffect(
    () => () => {
      for (const g of Object.values(parts)) g.dispose();
    },
    [parts],
  );
  const last = useRef(Number.NaN);
  useFrame(() => {
    const t = clock.shown;
    if (t === last.current) return;
    last.current = t;
    standRack(rack.current, t);
    const tg = tags.current;
    if (tg) writeInstances([tg], TAGS.length, (i, m) => tagPose(i, t, m));
  });
  return (
    <>
      <group ref={rack} position={[RACK.x, TOP, RACK.z]} rotation-y={RACK.yaw} visible={false}>
        <mesh geometry={parts.foot} material={roles.plain.Ply} castShadow receiveShadow />
        <group position={[0, RACK.foot, 0]} rotation-x={-RACK.lean}>
          <mesh geometry={parts.board} material={roles.plain.Ply} castShadow receiveShadow />
          <mesh geometry={parts.hookGeo} material={roles.Hook} castShadow />
        </group>
      </group>
      <instancedMesh
        ref={(el) => {
          tags.current = el;
          if (el) el.customDepthMaterial = roles.Depth;
        }}
        args={[parts.tag, roles.Tag, TAGS.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
    </>
  );
}

function standRack(g: THREE.Group | null, t: number) {
  if (!g) return;
  const k = settle(t, W.rack[0], W.rack[1]);
  g.visible = t >= W.rack[0];
  g.position.y = TOP + (1 - k) * 12;
}


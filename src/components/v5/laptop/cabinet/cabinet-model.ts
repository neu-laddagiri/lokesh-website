import * as THREE from "three";
import { rectSlab } from "@/components/v4/desk/kit/geometry";
import { matte, paper, printTexture } from "@/components/v4/desk/kit/materials";
import type { Shot } from "@/components/v5/story/camera";
import { ROWS, usesSkill } from "../laptop-data";
import { ROW_UV, SCREEN } from "../paint";
import { CABINET, FILE, FILE_DRAWERS, LEAN, OUT, PLACE_OF, SIZE, drawersWith, filingCard, filingOut } from "./cabinet-data";

/*
 * The filing cabinet as objects, and everything that moves in it. The scene builds it once, then calls `tick` every
 * frame with what the page wants (how far the cards are filed, which drawer is open) and reads `view` back: how near
 * the camera should be, and whether the pointer is on it.
 */

export type ScreenFrame = { origin: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; normal: THREE.Vector3 };

export type CabinetView = {
  /** 0 the whole desk, 1 the camera is over the open drawer. */
  near: number;
  /** Which drawer the camera looks at; between two while it goes from one to the other. */
  drawer: number;
  /** The pointer is on the cabinet, so the laptop's mouse stays where it is. */
  over: boolean;
  /** The face of the card that is up, in the world: its middle and which way it looks. The camera dives into it. */
  face: { at: THREE.Vector3; normal: THREE.Vector3 };
};

export const createCabinetView = (): CabinetView => ({ near: 0, drawer: 0, over: false, face: { at: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1) } });

export type CabinetWants = {
  /** How far the opener has scrolled, 0 to 1. */
  filed: number;
  /** The open drawer, or -1. */
  open: number;
  /** A drawer whose button has the pointer or the focus, or -1. */
  peek: number;
  /** A project whose link has the focus, or -1. */
  card: number;
  skill: string | null;
  /** The pointer's ray, or null while it is away. */
  ray: THREE.Ray | null;
  screen: ScreenFrame;
  /** 0 to 1: the laptop comes apart, and the cabinet makes room for it: this many centimetres. */
  apart: number;
  room: number;
  /** The camera dives into the card that is up. */
  dive: boolean;
  reduced: boolean;
};

export type CabinetHit = { drawer: number; row: number };

type Spring = { x: number; v: number };

/** A critically damped spring, solved exactly, so a long frame cannot throw it. Returns whether it still moves. */
function spring(s: Spring, to: number, pace: number, dt: number) {
  const off = s.x - to;
  const push = (s.v + pace * off) * dt;
  const fade = Math.exp(-pace * dt);
  s.x = to + (off + push) * fade;
  s.v = (s.v - pace * push) * fade;
  if (Math.abs(s.x - to) > 2e-3 || Math.abs(s.v) > 1e-2) return true;
  s.x = to;
  s.v = 0;
  return false;
}

const smooth = (v: number) => v * v * (3 - 2 * v);
const N = FILE_DRAWERS.length;
/** How much light of their own the prints and the enamel have. */
const GLOW = { day: { print: 0.26, enamel: 0.17 }, night: { print: 0.36, enamel: 0.09 } } as const;
/** A card's foot stands on the drawer's floor. */
const FLOOR = CABINET.tray.z + CABINET.tray.t;
/** The cards are filed no faster than this (the whole of it per second), so a jump down the page still shows it. */
const FASTEST = 0.5;
/** How far a card comes up: just clear of the card tipped over before it, or of the drawer's front for the first one. */
const LIFT = 1.8;
const LIFT_FIRST = 2.5;
/** Opening a project takes its card right out of the drawer, over the ones before it. */
const LIFT_OUT = 7.4;
/** With a card up, the ones before it tip toward the reader and the ones behind lean further back: all of it shows. */
const TIP = { front: (23 * Math.PI) / 180, back: (6 * Math.PI) / 180 } as const;
/**
 * With a skill picked, the projects that use it come up a little and the others go down. A card standing behind one
 * that came up shows this much of itself, an edge without words, instead of half a title.
 */
const RAISE = 0.35;
const EDGE = 0.22;
/** From the camera over a drawer, a card shows this much of its height per centimetre it stands behind the next. */
const SEEN = 1.025;
const SINK = FILE_DRAWERS.map(({ depth }) => (depth.length > 1 ? Math.max(0, (depth[0] - depth[1]) * SEEN - EDGE - RAISE) : 0));
const SIN = Math.sin(LEAN);
const COS = Math.cos(LEAN);
const leaned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -LEAN);

/** Small differences, so a drawer of cards does not look like a printed pattern. */
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const JITTER = ROWS.map((_, r) => ({ x: (hash(r + 3) - 0.5) * 0.34, roll: (hash(r + 41) - 0.5) * 0.02, spin: (hash(r + 77) - 0.5) * 0.7 }));

/**
 * How the camera stands over an open drawer, in degrees and the cabinet's centimetres: from above and a little to the
 * left, where the reader sits. A stage taller than it is wide comes closer and stands higher, and its buttons take the
 * foot of it; a phone held sideways has them on the right.
 */
const OVER = {
  wide: { up: 56, side: -9, far: 43, x: 0.6, back: 6.2, fit: 1.2 },
  upright: { up: 60, side: -4, far: 34, x: 0, back: 4.6, fit: 0.9 },
  sideways: { up: 56, side: -6, far: 37, x: 3.4, back: 6.4, fit: 1.2 },
} as const;

/** Where the camera stands for each open drawer, top to bottom, with the cabinet at `at`. */
export function drawerShots(at: THREE.Vector3, stage: keyof typeof OVER): Shot[] {
  const o = OVER[stage];
  const up = THREE.MathUtils.degToRad(o.up);
  const side = THREE.MathUtils.degToRad(o.side);
  const far = o.far * SIZE;
  return FILE_DRAWERS.map((d, i) => {
    const look = [at.x + o.x * SIZE, (d.y + 4.6) * SIZE, at.z + (OUT.open - o.back) * SIZE] as const;
    return {
      at: i,
      look,
      pos: [look[0] + Math.sin(side) * Math.cos(up) * far, look[1] + Math.sin(up) * far, look[2] + Math.cos(side) * Math.cos(up) * far] as const,
      fov: 30,
      fit: o.fit,
    };
  });
}

function dress(model: THREE.Group, name: string, byRole: Record<string, THREE.Material>) {
  const found = model.getObjectByName(name);
  if (!found) throw new Error(`The cabinet's model is missing ${name}`);
  const o = found.clone(true);
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const role: string = (m.material as THREE.Material).name;
    m.material = byRole[role] ?? byRole.Enamel;
    m.castShadow = true;
    m.receiveShadow = true;
  });
  return o;
}

export function createCabinet(model: THREE.Group, gl: THREE.WebGLRenderer, labels: readonly HTMLCanvasElement[]) {
  const materials = {
    // The site's yellow. Upright and facing the reader it would turn to mustard in half the sun: hence its own bit of light.
    Enamel: new THREE.MeshPhysicalMaterial({ color: "#ffcf1f", roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, emissive: "#f0ab00" }),
    Inside: matte("#8a6a14", 0.75),
    // Half metal: fully metal, the upright plates would mirror only the dark of the room behind the reader.
    Steel: new THREE.MeshStandardMaterial({ color: "#d9dcdf", metalness: 0.45, roughness: 0.34 }),
    Rubber: matte("#252629", 0.92),
  };
  const root = new THREE.Group();
  root.scale.setScalar(SIZE);
  // The model stands about its middle; here the front is the plane z = 0.
  const shell = new THREE.Group();
  shell.position.z = -CABINET.body.d / 2;
  shell.add(dress(model, "Body", materials), dress(model, "Feet", materials));
  root.add(shell);

  const textures: THREE.Texture[] = [];
  const prints: THREE.MeshStandardMaterial[] = [];
  let glow: { print: number; enamel: number } = GLOW.day;
  const print = (canvas: HTMLCanvasElement) => {
    const t = printTexture(canvas, gl);
    const m = paper(t);
    // White stock standing upright gets half the light the desk does: a little of its own keeps it paper white.
    m.emissive.set("#ffffff");
    m.emissiveMap = t;
    m.emissiveIntensity = glow.print;
    textures.push(t);
    prints.push(m);
    return m;
  };

  const { label, front, tray } = CABINET;
  const labelShape = new THREE.PlaneGeometry(label.w + 0.1, label.h + 0.1);
  /** The plate that keeps a drawer's last card from falling back. */
  const plateShape = new THREE.BoxGeometry(tray.w - 0.5, 3.6, 0.16).translate(0, 1.8, 0);
  const drawers = FILE_DRAWERS.map((d, i) => {
    const g = new THREE.Group();
    g.position.y = d.y;
    g.add(dress(model, "Drawer", materials), dress(model, "DrawerSteel", materials));
    const plate = new THREE.Mesh(labelShape, print(labels[i]));
    plate.position.set(0, label.y, front.proud - front.deep + 0.02);
    plate.receiveShadow = true;
    const stop = new THREE.Mesh(plateShape, materials.Steel);
    stop.quaternion.copy(leaned);
    stop.position.set(0, FLOOR, -(Math.max(...d.depth) + 0.5));
    stop.castShadow = stop.receiveShadow = true;
    g.add(plate, stop);
    root.add(g);
    return { group: g, stop, slide: { x: 0, v: 0 } as Spring, out: 0 };
  });

  /* ---------- the cards ---------- */

  const cards: { mesh: THREE.Mesh; lift: Spring; tip: Spring }[] = [];
  let cardShape: THREE.BufferGeometry | null = null;
  const edge = matte("#efece4", 0.7);
  let filed = -1;
  let used = false;
  const near: Spring = { x: 0, v: 0 };
  const which: Spring = { x: 0, v: 0 };
  const shift: Spring = { x: 0, v: 0 };

  const inverse = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const t = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), n: new THREE.Vector3(), q: new THREE.Quaternion(), roll: new THREE.Quaternion(), x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1), ray: new THREE.Ray(), hit: new THREE.Vector3() };
  const box = new THREE.Box3(new THREE.Vector3(-CABINET.body.w / 2, 0, -CABINET.body.d), new THREE.Vector3(CABINET.body.w / 2, CABINET.body.h + CABINET.body.foot, 0.4));

  /** What the ray meets first: a card's own place in an open drawer (not where it has risen to), or a drawer's front. */
  function pick(world: THREE.Ray): (CabinetHit & { over: boolean }) | null {
    const ray = t.ray.copy(world).applyMatrix4(inverse.copy(root.matrixWorld).invert());
    let best = Infinity;
    const found = { drawer: -1, row: -1, over: false };
    drawers.forEach((d, k) => {
      const { y, rows, depth } = FILE_DRAWERS[k];
      const face = (d.out + front.proud - ray.origin.z) / ray.direction.z;
      if (face > 0 && face < best) {
        const x = ray.origin.x + ray.direction.x * face;
        const h = ray.origin.y + ray.direction.y * face - y;
        if (Math.abs(x) <= front.w / 2 && h >= -0.25 && h <= front.h + 0.25) {
          best = face;
          found.drawer = k;
          found.row = -1;
        }
      }
      if (d.out < 5) return;
      rows.forEach((row, j) => {
        if (filingCard(k, j, filed) < 1) return;
        // The card's plane: through its foot, leaning back.
        const foot = d.out - depth[j];
        const down = ray.direction.y * SIN + ray.direction.z * COS;
        const at = ((y + FLOOR - ray.origin.y) * SIN + (foot - ray.origin.z) * COS) / down;
        if (!(at > 0 && at < best)) return;
        const x = ray.origin.x + ray.direction.x * at;
        const along = (ray.origin.y + ray.direction.y * at - y - FLOOR) * COS - (ray.origin.z + ray.direction.z * at - foot) * SIN;
        if (Math.abs(x) > FILE.w / 2 || along < 0 || along > FILE.h + 0.2 + Math.min(0, cards[row].lift.x)) return;
        best = at;
        found.drawer = k;
        found.row = row;
      });
    });
    found.over = best < Infinity || ray.intersectsBox(box);
    return found.over ? found : null;
  }

  function pose(row: number, w: CabinetWants) {
    const { mesh, lift, tip } = cards[row];
    const place = PLACE_OF[row];
    const d = drawers[place.drawer];
    const f = FILE_DRAWERS[place.drawer];
    const way = filingCard(place.drawer, place.at, filed);
    mesh.visible = way > 0 && (way < 1 || d.out > 0.3);
    if (!mesh.visible) return;
    const j = JITTER[row];
    // Its place: on the drawer's floor, leaning back; it rises along its own face.
    const lean = LEAN - tip.x * (tip.x > 0 ? TIP.front : TIP.back);
    t.d.set(j.x, f.y + FLOOR + lift.x * Math.cos(lean), d.out - f.depth[place.at] - lift.x * Math.sin(lean) + Math.min(1, Math.max(0, lift.x)) * 0.12);
    t.q.setFromAxisAngle(t.x, -lean).multiply(t.roll.setFromAxisAngle(t.z, j.roll));
    if (way >= 1) {
      mesh.position.copy(t.d);
      mesh.quaternion.copy(t.q);
      mesh.scale.setScalar(1);
      return;
    }
    // From its row on the screen: out toward the reader, over the keyboard, and down into the drawer from above.
    const k = smooth(way);
    const s = w.screen;
    t.r.copy(s.right).transformDirection(inverse);
    t.u.copy(s.up).transformDirection(inverse);
    t.n.copy(s.normal).transformDirection(inverse);
    t.a.copy(s.origin).addScaledVector(s.right, ROW_UV[row].u).addScaledVector(s.up, ROW_UV[row].v).applyMatrix4(inverse).addScaledVector(t.n, 0.1);
    const small = (s.up.length() * (54 / SCREEN.h)) / (FILE.h * SIZE);
    const size = small + (1 - small) * smooth(Math.min(1, k / 0.75));
    // Its middle flies (its foot is where the mesh turns about).
    t.a.addScaledVector(t.u, (-FILE.h * small) / 2);
    t.b.copy(t.a).addScaledVector(t.n, 15).addScaledVector(t.u, 5);
    t.c.copy(t.d);
    t.c.y += 15;
    t.c.z += 5;
    const o = 1 - k;
    mesh.position
      .copy(t.a)
      .multiplyScalar(o * o * o)
      .addScaledVector(t.b, 3 * o * o * k)
      .addScaledVector(t.c, 3 * o * k * k)
      .addScaledVector(t.d, k * k * k);
    turn.makeBasis(t.r, t.u, t.n);
    mesh.quaternion.setFromRotationMatrix(turn).slerp(t.q, k);
    mesh.quaternion.multiply(t.roll.setFromAxisAngle(t.z, Math.sin(Math.PI * k) * j.spin));
    mesh.scale.setScalar(size);
  }

  return {
    root,
    textures,
    /** The printed cards, once they are painted (the cabinet stands there without them until then). */
    setCards(canvases: readonly HTMLCanvasElement[]) {
      if (cards.length) return;
      // The slab lies flat, print up: stand it on its lower edge, print toward the reader.
      const shape = rectSlab(FILE.w, FILE.h, FILE.t, FILE.r, 0.01);
      shape.rotateX(Math.PI / 2);
      shape.translate(0, FILE.h / 2, 0);
      cardShape = shape;
      for (const c of canvases) {
        const mesh = new THREE.Mesh(shape, [print(c), edge]);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.visible = false;
        cards.push({ mesh, lift: { x: 0, v: 0 }, tip: { x: 0, v: 0 } });
        root.add(mesh);
      }
    },
    pick,
    setNight(dark: boolean) {
      glow = dark ? GLOW.night : GLOW.day;
      materials.Enamel.emissiveIntensity = glow.enamel;
      for (const m of prints) m.emissiveIntensity = glow.print;
    },
    /** One frame. Returns whether anything still moves; `view` gets the camera's part of it. */
    tick(w: CabinetWants, view: CabinetView, dtRaw: number): { moving: boolean; hover: CabinetHit | null } {
      const dt = Math.min(dtRaw, 1 / 20);
      let moving = false;
      // How far the cards are filed: toward the scroll, never back, and no faster than the eye can follow.
      if (filed < 0) filed = w.reduced ? 1 : w.filed;
      else if (cards.length) {
        const goal = w.reduced || w.open >= 0 ? 1 : w.filed;
        const step = Math.min((goal - filed) * (1 - Math.exp(-dt * 10)), dt * FASTEST);
        if (goal - filed > 5e-4) {
          filed += Math.max(step, 0);
          moving = true;
        } else if (goal > filed) filed = goal;
      }
      const done = filed >= 0.9995;
      if (w.open >= 0) used = true;

      if (spring(shift, w.apart > 0.02 ? 1 : 0, 5, dt)) moving = true;
      const aside = smooth(Math.min(1, Math.max(0, shift.x)));
      root.position.x = root.userData.home + aside * w.room;
      root.updateMatrixWorld();

      const hit = w.ray && aside < 0.01 ? pick(w.ray) : null;
      view.over = hit !== null;
      const lit = drawersWith(done ? w.skill : null);
      drawers.forEach((d, k) => {
        let to = 0;
        if (w.open === k) to = OUT.open;
        else if (done && ((hit?.drawer === k && hit.row < 0) || w.peek === k)) to = OUT.hover + (lit[k] ? OUT.skill : 0);
        else if (lit[k]) to = OUT.skill;
        else if (k === 0 && done && !used) to = OUT.ajar;
        if (w.reduced) d.slide.x = to;
        else if (spring(d.slide, to, w.open === k ? 7 : 10, dt)) moving = true;
        d.out = Math.max(d.slide.x, filingOut(k, filed) * OUT.open);
        d.group.position.z = d.out;
        d.stop.visible = d.out > 1;
      });
      root.updateMatrixWorld();
      inverse.copy(root.matrixWorld).invert();

      const open = w.open;
      const inOpen = (row: number) => row >= 0 && PLACE_OF[row].drawer === open;
      const up = inOpen(w.card) ? w.card : hit && inOpen(hit.row) ? hit.row : -1;
      cards.forEach((c, row) => {
        const { drawer, at } = PLACE_OF[row];
        let lift = 0;
        let tip = 0;
        // How many cards away the one that is up stands: the drawer opens from there outward, like fingers through it.
        const away = up >= 0 ? at - PLACE_OF[up].at : 0;
        if (drawer === open) {
          if (row === up) lift = w.dive ? LIFT_OUT : at === FILE_DRAWERS[drawer].rows.length - 1 ? LIFT_FIRST : LIFT;
          else if (w.skill) lift = usesSkill(ROWS[row].entry.id, w.skill) ? RAISE : -SINK[drawer];
          if (away) tip = Math.sign(away);
        }
        if (w.reduced) {
          c.lift.x = lift;
          c.tip.x = tip;
        } else {
          if (spring(c.lift, lift, 14, dt)) moving = true;
          if (spring(c.tip, tip, 17 - Math.min(6, Math.abs(away)) * 1.5, dt)) moving = true;
        }
        pose(row, w);
      });
      if (up >= 0 && cards.length) {
        const { mesh } = cards[up];
        mesh.updateMatrixWorld();
        view.face.at.set(0, FILE.h * 0.42, 0).applyMatrix4(mesh.matrixWorld);
        view.face.normal.set(0, 0, 1).transformDirection(mesh.matrixWorld);
      }

      // The camera: over to the open drawer and back.
      if (open >= 0) {
        if (near.x < 0.02) {
          which.x = open;
          which.v = 0;
        } else if (w.reduced) which.x = open;
        else if (spring(which, open, 6, dt)) moving = true;
      }
      if (w.reduced) near.x = open >= 0 ? 1 : 0;
      else if (spring(near, open >= 0 ? 1 : 0, 5, dt)) moving = true;
      view.near = Math.min(1, Math.max(0, near.x));
      view.drawer = Math.min(N - 1, Math.max(0, which.x));
      return { moving, hover: hit };
    },
    dispose() {
      for (const m of Object.values(materials)) m.dispose();
      for (const m of prints) m.dispose();
      for (const x of textures) x.dispose();
      edge.dispose();
      labelShape.dispose();
      plateShape.dispose();
      cardShape?.dispose();
    },
  };
}

export type FileCabinet = ReturnType<typeof createCabinet>;

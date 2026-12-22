import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { yieldToMain } from "@/components/v4/desk/kit/hooks";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import { ease, settle, span } from "@/components/v5/story/clock";
import { SLIPS_PER_DRAWER } from "@/lib/v5/banking";
import {
  BOX_BOT,
  CAB,
  DRAWER_Y,
  FRONT_Z,
  LABEL,
  LEAN,
  N,
  PENALTY_Z,
  SECTIONS,
  SLIP,
  TD,
  bandOf,
  bayX,
  drawerKey,
  drawerOut,
  followerZ,
  penaltyCard,
  planDrawer,
  runZ,
  slipAt,
  type DrawerPlan,
  type SlipState,
} from "./archive-layout";
import { GUIDES, LABELS_OFF, stagger } from "./steps";
import { TAB_COLORS } from "./tab-colors";

/*
 * The archive as plain three.js objects, built once from the Blender kit, then posed for a story time by the
 * functions below (called from the scene's frame loop). Every pose is a function of story time alone, so scrolling
 * back plays everything in reverse.
 */

export type Part = { geometry: THREE.BufferGeometry; role: string }[];
export type Kit = Map<string, Part>;

export type Prints = {
  labels: HTMLCanvasElement[];
  penalty: HTMLCanvasElement;
  ply: HTMLCanvasElement;
  grain: HTMLCanvasElement;
};

type DrawerRig = {
  d: number;
  group: THREE.Group;
  follower: THREE.Group;
  slips: THREE.InstancedMesh;
  plan: DrawerPlan;
  key: number[];
  last: number[];
};

export type Archive = {
  root: THREE.Group;
  textures: THREE.Texture[];
  drawers: DrawerRig[];
  labels: THREE.Mesh[];
  penalty: THREE.Group;
  guides: { group: THREE.Group; order: number }[];
  palette: THREE.Color[];
  dispose: () => void;
  lastT: number;
};

/** Where the label cards end up: a little pile on the cabinet's top, set aside. */
const pile = (i: number, out: THREE.Vector3) =>
  out.set(bayX(0) + 3 + (i % 2) * 0.35, CAB.h + 0.02 + i * 0.045, FRONT_Z - 8 + i * 0.18);
const PILE_YAW = (i: number) => (i - 3) * 0.07;

/** The slip: one geometry with an `aBand` attribute (1 on the colour band), so one draw tints only the band. */
function slipGeometry(part: Part) {
  const parts = part.map((p) => {
    const g = p.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    const n = g.attributes.position.count;
    g.setAttribute("aBand", new THREE.BufferAttribute(new Float32Array(n).fill(p.role === "Band" ? 1 : 0), 1));
    return g.index ? g.toNonIndexed() : g;
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error("banking: could not merge the slip");
  return merged;
}

/** Card stock whose colour band takes each instance's colour; the rest of the card stays cream. */
function slipMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.84 });
  const card = new THREE.Color("#f3efe4");
  m.onBeforeCompile = (s) => {
    s.uniforms.uCard = { value: card };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aBand;\nuniform vec3 uCard;")
      .replace(
        "#include <color_vertex>",
        "#if defined( USE_INSTANCING_COLOR )\n  vColor = vec4( mix( uCard, instanceColor.rgb, aBand ), 1.0 );\n#endif",
      );
  };
  m.customProgramCacheKey = () => "banking-slip";
  return m;
}

export function buildArchive(kit: Kit, prints: Prints, gl: THREE.WebGLRenderer): Archive {
  const textures: THREE.Texture[] = [];
  const tex = (c: HTMLCanvasElement, repeat = false) => {
    const t = printTexture(c, gl);
    // glTF UVs run top-down: a canvas painted for them must not be flipped.
    t.flipY = false;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    textures.push(t);
    return t;
  };
  const ply = tex(prints.ply, true);
  // The UVs count one ply per unit; the tile holds two.
  ply.repeat.set(1, 0.5);
  const mats = {
    Birch: new THREE.MeshStandardMaterial({ color: "#e8d6b2", map: tex(prints.grain, true), roughness: 0.6 }),
    PlyEdge: new THREE.MeshStandardMaterial({ color: "#ffffff", map: ply, roughness: 0.74 }),
    Brass: metal("#d1ac6a", 0.3),
    Pressboard: new THREE.MeshStandardMaterial({ color: "#cfc6a8", roughness: 0.92 }),
    PenaltyEdge: new THREE.MeshStandardMaterial({ color: "#26272a", roughness: 0.7 }),
    PenaltyFace: new THREE.MeshStandardMaterial({ map: tex(prints.penalty), roughness: 0.66 }),
    Slip: slipMaterial(),
  };
  const tabs = TAB_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const labelMats = prints.labels.map((c) => new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.78 }));
  const materials: THREE.Material[] = [...Object.values(mats), ...tabs, ...labelMats];
  const geometries: THREE.BufferGeometry[] = [];

  const part = (name: string) => {
    const p = kit.get(`Proto_${name}`);
    if (!p) throw new Error(`banking: the kit has no ${name}`);
    return p;
  };
  const meshes = (name: string, pick: (role: string) => THREE.Material, shadows = true) => {
    const g = new THREE.Group();
    for (const prim of part(name)) {
      const m = new THREE.Mesh(prim.geometry, pick(prim.role));
      m.castShadow = shadows;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  };
  const byRole = (role: string) => mats[role as keyof typeof mats] ?? mats.Birch;

  const root = new THREE.Group();
  root.name = "archive";

  const cabinet = meshes("Cabinet", byRole);
  cabinet.position.z = FRONT_Z;
  root.add(cabinet);

  const slipGeo = slipGeometry(part("Slip"));
  geometries.push(slipGeo);
  const palette = TAB_COLORS.map((c) => new THREE.Color(c));

  const drawers: DrawerRig[] = [];
  for (let d = 0; d < N; d++) {
    const group = new THREE.Group();
    group.add(meshes("Drawer", byRole));
    const follower = meshes("Follower", byRole);
    group.add(follower);
    const slips = new THREE.InstancedMesh(slipGeo, mats.Slip, SLIPS_PER_DRAWER);
    slips.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SLIPS_PER_DRAWER * 3), 3);
    slips.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    slips.instanceColor.setUsage(THREE.DynamicDrawUsage);
    // Cards stand inside their drawers, so their shadows never reach anything that shows, and a run's top is a
    // thousand card edges finer than the shadow map (received shadows only add speckle). Neither way: this also
    // keeps 7,000 instances out of the shadow pass.
    slips.castShadow = false;
    slips.receiveShadow = false;
    slips.frustumCulled = false;
    slips.count = 0;
    slips.visible = false;
    const plan = planDrawer(d);
    // Every card leans the same; the frame loop writes only where each one stands.
    const m = slips.instanceMatrix.array as Float32Array;
    const c = Math.cos(LEAN);
    const s = Math.sin(LEAN);
    for (let a = 0; a < SLIPS_PER_DRAWER; a++) m.set([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1], a * 16);
    group.add(slips);
    root.add(group);
    drawers.push({ d, group, follower, slips, plan, key: [0, 0, 0, 0, 0], last: [-1, -1, -1, -1, -1] });
  }

  const labels = labelMats.map((mat) => {
    const mesh = new THREE.Mesh(part("LabelCard")[0].geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  });

  // TD Bank's penalty card: a pressboard guide card behind the last slip, its tab printed with the amount and date.
  const penalty = new THREE.Group();
  penalty.add(meshes("Divider", () => mats.Pressboard));
  const ptab = meshes("Tab", (role) => (role === "TabFace" ? mats.PenaltyFace : mats.PenaltyEdge));
  ptab.position.set(3.4, SLIP.h - 0.05, 0);
  ptab.scale.set(1.5, 1.5, 1);
  penalty.add(ptab);
  penalty.visible = false;
  drawers[TD].group.add(penalty);

  // The guide cards for the file sorted by product: one at the start of each section, tabs staggered across.
  const TAB_X = [-4.2, 0, 4.2, -4.2];
  const guides = SECTIONS.map((sec, k) => {
    const d = Math.floor(sec.at / SLIPS_PER_DRAWER);
    const j = sec.at % SLIPS_PER_DRAWER;
    const group = new THREE.Group();
    group.add(meshes("Divider", () => mats.Pressboard));
    const tab = meshes("Tab", () => tabs[sec.cls]);
    tab.position.set(TAB_X[k], SLIP.h - 0.05, 0);
    group.add(tab);
    group.position.z = runZ(j) + 0.04;
    group.visible = false;
    drawers[d].group.add(group);
    return { group, order: k / (SECTIONS.length - 1) };
  });

  return {
    root,
    textures,
    drawers,
    labels,
    penalty,
    guides,
    palette,
    lastT: -1,
    dispose() {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      geometries.forEach((g) => g.dispose());
      drawers.forEach((dr) => dr.slips.dispose());
    },
  };
}

/**
 * Readies the archive before it first shows: every material in the scene compiled off the main thread (hidden parts
 * included: the penalty card and the guide cards would otherwise compile on the frame they first appear, mid-story),
 * then the printed textures sent to the GPU one per task. The archive stays hidden until then.
 */
export async function warmArchive(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, a: Archive) {
  a.root.visible = false;
  try {
    await gl.compileAsync(scene, camera);
  } catch {
    // A failed compile shows up as a plain render error later; nothing to wait for here.
  }
  for (const t of a.textures) {
    await yieldToMain();
    gl.initTexture(t);
  }
  a.root.visible = true;
}

const leases = new WeakMap<object, { n: number; timer: ReturnType<typeof setTimeout> | null }>();

/**
 * An effect's hold on something it must dispose when the scene goes: returns the effect's cleanup. React runs a
 * cleanup and the same effect again at once when it checks a component in development; disposing there would free
 * the archive's programs and buffers while they are in use (and while the warm-up still polls them), so the dispose
 * waits a tick and is called off if the effect takes hold again.
 */
export function lease(owner: object, dispose: () => void) {
  let l = leases.get(owner);
  if (!l) leases.set(owner, (l = { n: 0, timer: null }));
  const hold = l;
  hold.n++;
  if (hold.timer) {
    clearTimeout(hold.timer);
    hold.timer = null;
  }
  return () => {
    hold.n--;
    if (hold.n > 0) return;
    hold.timer = setTimeout(() => {
      hold.timer = null;
      if (hold.n > 0) return;
      leases.delete(owner);
      dispose();
    }, 0);
  };
}

/* ---------------------------------------------------------------- posing */

const st: SlipState = { pos: 0, lift: 0, cls: 0, from: 0, tint: 0, visible: false };

function sameKey(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false;
  return true;
}

/** Writes where each of a drawer's slips stands and its tab colour; skipped when nothing that moves them changed. */
function poseSlips(dr: DrawerRig, t: number, palette: readonly THREE.Color[]) {
  drawerKey(dr.d, t, dr.key);
  if (sameKey(dr.key, dr.last)) return;
  for (let i = 0; i < dr.key.length; i++) dr.last[i] = dr.key[i];
  const { plan, slips } = dr;
  const m = slips.instanceMatrix.array as Float32Array;
  const col = slips.instanceColor!.array as Float32Array;
  let count = 0;
  for (let a = 0; a < SLIPS_PER_DRAWER; a++) {
    slipAt(dr.d, plan, a, t, st);
    // Arrivals come in order: once one is not in yet, none after it are.
    if (!st.visible) break;
    count = a + 1;
    const o = a * 16;
    const b = bandOf(st.pos);
    m[o + 12] = plan.bandX[b];
    m[o + 13] = BOX_BOT + st.lift;
    m[o + 14] = runZ(st.pos);
    const c0 = palette[st.from];
    const c1 = palette[st.cls];
    const k = st.tint;
    col[a * 3] = c0.r + (c1.r - c0.r) * k;
    col[a * 3 + 1] = c0.g + (c1.g - c0.g) * k;
    col[a * 3 + 2] = c0.b + (c1.b - c0.b) * k;
  }
  slips.count = count;
  slips.visible = count > 0;
  slips.instanceMatrix.needsUpdate = true;
  slips.instanceColor!.needsUpdate = true;
}

const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();

/** The label cards: in their frames, then slid up and out and laid on a pile on the cabinet's top. */
function poseLabels(a: Archive, t: number) {
  const off = span(t, ...LABELS_OFF);
  a.labels.forEach((mesh, i) => {
    const out = drawerOut(i, t);
    v0.set(bayX(i), DRAWER_Y + LABEL.y, FRONT_Z + out + LABEL.z);
    const u = stagger(off, i / (N - 1), 0.45);
    if (u <= 0) {
      mesh.position.copy(v0);
      mesh.rotation.set(0, 0, 0);
      return;
    }
    const up = ease(u, 0, 0.3);
    const fly = ease(u, 0.3, 1);
    v0.y += up * (LABEL.h + 0.6);
    pile(i, v1);
    mesh.position.lerpVectors(v0, v1, fly);
    mesh.position.y += Math.sin(Math.PI * fly) * 9;
    mesh.rotation.set(-(Math.PI / 2) * fly, PILE_YAW(i) * fly, 0, "YXZ");
  });
}

/** Poses the whole archive for story time t. */
export function poseArchive(a: Archive, t: number) {
  if (t === a.lastT) return;
  a.lastT = t;
  for (const dr of a.drawers) {
    dr.group.position.set(bayX(dr.d), DRAWER_Y, FRONT_Z + drawerOut(dr.d, t));
    dr.follower.position.z = followerZ(dr.d, t);
    poseSlips(dr, t, a.palette);
  }
  poseLabels(a, t);
  const pc = penaltyCard(t);
  a.penalty.visible = pc.inn > 0 && pc.out < 1;
  a.penalty.position.set(0, BOX_BOT + (1 - pc.inn) * 14 + pc.out * 22, PENALTY_Z);
  const gp = span(t, ...GUIDES);
  for (const g of a.guides) {
    const k = stagger(gp, g.order, 0.5);
    g.group.visible = k > 0;
    g.group.position.y = BOX_BOT + (1 - settle(k, 0, 1)) * 14;
  }
}

/* ---------------------------------------------------------------- anchors for words on the model */

/** A point in drawer d's coordinates, on the desk, at story time t. */
export function inDrawer(d: number, t: number, x: number, y: number, z: number, out: THREE.Vector3) {
  return out.set(bayX(d) + x, DRAWER_Y + y, FRONT_Z + drawerOut(d, t) + z);
}


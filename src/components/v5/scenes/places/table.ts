import * as THREE from "three";
import { floatCopy } from "@/components/v5/kit/gltf";
import { PINS, PIN_H, REGIONS, REGION_IDS, WALK, footOf } from "./places-data";

/**
 * The table: four card reliefs cut from real elevation, their pins and Rome's string. The land goes up a layer at a time,
 * once: every vertex is held under a rising height, in the picture and in its shadow.
 */

const TALLEST = 4.6;
const RISE_SECONDS = 1.7;
const STAGGER = 0.22;

const CARD = "#f1ede3";
const CARD_EDGE = "#c9b48f";
/** Bluer than it looks: the sun on it is orange. */
const SEA = "#6f9fee";

type Height = { value: number };

function heldUnder(material: THREE.Material, height: Height) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRise = height;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uRise;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y = min(transformed.y, uRise);");
  };
  material.customProgramCacheKey = () => "held-under";
  return material;
}

export type Table = {
  root: THREE.Group;
  /** Moves what is still moving; true while anything is. `near` keeps the pins the same size on screen from far away. */
  update: (dt: number, picked: string | null, still: boolean, near: number) => boolean;
  /** Prints the names and scales, once their font is there. */
  print: (family: string) => void;
  ink: (color: string) => void;
  risen: () => boolean;
  dispose: () => void;
};

export function layTable(models: readonly THREE.Object3D[]): Table {
  const root = new THREE.Group();
  const trash: { dispose: () => void }[] = [];
  const strips: { map: THREE.CanvasTexture; ink: THREE.MeshBasicMaterial }[] = [];
  const heights: Height[] = [];

  models.forEach((model, i) => {
    const region = REGIONS[REGION_IDS[i]];
    const height: Height = { value: 0 };
    heights.push(height);
    const group = new THREE.Group();
    group.position.set(region.at[0], 0, region.at[1]);
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as THREE.Material).name;
      const land = name === "Print" || (name === "Edge" && (mesh.name.startsWith("Land") || mesh.parent?.name === "Land"));
      const geometry = floatCopy(mesh.geometry).applyMatrix4(mesh.matrixWorld);
      const color = name === "Print" ? CARD : name === "Sea" ? SEA : CARD_EDGE;
      const material = new THREE.MeshStandardMaterial({ color, roughness: name === "Sea" ? 0.55 : 0.92, flatShading: true });
      const copy = new THREE.Mesh(geometry, land ? heldUnder(material, height) : material);
      copy.castShadow = true;
      copy.receiveShadow = true;
      copy.frustumCulled = false;
      if (land) {
        const depth = heldUnder(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), height);
        copy.customDepthMaterial = depth as THREE.MeshDepthMaterial;
        trash.push(depth);
      }
      group.add(copy);
      trash.push(geometry, material);
    });

    // Its name and scale on the table, in front of it.
    const strip = new THREE.PlaneGeometry(region.size[0], region.size[0] / 14);
    const map = stripTexture();
    const ink = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false });
    strips.push({ map, ink });
    const label = new THREE.Mesh(strip, ink);
    label.rotation.x = -Math.PI / 2;
    label.position.set(0, -0.28, region.size[1] / 2 + 1.15);
    group.add(label);
    trash.push(strip, ink, map);
    root.add(group);
  });

  // The pins, all in two draws.
  const ball = new THREE.SphereGeometry(0.29, 20, 14);
  const wire = new THREE.CylinderGeometry(0.045, 0.03, PIN_H, 8).translate(0, PIN_H / 2, 0);
  const enamel = new THREE.MeshStandardMaterial({ roughness: 0.32 });
  const steel = new THREE.MeshStandardMaterial({ color: "#8d8f92", roughness: 0.35, metalness: 0.8 });
  const heads = new THREE.InstancedMesh(ball, enamel, PINS.length);
  const needles = new THREE.InstancedMesh(wire, steel, PINS.length);
  // No shadow: the wire's is too thin to draw, and the head's alone lands far off, like a stain on the map.
  heads.frustumCulled = false;
  needles.frustumCulled = false;
  root.add(heads, needles);

  // Rome's string, sagging a little between the pins.
  const knots = WALK.map((id) => footOf(PINS.find((p) => p.id === id)!));
  const points: THREE.Vector3[] = [];
  knots.forEach((k, i) => {
    points.push(new THREE.Vector3(k[0], k[1] + PIN_H - 0.16, k[2]));
    const n = knots[i + 1];
    if (n) points.push(new THREE.Vector3((k[0] + n[0]) / 2, (k[1] + n[1]) / 2 + PIN_H - 0.36, (k[2] + n[2]) / 2));
  });
  const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, "centripetal"), 90, 0.05, 6);
  const red = new THREE.MeshStandardMaterial({ color: "#d2362a", roughness: 0.7 });
  const string = new THREE.Mesh(cord, red);
  string.castShadow = true;
  string.visible = false;
  root.add(string);
  trash.push(ball, wire, enamel, steel, cord, red);

  const yellow = new THREE.Color("#ffcf1a");
  const hot = new THREE.Color("#e2302a");
  const size = PINS.map(() => 0);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const s = new THREE.Vector3();
  let clock = 0;
  let last: string | null | undefined;
  let far = 0;

  function setPins(risen: number) {
    PINS.forEach((pin, i) => {
      const foot = footOf(pin);
      const drop = 1 - risen;
      const k = size[i] * far;
      s.setScalar(k);
      m.compose(at.set(foot[0], foot[1] + PIN_H * far + drop * 7, foot[2]), q, s);
      heads.setMatrixAt(i, m);
      m.compose(at.set(foot[0], foot[1] + drop * 7, foot[2]), q, s.setScalar(k > 0 ? far : 0));
      needles.setMatrixAt(i, m);
      heads.setColorAt(i, pin.id === last ? hot : yellow);
    });
    heads.instanceMatrix.needsUpdate = true;
    needles.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    heads.computeBoundingSphere();
  }

  const end = RISE_SECONDS + STAGGER * (models.length - 1);

  return {
    root,
    update(dt, picked, still, near) {
      const was = clock;
      clock = still ? end + 1 : Math.min(end + 1, clock + dt);
      const changed = picked !== last || near !== far;
      last = picked;
      far = near;
      heights.forEach((h, i) => {
        const x = Math.min(1, Math.max(0, (clock - i * STAGGER) / RISE_SECONDS));
        h.value = x >= 1 ? 99 : TALLEST * x * x * (3 - 2 * x);
      });
      // The pins drop in once the land is up.
      const down = Math.min(1, Math.max(0, (clock - end + 0.25) / 0.45));
      let moving = clock < end + 1 && was !== clock;
      PINS.forEach((pin, i) => {
        const small = WALK.includes(pin.id) && pin.id !== "rome";
        const want = clock > end - 0.3 ? (small ? 0.62 : pin.id === picked ? 1.3 : 1) : 0;
        const next = still ? want : size[i] + (want - size[i]) * Math.min(1, dt * 12);
        size[i] = Math.abs(want - next) < 0.004 ? want : next;
        if (size[i] !== want) moving = true;
      });
      string.visible = down >= 1;
      if (moving || changed || was !== clock) setPins(1 - (1 - down) ** 3);
      return moving;
    },
    risen: () => clock >= end - 0.2,
    print: (family) => strips.forEach(({ map }, i) => printStrip(map, REGIONS[REGION_IDS[i]].name, REGIONS[REGION_IDS[i]].scale, family)),
    ink: (color) => strips.forEach((t) => t.ink.color.set(color)),
    dispose: () => trash.forEach((t) => t.dispose()),
  };
}

/** The cutting mat under the reliefs: a line every centimetre, a stronger one every five. */
export function matGrid() {
  const c = document.createElement("canvas");
  c.width = c.height = 640;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) {
    g.globalAlpha = i ? 0.42 : 1;
    const w = i ? 3 : 5;
    g.fillRect(i * 128, 0, w, 640);
    g.fillRect(0, i * 128, 640, w);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40, 40);
  t.anisotropy = 8;
  return t;
}

function stripTexture() {
  const c = document.createElement("canvas");
  c.width = 1400;
  c.height = 100;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A relief's name and scale in white; the material gives it the theme's ink. */
function printStrip(t: THREE.CanvasTexture, name: string, scale: string, family: string) {
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.font = `900 92px ${family}`;
  g.save();
  g.scale(0.72, 1);
  g.fillText(name.toUpperCase(), 0, 82);
  g.restore();
  g.font = `600 54px ${family}`;
  g.textAlign = "right";
  g.fillText(scale, c.width, 80);
  t.needsUpdate = true;
}

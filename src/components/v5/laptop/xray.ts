import * as THREE from "three";

/*
 * The X-ray: over the keyboard the pointer carries a round film, and in it the laptop is lit through. What is inside
 * is drawn a second time as light, faint where the beam meets it square on, bright along its edges and wherever metal
 * lies over metal. Film and light are both cut to the circle in their shaders, in canvas pixels, so nothing outside it
 * changes. The light hangs from the laptop's own parts, so it goes where they go.
 */

/** How much of the beam each material stops: square on, and at a grazing edge. Stickers and plastic windows: nothing. */
const STOPS: Readonly<Record<string, readonly [number, number]>> = {
  Shell: [0, 0.1],
  Trackpad: [0.02, 0.2],
  Bezel: [0.005, 0.08],
  SlashHousing: [0.02, 0.25],
  Slash: [0.05, 0.2],
  Port: [0, 0.4],
  Board: [0.02, 0.3],
  Pcb: [0.05, 0.3],
  Silicon: [0.75, 0.25],
  Chip: [0.3, 0.6],
  Copper: [0.5, 0.5],
  HeatPipe: [0.1, 1],
  Fin: [0.03, 0.2],
  Foil: [0.16, 0.5],
  Fan: [0.004, 0.6],
  Battery: [0.05, 0.75],
  Steel: [0.16, 1],
  Hinge: [0.12, 0.8],
  Camera: [0.2, 0.6],
};
/** Parts that are thinner than most of their material, by name: big sheets, and the fans' blades. */
const THIN: Readonly<Record<string, readonly [number, number]>> = {
  Filters: [0, 0.05],
  KeyboardPlate_1: [0, 0.12],
  PanelBody: [0.012, 0.15],
  LidInside_1: [0.012, 0.2],
  Touchpad_2: [0.02, 0.3],
  Woofers_2: [0, 0.1],
  Woofers_3: [0, 0.1],
  Tweeters_2: [0, 0.1],
  FanL_Blades_1: [0, 0.6],
  FanR_Blades_1: [0, 0.6],
};
/** A key: a thin cap of plastic, seen as a pale square. */
const KEY = [0.012, 0.03] as const;

/** The film: how big it is (CSS px), for a mouse and for a finger, which hides some of it. */
export const FILM = { mouse: 122, touch: 96 } as const;

/** The pass it makes by itself (s): how long the laptop has to stand still first, all of it, and its stay at each end. */
const PASS = { wait: 0.6, go: 2.9, hold: 0.45 };

const FILM_COLOR = "#0a1420";
const LIGHT = "#cfe4ff";
const RIM = "#ffd21f";

export type XrayState = {
  /** Whether it is held over the laptop, and where (CSS px on the canvas). */
  on: boolean;
  tx: number;
  ty: number;
  x: number;
  y: number;
  /** How far it is open, 0 to 1 (a spring, so it may pass 1), and how fast that changes. */
  k: number;
  v: number;
  radius: number;
};

function beam(stops: readonly [number, number], lens: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    uniforms: { uLens: lens, uStops: { value: new THREE.Vector2(stops[0], stops[1]) }, uLight: { value: new THREE.Color().setStyle(LIGHT, THREE.LinearSRGBColorSpace) } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 mv = modelViewMatrix * p;
        vN = normalMatrix * n;
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uLens;
      uniform vec2 uStops;
      uniform vec3 uLight;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        if (distance(gl_FragCoord.xy, uLens.xy) > uLens.w) discard;
        float graze = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        gl_FragColor = vec4(uLight * (uStops.x + uStops.y * graze * graze * graze), 1.0);
      }`,
    // Each layer stops its share of what the ones before let through, in any order, so the film fills up slowly and
    // never burns out; how solid the canvas is there stays the film's.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function film(lens: { value: THREE.Vector4 }, at: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLens: lens,
      uAt: at,
      uFilm: { value: new THREE.Color().setStyle(FILM_COLOR, THREE.LinearSRGBColorSpace) },
      uRim: { value: new THREE.Color().setStyle(RIM, THREE.LinearSRGBColorSpace) },
    },
    vertexShader: /* glsl */ `
      uniform vec4 uAt;
      void main() {
        gl_Position = vec4(uAt.xy + position.xy * uAt.zw, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uLens;
      uniform vec3 uFilm;
      uniform vec3 uRim;
      void main() {
        float px = max(1.0, uLens.z - uLens.w) / 3.0;
        vec2 to = gl_FragCoord.xy - uLens.xy;
        float d = length(to);
        float a = 1.0 - smoothstep(uLens.z + 1.0 * px, uLens.z + 2.0 * px, d);
        if (a <= 0.0) discard;
        // The film is a little lighter in its middle; round it a yellow rim, then a thin dark line.
        vec3 c = uFilm * (1.35 - 0.5 * d / max(1.0, uLens.z));
        c = mix(c, uRim, smoothstep(uLens.w - 0.5 * px, uLens.w + 0.5 * px, d));
        c = mix(c, uFilm * 0.5, smoothstep(uLens.z - 0.5 * px, uLens.z + 0.5 * px, d));
        // Four marks on the rim's inside, as on a sight.
        float mark = step(min(abs(to.x), abs(to.y)), 0.75 * px) * step(uLens.w - 9.0 * px, d);
        c = mix(c, uRim, mark * step(d, uLens.w));
        a *= 0.975;
        gl_FragColor = vec4(c * a, a);
      }`,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

const box = new THREE.Box3();
const part = new THREE.Box3();
const mid = new THREE.Vector3();
const size = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const turnBy = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
/** How fast the fans turn under it, in radians a second. */
const FAN = 9;

/** Every keycap as one box of its size, where it lands (they may still be on their way), drawn together: one call. */
function keyBoxes(keys: ReadonlyMap<string, THREE.Object3D>, mat: THREE.Material) {
  // The list has each key's cap and sides too: whole keys only.
  const all = new Set(keys.values());
  const whole = [...all].filter((k) => !k.parent || !all.has(k.parent));
  const board = whole[0]?.parent;
  if (!board) return null;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, whole.length);
  let i = 0;
  for (const key of whole) {
    // The key as it stands on the keyboard, whatever its place right now.
    const home = new THREE.Matrix4().compose((key.userData.home as THREE.Vector3) ?? key.position, (key.userData.homeQ as THREE.Quaternion) ?? key.quaternion, key.scale);
    key.updateWorldMatrix(true, true);
    const inKey = key.matrixWorld.clone().invert();
    box.makeEmpty();
    key.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(m4.multiplyMatrices(inKey, o.matrixWorld)));
    });
    box.applyMatrix4(home);
    box.getCenter(mid);
    box.getSize(size);
    mesh.setMatrixAt(i++, m4.makeScale(size.x, size.y, size.z).setPosition(mid));
  }
  mesh.instanceMatrix.needsUpdate = true;
  return { mesh, board };
}

const back = new THREE.Matrix4();
const line = new THREE.Ray();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const at2 = new THREE.Vector3();

/** Whether a ray meets the laptop's lower half: `base` is its box in the model's own space. */
export function overBase(base: THREE.Box3, model: THREE.Matrix4, ray: THREE.Ray) {
  return line.copy(ray).applyMatrix4(back.copy(model).invert()).intersectsBox(base);
}

/** It has shown itself, or has been found, on this visit. */
let passed = false;

/** Hangs the light on the laptop's parts, hidden until the film opens. The fans (`rotors`) turn under it. */
export function createXray(laptop: THREE.Object3D, keys: ReadonlyMap<string, THREE.Object3D>, rotors: readonly THREE.Object3D[]) {
  /** x, y and radius of the film's edge, then of its inside: canvas pixels, from the bottom left. */
  const lens = { value: new THREE.Vector4(0, 0, 0, 0) };
  /** The film's middle and half size, in the clip space of the canvas. */
  const at = { value: new THREE.Vector4(0, 0, 0, 0) };
  const mats = new Map<string, THREE.ShaderMaterial>();
  const added: THREE.Mesh[] = [];
  const hang = (mesh: THREE.Mesh, on: THREE.Object3D) => {
    mesh.name = "Xray";
    mesh.visible = false;
    mesh.renderOrder = 901;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.raycast = () => {};
    on.add(mesh);
    added.push(mesh);
  };
  const sources: THREE.Mesh[] = [];
  laptop.traverse((o) => {
    if (o instanceof THREE.Mesh && STOPS[o.userData.role as string]) sources.push(o);
  });
  for (const o of sources) {
    const role = o.userData.role as string;
    const as = THIN[o.name] ? o.name : role;
    let mat = mats.get(as);
    if (!mat) mats.set(as, (mat = beam(THIN[as] ?? STOPS[as], lens)));
    hang(new THREE.Mesh(o.geometry, mat), o);
  }
  const keyMat = beam(KEY, lens);
  mats.set("Key", keyMat);
  const caps = keyBoxes(keys, keyMat);
  if (caps) hang(caps.mesh, caps.board);
  const filmMat = film(lens, at);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), filmMat);
  hang(sheet, laptop);
  sheet.renderOrder = 900;
  // It is placed in the canvas by its shader, not in the scene.
  sheet.frustumCulled = false;

  let turned = 0;
  /** Seconds into the pass it makes by itself; below 0 while it waits for its moment. */
  let into = -PASS.wait;

  const state: XrayState = { on: false, tx: 0, ty: 0, x: 0, y: 0, k: 0, v: 0, radius: FILM.mouse };
  return {
    state,
    /** Opens it at a place on the canvas (CSS px), or takes it there; null shuts it. */
    aim(to: { x: number; y: number } | null, radius: number = FILM.mouse) {
      state.on = !!to;
      if (!to) return;
      state.tx = to.x;
      state.ty = to.y;
      state.radius = radius;
      // Shut, it opens where it is asked for rather than coming from where it was last.
      if (state.k < 0.02) {
        state.x = to.x;
        state.y = to.y;
      }
    },
    /** Someone has found it: no need to show it. */
    found() {
      passed = true;
    },
    /**
     * The finished laptop stands there and nobody has found this yet: it goes over the keyboard by itself, once a
     * visit, from one fan to the other. Call it every frame it may; `calm`: nothing else moves, so the wait counts.
     * Returns where it is (canvas px), or null.
     */
    pass(dt: number, camera: THREE.Camera, w: number, h: number, calm: boolean) {
      if (passed || rotors.length < 2) return null;
      into = into < 0 && !calm ? -PASS.wait : into + Math.min(dt, 0.05);
      if (into < 0) return null;
      if (into > PASS.go) {
        passed = true;
        return null;
      }
      // It opens over the first fan, goes, and shuts over the second.
      const u = Math.min(1, Math.max(0, (into - PASS.hold) / (PASS.go - 2 * PASS.hold)));
      const [a, b] = rotors[0].getWorldPosition(from).project(camera).x < rotors[1].getWorldPosition(to).project(camera).x ? [from, to] : [to, from];
      at2.copy(a).lerp(b, u * u * (3 - 2 * u));
      return { x: (at2.x * 0.5 + 0.5) * w, y: (0.5 - at2.y * 0.5) * h };
    },
    /** The laptop is not there to be looked into: the wait starts again, and a pass under way is over. */
    away() {
      if (into >= 0) passed = true;
      into = -PASS.wait;
    },
    /**
     * One frame, after the laptop has been posed. Returns whether it still moves. w and h: the canvas in CSS px; dpr:
     * its pixels to one of those; still: reduced motion.
     */
    step(dt: number, w: number, h: number, dpr: number, still: boolean) {
      const s = state;
      const t = Math.min(dt, 0.05);
      if (still) {
        s.k = s.on ? 1 : 0;
        s.v = 0;
        s.x = s.tx;
        s.y = s.ty;
      } else {
        if (s.on) {
          // A spring with a little life in it, in steps short enough to stay calm on a slow frame.
          for (let i = 0; i < 4; i++) {
            s.v += (300 * (1 - s.k) - 23 * s.v) * (t / 4);
            s.k += s.v * (t / 4);
          }
        } else {
          // It leaves faster than it comes.
          s.v = 0;
          s.k *= Math.exp(-t * 26);
          if (s.k < 0.01) s.k = 0;
        }
        const f = 1 - Math.exp(-t * 26);
        s.x += (s.tx - s.x) * f;
        s.y += (s.ty - s.y) * f;
      }
      const shown = s.k > 0;
      for (const m of added) m.visible = shown;
      if (!shown) return false;
      if (!still) {
        turned = (turned + t * FAN) % (Math.PI * 2);
        for (const o of rotors) o.quaternion.multiply(turnBy.setFromAxisAngle(UP, turned));
      }
      const r = s.radius * s.k;
      lens.value.set(s.x * dpr, (h - s.y) * dpr, r * dpr, Math.max(0, r - 3) * dpr);
      const reach = r + 3;
      at.value.set((s.x / w) * 2 - 1, 1 - (s.y / h) * 2, (reach / w) * 2, (reach / h) * 2);
      return Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.2 || Math.abs((s.on ? 1 : 0) - s.k) > 0.002 || Math.abs(s.v) > 0.02;
    },
    dispose() {
      for (const m of added) m.removeFromParent();
      for (const m of mats.values()) m.dispose();
      caps?.mesh.geometry.dispose();
      caps?.mesh.dispose();
      sheet.geometry.dispose();
      filmMat.dispose();
    },
  };
}

export type Xray = ReturnType<typeof createXray>;

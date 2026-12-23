"use client";

import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useDarkTheme, useLater, useReducedMotion, writeStyle } from "@/components/v4/desk/kit/hooks";
import { pen } from "@/components/v4/desk/kit/pen";
import { metal, printTexture } from "@/components/v4/desk/kit/materials";
import type { DeskFonts } from "@/components/v4/desk/paint";
import { DeskCanvas, DeskLights, usePointer } from "@/components/v4/desk/kit/stage";
import { placeCamera, turnToward, type Shot } from "@/components/v5/story/camera";
import { onTap } from "@/components/v5/kit/on-tap";
import { useCardObjects } from "@/components/v4/chapters/deck/deck-objects";
import { FKEYS, ROWS } from "./laptop-data";
import type { LaptopStore } from "./laptop-store";
import { KEYS, ROW_UV, SCREEN, SCREEN_PX, paintKeys, paintScreen, rowAt } from "./paint";

export const LAPTOP = "/v5/models/laptop.glb";
const MOUSE = "/v5/models/mouse.glb";

/** Desk layout (cm): the laptop a little left of centre, the mouse on its pad to the right. */
const LAPTOP_AT = new THREE.Vector3(-7, 0, 0);
const MOUSE_HOME = new THREE.Vector3(20, 0, 6);
const PAD = { minX: 14, maxX: 27, minZ: -3, maxZ: 13 } as const;
export const OPEN = THREE.MathUtils.degToRad(-112);
const OPEN_APART = THREE.MathUtils.degToRad(-96);

const SHOT: readonly Shot[] = [
  { at: 0, pos: [5, 32, 66], look: [3, 6, -1], fov: 30, fit: 1.62 },
  { at: 0.2, pos: [5, 32, 66], look: [3, 6, -1], fov: 30, fit: 1.62 },
  { at: 1, pos: [4, 70, 88], look: [3, 0, 12], fov: 30, fit: 1.5 },
];

/** Taken apart: looking down into it from above and in front. */
const APART_SHOT: readonly Shot[] = [{ at: 0, pos: [-2, 72, 46], look: [-6, 4, -9], fov: 30, fit: 1.4 }];

/** Where the cards land: a fanned hand on the desk in front of the laptop. */
const FAN = { x: 3, z: 22, r: 36, step: 0.105 } as const;
export type FanSpec = { x: number; z: number; r: number; step: number };



type Props = {
  stage: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  store: LaptopStore;
  onOpen: (row: number) => void;
  onReady: () => void;
};

export default function LaptopScene(props: Props) {
  return (
    <DeskCanvas stage={props.stage} className="lp-canvas" onFirstFrame={props.onReady}>
      <Suspense fallback={null}>
        <World {...props} />
      </Suspense>
    </DeskCanvas>
  );
}

/* ---------------------------------------------------------------- helpers (mutations live here, not in hooks) */

function setPos(o: THREE.Object3D, x: number, y: number, z: number) {
  o.position.set(x, y, z);
}

function setRotX(o: THREE.Object3D, a: number) {
  o.rotation.x = a;
}

function setY(o: THREE.Object3D, y: number) {
  o.position.y = y;
}

function setRotY(o: THREE.Object3D, a: number) {
  o.rotation.y = a;
}

function offset(o: THREE.Object3D, base: THREE.Vector3, y: number, z: number) {
  o.position.set(base.x, base.y + y, base.z + z);
}

function syncAspect(c: THREE.PerspectiveCamera, from: THREE.PerspectiveCamera) {
  c.aspect = from.aspect;
}

/** The camera between two placed cameras (the opener and the taken-apart view). */
function blendCamera(
  camera: THREE.PerspectiveCamera,
  a: THREE.PerspectiveCamera,
  b: THREE.PerspectiveCamera,
  la: THREE.Vector3,
  lb: THREE.Vector3,
  e: number,
  look: THREE.Vector3,
) {
  camera.position.lerpVectors(a.position, b.position, e);
  look.lerpVectors(la, lb, e);
  camera.lookAt(look);
  const fov = a.fov + (b.fov - a.fov) * e;
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

type Sim = { u: number; v: number; tx: number; tz: number };

/** Where a ray from the pointer lands: on the screen (point straight at it) or on the desk (push the mouse there). */
function aimSim(s: Sim, ray: THREE.Raycaster, screen: THREE.Object3D, desk: THREE.Plane, hit: THREE.Vector3) {
  const sh = ray.intersectObject(screen, false)[0];
  if (sh?.uv) {
    // glTF UVs run top-down; the scene keeps v pointing up the screen.
    s.u = sh.uv.x;
    s.v = 1 - sh.uv.y;
    s.tx = PAD.minX + s.u * (PAD.maxX - PAD.minX);
    s.tz = PAD.minZ + (1 - s.v) * (PAD.maxZ - PAD.minZ);
  } else if (ray.ray.intersectPlane(desk, hit)) {
    s.tx = THREE.MathUtils.clamp(hit.x, PAD.minX, PAD.maxX);
    s.tz = THREE.MathUtils.clamp(hit.z, PAD.minZ, PAD.maxZ);
    s.u = (s.tx - PAD.minX) / (PAD.maxX - PAD.minX);
    s.v = 1 - (s.tz - PAD.minZ) / (PAD.maxZ - PAD.minZ);
  }
}

function setCursorStyle(el: HTMLElement, v: string) {
  if (el.style.cursor !== v) el.style.cursor = v;
}

function markDirty(t: THREE.Texture) {
  t.needsUpdate = true;
}

/* ---------------------------------------------------------------- the world */

function World({ stage, fonts, store, onOpen }: Props) {
  const dark = useDarkTheme();
  const reduced = useReducedMotion();
  const pointer = usePointer(stage);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  // The lights animate only while the laptop is on screen (and hold still for reduced motion).
  const onScreen = useRef(false);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      onScreen.current = entries.some((e) => e.isIntersecting);
      if (onScreen.current) invalidate();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [stage, invalidate]);
  const laptop = useGLTF(LAPTOP, false, true);
  const mouse = useGLTF(MOUSE, false, true);

  const parts = useMemo(() => prepare(laptop.scene, mouse.scene, get().gl), [laptop.scene, mouse.scene, get]);
  useEffect(() => {
    seeKeys(get().camera);
    // The home page's build shows the insides: leave them shown for it.
    return () => showInsides(parts, true);
  }, [get, parts]);
  // Frames are on demand: anything the page changes (scroll, a skill, taking it apart) asks for one.
  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate]);
  useEffect(() => {
    // The scene is 40 to 100 cm away: a near plane of 2 cm keeps the depth precise enough for the lid's thin layers.
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.near = 2;
    cam.far = 600;
    cam.updateProjectionMatrix();
  }, [get]);
  const { canvases, textures } = parts;
  useEffect(() => () => parts.dispose(), [parts]);

  // Repaint the screen and keys when the shared state or the theme changes.
  const painted = useRef({ version: -1, dark: !dark, hover: -2, selected: -2, skill: "" as string | null });
  const repaint = () => {
    const s = store.read();
    const p = painted.current;
    if (p.version === s.version && p.dark === dark && p.hover === s.hover && p.selected === s.selected && p.skill === s.skill) return false;
    const skillChanged = p.skill !== s.skill || p.dark !== dark;
    painted.current = { version: s.version, dark, hover: s.hover, selected: s.selected, skill: s.skill };
    const g = pen(canvases.screen);
    paintScreen(g, fonts, { hover: s.hover, selected: s.selected, skill: s.skill, dark });
    markDirty(textures.screen);
    if (skillChanged) {
      paintKeys(pen(canvases.keys), fonts, s.skill, false);
      paintKeys(pen(canvases.glow), fonts, s.skill, true);
      markDirty(textures.keys);
      markDirty(textures.glow);
      parts.setNight(dark);
    }
    return true;
  };

  // Pointer, mouse and cursor.
  const ray = useMemo(() => {
    const r = new THREE.Raycaster();
    seeKeys(r);
    return r;
  }, []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const desk = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const orbitRef = useRef({ yaw: 0, pitch: 0 });
  const later = useLater(invalidate);
  const sim = useRef({ mx: MOUSE_HOME.x, mz: MOUSE_HOME.z, tx: MOUSE_HOME.x, tz: MOUSE_HOME.z, u: 0.5, v: 0.5, press: 0, lid: 0, t: 0, apart: 0 });
  const cams = useMemo(() => ({ a: new THREE.PerspectiveCamera(), b: new THREE.PerspectiveCamera(), la: new THREE.Vector3(), lb: new THREE.Vector3() }), []);
  const { a: camA, b: camB, la: lookA, lb: lookB } = cams;
  const labelEls = useRef<HTMLElement[]>([]);
  useEffect(() => {
    labelEls.current = [...(stage.current?.querySelectorAll<HTMLElement>("[data-part]") ?? [])];
  }, [stage]);
  const pressed = useRef(new Map<string, number>());
  const mouseGroup = useRef<THREE.Group>(null);

  // Clicks and taps: a key under the pointer presses it (function keys toggle a skill); anywhere else the mouse clicks
  // at the screen's cursor, moved first to where the pointer is. Only a click or a tap acts, never a scroll (onTap).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    return onTap(el, (e) => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const keyHit = ray.intersectObjects(parts.keyMeshes, false)[0];
      if (keyHit) {
        const code = parts.codeOf.get(keyHit.object) ?? "";
        pressed.current.set(code, performance.now() + 160);
        const f = FKEYS.find((k) => k.code === code);
        if (f) store.setSkill(store.read().skill === f.skill ? null : f.skill);
        invalidate();
        return;
      }
      aimSim(sim.current, ray, parts.screen, desk, hit);
      sim.current.press = 1;
      const row = rowAt(sim.current.u, sim.current.v);
      if (row >= 0) {
        store.select(row);
        onOpen(row);
      }
      invalidate();
    });
  }, [stage, get, ndc, ray, desk, hit, parts, store, onOpen, invalidate]);

  // Typing presses the same keys on the model; arrows and Enter drive the list.
  useEffect(() => {
    const typing = () => {
      const a = document.activeElement;
      return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a as HTMLElement | null)?.isContentEditable;
    };
    const onScreen = () => {
      const r = stage.current?.getBoundingClientRect();
      return !!r && r.bottom > 0 && r.top < innerHeight;
    };
    const down = (e: KeyboardEvent) => {
      if (typing() || !onScreen()) return;
      pressed.current.set(e.code, Infinity);
      const s = store.read();
      if (e.code === "ArrowDown" || e.code === "ArrowUp") {
        store.select(Math.max(0, Math.min(ROWS.length - 1, (s.selected < 0 ? -1 : s.selected) + (e.code === "ArrowDown" ? 1 : -1))));
      } else if (e.code === "Enter" && s.selected >= 0 && document.activeElement === document.body) {
        onOpen(s.selected);
      }
      invalidate();
    };
    const up = (e: KeyboardEvent) => {
      if (pressed.current.has(e.code)) pressed.current.set(e.code, performance.now() + 60);
      invalidate();
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, [stage, store, onOpen, invalidate]);

  useFrame((_, dt) => {
    const { camera, gl } = get();
    const s = sim.current;
    let moving = repaint();
    s.t += dt;

    const out = store.read().out;
    const orbit = orbitRef.current;
    if (turnToward(orbit, pointer.current, 0.04, 0, dt)) moving = true;
    // Taking it apart: eased toward the button's state.
    const wantApart = store.read().apart ? 1 : 0;
    s.apart += (wantApart - s.apart) * Math.min(1, dt * 3.2);
    if (Math.abs(wantApart - s.apart) > 1e-3) moving = true;
    const e = s.apart * s.apart * (3 - 2 * s.apart);
    // Inside the closed case nothing shows: the insides are drawn only while it comes apart.
    showInsides(parts, e > 0.001);
    syncAspect(camA, camera as THREE.PerspectiveCamera);
    syncAspect(camB, camera as THREE.PerspectiveCamera);
    placeCamera(camA, SHOT, out, orbit, lookA);
    placeCamera(camB, APART_SHOT, 0, orbit, lookB);
    blendCamera(camera as THREE.PerspectiveCamera, camA, camB, lookA, lookB, e, look);
    offset(parts.inside, parts.base.inside, 2.6 * e, 0);
    offset(parts.top, parts.base.top, 7 * e, -15 * e);
    offset(parts.hinge, parts.base.hinge, 7 * e, -15 * e);

    // The lid opens once, as the scene first shows.
    const lidWant = 1;
    s.lid += (lidWant - s.lid) * Math.min(1, dt * 2.2);
    if (Math.abs(lidWant - s.lid) > 1e-3) moving = true;
    setRotX(parts.hinge, (OPEN + (OPEN_APART - OPEN) * e) * (1 - (1 - s.lid) ** 3));

    // Where is the pointer: on the screen (point straight at it), or on the desk (push the mouse)?
    const p = pointer.current;
    if (p.active) {
      ndc.set(p.x, p.y);
      ray.setFromCamera(ndc, camera);
      aimSim(s, ray, parts.screen, desk, hit);
    }
    const k = 1 - Math.exp(-dt * 14);
    const dx = s.tx - s.mx;
    const dz = s.tz - s.mz;
    s.mx += dx * k;
    s.mz += dz * k;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) moving = true;
    s.press = Math.max(0, s.press - dt * 6);
    if (s.press > 0) moving = true;
    const mg = mouseGroup.current;
    if (mg) {
      setPos(mg, s.mx, -0.08 * s.press, s.mz);
      setRotY(mg, -dx * 0.02);
    }

    // The cursor on the screen and the row under it.
    parts.placeCursor(s.u, s.v);
    const hover = rowAt(s.u, s.v);
    if (hover !== store.read().hover) {
      store.setHover(hover);
      setCursorStyle(gl.domElement, hover >= 0 ? "pointer" : "");
    }

    // Keys going down and coming back up.
    const now = performance.now();
    for (const [code, until] of pressed.current) {
      const key = parts.keys.get(code);
      if (!key) {
        pressed.current.delete(code);
        continue;
      }
      const down = now < until;
      const want = down ? key.userData.baseY - 0.09 : key.userData.baseY;
      const y = key.position.y + (want - key.position.y) * Math.min(1, dt * 30);
      setY(key, y);
      if (Math.abs(want - y) > 1e-3) moving = true;
      else if (!down) pressed.current.delete(code);
    }

    // Words on the parts while it is apart.
    if (e > 0.01 || labelEls.current.some((el) => el.style.opacity && el.style.opacity !== "0")) {
      const { size } = get();
      for (const el of labelEls.current) {
        const at = parts.anchorOf(el.dataset.part ?? "");
        if (!at) continue;
        at.project(camera);
        const x = (at.x * 0.5 + 0.5) * size.width;
        const y = (-at.y * 0.5 + 0.5) * size.height;
        writeStyle(el, "transform", `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`);
        writeStyle(el, "opacity", Math.max(0, (e - 0.55) / 0.45).toFixed(2), "0");
      }
    }

    // The lights: the Slash pattern runs, and the keys and the wheel turn through the colour cycle together.
    parts.tickSlash(reduced ? 0.6 : s.t);
    if (moving) invalidate();
    // They never rest: with nothing else moving, some 30 frames a second are plenty for them.
    else if (!reduced && onScreen.current) later(24);
  });

  return (
    <>
      {/* Sun from the front left, so the open lid does not shade the keyboard. */}
      <DeskLights dark={dark} pointer={pointer} areaW={70} areaH={44} lampRest={() => [look.x, look.z]} sun={[-70, 60]} />
      <group position={LAPTOP_AT} rotation-y={0.05}>
        <primitive object={laptop.scene} />
      </group>
      <group ref={mouseGroup}>
        <primitive object={mouse.scene} />
      </group>
      <primitive object={parts.cursor} />
      <Cards fonts={fonts} store={store} frame={parts.screenFrame} onOpen={onOpen} stage={stage} />
    </>
  );
}

/* ---------------------------------------------------------------- materials, parts and the cursor */

/** One preparation per loaded laptop: a rerun (React's dev double-render) must not add a second cursor. */
const preparedFor = new WeakMap<THREE.Group, ReturnType<typeof prepareOnce>>();

/** The home page's split screen: what moves on it, in the screen's shader (see nowUniforms in prepareOnce). */
const NOW_GLSL_HEAD = /* glsl */ `
uniform float uNowOn;
uniform float uNowT;
uniform vec4 uSpCard;
uniform vec4 uSleeve;
uniform vec4 uRec;
uniform float uRecAngle;
uniform vec3 uRecLabel;
uniform vec4 uEq;
uniform vec4 uKrCard;
uniform vec4 uHook;
uniform vec4 uPulse;
uniform vec3 uPulseColor;
uniform float uBubbles;
float nowSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
bool nowIn(vec2 p, vec4 r) { return p.x > r.x && p.x < r.x + r.z && p.y > r.y && p.y < r.y + r.w; }`;

const NOW_GLSL_BODY = /* glsl */ `
#ifdef USE_MAP
if (uNowOn > 0.5) {
  // The screen's layout units (1280 x 800, y down), and how many of them one pixel covers, for soft edges. Colours here
  // are linear, like the painting once its texture is decoded: #121212 vinyl is 0.006, Krillion gold #ffd21f is
  // (1, 0.645, 0.014), Spotify green #1ed760 is (0.013, 0.680, 0.117).
  vec2 P = vMapUv * vec2(1280.0, 800.0);
  float px = max(length(fwidth(P)), 0.5);
  vec3 lit = diffuse;
  // The record: ours, turning behind the cover's sleeve, never drawn over it.
  if (uRec.w > 0.5 && nowIn(P, uSpCard) && !nowIn(P, vec4(uSleeve.xy - 0.5, uSleeve.zz + 1.0))) {
    vec2 d = P - uRec.xy;
    float r = length(d);
    if (r < uRec.z + px) {
      float ca = cos(uRecAngle), sa = sin(uRecAngle);
      vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
      float rn = r / uRec.z;
      vec3 col = vec3(0.006) + 0.003 * sin(rn * 240.0);
      col += 0.006 * (smoothstep(0.90, 0.92, rn) - smoothstep(0.95, 0.97, rn));
      // The sheen stays with the room's light while the grooves turn under it.
      float th = atan(d.y, d.x);
      col += 0.05 * pow(abs(cos(th + 0.9)), 16.0) * smoothstep(0.36, 0.7, rn) * (1.0 - smoothstep(0.9, 1.0, rn));
      float lab = 0.34;
      vec3 labCol = uRecLabel;
      float qa = atan(q.y, q.x);
      labCol = mix(labCol, vec3(1.0), 0.6 * smoothstep(0.012, 0.0, abs(rn - lab * 0.84)));
      labCol = mix(labCol, vec3(1.0), 0.75 * step(abs(qa - 1.1), 0.55) * smoothstep(0.016, 0.0, abs(rn - lab * 0.6)));
      labCol = mix(labCol, vec3(0.002), smoothstep(0.05, 0.035, rn));
      col = mix(col, labCol, smoothstep(lab + px / uRec.z, lab - px / uRec.z, rn));
      // The sleeve's shadow on the record, just past its edge.
      col *= 1.0 - 0.6 * smoothstep(16.0, 0.0, P.x - (uSleeve.x + uSleeve.z));
      diffuseColor.rgb = mix(diffuseColor.rgb, col * lit, smoothstep(uRec.z + px, uRec.z - px, r));
    }
  }
  // The equaliser beside the label, while a song plays.
  if (uEq.z > 0.5) {
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float hgt = 22.0 * (0.35 + 0.65 * abs(sin(uNowT * (3.1 + fi * 0.9) + fi * 1.7)));
      float bx = uEq.x + fi * 9.0;
      if (P.x > bx && P.x < bx + 5.0 && P.y > uEq.y - hgt && P.y < uEq.y) diffuseColor.rgb = vec3(0.013, 0.680, 0.117) * lit;
    }
  }
  // Krillion: bubbles rising, the float, the line and the hook, and a ring where a round lands.
  if (nowIn(P, uKrCard)) {
    if (uBubbles > 0.5) {
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        float bx = uKrCard.x + 40.0 + mod(fi * 97.0, uKrCard.z - 120.0) + 4.0 * sin(uNowT * 0.7 + fi * 2.1);
        float by = uKrCard.y + uKrCard.w - (mod(uNowT * (14.0 + mod(fi, 3.0) * 6.0) + fi * 83.0, uKrCard.w + 40.0) - 20.0);
        float br = 3.0 + mod(fi, 4.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, lit, 0.06 * smoothstep(br + px, br - px, length(P - vec2(bx, by))));
      }
    }
    if (uHook.w > 0.5) {
      vec3 gold = vec3(1.0, 0.645, 0.014);
      float fy = uHook.y - 6.0 + 2.0 * sin(uNowT * 1.9);
      // The float: red over white, with a short stick.
      vec2 fp = P - vec2(uHook.x, fy);
      float fl = length(fp);
      vec3 floatCol = fp.y < 0.0 ? vec3(0.807, 0.055, 0.047) : vec3(0.92);
      diffuseColor.rgb = mix(diffuseColor.rgb, floatCol * lit, smoothstep(9.0 + px, 9.0 - px, fl));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92) * lit, smoothstep(1.2 + px, 1.2 - px, nowSeg(P, vec2(uHook.x, fy - 9.0), vec2(uHook.x, fy - 19.0))));
      // The line, from the float down to the hook's eye.
      float ld = nowSeg(P, vec2(uHook.x, fy + 9.0), vec2(uHook.x, uHook.z - 27.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold * lit, 0.9 * smoothstep(1.3 + px, 1.3 - px, ld));
      // The hook: eye, shank, the bend round the bottom and up, and the barb.
      vec2 h = P - vec2(uHook.x, uHook.z);
      float dd = abs(length(h - vec2(0.0, -24.0)) - 3.0);
      dd = min(dd, nowSeg(h, vec2(0.0, -21.0), vec2(0.0, 0.0)));
      vec2 hc = h - vec2(8.0, 0.0);
      if (atan(hc.y, hc.x) > -0.75) dd = min(dd, abs(length(hc) - 8.0));
      dd = min(dd, nowSeg(h, vec2(13.85, -5.45), vec2(10.6, -1.2)));
      diffuseColor.rgb = mix(diffuseColor.rgb, gold * lit, smoothstep(1.8 + px, 1.8 - px, dd));
    }
    if (uPulse.z > 0.0) {
      float ring = abs(length(P - vec2(uHook.x, uPulse.x)) - (10.0 + uPulse.y * 70.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, uPulseColor * lit, uPulse.z * (1.0 - uPulse.y) * smoothstep(2.5 + px, 2.5 - px, ring));
    }
  }
}
#endif`;

/**
 * The keys and their glow have a layer of their own: the camera draws it (both laptop scenes enable it), the shadow
 * and contact-shadow passes do not. 164 small draws a pass, for shadows inside the key wells nobody sees.
 */
export const KEY_LAYER = 1;

/** Let a camera (or raycaster) see the keys' layer. */
export function seeKeys(o: { layers: THREE.Layers }) {
  o.layers.enable(KEY_LAYER);
}

/** Whether the laptop's insides are drawn (they cannot be seen with the case closed). */
export function showInsides(parts: { inside: THREE.Object3D }, on: boolean) {
  parts.inside.visible = on;
}

/** The mouse's insides, under its shell: never seen on the page, so never drawn. */
const MOUSE_INSIDES = ["Part_Board", "Part_Battery", "Part_SideBoard", "Part_Frame"] as const;

export function prepare(laptopScene: THREE.Group, mouseScene: THREE.Group | null, gl: THREE.WebGLRenderer) {
  const cached = preparedFor.get(laptopScene);
  if (cached) return cached;
  const made = prepareOnce(laptopScene, mouseScene, gl);
  preparedFor.set(laptopScene, made);
  return made;
}

function prepareOnce(laptopScene: THREE.Group, mouseScene: THREE.Group | null, gl: THREE.WebGLRenderer) {
  // Canvases for the screen, the keycaps' legends, and the backlight (the legends, light on black).
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  // Phones show the laptop small: their screen and key prints are drawn smaller (2.5 to 4 times fewer pixels to paint
  // and to send to the GPU, which on a phone is a hitch each time).
  const small = typeof matchMedia === "function" && matchMedia("(max-width: 760px)").matches;
  const sw = small ? 1280 : SCREEN_PX.w;
  const kw = small ? 1024 : KEYS.w;
  const canvases = {
    screen: canvas(sw, Math.round((sw * SCREEN_PX.h) / SCREEN_PX.w)),
    keys: canvas(kw, Math.round((kw * KEYS.h) / KEYS.w)),
    glow: canvas(kw, Math.round((kw * KEYS.h) / KEYS.w)),
  };
  // glTF UVs run top-down: canvases painted for them must not be flipped.
  const unflipped = (c: HTMLCanvasElement) => {
    const t = printTexture(c, gl);
    t.flipY = false;
    return t;
  };
  const textures = { screen: unflipped(canvases.screen), keys: unflipped(canvases.keys), glow: unflipped(canvases.glow) };
  const keysTex = textures.keys;
  const m = {
    shell: new THREE.MeshPhysicalMaterial({ color: "#e9e9e6", metalness: 0.45, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    keycap: new THREE.MeshStandardMaterial({ map: keysTex, roughness: 0.55, emissive: new THREE.Color("#000000"), emissiveMap: textures.glow }),
    keycapSide: new THREE.MeshStandardMaterial({ color: "#e2e2de", roughness: 0.6 }),
    // The plate under the keys: no light of its own (the backlight shows only through the legends).
    well: new THREE.MeshStandardMaterial({ color: "#d6d6d1", roughness: 0.7 }),
    trackpad: new THREE.MeshPhysicalMaterial({ color: "#efefec", roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    bezel: new THREE.MeshPhysicalMaterial({ color: "#0c0c0e", roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
    screen: new THREE.MeshBasicMaterial({ map: textures.screen, toneMapped: false }),
    slash: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    housing: new THREE.MeshStandardMaterial({ color: "#a7a7a4", metalness: 0.5, roughness: 0.35 }),
    grille: new THREE.MeshStandardMaterial({ color: "#d9d9d4", metalness: 0.35, roughness: 0.5 }),
    feet: new THREE.MeshStandardMaterial({ color: "#cfcfcb", roughness: 0.85 }),
    port: new THREE.MeshStandardMaterial({ color: "#19191b", roughness: 0.5 }),
    power: metal("#dcdcd8", 0.3),
    // ROG's blue solder mask, as the GA403WW's board is.
    board: new THREE.MeshStandardMaterial({ color: "#23578f", roughness: 0.5 }),
    silicon: new THREE.MeshPhysicalMaterial({ color: "#3b4048", metalness: 0.6, roughness: 0.16, clearcoat: 0.6 }),
    chip: new THREE.MeshStandardMaterial({ color: "#141416", roughness: 0.45 }),
    copper: new THREE.MeshStandardMaterial({ color: "#c47a4a", metalness: 1, roughness: 0.3 }),
    fan: new THREE.MeshStandardMaterial({ color: "#2b2c2f", roughness: 0.5 }),
    battery: new THREE.MeshStandardMaterial({ color: "#2d2f34", roughness: 0.6 }),
    label: new THREE.MeshStandardMaterial({ color: "#e9e9e4", roughness: 0.7 }),
    pcb: new THREE.MeshStandardMaterial({ color: "#1f3a2a", roughness: 0.5 }),
    mShell: new THREE.MeshPhysicalMaterial({ color: "#f3f2ef", roughness: 0.6, clearcoat: 0.15 }),
    mSeam: new THREE.MeshStandardMaterial({ color: "#b4b3ae", roughness: 0.7 }),
    mWheel: new THREE.MeshPhysicalMaterial({ color: "#eef3ff", roughness: 0.28, clearcoat: 0.6, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.9 }),
    mGap: new THREE.MeshStandardMaterial({ color: "#2a2a2c", roughness: 0.6 }),
    mRibs: new THREE.MeshStandardMaterial({ color: "#dedcd6", roughness: 0.75 }),
    // The power key's etched icon.
    powerRing: new THREE.MeshStandardMaterial({ color: "#8b8b87", roughness: 0.6 }),
    plaque: metal("#d4d4d1", 0.2),
    mRubber: new THREE.MeshStandardMaterial({ color: "#d9d8d4", roughness: 0.85 }),
    heatPipe: new THREE.MeshStandardMaterial({ color: "#1b1b1d", metalness: 0.35, roughness: 0.55 }),
    fin: new THREE.MeshStandardMaterial({ color: "#232325", metalness: 0.4, roughness: 0.5 }),
    foil: new THREE.MeshStandardMaterial({ color: "#c9a650", metalness: 1, roughness: 0.35 }),
    camera: new THREE.MeshPhysicalMaterial({ color: "#07080b", roughness: 0.05, clearcoat: 1 }),
    hinge: new THREE.MeshStandardMaterial({ color: "#202022", metalness: 0.5, roughness: 0.45 }),
    steel: new THREE.MeshStandardMaterial({ color: "#a9a9a5", metalness: 1, roughness: 0.35 }),
    flex: new THREE.MeshStandardMaterial({ color: "#b97a2a", roughness: 0.45 }),
    // The backlight's leak: a thin line round each cap, strongest at its front edge (the shader below draws it).
    keyGlow: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  };
  // The lights, as the hardware has them. Slash Lighting is white LEDs that play patterns; the keyboard's backlight
  // shows only through the legends, one colour for the whole board; the mouse wheel is one zone too. Aura Sync runs
  // the keyboard and the wheel through the same colour cycle together.
  const slashUniforms = { uTime: { value: 0 }, uLevel: { value: 1 } };
  const HUE = "vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }";
  /** One colour for the whole zone, turning slowly round the colour wheel, softened toward white so legends read. */
  const CYCLE = "vec3 cycle(float t) { return mix(hue(fract(t * 0.05)), vec3(1.0), 0.18); }";
  m.slash.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.uniforms.uLevel = slashUniforms.uLevel;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vS;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvS = uv.x;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uLevel;\nvarying float vS;")
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        // ASUS's own Slash animations, decoded frame by frame from its product videos. 68 dashes, index 0 at
        // the lid's free-edge end. Powering on, the strip fills from that end in ten steps, as ASUS's loop does; once on,
        // it plays Flow: light gathers from both ends to the middle and runs back out, then a short dark pause (1.37 s).
        [
          "float i = floor(clamp(vS, 0.0, 0.9999) * 68.0);",
          "float filled = step(i + 0.5, floor(uLevel * 10.0 + 0.0001) * 6.8);",
          "float t = mod(uTime, 1.37);",
          "float c = abs(i - 33.5) / 33.5;",
          "float r = t < 0.45 ? 1.0 - clamp((t - 0.06) / 0.39, 0.0, 1.0) : (t < 0.69 ? 0.0 : clamp((t - 0.69) / 0.19, 0.0, 1.0));",
          "float w = (t > 0.45 && t < 0.69) ? 0.5 : 0.26;",
          "float band = 1.0 - smoothstep(0.0, w, abs(c - r));",
          "float env = smoothstep(0.04, 0.19, t) * (1.0 - smoothstep(0.94, 1.08, t));",
          "float flow = band * env;",
          "float level = uLevel < 0.999 ? filled : flow;",
          "vec4 diffuseColor = vec4(mix(vec3(0.52), vec3(1.0), level), opacity);",
        ].join("\n"),
      );
  };
  // The slash needs UVs in its shader; make sure the define is on.
  m.slash.defines = { USE_UV: "" };
  // The legends glow (the emissive map is the legends, light on black), all in one colour from the cycle.
  m.keycap.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${HUE}\n${CYCLE}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= cycle(uTime);");
  };
  // Light leaking round each key cap (one glow quad per key, UV 0..1, v from the cap's front edge): it fades out
  // past the cap's edge and is strongest along the front, as the research found on the real board.
  const glowUniforms = { uGlow: { value: 0 } };
  m.keyGlow.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.uniforms.uGlow = glowUniforms.uGlow;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\nuniform float uGlow;\n${HUE}\n${CYCLE}`)
      .replace(
        "vec4 diffuseColor = vec4( diffuse, opacity );",
        [
          "float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));",
          "float ring = smoothstep(0.0, 0.03, d);",
          "float front = mix(0.3, 1.0, 1.0 - smoothstep(0.0, 0.5, vUv.y));",
          "vec4 diffuseColor = vec4(cycle(uTime) * uGlow * ring * front, 1.0);",
        ].join("\n"),
      );
  };
  m.keyGlow.defines = { USE_UV: "" };
  // The wheel: frosted, lit from inside, in the same colour as the keys.
  m.mWheel.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = slashUniforms.uTime;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${HUE}\n${CYCLE}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = emissive * cycle(uTime);");
  };

  // What moves on the home page's split screen, drawn over the painting so the big canvas never re-uploads each frame:
  // the record turning behind its sleeve, the equaliser, Krillion's bubbles, float, line and hook. Off elsewhere.
  const nowUniforms = {
    uNowOn: { value: 0 },
    uNowT: { value: 0 },
    uSpCard: { value: new THREE.Vector4() },
    uSleeve: { value: new THREE.Vector4() },
    uRec: { value: new THREE.Vector4() },
    uRecAngle: { value: 0 },
    uRecLabel: { value: new THREE.Color("#d9d4c7") },
    uEq: { value: new THREE.Vector4() },
    uKrCard: { value: new THREE.Vector4() },
    uHook: { value: new THREE.Vector4() },
    uPulse: { value: new THREE.Vector4() },
    uPulseColor: { value: new THREE.Color("#ffd21f") },
    uBubbles: { value: 0 },
  };
  m.screen.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, nowUniforms);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOW_GLSL_HEAD}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${NOW_GLSL_BODY}`);
  };

  const byName: Record<string, THREE.Material> = {
    Shell: m.shell,
    Keycap: m.keycap,
    KeycapSide: m.keycapSide,
    Well: m.well,
    Trackpad: m.trackpad,
    Bezel: m.bezel,
    Screen: m.screen,
    Slash: m.slash,
    SlashHousing: m.housing,
    Grille: m.grille,
    Feet: m.feet,
    Port: m.port,
    Power: m.power,
    PowerRing: m.powerRing,
    Plaque: m.plaque,
    Board: m.board,
    Silicon: m.silicon,
    Chip: m.chip,
    Copper: m.copper,
    Fan: m.fan,
    Battery: m.battery,
    Label: m.label,
    Pcb: m.pcb,
    HeatPipe: m.heatPipe,
    Fin: m.fin,
    Foil: m.foil,
    Camera: m.camera,
    Hinge: m.hinge,
    Steel: m.steel,
    Flex: m.flex,
    KeyGlow: m.keyGlow,
  };
  const mouseByName: Record<string, THREE.Material> = {
    Shell: m.mShell,
    Seam: m.mSeam,
    Wheel: m.mWheel,
    Rubber: m.mRubber,
    Gap: m.mGap,
    Ribs: m.mRibs,
    Port: m.port,
    Feet: m.feet,
  };

  const keys = new Map<string, THREE.Object3D>();
  const codeOf = new Map<THREE.Object3D, string>();
  const keyMeshes: THREE.Object3D[] = [];
  let screen: THREE.Mesh | null = null;
  let hinge: THREE.Object3D | null = null;
  laptopScene.traverse((o) => {
    if (o.name === "LidHinge") hinge = o;
    if (o.name.startsWith("Key_")) {
      const code = o.name.slice(4);
      keys.set(code, o);
      o.userData.baseY ??= o.position.y;
      o.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          codeOf.set(c, code);
          keyMeshes.push(c);
          c.layers.set(KEY_LAYER);
        }
      });
    }
    if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry;
      if (!g.attributes.normal) g.computeVertexNormals();
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      o.material = byName[role] ?? m.shell;
      o.castShadow = role !== "Screen" && role !== "Slash" && role !== "KeyGlow";
      o.receiveShadow = role !== "KeyGlow";
      if (role === "KeyGlow") o.layers.set(KEY_LAYER);
      if (role === "Screen") screen = o;
    }
  });
  mouseScene?.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const role: string = (o.userData.role ??= (o.material as THREE.Material).name);
      o.material = mouseByName[role] ?? m.mShell;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  for (const name of MOUSE_INSIDES) {
    const o = mouseScene?.getObjectByName(name);
    if (o) o.visible = false;
  }
  if (!screen || !hinge) throw new Error("Laptop model is missing its screen or hinge");
  const named = (n: string) => {
    const o = laptopScene.getObjectByName(n);
    if (!o) throw new Error(`Laptop model is missing ${n}`);
    return o;
  };
  const inside = named("InsideGroup");
  const top = named("TopGroup");
  const base = { inside: inside.position.clone(), top: top.position.clone(), hinge: (hinge as THREE.Object3D).position.clone() };
  const anchorObjs = new Map<string, THREE.Object3D>();
  laptopScene.traverse((o) => {
    if (o.name.startsWith("Anchor_")) anchorObjs.set(o.name.slice(7), o);
  });
  const anchorPos = new THREE.Vector3();
  let night = false;
  let glow = 1;

  // The cursor: a small arrow just in front of the screen, placed by screen UV.
  const cursorCanvas = document.createElement("canvas");
  cursorCanvas.width = cursorCanvas.height = 64;
  const cg = pen(cursorCanvas);
  cg.fillStyle = "#131313";
  cg.strokeStyle = "#ffffff";
  cg.lineWidth = 4;
  cg.beginPath();
  cg.moveTo(8, 6);
  cg.lineTo(8, 52);
  cg.lineTo(20, 41);
  cg.lineTo(29, 58);
  cg.lineTo(37, 54);
  cg.lineTo(28, 37);
  cg.lineTo(44, 37);
  cg.closePath();
  cg.stroke();
  cg.fill();
  const cursorTex = new THREE.CanvasTexture(cursorCanvas);
  cursorTex.colorSpace = THREE.SRGBColorSpace;
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).translate(0.65, -0.65, 0), new THREE.MeshBasicMaterial({ map: cursorTex, transparent: true, toneMapped: false, depthTest: false, side: THREE.DoubleSide }));
  cursor.renderOrder = 10;
  const scr = screen as THREE.Mesh;
  // In world space, not parented to the screen: compressed models carry a non-uniform dequantization scale.
  // Bilinear map from the screen quad's UVs to its local positions.
  const sg = scr.geometry as THREE.BufferGeometry;
  const pa = sg.attributes.position;
  const ua = sg.attributes.uv;
  const corner = (u: number, v: number) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < ua.count; i++) {
      const d = (ua.getX(i) - u) ** 2 + (ua.getY(i) - v) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return new THREE.Vector3().fromBufferAttribute(pa, best);
  };
  // Corners in glTF UVs (v runs down): bottom-left, bottom-right, top-left of the screen as seen.
  const c00 = corner(0, 1);
  const c10 = corner(1, 1);
  const c01 = corner(0, 0);
  // The screen's frame in world space, refreshed each frame: its bottom-left corner, its edges and its normal.
  const frame = { origin: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), normal: new THREE.Vector3() };
  const screenFrame = () => {
    scr.updateWorldMatrix(true, false);
    frame.origin.copy(c00).applyMatrix4(scr.matrixWorld);
    frame.right.copy(c10).applyMatrix4(scr.matrixWorld).sub(frame.origin);
    frame.up.copy(c01).applyMatrix4(scr.matrixWorld).sub(frame.origin);
    frame.normal.crossVectors(frame.right, frame.up).normalize();
    return frame;
  };
  const basis = new THREE.Matrix4();
  const dir = { r: new THREE.Vector3(), u: new THREE.Vector3() };
  const placeCursor = (u: number, v: number) => {
    const f = screenFrame();
    cursor.position.copy(f.origin).addScaledVector(f.right, u).addScaledVector(f.up, v).addScaledVector(f.normal, 0.05);
    basis.makeBasis(dir.r.copy(f.right).normalize(), dir.u.copy(f.up).normalize(), f.normal);
    cursor.quaternion.setFromRotationMatrix(basis);
  };

  return {
    canvases,
    textures,
    keys,
    codeOf,
    keyMeshes,
    screen: scr,
    hinge: hinge as THREE.Object3D,
    cursor,
    placeCursor,
    screenFrame,
    inside,
    top,
    base,
    /** A part's anchor in world space (a shared vector: use it before asking for another). */
    anchorOf(id: string) {
      if (id === "Display") {
        const f = screenFrame();
        return anchorPos.copy(f.origin).addScaledVector(f.right, 0.5).addScaledVector(f.up, 0.62).addScaledVector(f.normal, 0.5);
      }
      const o = anchorObjs.get(id);
      return o ? o.getWorldPosition(anchorPos) : null;
    },
    setNight(dark: boolean) {
      // White caps either way; the backlight shows by day too, brighter at night.
      night = dark;
      m.keycap.emissive.set("#ffffff");
      m.keycap.emissiveIntensity = (dark ? 1.25 : 0.55) * glow;
      glowUniforms.uGlow.value = (dark ? 1.6 : 0.35) * glow;
    },
    /** The keyboard's backlight, 0 (off) to 1 (the home page switches it on as the last keys land). */
    setBacklight(k: number) {
      glow = k;
      m.keycap.emissiveIntensity = (night ? 1.25 : 0.55) * glow;
      glowUniforms.uGlow.value = (night ? 1.6 : 0.35) * glow;
    },
    tickSlash(t: number) {
      slashUniforms.uTime.value = t;
    },
    /** How much of the slash is lit, 0 to 1 (the home page lights it as the lid lands). */
    setSlashLevel(k: number) {
      slashUniforms.uLevel.value = k;
    },
    /** The home page's moving screen parts (see nowUniforms); everything is off until the home page sets uNowOn. */
    nowFx: nowUniforms,
    /** Screen brightness, 0 (off) to 1. */
    setScreenLevel(k: number) {
      m.screen.color.setScalar(k);
    },
    /** The bottom cover and its feet, for the home page's build. */
    bottom: laptopScene.getObjectByName("BottomGroup") ?? null,
    dispose() {
      for (const mat of Object.values(m)) mat.dispose();
      for (const t of Object.values(textures)) t.dispose();
      cursorTex.dispose();
      (cursor.material as THREE.Material).dispose();
      cursor.geometry.dispose();
      // No removeFromParent: R3F detaches the cursor itself, and React's dev remount would leave it detached.
      preparedFor.delete(laptopScene);
    },
  };
}

useGLTF.preload(LAPTOP, false, true);
useGLTF.preload(MOUSE, false, true);

/* ---------------------------------------------------------------- the cards that come out of the screen */

type Frame = { origin: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; normal: THREE.Vector3 };

const CARD_D = 8.8;

function poseCard(g: THREE.Object3D, p: THREE.Vector3, q: THREE.Quaternion, s: number, visible: boolean) {
  g.position.copy(p);
  g.quaternion.copy(q);
  g.scale.setScalar(s);
  g.visible = visible;
}

/**
 * The deck's own cards (the same prints as the home page), one per project. Each starts as a small card on its row of
 * the screen, flies out over the keyboard and lands, face up, in a fanned hand on the desk as the opener scrolls.
 * A card on the desk opens its project; the pointer lifts it.
 */
export function Cards({
  fonts,
  store,
  frame,
  onOpen,
  stage,
  fanAt = FAN,
}: {
  fonts: DeskFonts;
  store: LaptopStore;
  frame: () => Frame;
  onOpen: (row: number) => void;
  stage: RefObject<HTMLElement | null>;
  /** Where the cards land (default: a fanned hand in front of the laptop). */
  fanAt?: FanSpec;
}) {
  const prints = useMemo(() => ROWS.map((r) => r.print), []);
  const deck = useCardObjects(fonts, prints);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const lifted = useRef(-1);
  const lift = useRef<number[]>(ROWS.map(() => 0));
  const tmp = useMemo(
    () => ({
      p: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      d: new THREE.Vector3(),
      qs: new THREE.Quaternion(),
      qe: new THREE.Quaternion(),
      q: new THREE.Quaternion(),
      m: new THREE.Matrix4(),
      neg: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
    }),
    [],
  );
  const fan = useMemo(
    () =>
      ROWS.map((_, i) => {
        const a = (i - (ROWS.length - 1) / 2) * fanAt.step;
        return { x: fanAt.x + fanAt.r * Math.sin(a), z: fanAt.z + fanAt.r * (1 - Math.cos(a)), yaw: -a, y: 0.05 + i * 0.012 };
      }),
    [fanAt],
  );

  // Clicking a card on the desk opens its project (before the laptop under it takes the click: capture).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const off = onTap(
      el,
      (e) => {
        if (store.read().out < 0.75) return;
        const { camera, gl } = get();
        const r = gl.domElement.getBoundingClientRect();
        tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        tmp.ray.setFromCamera(tmp.ndc, camera);
        const hits = tmp.ray.intersectObjects(groups.current.filter(Boolean) as THREE.Object3D[], true);
        const g = hits[0]?.object;
        if (!g) return;
        const i = groups.current.findIndex((x) => x && (x === g || x.getObjectById(g.id)));
        if (i >= 0) {
          e.stopPropagation();
          onOpen(i);
        }
      },
      true,
    );
    const move = (e: PointerEvent) => {
      const { camera, gl } = get();
      const r = gl.domElement.getBoundingClientRect();
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      tmp.ray.setFromCamera(tmp.ndc, camera);
      const hits = store.read().out > 0.75 ? tmp.ray.intersectObjects(groups.current.filter(Boolean) as THREE.Object3D[], true) : [];
      const g = hits[0]?.object;
      const i = g ? groups.current.findIndex((x) => x && (x === g || x.getObjectById(g.id))) : -1;
      if (i !== lifted.current) {
        lifted.current = i;
        invalidate();
      }
    };
    el.addEventListener("pointermove", move);
    return () => {
      off();
      el.removeEventListener("pointermove", move);
    };
  }, [stage, store, get, tmp, onOpen, invalidate]);

  useFrame(() => {
    const out = store.read().out;
    const f = frame();
    const n = ROWS.length;
    let moving = false;
    for (let i = 0; i < n; i++) {
      const g = groups.current[i];
      if (!g) continue;
      // Staggered: the first card leaves at 0.2, the last lands at 1.
      const start = 0.2 + (i / n) * 0.5;
      const kRaw = Math.min(1, Math.max(0, (out - start) / 0.3));
      const k = kRaw * kRaw * (3 - 2 * kRaw);
      // On the screen: a small card on its row, facing out of the screen, its top toward the screen's top.
      tmp.a.copy(f.origin).addScaledVector(f.right, ROW_UV[i].u).addScaledVector(f.up, ROW_UV[i].v).addScaledVector(f.normal, 0.08);
      tmp.neg.copy(f.up).normalize().negate();
      tmp.m.makeBasis(tmp.p.copy(f.right).normalize(), f.normal, tmp.neg);
      tmp.qs.setFromRotationMatrix(tmp.m);
      const s0 = (f.up.length() * (54 / SCREEN.h)) / CARD_D;
      // On the desk: face up in the fan.
      const end = fan[i];
      const l = (lift.current[i] += ((lifted.current === i ? 1 : 0) - lift.current[i]) * 0.2);
      if (Math.abs((lifted.current === i ? 1 : 0) - l) > 0.002) moving = true;
      tmp.d.set(end.x, end.y + l * 1.2, end.z);
      tmp.qe.setFromAxisAngle(new THREE.Vector3(0, 1, 0), end.yaw);
      // A curve: out of the screen, over the keyboard, down onto the desk.
      tmp.b.copy(tmp.a).addScaledVector(f.normal, 14).addScaledVector(f.up, -2);
      tmp.c.copy(tmp.d).add(new THREE.Vector3(0, 16, -4));
      const u = 1 - k;
      tmp.p
        .copy(tmp.a)
        .multiplyScalar(u * u * u)
        .addScaledVector(tmp.b, 3 * u * u * k)
        .addScaledVector(tmp.c, 3 * u * k * k)
        .addScaledVector(tmp.d, k * k * k);
      tmp.q.slerpQuaternions(tmp.qs, tmp.qe, k);
      poseCard(g, tmp.p, tmp.q, s0 + (1 - s0) * k, kRaw > 0);
    }
    if (moving) invalidate();
  });

  return (
    <>
      {deck.bodies.map((body, i) => (
        <group
          key={i}
          ref={(el) => {
            groups.current[i] = el;
          }}
          visible={false}
        >
          <primitive object={body} />
          <primitive object={deck.sheens[i]} />
        </group>
      ))}
    </>
  );
}

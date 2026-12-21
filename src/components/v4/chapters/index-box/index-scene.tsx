"use client";

import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject, type RefObject } from "react";
import type { DeskFonts } from "../../desk/paint";
import { DeskCanvas, DeskLights, type PointerState } from "../../desk/kit/stage";
import { CardFileBox, MatGrid, Pencil, useItemObjects, type GlowState } from "./index-objects";
import {
  ALL_STATE,
  BOX,
  BOX_OUTER,
  CARD,
  GUIDE,
  IX_COURSES,
  IX_ITEMS,
  IX_TERMS,
  ITEM_REST,
  itemZ,
  type IndexView,
} from "./index-data";

export type HoverTarget = { course: number } | { term: number };

export type IndexSceneProps = {
  /** The sticky stage: event source and the canvas's box. */
  stageRef: RefObject<HTMLElement | null>;
  fonts: DeskFonts;
  dark: boolean;
  reduced: boolean;
  mobile: boolean;
  viewRef: MutableRefObject<IndexView>;
  /** The scene puts its invalidate() here, so the page can wake it. */
  wakeRef: MutableRefObject<(() => void) | null>;
  onHover(target: HoverTarget | null, x: number, y: number, touch: boolean): void;
  onOpen(course: number): void;
  onPickTerm(term: number): void;
  onReady(): void;
};

const DEG = Math.PI / 180;

/*
 * Lighting sets the box's turn on the desk. The kit's sun hangs low at
 * (-80, 85, -95). Turning the box YAW puts that sun 35 degrees off the
 * camera, over the viewer's left shoulder, for the reference camera angle:
 * the printed faces are lit and the near side wall falls into soft shade.
 */
const KEY_OFFSET = 35;
const BETA_REF = 28;
const SUN_YAW = Math.atan2(80, 95) / DEG;
const YAW = (KEY_OFFSET - BETA_REF + SUN_YAW) * DEG;
const AXIS_Y = new THREE.Vector3(0, 1, 0);

/** Leans while flipping, degrees: the cards in front tip forward, the rest fall back. */
const LEAN_FWD = 30;
const LEAN_BACK = -8;
const HOVER_LIFT = 3;
const MATCH_LIFT = 1.4;
const MISS_SINK = -0.55;

type Pose = { tx: number; ty: number; tz: number; elev: number; beta: number; fitW: number; fitH: number };

function poseFor(state: number, mobile: boolean): Pose {
  if (state <= 0)
    return mobile
      ? { tx: 0, ty: 3, tz: 0.4, elev: 66, beta: 8, fitW: 17, fitH: 25 }
      : { tx: 0, ty: 3.2, tz: 0.2, elev: 62, beta: 20, fitW: 31, fitH: 27 };
  if (state >= ALL_STATE)
    return mobile
      ? { tx: 0, ty: 4, tz: 0.6, elev: 38, beta: 12, fitW: 15.6, fitH: 22 }
      : { tx: 0, ty: 3.9, tz: 0.4, elev: 33, beta: 30, fitW: 23.5, fitH: 20 };
  const k = state - 1;
  const g = IX_TERMS[k].item;
  const tz = itemZ(g) + 2.1;
  // Later terms sit deeper in the box: look down more steeply and more
  // squarely, so the near end stays below the frame, clear of the text.
  const deep = k / (IX_TERMS.length - 1);
  return mobile
    ? { tx: 0, ty: 5.4, tz, elev: 40 + 4 * deep, beta: 5, fitW: 16.4, fitH: 15.5 }
    : { tx: 0, ty: 5.2, tz, elev: 40 + 6 * deep, beta: 22 - 9 * deep, fitW: 19.5, fitH: 15.5 };
}

const smooth = (v: number) => v * v * (3 - 2 * v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, v: number) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));

/** Camera pose at a continuous state, with a small hop between dividers. */
function poseAt(t: number, mobile: boolean, out: Pose) {
  const i = Math.min(ALL_STATE - 1, Math.max(0, Math.floor(t)));
  const u = smooth(Math.min(1, Math.max(0, t - i)));
  const a = poseFor(i, mobile);
  const b = poseFor(i + 1, mobile);
  out.tx = lerp(a.tx, b.tx, u);
  out.ty = lerp(a.ty, b.ty, u);
  out.tz = lerp(a.tz, b.tz, u);
  out.elev = lerp(a.elev, b.elev, u) + (i >= 1 && i < ALL_STATE - 1 ? 5 * Math.sin(Math.PI * u) : 0);
  out.beta = lerp(a.beta, b.beta, u);
  out.fitW = lerp(a.fitW, b.fitW, u);
  out.fitH = lerp(a.fitH, b.fitH, u);
  return out;
}

/** 0 before the first divider and after the last, 1 while flipping through. */
function wedgeAmp(t: number) {
  if (t <= 1) return smooth(Math.max(0, t));
  if (t >= ALL_STATE - 1) return 1 - smooth(Math.min(1, t - (ALL_STATE - 1)));
  return 1;
}

/** Where the opening is, in item positions: just in front of the current term's divider. */
function boundary(t: number) {
  const at = (k: number) => IX_TERMS[Math.min(IX_TERMS.length - 1, Math.max(0, k - 1))].item - 0.5;
  const c = Math.min(ALL_STATE - 1, Math.max(1, t));
  const i = Math.floor(c);
  return lerp(at(i), at(Math.min(i + 1, ALL_STATE - 1)), c - i);
}

type Springs = { lean: number; leanV: number; lift: number; liftV: number; dim: number; dimV: number; dimShown: number };

function step(x: number, v: number, target: number, w: number, z: number, dt: number): [number, number] {
  const a = -2 * z * w * v - w * w * (x - target);
  const nv = v + a * dt;
  return [x + nv * dt, nv];
}

/** The largest lean difference two neighbours allow before the back one's top meets the front one. */
const ITEM_H = IX_ITEMS.map((it) => (it.kind === "card" ? CARD.h + CARD.tab.h : GUIDE.h + GUIDE.tab.h));
const MAX_GAP_DEG = IX_ITEMS.map((_, i) => (i === 0 ? 90 : Math.asin(BOX.pitch / ITEM_H[i]) / DEG));

/** Scratch math, reused every frame. */
const tmp = {
  pose: { tx: 0, ty: 0, tz: 0, elev: 0, beta: 0, fitW: 1, fitH: 1 } as Pose,
  target: new THREE.Vector3(),
  eye: new THREE.Vector3(),
  anchor: new THREE.Vector3(),
  local: new THREE.Vector3(),
  ray: new THREE.Raycaster(),
  ndc: new THREE.Vector2(),
  plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  hit: new THREE.Vector3(),
};

function isControl(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("a, button, .ix-tip, [data-ix-ui]"));
}

function World(props: IndexSceneProps) {
  const { stageRef, fonts, dark, reduced, mobile, viewRef, wakeRef, onHover, onOpen, onPickTerm, onReady } = props;
  const objects = useItemObjects(fonts);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const setEvents = useThree((s) => s.setEvents);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const springs = useRef<Springs[]>(
    IX_ITEMS.map((_, i) => ({ lean: ITEM_REST[i].lean, leanV: 0, lift: 0, liftV: 0, dim: 0, dimV: 0, dimShown: -1 })),
  );
  const hovered = useRef<number | null>(null);
  const selectedTouch = useRef(false);
  const pointerType = useRef("mouse");
  const ts = useRef<{ t: number; v: number; init: boolean }>({ t: 0, v: 0, init: false });
  const lampPointer = useRef<PointerState>({ x: 0, y: 0, active: false });
  const glow = useRef<GlowState>({ x: 0, z: 0, on: 1 });
  const glowAim = useRef({ x: 0, z: 0 });
  const lastTip = useRef({ key: "", x: 0, y: 0 });
  const applied = useRef({ w: 0, h: 0, ox: 0, oy: 0, fov: 0 });
  const readySent = useRef(false);


  // Pointer positions come from the stage's own box, so hover works pinned or not.
  useEffect(() => {
    setEvents({
      compute(event, state) {
        const el = stageRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        state.pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
        state.raycaster.setFromCamera(state.pointer, state.camera);
      },
    });
  }, [setEvents, stageRef]);

  useEffect(() => {
    wakeRef.current = invalidate;
    invalidate();
    return () => {
      wakeRef.current = null;
    };
  }, [wakeRef, invalidate]);

  useEffect(() => {
    invalidate();
  }, [dark, mobile, reduced, invalidate]);

  // The desk lamp (dark theme) and its light pool follow the pointer on the table.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      pointerType.current = e.pointerType || "mouse";
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      tmp.ray.setFromCamera(tmp.ndc, get().camera);
      if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) {
        const lp = lampPointer.current;
        lp.x = THREE.MathUtils.clamp(tmp.hit.x / 22, -1.4, 1.4);
        lp.y = THREE.MathUtils.clamp(-tmp.hit.z / 22, -1.4, 1.4);
        lp.active = true;
        // Box-local, for the light pool on the mat.
        tmp.local.copy(tmp.hit).applyAxisAngle(AXIS_Y, -YAW);
        glowAim.current.x = tmp.local.x;
        glowAim.current.z = tmp.local.z;
      }
      invalidate();
    };
    const down = (e: PointerEvent) => {
      pointerType.current = e.pointerType || "mouse";
    };
    const leave = () => {
      lampPointer.current.active = false;
      invalidate();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down, true);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down, true);
      el.removeEventListener("pointerleave", leave);
    };
  }, [stageRef, get, invalidate]);

  // Dev only: state, and where an item's tab is on screen, for the tests.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { __ix?: unknown; __ixProject?: unknown };
    w.__ix = { springs: springs.current, ts: ts.current, hovered };
    w.__ixProject = (i: number, drop = 0.5) => {
      const g = groups.current[i];
      const el = stageRef.current;
      if (!g || !el) return null;
      const { camera, size } = get();
      g.updateMatrixWorld();
      const v = new THREE.Vector3(objects[i].tabX, objects[i].height - drop, 0).applyMatrix4(g.matrixWorld).project(camera);
      const r = el.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * size.width, y: r.top + ((1 - v.y) / 2) * size.height };
    };
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __ixFrames?: number };
      w.__ixFrames = (w.__ixFrames ?? 0) + 1;
    }
    const v = viewRef.current;
    let moving = false;

    // 1. The continuous state glides after the scroll position.
    const S = ts.current;
    if (reduced || !S.init) {
      S.t = v.t;
      S.v = 0;
      S.init = true;
    } else {
      [S.t, S.v] = step(S.t, S.v, v.t, 8.5, 1, dt);
      if (Math.abs(S.t - v.t) < 1e-4 && Math.abs(S.v) < 1e-4) {
        S.t = v.t;
        S.v = 0;
      } else moving = true;
    }
    const t = S.t;

    // 2. Camera: framed into the page's free area, travelling along the box.
    const cam = state.camera as THREE.PerspectiveCamera;
    const W = state.size.width;
    const H = state.size.height;
    const fr = v.frame ?? { width: W, height: H, x: 0, y: 0, w: W, h: H };
    const fov = mobile ? 30 : 24;
    const p = poseAt(t, mobile, tmp.pose);
    const tanHalf = Math.tan((fov * DEG) / 2);
    const pxPerCm = Math.min(fr.h / p.fitH, fr.w / p.fitW);
    const dist = H / (2 * tanHalf * pxPerCm);
    const e = p.elev * DEG;
    const b = p.beta * DEG;
    tmp.target.set(p.tx, p.ty, p.tz);
    tmp.eye.set(-Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e)).multiplyScalar(dist).add(tmp.target);
    tmp.target.applyAxisAngle(AXIS_Y, YAW);
    tmp.eye.applyAxisAngle(AXIS_Y, YAW);
    cam.position.copy(tmp.eye);
    cam.up.set(0, 1, 0);
    cam.lookAt(tmp.target);
    const ox = -(fr.x + fr.w / 2 - W / 2);
    const oy = -(fr.y + fr.h / 2 - H / 2);
    const A = applied.current;
    if (A.w !== W || A.h !== H || Math.abs(A.ox - ox) > 0.25 || Math.abs(A.oy - oy) > 0.25 || A.fov !== fov) {
      cam.fov = fov;
      cam.near = 2;
      cam.far = 2500;
      cam.setViewOffset(W, H, ox, oy, W, H);
      cam.updateProjectionMatrix();
      Object.assign(A, { w: W, h: H, ox, oy, fov });
    }
    cam.updateMatrixWorld();

    // 3. Cards and dividers.
    const amp = wedgeAmp(t);
    const bnd = boundary(t);
    const focusItem = v.focus != null ? IX_COURSES[v.focus]?.item ?? null : null;
    const lit = hovered.current ?? focusItem;
    const sp = springs.current;
    for (let i = 0; i < IX_ITEMS.length; i++) {
      const it = IX_ITEMS[i];
      const rest = ITEM_REST[i];
      const s = sp[i];
      const front = smoothstep(-0.55, 0.55, bnd - i);
      const wedge = LEAN_BACK + (LEAN_FWD - LEAN_BACK) * front + rest.jitter;
      let leanT = rest.lean + amp * (wedge - rest.lean);
      const course = it.kind === "card" ? IX_COURSES[it.course] : null;
      const isLit = lit === i;
      const match = v.filter && course ? course.group === v.filter : null;
      let liftT = 0;
      if (isLit) {
        liftT = course ? HOVER_LIFT : 1.2;
        leanT += 5;
      } else if (match === true) liftT = MATCH_LIFT;
      else if (match === false) liftT = MISS_SINK;
      const dimT = match === false && !isLit ? 1 : 0;
      if (reduced) {
        s.lean = leanT;
        s.leanV = 0;
        s.lift = liftT;
        s.liftV = 0;
        s.dim = dimT;
        s.dimV = 0;
      } else {
        [s.lean, s.leanV] = step(s.lean, s.leanV, leanT, 13, 0.46, dt);
        [s.lift, s.liftV] = step(s.lift, s.liftV, liftT, 15, 0.62, dt);
        [s.dim, s.dimV] = step(s.dim, s.dimV, dimT, 11, 1, dt);
        if (
          Math.abs(s.lean - leanT) > 0.02 ||
          Math.abs(s.leanV) > 0.05 ||
          Math.abs(s.lift - liftT) > 0.002 ||
          Math.abs(s.liftV) > 0.01 ||
          Math.abs(s.dim - dimT) > 0.002
        )
          moving = true;
        else {
          s.lean = leanT;
          s.lift = liftT;
          s.dim = dimT;
          s.leanV = s.liftV = s.dimV = 0;
        }
      }
    }
    // Cards stop against each other: a card's top can't pass the one beside it.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < sp.length; i++) {
        if (lit === i || lit === i - 1 || sp[i].lift > 0.8 || sp[i - 1].lift > 0.8) continue;
        const over = sp[i].lean - sp[i - 1].lean - MAX_GAP_DEG[i];
        if (over > 0) {
          sp[i].lean -= over / 2;
          sp[i - 1].lean += over / 2;
          const vAvg = (sp[i].leanV + sp[i - 1].leanV) / 2;
          sp[i].leanV = Math.min(sp[i].leanV, vAvg);
          sp[i - 1].leanV = Math.max(sp[i - 1].leanV, vAvg);
        }
      }
    }
    for (let i = 0; i < IX_ITEMS.length; i++) {
      const g = groups.current[i];
      const s = sp[i];
      if (!g) continue;
      const lean = s.lean * DEG;
      const rest = ITEM_REST[i];
      g.position.set(rest.x, BOX.floor + Math.cos(lean) * s.lift, itemZ(i) - Math.sin(lean) * s.lift);
      g.rotation.set(-lean, rest.yaw * DEG, 0, "YXZ");
      if (Math.abs(s.dim - s.dimShown) > 0.002) {
        objects[i].setDim(s.dim);
        s.dimShown = s.dim;
      }
    }

    // 4. The lamp's pool of light on the mat follows the lamp's aim.
    const ga = glowAim.current;
    const aimX = lampPointer.current.active ? ga.x : p.tx;
    const aimZ = lampPointer.current.active ? ga.z : p.tz;
    const gs = glow.current;
    gs.x += (aimX - gs.x) * 0.18;
    gs.z += (aimZ - gs.z) * 0.18;
    if (dark && (Math.abs(aimX - gs.x) > 0.05 || Math.abs(aimZ - gs.z) > 0.05)) moving = true;

    // 5. Tooltip anchor: above the lifted card's tab.
    if (lit != null && groups.current[lit]) {
      const g = groups.current[lit]!;
      g.updateMatrixWorld();
      tmp.anchor.set(objects[lit].tabX, objects[lit].height + 0.3, 0).applyMatrix4(g.matrixWorld).project(cam);
      const x = ((tmp.anchor.x + 1) / 2) * W;
      const y = ((1 - tmp.anchor.y) / 2) * H;
      const it = IX_ITEMS[lit];
      const key = it.kind === "card" ? `c${it.course}` : `t${it.term}`;
      const L = lastTip.current;
      if (L.key !== key || Math.abs(L.x - x) > 0.5 || Math.abs(L.y - y) > 0.5) {
        lastTip.current = { key, x, y };
        onHover(it.kind === "card" ? { course: it.course } : { term: it.term }, x, y, pointerType.current !== "mouse");
      }
    } else if (lastTip.current.key) {
      lastTip.current = { key: "", x: 0, y: 0 };
      onHover(null, 0, 0, false);
    }

    if (!readySent.current) {
      readySent.current = true;
      requestAnimationFrame(() => onReady());
    }
    if (process.env.NODE_ENV !== "production") (window as unknown as { __ixT?: number }).__ixT = t;
    if (moving) state.invalidate();
  });

  const setCursor = (c: string) => {
    if (stageRef.current) stageRef.current.style.cursor = c;
  };

  const over = (e: ThreeEvent<PointerEvent>, i: number) => {
    e.stopPropagation();
    if (isControl(e.nativeEvent.target)) return;
    if (e.nativeEvent.pointerType !== "mouse") return;
    hovered.current = i;
    selectedTouch.current = false;
    setCursor("pointer");
    invalidate();
  };
  const out = (i: number) => {
    if (hovered.current === i && !selectedTouch.current) {
      hovered.current = null;
      setCursor("");
      invalidate();
    }
  };
  const click = (e: ThreeEvent<MouseEvent>, i: number) => {
    e.stopPropagation();
    if (isControl(e.nativeEvent.target)) return;
    const it = IX_ITEMS[i];
    if (it.kind === "guide") {
      onPickTerm(it.term);
      return;
    }
    if (pointerType.current === "mouse") {
      onOpen(it.course);
      return;
    }
    // Touch: the first tap lifts the card, a second tap on it opens.
    if (hovered.current === i && selectedTouch.current) onOpen(it.course);
    else {
      hovered.current = i;
      selectedTouch.current = true;
      invalidate();
    }
  };

  // A tap anywhere else lets a touch-lifted card back down.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || !selectedTouch.current) return;
      if (e.target instanceof Element && e.target.closest(".ix-tip")) return;
      selectedTouch.current = false;
      hovered.current = null;
      invalidate();
    };
    el.addEventListener("pointerdown", down);
    return () => el.removeEventListener("pointerdown", down);
  }, [stageRef, invalidate]);

  const lampRest = () => {
    const tg = tmp.target;
    return [tg.x, tg.z] as const;
  };

  return (
    <>
      <DeskLights dark={dark} pointer={lampPointer} areaW={44} areaH={44} lampRest={lampRest} />
      <group rotation-y={YAW}>
        {/* Light from the room behind the viewer: the kit's lights are tuned for flat
            objects seen from above, and these cards stand up. */}
        <directionalLight position={[-14, 34, -60]} intensity={dark ? 0.06 : 0.62} color="#fff7ec" />
        <MatGrid dark={dark} glow={glow} />
        {/* Handlers make the box solid to the pointer, so cards behind its walls can't be hovered. */}
        <group onPointerOver={(e) => e.stopPropagation()}>
          <CardFileBox fonts={fonts} />
        </group>
        {IX_ITEMS.map((it, i) => (
          <group
            key={i}
            ref={(g) => {
              groups.current[i] = g;
            }}
            position={[ITEM_REST[i].x, BOX.floor, itemZ(i)]}
          >
            <mesh
              geometry={objects[i].geometry}
              material={objects[i].materials}
              castShadow
              receiveShadow
              onPointerOver={(e) => over(e, i)}
              onPointerOut={() => out(i)}
              onClick={(e) => click(e, i)}
            />
          </group>
        ))}
        <Pencil position={[-(BOX_OUTER.w / 2 + 2.6), 0, -1.2]} yaw={Math.PI / 2} />
      </group>
    </>
  );
}

export default function IndexScene(props: IndexSceneProps) {
  return (
    <DeskCanvas stage={props.stageRef} className="ix-gl">
      <World {...props} />
    </DeskCanvas>
  );
}

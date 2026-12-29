import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { rectSlab, roundedRect, slab } from "../../desk/kit/geometry";
import { coatedCard, matte, metal, paper, printTexture, withFibres } from "../../desk/kit/materials";
import { foilInk, foilShape } from "../../desk/kit/foil";
import { paintBadge } from "../../desk/paint";
import { useStepped } from "../../desk/kit/stepped";
import { FIRST_YEAR, ROLES, STEPS, STEP_SPAN_DAYS } from "./badge-data";
import * as P from "./badge-paint";

/*
 * Every geometry and material in "The badge", built in one place. The scene
 * only places these. To swap in a Blender model later (tools/blender ->
 * public/v4/models), replace the factory here with a GLB-backed one that
 * returns the same shape of object: sizes are in centimetres, objects sit on
 * the table plane (y = 0 at their base), and top faces are UV-mapped over
 * their footprint with the print's top toward -z (the top of the screen).
 *
 * Fixed-size parts (ticket, badge, cards, stamp) are made once. Parts whose
 * length follows the page layout (trays, lanyard, rule) are made on demand
 * and cached by size.
 */

/** Tray walls and floor, in cm. */
export const TRAY = { wall: 0.24, height: 0.72, floor: 0.14, radius: 0.42 } as const;
/** Ticket thickness: light card stock. */
export const SLIP_T = 0.024;
/** The badge and the role cards: a CR80 card, portrait. */
export const CARD = { w: 5.4, d: 8.6, t: 0.08 } as const;
/** Stamp: rubber pad, wooden mount, turned handle. */
export const STAMP = { padW: 2.0, padD: 4.0, padT: 0.26, blockW: 2.4, blockD: 4.4, blockT: 1.0 } as const;

type Sized<T> = Map<string, T>;
const key = (...n: number[]) => n.map((v) => v.toFixed(2)).join("x");

function disposeMaterial(m: THREE.Material | THREE.Material[]) {
  for (const x of Array.isArray(m) ? m : [m]) {
    for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose();
    x.dispose();
  }
}

/**
 * The kit, built a print at a time (one task each, the scene waiting in Suspense until it is done): painted inside a
 * single render, its dozen prints made one task of 345 ms on a phone profile (4x slower CPU), landing mid-scroll as
 * the section set up.
 */
export function useBadgeKit(fonts: P.Fonts) {
  const gl = useThree((s) => s.gl);
  const kit = useStepped(`badge:${fonts.display}|${fonts.mono}`, (step) => buildKit(fonts, gl, step));
  useEffect(() => () => kit.dispose(), [kit]);
  return kit;
}

async function buildKit(fonts: P.Fonts, gl: THREE.WebGLRenderer, step: <R>(make: () => R) => Promise<R>) {
  const tex = (c: HTMLCanvasElement) => printTexture(c, gl);

  const stampTop = await step(() => tex(P.paintStampTop(fonts)));
  const flockTile = await step(() => tex(P.paintFlock()));
  flockTile.wrapS = flockTile.wrapT = THREE.RepeatWrapping;
  const slipPrint = await step(() => tex(P.paintSlip(fonts, FIRST_YEAR)));
  const stampedPrints: THREE.Texture[] = [];
  for (const i of [0, 1, 2]) stampedPrints.push(await step(() => tex(P.paintSlipStamped(fonts, FIRST_YEAR, i + 1))));
  const badgePrint = await step(() => tex(paintBadge(fonts)));
  const cardPrints: (THREE.Texture | null)[] = [];
  for (const [i, r] of ROLES.entries()) cardPrints.push(r.isCoop ? null : await step(() => tex(P.paintRoleCard(fonts, r, i))));
  await step(() => undefined);
  const m = {
    slipFace: withFibres(paper(slipPrint), P.SLIP_W, P.SLIP_H, 0.5),
    slipEdge: withFibres(paper(), P.SLIP_W, P.SLIP_H, 0.4),
    stamped: stampedPrints.map((t) => withFibres(paper(t), P.SLIP_W, P.SLIP_H, 0.5)),
    // Brushed aluminium walls around a dark flocked floor: the light rim is what makes each
    // tray read as a tray from above, empty or full.
    trayWall: new THREE.MeshPhysicalMaterial({
      color: "#b4b7bd",
      roughness: 0.34,
      metalness: 0.8,
      clearcoat: 0.2,
      clearcoatRoughness: 0.35,
    }),
    trayFloor: matte("#45464b", 0.95),
    badgeFace: new THREE.MeshPhysicalMaterial({
      map: badgePrint,
      roughness: 0.38,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
    }),
    cardEdge: matte("#f4f4f0", 0.5),
    foil: foilInk(),
    clip: metal(),
    cardFaces: cardPrints.map((t) => (t ? coatedCard(t) : null)),
    stampWood: new THREE.MeshStandardMaterial({ map: stampTop, roughness: 0.7 }),
    stampWoodSide: new THREE.MeshStandardMaterial({ color: "#b48a57", roughness: 0.72 }),
    stampKnob: new THREE.MeshPhysicalMaterial({ color: "#151515", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
    stampRubber: new THREE.MeshStandardMaterial({ color: "#d9a300", roughness: 0.75 }),
    stampDot: metal("#d9b100", 0.35),
    hardware: metal("#c3c6ca", 0.24),
    lanyardEdge: matte("#d9a800", 0.85),
    steelEdge: metal("#b3b8bd", 0.3),
  };

  // The stamp's handle: a turned profile, neck up to a round knob.
  const profile = [
    [0, 0],
    [0.62, 0],
    [0.55, 0.2],
    [0.45, 0.7],
    [0.47, 1.1],
    [0.72, 1.42],
    [1.0, 1.76],
    [1.07, 2.1],
    [0.94, 2.42],
    [0.56, 2.62],
    [0, 2.67],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  await step(() => undefined);
  const ring = new THREE.TorusGeometry(0.42, 0.085, 12, 36);
  ring.rotateX(Math.PI / 2);

  const g = {
    slip: rectSlab(P.SLIP_W, P.SLIP_H, SLIP_T, 0.1),
    card: rectSlab(CARD.w, CARD.d, CARD.t, 0.35, 0.02),
    foil: foilShape(),
    clip: new THREE.BoxGeometry(1.7, 0.28, 0.9),
    stampPad: rectSlab(STAMP.padW, STAMP.padD, STAMP.padT, 0.2, 0.04),
    stampBlock: rectSlab(STAMP.blockW, STAMP.blockD, STAMP.blockT, 0.28, 0.09),
    stampHandle: new THREE.LatheGeometry(profile, 40),
    stampDot: new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28),
    ring,
    snap: new THREE.BoxGeometry(0.62, 0.22, 1.05),
  };

  // Fibre normal maps load as images; hold each back until its image exists, so no frame
  // asks the GPU for a texture that has nothing in it yet.
  const pending: [THREE.MeshStandardMaterial, THREE.Texture][] = [];
  for (const mat of [m.slipFace, m.slipEdge, ...m.stamped]) {
    const nm = mat.normalMap;
    if (nm && !nm.image) {
      mat.normalMap = null;
      pending.push([mat, nm]);
    }
  }
  /** Attach any fibre maps whose images have arrived. True if something changed. */
  function settleMaps() {
    let changed = false;
    for (let i = pending.length - 1; i >= 0; i--) {
      const [mat, nm] = pending[i];
      if (!nm.image) continue;
      mat.normalMap = nm;
      mat.needsUpdate = true;
      pending.splice(i, 1);
      changed = true;
    }
    return changed;
  }

  const trays: Sized<{ walls: THREE.BufferGeometry; floor: THREE.BufferGeometry; lining: THREE.Material }> = new Map();
  const lanyards: Sized<{ geometry: THREE.BufferGeometry; face: THREE.Material }> = new Map();
  const rules: Sized<{ geometry: THREE.BufferGeometry; face: THREE.Material }> = new Map();

  /** A shallow sorting tray, w x d cm outside. */
  function tray(w: number, d: number) {
    const k = key(w, d);
    let t = trays.get(k);
    if (!t) {
      const outer = roundedRect(w, d, TRAY.radius);
      const inner = roundedRect(w - 2 * TRAY.wall, d - 2 * TRAY.wall, TRAY.radius - TRAY.wall);
      outer.holes.push(new THREE.Path(inner.getPoints(12).reverse()));
      // The flocked lining repeats every 4 cm, whatever the tray's length.
      const flock = flockTile.clone();
      flock.repeat.set(w / 4, d / 4);
      flock.needsUpdate = true;
      const lining = m.trayFloor.clone();
      lining.map = flock;
      lining.color.set("#4f5056");
      t = {
        walls: slab(outer, w, d, TRAY.height, 0.05),
        floor: rectSlab(w - 0.1, d - 0.1, TRAY.floor, TRAY.radius - 0.05),
        lining,
      };
      trays.set(k, t);
    }
    return t;
  }

  /** The lanyard strap, L cm long, printed with the day scale. */
  function lanyard(L: number) {
    const k = key(L);
    let l = lanyards.get(k);
    if (!l) {
      const map = tex(P.paintLanyard(fonts, L, STEPS, STEP_SPAN_DAYS));
      l = {
        geometry: rectSlab(L, P.LANYARD_W, 0.07, 0.18, 0.015),
        face: new THREE.MeshStandardMaterial({ map, roughness: 0.86 }),
      };
      lanyards.set(k, l);
    }
    return l;
  }

  const steel = (print: HTMLCanvasElement) => new THREE.MeshPhysicalMaterial({ map: tex(print), metalness: 0.5, roughness: 0.4 });
  let long: { L: number; face: THREE.Material } | null = null;

  /**
   * A steel rule, L cm long. Down the side of a phone's list it changes length with every row that opens, so there all
   * lengths are cut from one print: a print of its own for each froze the page as the row was tapped.
   */
  function rule(L: number, vertical: boolean) {
    const k = key(L, vertical ? 1 : 0);
    let r = rules.get(k);
    if (r) return r;
    const geometry = rectSlab(L, 2.6, 0.08, 0.18);
    if (!vertical) {
      r = { geometry, face: steel(P.paintRule(fonts, L)) };
      rules.set(k, r);
      return r;
    }
    if (!long || long.L < L) {
      if (long) disposeMaterial(long.face);
      for (const [at, was] of rules) {
        if (was.face !== long?.face) continue;
        was.geometry.dispose();
        rules.delete(at);
      }
      // The longest role is about 13 cm longer than the one that is open at first.
      const room = Math.ceil(L / 10 + 3) * 10;
      long = { L: room, face: steel(P.paintRule(fonts, room, 0.6, "start")) };
    }
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * L) / long.L);
    r = { geometry, face: long.face };
    rules.set(k, r);
    return r;
  }

  function dispose() {
    flockTile.dispose();
    for (const [, nm] of pending) nm.dispose();
    for (const v of Object.values(g)) v.dispose();
    for (const v of Object.values(m)) {
      if (Array.isArray(v)) v.forEach((x) => x && disposeMaterial(x));
      else disposeMaterial(v);
    }
    for (const t of trays.values()) {
      t.walls.dispose();
      t.floor.dispose();
      disposeMaterial(t.lining);
    }
    for (const l of [...lanyards.values(), ...rules.values()]) {
      l.geometry.dispose();
      disposeMaterial(l.face);
    }
  }

  return { m, g, tray, lanyard, rule, settleMaps, dispose };
}

export type BadgeKit = Awaited<ReturnType<typeof buildKit>>;

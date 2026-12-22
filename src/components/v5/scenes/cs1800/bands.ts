import * as THREE from "three";
import { BAND, type XZ } from "./layout";

/*
 * A rubber band stretched round two round things (two pegs, or a peg and a fingertip): a loop of flat strip, the
 * belt round two circles. The geometry keeps one topology (ARC points round each end) and is rewritten in place
 * when the band moves.
 */

const ARC = 14;
const N = ARC * 2;
/** Four faces round the strip, two vertices each per point along the loop (so each face shades flat across). */
const FACES = 4;

export function bandGeometry() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * FACES * 2 * 3);
  const nor = new Float32Array(N * FACES * 2 * 3);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let f = 0; f < FACES; f++) {
      const a = (i * FACES + f) * 2;
      const b = (j * FACES + f) * 2;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  g.setIndex(idx);
  return g;
}

/**
 * Writes the band round a (radius ra) and b (radius rb) at height y. The loop runs round the far side of a, across,
 * round the far side of b and back; o is each point's outward direction in the plane.
 */
export function writeBand(g: THREE.BufferGeometry, a: XZ, ra: number, b: XZ, rb: number, y: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const L = Math.max(1e-3, Math.hypot(dx, dz));
  const beta = Math.atan2(dz, dx);
  const phi = Math.asin(Math.max(-0.95, Math.min(0.95, (ra - rb) / L)));
  const h = BAND.h / 2;
  const t = BAND.t / 2;
  for (let i = 0; i < N; i++) {
    const onA = i < ARC;
    const k = (onA ? i : i - ARC) / (ARC - 1);
    // Round a: from beta + 90 + phi to beta + 270 - phi; round b: from beta - 90 - phi to beta + 90 + phi.
    const th = onA ? beta + Math.PI / 2 + phi + k * (Math.PI - 2 * phi) : beta - Math.PI / 2 - phi + k * (Math.PI + 2 * phi);
    const c = onA ? a : b;
    const r = onA ? ra : rb;
    const ox = Math.cos(th);
    const oz = Math.sin(th);
    const px = c[0] + ox * r;
    const pz = c[1] + oz * r;
    // Outer face, bottom face, inner face, top face: each as two vertices (its two edges).
    const corners = [
      [px + ox * t, y + h, pz + oz * t, px + ox * t, y - h, pz + oz * t, ox, 0, oz],
      [px + ox * t, y - h, pz + oz * t, px - ox * t, y - h, pz - oz * t, 0, -1, 0],
      [px - ox * t, y - h, pz - oz * t, px - ox * t, y + h, pz - oz * t, -ox, 0, -oz],
      [px - ox * t, y + h, pz - oz * t, px + ox * t, y + h, pz + oz * t, 0, 1, 0],
    ];
    for (let f = 0; f < FACES; f++) {
      const v = (i * FACES + f) * 2;
      const [x0, y0, z0, x1, y1, z1, nx, ny, nz] = corners[f];
      pos.setXYZ(v, x0, y0, z0);
      pos.setXYZ(v + 1, x1, y1, z1);
      nor.setXYZ(v, nx, ny, nz);
      nor.setXYZ(v + 1, nx, ny, nz);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  g.computeBoundingSphere();
}

import * as THREE from "three";

/** A rounded rectangle centred on the origin, in the XY plane (cm). */
export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** An index divider: a card with a tab standing up from its top edge. */
export function dividerShape(w: number, h: number, r: number, tabCenter: number, tabW: number, tabH: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const t0 = tabCenter - tabW / 2;
  const t1 = tabCenter + tabW / 2;
  const tr = 0.25;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(t1 + 0.35, y + h);
  s.lineTo(t1, y + h + tabH - tr);
  s.quadraticCurveTo(t1, y + h + tabH, t1 - tr, y + h + tabH);
  s.lineTo(t0 + tr, y + h + tabH);
  s.quadraticCurveTo(t0, y + h + tabH, t0, y + h + tabH - tr);
  s.lineTo(t0 - 0.35, y + h);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * A flat slab lying on the table: footprint w x d (cm), thickness t. The top
 * face is UV-mapped 0..1 over the footprint so a canvas prints edge to edge,
 * with the canvas top toward the top of the screen. Bottom sits at y = 0.
 * Material groups: 0 = faces, 1 = edges.
 */
export function slab(shape: THREE.Shape, w: number, d: number, t: number, bevel = 0) {
  const bt = Math.min(bevel, t / 2 - 0.0005);
  const depth = Math.max(0.0005, t - 2 * Math.max(bt, 0));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bt > 0,
    bevelThickness: Math.max(bt, 0),
    bevelSize: Math.max(bt, 0),
    bevelSegments: 3,
    curveSegments: 12,
    UVGenerator: {
      generateTopUV(_g, v, a, b, c) {
        return [a, b, c].map((i) => new THREE.Vector2((v[i * 3] + w / 2) / w, (v[i * 3 + 1] + d / 2) / d));
      },
      generateSideWallUV() {
        return [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)];
      },
    },
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, Math.max(bt, 0), 0);
  geo.computeVertexNormals();
  return geo;
}

/** A rounded-corner slab; bevel rounds the edges as well. */
export function rectSlab(w: number, d: number, t: number, r: number, bevel = 0) {
  return slab(roundedRect(w - 2 * bevel, d - 2 * bevel, Math.max(0.01, r - bevel)), w, d, t, bevel);
}

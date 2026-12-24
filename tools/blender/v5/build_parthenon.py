"""
The Parthenon's blocks for /greece-2026: one of each kind of stone, in metres (1 unit = 1 m). The site puts about two
thousand of them up from the real plan (src/components/v5/scenes/parthenon/temple.ts).

Every part faces the reader in the site's space: its outer side looks along +z there (Blender -Y), it stands on y = 0
and is centred on x. A shaft drum is a unit drum (radius 1 at its foot, 1 tall): the site scales it to its place in the
column.

Sizes: the Acropolis Restoration Service and the usual survey figures. Outer columns 10.43 m tall, 1.905 m across at
the foot and 1.481 m at the top, 20 flutes, 4.29 m apart; architrave 1.35 m, frieze 1.35 m, cornice 0.60 m.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_parthenon.py

Outputs: .cache/v5/models/parthenon-kit.glb, public/v5/models/parthenon-kit.glb (meshopt), .cache/v5/parthenon-kit.png.
"""

import math
import os
import random
import sys

import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece  # noqa: E402

ROLES = {"Marble": dict(color="#efe9dc", roughness=0.72)}

FLUTES = 20
FLUTE_DEPTH = 0.05
BAY = 4.29
HALF = BAY / 2
TRIGLYPH = 0.845
DEPTH = 1.77


# ---------- shafts ----------


def flute_ring(z, r, per):
    """A ring of the fluted shaft: `per` segments to a flute, the arrises (the sharp edges between) at full radius."""
    out = []
    n = FLUTES * per
    for i in range(n):
        f = (i % per) / per
        deep = FLUTE_DEPTH * (1 - (2 * f - 1) ** 2)
        a = 2 * math.pi * i / n
        rr = r * (1 - deep)
        out.append((rr * math.cos(a), rr * math.sin(a), z))
    return out


def drum(name, per, chamfer):
    p = P("Marble")
    top = 0.985
    if chamfer:
        rings = [flute_ring(0, 0.982, per), flute_ring(0.028, 1, per), flute_ring(0.972, top, per), flute_ring(1, top * 0.982, per)]
    else:
        rings = [flute_ring(0, 1, per), flute_ring(1, top, per)]
    p.loft(rings, caps=(True, True))
    return finish(name, [piece(p, smooth=33)])


def broken_drum(name, per, seed):
    """A drum snapped off: its top slopes and is jagged."""
    r = random.Random(seed)
    p = P("Marble")
    n = FLUTES * per
    low = [flute_ring(0, 0.982, per), flute_ring(0.028, 1, per)]
    lean = r.uniform(0, 2 * math.pi)
    rough = [r.uniform(-0.09, 0.09) for _ in range(12)]
    top = []
    for i, (x, y, _) in enumerate(flute_ring(0, 0.99, per)):
        a = 2 * math.pi * i / n
        k = i / n * 12
        j = int(k) % 12
        noise = rough[j] + (rough[(j + 1) % 12] - rough[j]) * (k - int(k))
        top.append((x, y, 0.6 + 0.24 * math.cos(a - lean) + noise))
    p.loft([*low, top], caps=(True, False))
    # The break: a ring of rough points inside the edge, then the middle.
    p.bm.verts.ensure_lookup_table()
    edge = p.bm.verts[-n:]
    m = 10
    inner = []
    for j in range(m):
        a = 2 * math.pi * (j + 0.5) / m
        inner.append(p.bm.verts.new((0.55 * math.cos(a), 0.55 * math.sin(a), 0.58 + 0.15 * math.cos(a - lean) + r.uniform(-0.1, 0.1))))
    mid = p.bm.verts.new((r.uniform(-0.15, 0.15), r.uniform(-0.15, 0.15), 0.6 + r.uniform(-0.08, 0.08)))
    faces = []
    for i in range(n):
        j = int(i / n * m) % m
        nxt = int(((i + 1) % n) / n * m) % m
        faces.append(p.bm.faces.new((edge[i], edge[(i + 1) % n], inner[j])))
        if nxt != j:
            faces.append(p.bm.faces.new((edge[(i + 1) % n], inner[nxt], inner[j])))
    for j in range(m):
        faces.append(p.bm.faces.new((inner[j], inner[(j + 1) % m], mid)))
    p._done(faces, None)
    return finish(name, [piece(p, smooth=24)])


def capital():
    """The neck, the cushion (echinus) with its rings, and the square slab (abacus) the beams rest on. 0.86 m tall."""
    p = P("Marble")
    n = 48
    prof = [(0.735, 0.0), (0.742, 0.09), (0.775, 0.10), (0.775, 0.125), (0.795, 0.13), (0.795, 0.155), (0.86, 0.24), (0.925, 0.33), (0.968, 0.41), (0.985, 0.46), (0.955, 0.50)]
    p.loft([p.ring_pts(Vector((0, 0, z)), (0, 0, 1), r, n) for r, z in prof], caps=(True, True))
    q = P("Marble")
    q.boxc(0, 0, 0.68, 2.0, 2.0, 0.36)
    return finish("Capital", [piece(p, smooth=30), piece(q, bevel=0.03, segs=1)])


# ---------- beams, frieze and cornice (outer side: -Y) ----------


def architrave():
    """One beam, column to column: the band along its top and, under it, a strip below each triglyph."""
    f = -DEPTH / 2
    p = P("Marble")
    p.box(-BAY / 2 + 0.012, BAY / 2 - 0.012, f, DEPTH / 2, 0, 1.35)
    q = P("Marble")
    q.box(-BAY / 2 + 0.012, BAY / 2 - 0.012, f - 0.08, f + 0.02, 1.23, 1.35)
    out = [piece(p, bevel=0.03, segs=1), piece(q, bevel=0.012, segs=1)]
    for x0, x1 in ((-BAY / 2 + 0.012, -BAY / 2 + TRIGLYPH / 2), (-TRIGLYPH / 2, TRIGLYPH / 2), (BAY / 2 - TRIGLYPH / 2, BAY / 2 - 0.012)):
        s = P("Marble")
        s.box(x0, x1, f - 0.07, f + 0.02, 1.13, 1.235)
        out.append(piece(s))
    return finish("Architrave", out)


def triglyph():
    """Two grooves and two half grooves under a plain band."""
    w, d, back = TRIGLYPH / 2, 0.085, 0.42
    g = TRIGLYPH / 6
    # The front edge in plan, left to right: half groove, bar, groove, bar, groove, bar, half groove.
    pts = [(-w, d), (-w + g / 2, 0)]
    x = -w + g / 2 + g
    pts += [(x - 0.0, 0), (x + g / 2, d), (x + g, 0), (x + 2 * g, 0), (x + 2.5 * g, d), (x + 3 * g, 0), (w - g / 2, 0), (w, d)]
    plan = [(u, v) for u, v in pts] + [(w, back), (-w, back)]
    p = P("Marble")
    p.prism(plan, 0, 1.17, "Z")
    q = P("Marble")
    q.box(-w - 0.01, w + 0.01, -0.02, back, 1.17, 1.35)
    ob = finish("Triglyph", [piece(p, smooth=20), piece(q, bevel=0.015, segs=1)])
    return ob


def metope():
    p = P("Marble")
    p.box(-0.65, 0.65, 0.09, 0.42, 0, 1.35)
    q = P("Marble")
    q.box(-0.65, 0.65, 0.04, 0.12, 1.2, 1.35)
    return finish("Metope", [piece(p, bevel=0.02, segs=1), piece(q, bevel=0.012, segs=1)])


def geison():
    """The cornice: it overhangs the frieze by 0.7 m, its underside sloping, with a flat slab under every triglyph and metope."""
    L = HALF / 2 - 0.01
    # (outward from the frieze's face, up)
    prof = [(-1.3, 0), (0.0, 0), (0.0, 0.17), (0.64, 0.03), (0.70, 0.03), (0.70, 0.36), (0.77, 0.40), (0.77, 0.50), (-1.3, 0.60)]
    p = P("Marble")
    p.prism([(-o, z) for o, z in prof], -L, L, "X")
    out = [piece(p, bevel=0.016, segs=1)]
    for cx in (-HALF / 4, HALF / 4):
        s = P("Marble")
        a, b = 0.1, 0.6
        za, zb = 0.17 - 0.14 * a / 0.64, 0.17 - 0.14 * b / 0.64
        hw = TRIGLYPH / 2
        lo = [(cx - hw, -a, za - 0.055), (cx + hw, -a, za - 0.055), (cx + hw, -b, zb - 0.055), (cx - hw, -b, zb - 0.055)]
        hi = [(x, y, z + 0.07) for x, y, z in lo]
        s.loft([lo, hi])
        out.append(piece(s))
    return finish("Geison", out)


def raking():
    """The gable's sloping cornice with its gutter, along the slope (x), 2.2 m long."""
    L = 1.1 - 0.008
    prof = [(-0.75, 0), (0.0, 0), (0.0, 0.12), (0.62, 0.02), (0.70, 0.02), (0.70, 0.32), (0.80, 0.38), (0.86, 0.62), (0.78, 0.66), (0.60, 0.42), (-0.75, 0.42)]
    p = P("Marble")
    p.prism([(-o, z) for o, z in prof], -L, L, "X")
    return finish("Raking", [piece(p, bevel=0.014, segs=1)])


# ---------- the roof ----------


def roof(name, eave):
    """
    Half a strip of the roof, 2.145 m along the ridge and 8.3 m down the slope: flat tiles in rows, each row lapping the
    one below, and the ridged cover tiles over their joints. Origin at the strip's upper end; it runs down along -Y.
    """
    L, W = 8.3, HALF
    rows = 8
    out = []
    step = L / rows
    for i in range(rows):
        p = P("Marble")
        y0, y1 = -i * step, -(i + 1) * step - 0.06
        # Lapped: the lower edge lies on the next row.
        lo = [(-W / 2 + 0.004, y0, 0), (W / 2 - 0.004, y0, 0), (W / 2 - 0.004, y1, 0.05), (-W / 2 + 0.004, y1, 0.05)]
        hi = [(-W / 2 + 0.004, y0, 0.10), (W / 2 - 0.004, y0, 0.10), (W / 2 - 0.004, y1, 0.16), (-W / 2 + 0.004, y1, 0.16)]
        p.loft([lo, hi])
        out.append(piece(p))
    for cx in (-W / 3, 0, W / 3):
        c = P("Marble")
        end = -L - (0.10 if eave else 0.0)
        ring = [(-0.12, 0.08), (0.12, 0.08), (0.12, 0.20), (0.0, 0.29), (-0.12, 0.20)]
        c.loft([[(cx + x, 0, z) for x, z in ring], [(cx + x, end, z + 0.06) for x, z in ring]])
        out.append(piece(c, smooth=20))
        if eave:
            # An upright leaf closes each row at the edge.
            a = P("Marble")
            leaf = [(-0.17, 0.0), (0.17, 0.0), (0.2, 0.22), (0.13, 0.42), (0.0, 0.5), (-0.13, 0.42), (-0.2, 0.22)]
            a.loft([[(cx + x, end + 0.05, z + 0.1) for x, z in leaf], [(cx + x, end - 0.05, z + 0.1) for x, z in leaf]])
            out.append(piece(a, smooth=20))
    return finish(name, out, normals="none")


def ridge():
    p = P("Marble")
    ring = [(-0.34, -0.06), (0.34, -0.06), (0.30, 0.10), (0.0, 0.26), (-0.30, 0.10)]
    L = HALF / 2 - 0.006
    p.loft([[(-L, y, z) for y, z in ring], [(L, y, z) for y, z in ring]])
    return finish("Ridge", [piece(p, bevel=0.015, segs=1)])


# ---------- walls and broken stones ----------


def ashlar():
    """A wall block, 2.44 x 1.17 x 1.04 m; the site also scales it for other plain blocks."""
    p = P("Marble")
    p.box(-1.212, 1.212, -0.585, 0.585, 0.006, 1.034)
    return finish("Ashlar", [piece(p, bevel=0.028, segs=1)])


def hull(points):
    p = P("Marble")
    vs = [p.bm.verts.new(v) for v in points]
    res = bmesh.ops.convex_hull(p.bm, input=vs)
    drop = [e for e in {*res["geom_interior"], *res["geom_unused"]} if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.delete(p.bm, geom=drop, context="VERTS")
    bmesh.ops.dissolve_limit(p.bm, angle_limit=math.radians(4), verts=p.bm.verts[:], edges=p.bm.edges[:])
    p._done(list(p.bm.faces), None)
    return p


def snapped(name, size, end, seed):
    """A block with one end broken away (`end` of its length, in x): the break is a rough slope."""
    r = random.Random(seed)
    w, d, h = size
    pts = [(-w / 2, y, z) for y in (-d / 2, d / 2) for z in (0, h)]
    for y in (-d / 2, -d / 6, d / 6, d / 2):
        for z in (0, h * 0.35, h * 0.7, h):
            pts.append((w / 2 - end * (0.25 + 0.75 * z / h) + r.uniform(-0.1, 0.1) * w * 0.5 - (0.12 if abs(y) < d / 3 else 0), y, z))
    return finish(name, [piece(hull(pts), bevel=0.02, segs=1, smooth=18)])


def chunk(name, size, seed):
    """A lump of a broken block: some flat faces left, the rest rough."""
    r = random.Random(seed)
    w, d, h = size
    pts = []
    for _ in range(18):
        x, y, z = (r.uniform(-0.5, 0.5) for _ in range(3))
        # Push outward so the lump keeps the block's flat faces.
        k = 0.5 / max(abs(x), abs(y), abs(z))
        k = min(k, r.uniform(1.0, 3.0))
        pts.append((x * k * w, y * k * d, (z * k + 0.5) * h))
    lo = min(p[2] for p in pts)
    return finish(name, [piece(hull([(x, y, z - lo) for x, y, z in pts]), bevel=0.02, segs=1, smooth=18)])


def main():
    D.reset()
    K.make_materials(ROLES)
    parts = [
        drum("Drum", 4, True),
        drum("DrumLow", 2, False),
        broken_drum("DrumBroken", 4, 7),
        capital(),
        architrave(),
        triglyph(),
        metope(),
        geison(),
        raking(),
        roof("RoofUpper", False),
        roof("RoofLower", True),
        ridge(),
        ashlar(),
        snapped("AshlarBroken", (2.44, 1.17, 1.04), 1.1, 3),
        snapped("BeamBroken", (BAY, DEPTH, 1.35), 1.5, 11),
        chunk("ChunkA", (1.5, 1.2, 0.9), 21),
        chunk("ChunkB", (1.0, 0.8, 0.7), 33),
        chunk("ChunkC", (2.0, 1.1, 0.9), 45),
    ]
    for ob in parts:
        lo, hi = K.bounds([ob])
        print(f"PART {ob.name:13s} {K.tris(ob):5d} tris  {hi.x - lo.x:.2f} x {hi.y - lo.y:.2f} x {hi.z - lo.z:.2f}  z {lo.z:.3f}..{hi.z:.3f}")
    src = os.path.join(K.REPO, ".cache", "v5", "models", "parthenon-kit.glb")
    K.export(parts, src)
    K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "parthenon-kit.glb"))
    if "--render" in sys.argv:
        studio = K.Studio(samples=24, exposure=0.2)
        shots = []
        for ob in parts:
            for other in parts:
                other.hide_render = other is not ob
            path = os.path.join(K.REPO, ".cache", "v5", "parthenon", f"{ob.name}.png")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            studio.shoot([ob], path, size=(360, 300), az=32, el=20 if "Geison" not in ob.name else -14, label=ob.name, floor="Geison" not in ob.name)
            shots.append(path)
        K.compose(shots, os.path.join(K.REPO, ".cache", "v5", "parthenon-kit.png"), 6)


if __name__ == "__main__":
    main()

"""
The MATH 1231 T-shirt pricing kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

The model is a price board on a birch-ply base with a folded T-shirt in front of it. Dimensions mirror
src/components/v5/scenes/tshirt/layout.ts, which is written in three.js axes: a three.js point (x, y, z) is Blender
(x, -z, y) here (see B()). Board parts are built where they stand on the board; parts the site moves or repeats are
built about their own origin. Materials are named by role so the site swaps in its own.

  Base      birch-ply base, 51.6 x 12 x 2 cm, its plies banded on the edges
  Board     white foamboard, 49.6 x 44.3 x 1 cm, standing in the base; front face printable (UVs 0..1)
  Rule      a 42.4 cm steel price rule on the base, $0 to $40 at a dollar a centimetre; printable top (UVs 0..1)
  Frame     the gantry bar along the board's top on two brackets, and the steel zero bar of the money half on two posts
  Tab       the 1 cm head of one strip, left of $0: fifty of them stack into the count of answers
  Strip10.. one answer: a strip of 3.4 mm birch ply, 3.2 cm deep, cut to the answer's length (10 to 40 cm)
  Cursor    the carriage that straddles the rule (clear bridge, red hairline), the yellow rod, the guide on the bar;
            its hairline is at x = 0
  Standoff  a steel post that holds a wire 3.8 cm off the board, an eye at its tip (local: post along +Z in three.js)
  Crimp     a crimp bead that marks a price on a wire (along X)
  Shirt     a folded T-shirt at true size (28 x 35 x 2.7 cm): soft folds, the crew neck opening and its ribs, the
            sleeves' bulk under the sides, the hem folded under; collar toward the board
  Tag       a card hang tag resting on the chest, on a black cord that runs into the collar; printable face (UVs 0..1)
  Sticker   the price sticker that lands on the tag at the end; printable face (UVs 0..1)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_tshirt.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/tshirt-kit.glb, public/v5/models/tshirt-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/tshirt-sheet.png (every part) and .cache/v5/tshirt-assembled*.png (the story's last step).
"""

import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Ply": dict(color="#e3cc9f", roughness=0.78),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "BoardPrint": dict(color="#f3f1eb", roughness=0.86),
    "BoardBack": dict(color="#efede6", roughness=0.88),
    "FoamEdge": dict(color="#e7e5df", roughness=0.95),
    "RulePrint": dict(color="#cfd3d6", roughness=0.4, metallic=0.4),
    "Steel": dict(color="#c3c7cb", roughness=0.32, metallic=1.0),
    "Anodised": dict(color="#22252a", roughness=0.36, metallic=0.5, coat=0.45),
    "Knurl": dict(color="#b9bdc1", roughness=0.42, metallic=1.0),
    "Acrylic": dict(color="#dde5ea", roughness=0.06),
    "Hairline": dict(color="#c81d17", roughness=0.5),
    "RodYellow": dict(color="#ffd400", roughness=0.3, coat=1.0, coat_roughness=0.1),
    "Birch": dict(color="#e8d3a8", roughness=0.7),
    "BirchTab": dict(color="#cfae78", roughness=0.72),
    "Fabric": dict(color="#262628", roughness=0.92),
    "Rib": dict(color="#2d2d30", roughness=0.9),
    "TagPrint": dict(color="#f2eee4", roughness=0.8),
    "TagEdge": dict(color="#e6e0d2", roughness=0.85),
    "Cord": dict(color="#151516", roughness=0.7),
    "StickerPrint": dict(color="#ffd21f", roughness=0.35, coat=0.6),
    "StickerEdge": dict(color="#f2c200", roughness=0.42),
    "CrimpYellow": dict(color="#ffd000", roughness=0.28, metallic=0.2, coat=0.8),
}

# ---------- layout.ts, in three.js axes ----------

X0 = -20.0
BASE = dict(x0=-26.0, x1=25.6, z0=-9.5, z1=2.5, h=2.0, r=0.8, plies=12)
BOARD = dict(x0=-25.0, x1=24.6, y0=1.2, y1=45.5, z0=-8.4, z1=-7.4)
SLAT = dict(t=0.34, d=3.2, z=-5.7, tab=1.0, gap=0.004, bevel=0.03)
WIRE = dict(z=-3.6, r=0.1)
YM = 22.5
RULE = dict(x0=-21.2, x1=21.2, z0=-3.7, z1=-0.7, t=0.12, r=0.25)
ROD = dict(z=-3.25, r=0.12, y0=3.2, y1=43.9)
GANTRY = dict(y=44.6, z=-3.25, s=0.8)
SHIRT_AT = dict(x=3.0, z=27.0, yaw=-0.1)

ANSWERS = [(40, 1), (35, 4), (30, 7), (25, 11), (20, 14), (15, 8), (10, 2), (0, 3)]
LENGTHS = [10, 15, 20, 25, 30, 35, 40]

# Slide 17's functions (src/lib/v5/tshirt.ts), for the preview's wires only: the site draws its own.
DEMAND = [0.0493, -3.3255, 33.2991, 847.8605]
REVENUE = [0.0493, -3.3255, 33.2991, 847.8605, 0.0]
PROFIT = [0.0493, -3.6533, 55.3877, 626.0514, -5914.0773]
CM_PER_SHIRT = SLAT["t"] / 19.0
CM_PER_DOLLAR = 1.7 / 1000.0


def poly(c, x):
    v = 0.0
    for k in c:
        v = v * x + k
    return v


def B(x, y, z):
    """A three.js point (Y up, front +Z) in Blender axes (Z up, front -Y)."""
    return Vector((x, -z, y))


# ---------- helpers ----------


def fill_slots(ob, role):
    me = ob.data
    for i, m in enumerate(me.materials):
        if m is None:
            me.materials[i] = K.MATS[role]


def faces_role(ob, pred, role):
    """Give the faces where pred(poly) is true this role's material."""
    me = ob.data
    names = [m.name for m in me.materials]
    if role not in names:
        me.materials.append(K.MATS[role])
        names.append(role)
    i = names.index(role)
    for p in me.polygons:
        if pred(p):
            p.material_index = i


def uv_from(ob, fn):
    """UVs for every corner: fn(co) -> (u, v), clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            u, v = fn(me.vertices[me.loops[li].vertex_index].co)
            uv.data[li].uv = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))


def rrect_ring(w, d, r, seg, z, inset=0.0, cx=0.0, cy=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg, cx, cy)]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def bump(u):
    """1 at u = 0, falling to 0 at |u| = 1 (a cosine squared)."""
    u = np.clip(np.abs(u), 0.0, 1.0)
    return np.cos(u * math.pi / 2) ** 2


# ---------- the board ----------


def base():
    """Birch ply: banded plies on the edges, the top and bottom edges softly rounded."""
    x0, x1 = BASE["x0"], BASE["x1"]
    y0, y1 = -BASE["z1"], -BASE["z0"]
    w, d, t, r, n = x1 - x0, y1 - y0, BASE["h"], BASE["r"], BASE["plies"]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    edge, seg, ply = 0.12, 6, t / n
    rings = []
    for k in range(4):
        a = math.pi / 2 * k / 3
        rings.append((edge - edge * math.cos(a), edge - edge * math.sin(a)))
    for i in range(1, n):
        z = i * ply
        if edge < z < t - edge:
            rings.append((z, 0.0))
    for k in range(4):
        a = math.pi / 2 * k / 3
        rings.append((t - edge + edge * math.sin(a), edge - edge * math.cos(a)))
    p = P("Ply")
    p.loft([rrect_ring(w, d, r, seg, z, inset, cx, cy) for z, inset in rings], caps=(True, True))
    ob = piece(p, "base", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    return finish("Proto_Base", [ob])


def board():
    """Foamboard: white paper faces on a foam core. The front face is printed (axes, grid, title)."""
    x0, x1, z0, z1 = BOARD["x0"], BOARD["x1"], BOARD["y0"], BOARD["y1"]
    yf, yb = -BOARD["z1"], -BOARD["z0"]  # front face at Blender y = 7.4
    p = P("FoamEdge")
    p.box(x0, x1, yf, yb, z0, z1)
    ob = piece(p, "board", bevel=0.03, segs=1, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.y < -0.9, "BoardPrint")
    faces_role(ob, lambda poly: poly.normal.y > 0.9, "BoardBack")
    uv_from(ob, lambda co: ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0)))
    return finish("Proto_Board", [ob])


def rule():
    x0, x1, t = RULE["x0"], RULE["x1"], RULE["t"]
    y0, y1 = -RULE["z1"], -RULE["z0"]  # Blender y: front 0.7, back 3.7
    p = P("Steel")
    p.prism(rrect(x1 - x0, y1 - y0, RULE["r"], seg=5, cx=(x0 + x1) / 2, cy=(y0 + y1) / 2), BASE["h"], BASE["h"] + t)
    ob = piece(p, "rule", bevel=0.02, segs=2, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.z > 0.95, "RulePrint")
    uv_from(ob, lambda co: ((co.x - x0) / (x1 - x0), (co.y - y0) / (y1 - y0)))
    return finish("Proto_Rule", [ob])


def frame():
    """The gantry bar on two brackets, and the money half's zero bar on two posts: brushed steel."""
    objs = []
    s = GANTRY["s"]
    gy, gz = -GANTRY["z"], GANTRY["y"]
    bx0, bx1 = BOARD["x0"] + 0.7, BOARD["x1"] - 0.7
    p = P("Steel")
    p.box(bx0, bx1, gy - s / 2, gy + s / 2, gz - s / 2, gz + s / 2)
    objs.append(piece(p, "gantry", bevel=0.05, segs=2, angle=30, smooth=30))
    face = -BOARD["z1"]
    for x in (bx0 - 0.15, bx1 + 0.15):
        q = P("Steel")
        # An L bracket: a plate screwed to the board, and an arm out to the bar.
        q.box(x - 0.15, x + 0.15, face - 0.3, face, gz - 1.6, gz + 0.8)
        q.box(x - 0.15, x + 0.15, gy - s / 2 - 0.15, face - 0.3, gz - 0.55, gz + 0.55)
        objs.append(piece(q, "bracket", bevel=0.04, segs=2, angle=30, smooth=30))
        for zz in (gz - 1.1, gz + 0.35):
            sc = P("Knurl")
            sc.cyl((x, face - 0.3, zz), 0.13, 0.08, n=14, axis=(0, -1, 0))
            objs.append(piece(sc, "screw", smooth=40))
    # Zero bar: $0 of the money half, in the wires' plane, on two posts from the board.
    zy, zz = -WIRE["z"], YM
    zx0, zx1 = X0 - 0.9, X0 + 40.9
    z = P("Steel")
    z.box(zx0, zx1, zy - 0.12, zy + 0.12, zz - 0.12, zz + 0.12)
    objs.append(piece(z, "zerobar", bevel=0.03, segs=2, angle=30, smooth=30))
    for x in (zx0 + 0.35, zx1 - 0.35):
        post = P("Steel")
        post.cyl((x, face, zz), 0.14, face - zy, n=14, axis=(0, -1, 0))
        objs.append(piece(post, "zpost", smooth=40))
        flange = P("Steel")
        flange.cyl((x, face, zz), 0.32, 0.12, n=18, axis=(0, -1, 0))
        objs.append(piece(flange, "zflange", bevel=0.03, segs=1, smooth=40))
    return finish("Proto_Frame", objs)


# ---------- the strips ----------


def tab():
    t, d, L = SLAT["t"] - SLAT["gap"], SLAT["d"], SLAT["tab"]
    p = P("BirchTab")
    p.box(-L, 0.0, -d / 2, d / 2, 0.0, t)
    return finish("Proto_Tab", [piece(p, "tab", bevel=SLAT["bevel"], segs=2, angle=30, smooth=30)])


def strip(length):
    t, d = SLAT["t"] - SLAT["gap"], SLAT["d"]
    p = P("Birch")
    p.box(0.0, float(length), -d / 2, d / 2, 0.0, t)
    return finish(f"Proto_Strip{length}", [piece(p, f"strip{length}", bevel=SLAT["bevel"], segs=2, angle=30, smooth=30)])


# ---------- the cursor ----------


def cursor():
    """Built at $0 (its hairline at x = 0); the site slides it along x."""
    objs = []
    y_front, y_back = -RULE["z1"], -RULE["z0"]  # the rule spans Blender y 0.7..3.7
    zb = BASE["h"]
    zr = zb + RULE["t"]
    hw = 0.7
    # Two runners stand on the base either side of the rule.
    for ya, yb_ in ((y_front - 0.42, y_front - 0.04), (y_back + 0.04, y_back + 0.36)):
        p = P("Anodised")
        p.box(-hw, hw, ya, yb_, zb, zr + 0.3)
        objs.append(piece(p, "runner", bevel=0.05, segs=2, angle=30, smooth=30))
    # The clear bridge over the rule, with the red hairline on its top.
    br = P("Acrylic")
    br.box(-hw, hw, y_front - 0.42, y_back + 0.36, zr + 0.3, zr + 0.48)
    objs.append(piece(br, "bridge", bevel=0.03, segs=2, angle=30, smooth=30))
    hl = P("Hairline")
    hl.box(-0.02, 0.02, y_front - 0.3, y_back - 0.9, zr + 0.48, zr + 0.483)
    objs.append(piece(hl, "hairline", smooth=10))
    # The thumbscrew on the front runner.
    yk = y_front - 0.42
    k = P("Knurl")
    n = 24
    star = [(math.cos(2 * math.pi * i / (2 * n)) * (0.34 if i % 2 == 0 else 0.31), math.sin(2 * math.pi * i / (2 * n)) * (0.34 if i % 2 == 0 else 0.31)) for i in range(2 * n)]
    k.prism([(x, z + zb + 0.42) for x, z in star], yk - 0.42, yk - 0.06, axis="Y")
    k.cyl((0, yk - 0.06, zb + 0.42), 0.12, 0.08, n=14, axis=(0, 1, 0), caps=(False, False))
    objs.append(piece(k, "knob", bevel=0.012, segs=1, angle=50, smooth=25))
    # The rod's boss on the bridge, the rod, and the guide that rides the gantry bar.
    ry = -ROD["z"]
    boss = P("Anodised")
    boss.cyl((0, ry, zr + 0.48), 0.3, ROD["y0"] - (zr + 0.48), n=24)
    objs.append(piece(boss, "boss", bevel=0.04, segs=2, angle=40, smooth=40))
    rod = P("RodYellow")
    rod.cyl((0, ry, ROD["y0"] - 0.05), ROD["r"], ROD["y1"] - ROD["y0"] + 0.1, n=16)
    objs.append(piece(rod, "rod", smooth=40))
    s = GANTRY["s"]
    gy, gz = -GANTRY["z"], GANTRY["y"]
    c = 0.03
    i0, i1 = gy - s / 2 - c, gy + s / 2 + c
    j0, j1 = gz - s / 2 - c, gz + s / 2 + c
    w = 0.16
    for box in ((i0 - w, i1 + w, j0 - 0.3, j0), (i0 - w, i1 + w, j1, j1 + w), (i0 - w, i0, j0, j1), (i1, i1 + w, j0, j1)):
        g = P("Anodised")
        g.box(-0.7, 0.7, box[0], box[1], box[2], box[3])
        objs.append(piece(g, "guide", bevel=0.03, segs=2, angle=30, smooth=30))
    return finish("Proto_Cursor", objs)


def standoff():
    """A post from the board (local y = 0, Blender) out to a wire 3.8 cm in front (Blender y = -3.8): a flange, the post,
    and an eye the wire passes through (along X)."""
    L = -BOARD["z1"] - (-WIRE["z"])  # 3.8
    objs = []
    f = P("Steel")
    f.cyl((0, 0, 0), 0.3, 0.1, n=18, axis=(0, -1, 0))
    objs.append(piece(f, "flange", bevel=0.03, segs=1, smooth=40))
    p = P("Steel")
    p.cyl((0, -0.1, 0), 0.1, L - 0.32, n=12, axis=(0, -1, 0))
    objs.append(piece(p, "post", smooth=40))
    eye = P("Steel")
    ring = []
    for i in range(17):
        a = 2 * math.pi * i / 16
        ring.append((0.0, -L + 0.22 * math.sin(a), 0.22 * math.cos(a)))
    eye.tube(ring, 0.05, n=8, caps=(False, False))
    objs.append(piece(eye, "eye", smooth=60))
    return finish("Proto_Standoff", objs)


def crimp():
    p = P("CrimpYellow")
    p.cyl((-0.3, 0, 0), 0.2, 0.6, n=20, axis=(1, 0, 0))
    return finish("Proto_Crimp", [piece(p, "crimp", bevel=0.05, segs=2, angle=40, smooth=40)])


# ---------- the shirt ----------

SHIRT = dict(w=28.0, d=35.0, h=2.2, corner=2.6, fold=0.85, voxel=0.24)
NECK = dict(a=7.3, top=16.6, front=7.4, back=1.9, drop=0.75)


def neck_curves(n=260):
    a = NECK["a"]
    xs = np.linspace(-a, a, n)
    s = np.sqrt(np.clip(1 - (xs / a) ** 2, 0, 1))
    front = np.stack([xs, NECK["top"] - NECK["front"] * s], 1)
    back = np.stack([xs, NECK["top"] - NECK["back"] * s], 1)
    return front, back


def dist_to(pts, curve):
    d = np.full(len(pts), 1e9)
    for i in range(0, len(curve), 20):
        c = curve[i : i + 20]
        dd = np.sqrt(((pts[:, None, :] - c[None, :, :]) ** 2).sum(-1)).min(1)
        d = np.minimum(d, dd)
    return d


def shirt_masks(xy):
    """Per point (shirt-local x, y): inside the neck opening, distance to the front and back necklines."""
    a = NECK["a"]
    front, back = neck_curves()
    x, y = xy[:, 0], xy[:, 1]
    s = np.sqrt(np.clip(1 - (x / a) ** 2, 0, 1))
    yf = NECK["top"] - NECK["front"] * s
    yb = NECK["top"] - NECK["back"] * s
    inside = (np.abs(x) < a) & (y > yf) & (y < yb)
    return inside, dist_to(xy, front), dist_to(xy, back), yb


def shirt():
    w, d, h = SHIRT["w"], SHIRT["d"], SHIRT["h"]
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= d
        v.co.z = (v.co.z + 0.5) * h
    vert = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * 0.5]
    bmesh.ops.bevel(bm, geom=vert, offset=SHIRT["corner"], segments=12, profile=0.5, affect="EDGES", clamp_overlap=True)
    rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4 and (e.verts[0].co.z < 1e-4 or e.verts[0].co.z > h - 1e-4)]
    bmesh.ops.bevel(bm, geom=rim, offset=SHIRT["fold"], segments=8, profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new("shirt")
    bm.to_mesh(me)
    bm.free()
    ob = D.link(bpy.data.objects.new("shirt", me))
    r = ob.modifiers.new("Remesh", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = SHIRT["voxel"]
    D.apply_all(ob)

    # Drop the underside (it lies on the desk), then shape the top.
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < 0.18 and f.normal.z < -0.6], context="FACES")
    bm.verts.ensure_lookup_table()
    co = np.array([v.co[:] for v in bm.verts])
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    top = smoothstep(h * 0.4, h * 0.92, z)
    inside, dfr, dbk, yb = shirt_masks(co[:, :2])
    dz = np.zeros(len(co))
    # The front rib: a rolled band on the chest side of the neckline.
    front_side = ~inside & ~((y > yb) & (np.abs(x) < NECK["a"]))
    dz += np.where(front_side, 0.2 * bump(dfr / 1.35), 0.0)
    # The opening: the back panel's inside, one layer down, rising to the back rib.
    floor = 0.2 * (1 - smoothstep(0.0, 0.5, dfr)) - NECK["drop"] * smoothstep(0.1, 0.7, dfr)
    dz += np.where(inside, floor + (NECK["drop"] + 0.3) * bump(dbk / 1.15) * smoothstep(0.1, 0.7, dfr), 0.0)
    # Behind the back neckline: the back rib folds over the top edge.
    behind = ~inside & (y > yb) & (np.abs(x) < NECK["a"] + 0.4)
    dz += np.where(behind, 0.3 * bump(dbk / 1.7), 0.0)
    # Cloth: a soft crown, the folded sleeves' bulk under each side, the hem folded under the front third, the
    # shoulder seams, and wrinkles that run along the side folds.
    collar = 1 - np.clip(bump(np.minimum(dfr, dbk) / 2.5) + inside, 0, 1)
    dz += 0.3 * np.exp(-((x / 10.5) ** 4)) * np.exp(-(((y + 1.0) / 15.0) ** 4)) - 0.12
    dz += 0.2 * np.exp(-(((np.abs(x) - 9.6) / 1.7) ** 2)) * smoothstep(-11.0, -2.0, y) * collar
    dz += 0.26 * (1 - smoothstep(-12.8, -10.2, y))
    dz -= 0.1 * np.exp(-(((y + 11.4) / 0.6) ** 2))
    # Shoulder seams: from the neck's ends out to the shoulders, a shallow groove.
    for sgn in (-1.0, 1.0):
        ax0, ay0, ax1, ay1 = sgn * NECK["a"], NECK["top"] - 0.2, sgn * 13.2, NECK["top"] - 0.9
        vx, vy = ax1 - ax0, ay1 - ay0
        t = np.clip(((x - ax0) * vx + (y - ay0) * vy) / (vx * vx + vy * vy), 0, 1)
        dd = np.hypot(x - (ax0 + t * vx), y - (ay0 + t * vy))
        dz -= 0.07 * np.exp(-((dd / 0.16) ** 2))
    wr = np.array([noise.noise(Vector((xi / 5.0, yi / 5.0, 0.37))) for xi, yi in zip(x, y)])
    fine = np.array([noise.noise(Vector((xi / 1.7, yi / 2.4, 3.1))) for xi, yi in zip(x, y)])
    # Long soft wrinkles beside the side folds, where the cloth bunches as it turns under.
    side = np.exp(-(((np.abs(x) - 11.6) / 1.6) ** 2))
    ripple = np.sin(y * 0.9 + 2.5 * np.array([noise.noise(Vector((xi / 6.0, yi / 9.0, 7.7))) for xi, yi in zip(x, y)]))
    dz += (0.13 * wr + 0.035 * fine + 0.07 * side * ripple) * collar
    co[:, 2] = z + dz * top
    for v, c in zip(bm.verts, co):
        v.co.z = c[2]
    bm.to_mesh(ob.data)
    bm.free()

    dec = ob.modifiers.new("Decimate", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = 0.42
    D.apply_all(ob)
    me = ob.data
    me.materials.clear()
    me.materials.append(K.MATS["Fabric"])
    me.materials.append(K.MATS["Rib"])
    centres = np.array([p.center[:2] for p in me.polygons])
    tops = np.array([p.center.z for p in me.polygons])
    inside, dfr, dbk, yb = shirt_masks(centres)
    rib = ((~inside & (dfr < 1.15) & (centres[:, 1] < yb + 0.01)) | (inside & (dbk < 1.0)) | (~inside & (centres[:, 1] > yb) & (dbk < 1.5))) & (tops > h * 0.6)
    rib &= np.abs(centres[:, 0]) < NECK["a"] + 1.2
    for p, isrib in zip(me.polygons, rib):
        p.material_index = 1 if isrib else 0
        p.use_smooth = True
    return finish("Proto_Shirt", [ob], normals="none")


# ---------- the tag, its cord, and the price sticker ----------

TAG = dict(w=4.4, h=7.2, t=0.035, r=0.4, hole=0.24, hole_y=2.85, x=5.2, y=3.2, yaw=-14.0)
STICKER = dict(w=3.3, h=1.75, t=0.012, r=0.22, x=0.05, y=-1.75, yaw=3.5)


def surface_z(bvh, x, y):
    hit = bvh.ray_cast(Vector((x, y, 20.0)), Vector((0, 0, -1)))
    return hit[0].z if hit[0] is not None else 0.0


def tag_frame(bvh):
    """The card rests flat on the cloth: a plane fitted to the shirt under it, raised to clear every point."""
    cx, cy, a = TAG["x"], TAG["y"], math.radians(TAG["yaw"])
    R = Matrix.Rotation(a, 3, "Z")
    pts = []
    for i in range(7):
        for j in range(11):
            lx = (i / 6 - 0.5) * TAG["w"]
            ly = (j / 10 - 0.5) * TAG["h"]
            p = R @ Vector((lx, ly, 0)) + Vector((cx, cy, 0))
            pts.append((p.x, p.y, surface_z(bvh, p.x, p.y)))
    A = np.array([[p[0], p[1], 1.0] for p in pts])
    zz = np.array([p[2] for p in pts])
    (ax, ay, c), *_ = np.linalg.lstsq(A, zz, rcond=None)
    c += max(0.0, max(zz - A @ np.array([ax, ay, c]))) + 0.015
    n = Vector((-ax, -ay, 1.0)).normalized()
    tilt = Vector((0, 0, 1)).rotation_difference(n).to_matrix()
    M = Matrix.Translation(Vector((cx, cy, ax * cx + ay * cy + c))) @ (tilt @ R).to_4x4()
    return M


def card(name, w, h, t, r, top_role, edge_role, hole=None):
    p = P(edge_role)
    p.prism(rrect(w, h, r, seg=5), 0.0, t)
    ob = piece(p, name, bevel=min(0.012, t / 3), segs=1, angle=30, smooth=30)
    if hole:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=hole[2], depth=1.0, location=(hole[0], hole[1], t / 2))
        cutter = bpy.context.active_object
        D.boolean(ob, cutter)
        D.apply_all(ob)
        bpy.data.objects.remove(cutter)
        fill_slots(ob, edge_role)
    faces_role(ob, lambda poly: poly.normal.z > 0.95, top_role)
    uv_from(ob, lambda co: ((co.x + w / 2) / w, (co.y + h / 2) / h))
    return ob


def tag_and_sticker(shirt_ob):
    dg = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(shirt_ob, dg)
    M = tag_frame(bvh)
    tg = card("tagcard", TAG["w"], TAG["h"], TAG["t"], TAG["r"], "TagPrint", "TagEdge", hole=(0.0, TAG["hole_y"], TAG["hole"]))
    # A reinforcing ring around the hole, as on a real hang tag.
    ring = P("TagEdge")
    pts_o = [(math.cos(2 * math.pi * i / 28) * 0.42, TAG["hole_y"] + math.sin(2 * math.pi * i / 28) * 0.42) for i in range(28)]
    pts_i = [(math.cos(2 * math.pi * i / 28) * TAG["hole"], TAG["hole_y"] + math.sin(2 * math.pi * i / 28) * TAG["hole"]) for i in range(28)]
    zr0, zr1 = TAG["t"], TAG["t"] + 0.01
    vo0 = [ring.bm.verts.new((x, y, zr1)) for x, y in pts_o]
    vi0 = [ring.bm.verts.new((x, y, zr1)) for x, y in pts_i]
    vo1 = [ring.bm.verts.new((x, y, zr0)) for x, y in pts_o]
    faces = [ring.bm.faces.new((vi0[i], vi0[(i + 1) % 28], vo0[(i + 1) % 28], vo0[i])) for i in range(28)]
    faces += [ring.bm.faces.new((vo0[i], vo0[(i + 1) % 28], vo1[(i + 1) % 28], vo1[i])) for i in range(28)]
    ring._done(faces, "TagEdge", fix=False)
    rg = piece(ring, "ring", smooth=30)
    for o in (tg, rg):
        o.matrix_world = M @ o.matrix_world
    # The cord: from the hole, over the front rib, into the opening to the back neck.
    hole = M @ Vector((0.0, TAG["hole_y"], TAG["t"]))
    a = NECK["a"]
    xb = min(a - 1.5, hole.x - 0.9)
    yfr = NECK["top"] - NECK["front"] * math.sqrt(max(0.0, 1 - (xb / a) ** 2))
    ybk = NECK["top"] - NECK["back"] * math.sqrt(max(0.0, 1 - ((xb - 0.4) / a) ** 2))
    ctrl = [
        (hole.x, hole.y, hole.z + 0.02),
        (hole.x - 0.15, hole.y + 1.2, None),
        (hole.x - 0.45, (hole.y + yfr) / 2 + 0.6, None),
        (xb, yfr - 0.5, None),
        (xb - 0.1, yfr + 0.1, "lift"),
        (xb - 0.25, yfr + 1.0, None),
        (xb - 0.4, ybk - 0.6, None),
        (xb - 0.4, ybk - 0.15, None),
    ]
    path = []
    for cx, cy, cz in ctrl:
        sz = surface_z(bvh, cx, cy)
        if cz is None:
            cz = sz + 0.05
        elif cz == "lift":
            cz = sz + 0.22
        path.append(Vector((cx, cy, max(cz, sz + 0.04))))
    path[0] = Vector((hole.x, hole.y, hole.z + 0.03))
    smooth = K.catmull(path, per=6)
    for i in range(1, len(smooth) - 1):
        s = smooth[i]
        smooth[i] = Vector((s.x, s.y, max(s.z, surface_z(bvh, s.x, s.y) + 0.04)))
    cord = P("Cord")
    cord.tube(smooth, 0.032, n=6, caps=(True, True))
    cd = piece(cord, "cord", smooth=70)
    tag_ob = finish("Proto_Tag", [tg, rg, cd])

    # The sticker, in place on the tag's price line (the site drops it on).
    st = card("sticker", STICKER["w"], STICKER["h"], STICKER["t"], STICKER["r"], "StickerPrint", "StickerEdge")
    L = Matrix.Translation(Vector((STICKER["x"], STICKER["y"], TAG["t"] + 0.002))) @ Matrix.Rotation(math.radians(STICKER["yaw"]), 4, "Z")
    st.matrix_world = M @ L @ st.matrix_world
    sticker_ob = finish("Proto_Sticker", [st])
    return tag_ob, sticker_ob


# ---------- build ----------


def build():
    parts = [base(), board(), rule(), frame(), tab()]
    parts += [strip(L) for L in LENGTHS]
    parts += [cursor(), standoff(), crimp()]
    sh = shirt()
    parts.append(sh)
    tag_ob, sticker_ob = tag_and_sticker(sh)
    parts += [tag_ob, sticker_ob]
    for o in parts:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return parts


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
    )
    print("EXPORTED", path, os.path.getsize(path), "bytes")


# ---------- the assembled model, for the sheet ----------


def wire_preview(f, a, b, y_of, n=120):
    path = [B(X0 + a + (b - a) * i / n, y_of(f(a + (b - a) * i / n)), WIRE["z"]) for i in range(n + 1)]
    return path


def assemble(by, price=20.0):
    made = []

    def put(name, loc=(0, 0, 0)):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.hide_render = False
        made.append(o)
        return o

    for name in ("Proto_Base", "Proto_Board", "Proto_Rule", "Proto_Frame"):
        put(name)
    k = 0
    for price_, count in ANSWERS:
        for _ in range(count):
            loc = B(X0, BASE["h"] + k * SLAT["t"], SLAT["z"])
            put("Proto_Tab", loc)
            if price_ > 0:
                put(f"Proto_Strip{price_}", loc)
            k += 1
    put("Proto_Cursor", (X0 + price, 0, 0))
    sx, sz = SHIRT_AT["x"], SHIRT_AT["z"]
    for name in ("Proto_Shirt", "Proto_Tag", "Proto_Sticker"):
        # A turn about three.js +Y is the same turn about Blender +Z.
        put(name, B(sx, 0, sz)).rotation_euler = (0, 0, SHIRT_AT["yaw"])
    # Preview wires (the site draws its own from the same functions).
    dem = wire_preview(lambda x: poly(DEMAND, x), 0, 40, lambda v: BASE["h"] + v * CM_PER_SHIRT)
    dem = [B(X0, BASE["h"] + RULE["t"] + 0.05, WIRE["z"])] + dem
    rev = wire_preview(lambda x: poly(REVENUE, x), 0, 40, lambda v: YM + v * CM_PER_DOLLAR)
    pro = wire_preview(lambda x: poly(PROFIT, x), 6.95, 40, lambda v: YM + v * CM_PER_DOLLAR)
    for path, role, nm in ((dem, "Anodised", "dem"), (rev, "Steel", "rev"), (pro, "Hairline", "pro")):
        p = P(role)
        p.tube(path, WIRE["r"], n=8)
        made.append(piece(p, nm, smooth=60))
    for x, f in ((17.65, REVENUE), (20.39, PROFIT)):
        o = by["Proto_Crimp"].copy()
        bpy.context.collection.objects.link(o)
        o.location = B(X0 + x, YM + poly(f, x) * CM_PER_DOLLAR, WIRE["z"])
        o.hide_render = False
        made.append(o)
    for x in (4, 12, 28, 36):
        o = by["Proto_Standoff"].copy()
        bpy.context.collection.objects.link(o)
        o.location = B(X0 + x, YM + poly(REVENUE, x) * CM_PER_DOLLAR, BOARD["z1"])
        o.hide_render = False
        made.append(o)
    # The yellow revenue sheet at the price.
    sheet = P("CrimpYellow")
    top = BASE["h"] + poly(DEMAND, price) * CM_PER_SHIRT
    sheet.quad([B(X0, BASE["h"], -3.85), B(X0 + price, BASE["h"], -3.85), B(X0 + price, top, -3.85), B(X0, top, -3.85)])
    made.append(piece(sheet, "sheet", smooth=10))
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    built = build()
    for ob in built:
        lo, hi = K.bounds([ob])
        dims = hi - lo
        print(f"PART {ob.name:16s} {K.tris(ob):6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  z {lo.z:7.3f}..{hi.z:7.3f}  "
              f"mats {[m.name for m in ob.data.materials]}  uv {bool(ob.data.uv_layers)}")
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "tshirt-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "tshirt-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "tshirt-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Board": (8, 12), "Proto_Frame": (12, 14), "Proto_Cursor": (30, 14), "Proto_Rule": (10, 50)}
    for i, o in enumerate(built):
        if o.name.startswith("Proto_Strip") and o.name not in ("Proto_Strip10", "Proto_Strip40"):
            continue
        o.hide_render = False
        az, el = views.get(o.name, (38, 30))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380), label=f"{o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    # A close look at the shirt, tag and sticker.
    trio = [by["Proto_Shirt"], by["Proto_Tag"], by["Proto_Sticker"]]
    for o in trio:
        o.hide_render = False
    paths.append(studio.shoot(trio, os.path.join(tiles, "30-shirt.png"), size=(480, 380), label="shirt, tag, sticker", az=20, el=48))
    for o in trio:
        o.hide_render = True
    K.compose(paths, os.path.join(cache, "tshirt-sheet.png"), cols=4)
    for o in trio:
        o.hide_render = False
    studio.shoot(trio, os.path.join(cache, "tshirt-shirt.png"), size=(1300, 1000), label="shirt", az=16, el=40)
    for o in trio:
        o.hide_render = True
    made = assemble(by)
    studio.shoot(made, os.path.join(cache, "tshirt-assembled.png"), size=(1400, 1100), label="assembled: the last step", az=14, el=22)
    studio.shoot(made, os.path.join(cache, "tshirt-front.png"), size=(1200, 1100), label="front", az=0, el=6)


if __name__ == "__main__":
    main()

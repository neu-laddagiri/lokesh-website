"""
ACCT 2301 (taken as AF 3116) as an equal-arm balance: the kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up
in the glTF, so the site's front, +Z, is -Y here).

Every part is one object named Proto_<Name> at the world origin, modifiers applied, materials named by role so the
site swaps in its own. Origins, as the site places them (src/components/v5/scenes/af3116/layout.ts mirrors every
number below):

  Base      a birch-ply plinth, 76 x 44 x 2.4 cm, 12 plies on the edge; its top prints (UVs 0..1 over the top, u
            along X, v from the front edge to the back): origin at the centre of its bottom
  Column    the stand: a graphite foot, a steel column, a graphite head with the steel axle the beam turns on, and
            the dial (a fan plate whose face prints, UVs over its bounding box) on a stem above: origin at the foot's
            bottom centre, which stands 1.6 cm behind the beam's plane
  Beam      a graphite beam 54 cm long, tapered from the middle, steel end blocks with hooks, a steel hub over the
            axle, and the needle rising from its middle with a yellow tip: origin at the pivot
  Pan       a hanging pan: a ring, three rods and a shallow steel dish 20 cm across: origin at the hang point
  Coin      a steel coin 2.4 cm across, 2.2 mm thick; its faces print (UVs over the disc): origin at its bottom
  Tray      a birch tray for the variable costs' coins: origin at its bottom centre
  Dish      the small steel dish a sale's coins land in: origin at its bottom centre
  Rail      the units rail, a steel strip 62 cm long: origin at its bottom centre
  Carriage  the yellow slider on the rail, with a steel index pointing forward: origin at its bottom centre
  Flag      a steel pin with a yellow pennant, for the break-even mark: origin at its foot
  Card      the syllabus card (its face prints) leaning back in a birch holder: origin at the holder's bottom centre

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_af3116.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/af3116-kit.glb, public/v5/models/af3116-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/af3116-sheet.png (every part, then the balance assembled).
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "BasePrint": dict(color="#e3cc9f", roughness=0.72),
    "Ply": dict(color="#e0c899", roughness=0.78),
    "PlyDark": dict(color="#c4a272", roughness=0.8),
    "Graphite": dict(color="#3b3e44", roughness=0.44, metallic=0.2),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "PanSteel": dict(color="#d2d5d8", roughness=0.22, metallic=1.0),
    "DialPrint": dict(color="#f2eee4", roughness=0.55),
    "Accent": dict(color="#ffd21f", roughness=0.34, coat=0.6, coat_roughness=0.2),
    "CoinFace": dict(color="#c9ccd0", roughness=0.33, metallic=1.0),
    "CoinEdge": dict(color="#bfc2c6", roughness=0.37, metallic=1.0),
    "Birch": dict(color="#e2cc9c", roughness=0.66),
    "CardPrint": dict(color="#f4f1e8", roughness=0.8),
    "Card": dict(color="#ece7da", roughness=0.83),
}

# Mirrored in layout.ts.
BASE = dict(w=76.0, d=44.0, t=2.4, r=1.5, plies=12)
COLUMN = dict(foot_r=4.2, foot_h=1.0, r=0.85, axle_y=35.6, axle_z=1.6, head_w=3.2, head_d=2.0, head_lo=1.8, head_hi=1.4,
              axle_r=0.32, stem_r=0.28)
BEAM = dict(arm=26.0, half=25.4, h0=1.35, h1=0.45, t=0.84, end_w=1.6, end_h=1.3, end_t=1.2, hang=1.7, hub_r=0.85,
            needle_base=1.2, needle=16.4, tip=2.6)
DIAL = dict(r0=8.5, r1=17.5, half=17.0, t=0.3, front=0.2)
PAN = dict(drop=22.0, r=10.0, rod_r=0.1, rod_at=9.3, ring_R=0.42, floor=21.78)
COIN = dict(r=1.2, t=0.22)
TRAY = dict(w=15.0, d=10.4, h=1.8, wall=0.55, floor=0.45, r=0.8)
DISH = dict(r=2.8, h=0.7, floor=0.25)
RAIL = dict(l=62.0, w=1.2, t=0.25)
CARRIAGE = dict(x=2.0, z=2.0, y=1.2, point=1.7)
FLAG = dict(h=7.0, r=0.12, w=2.6, fh=1.7)
CARD = dict(w=14.0, h=9.6, t=0.06, tilt=16.0, holder_w=14.8, holder_d=2.2, holder_h=1.2, sink=0.6)


# ---------- helpers ----------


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


def planar_uv(ob, x0, x1, y0, y1, axes=("x", "y")):
    """UVs for every corner: u from x0 to x1 along the first axis, v from y0 to y1 along the second, clamped."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            a = getattr(co, axes[0])
            b = getattr(co, axes[1])
            uv.data[li].uv = (min(1.0, max(0.0, (a - x0) / (x1 - x0))), min(1.0, max(0.0, (b - y0) / (y1 - y0))))


def rrect_ring(w, d, r, seg, z, inset=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


def revolve(p, prof, n, role=None):
    """A closed solid of revolution about Z from an (r, z) profile that starts and ends on the axis."""
    bm = p.bm
    rows = []
    for r, z in prof:
        if r < 1e-6:
            rows.append([bm.verts.new((0, 0, z))])
        else:
            rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    faces = []
    for A, B in zip(rows[:-1], rows[1:]):
        if len(A) == 1 and len(B) == 1:
            continue
        if len(A) == 1:
            faces += [bm.faces.new((A[0], B[(i + 1) % n], B[i])) for i in range(n)]
        elif len(B) == 1:
            faces += [bm.faces.new((A[i], A[(i + 1) % n], B[0])) for i in range(n)]
        else:
            faces += [bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])) for i in range(n)]
    return p._done(faces, role)


def round_profile(points, r, steps=3):
    """Rounds the inner corners of an (r, z) polyline by cutting each with a short arc (a fillet of radius r)."""
    out = [points[0]]
    for a, b, c in zip(points[:-2], points[1:-1], points[2:]):
        A, B, C = Vector(a), Vector(b), Vector(c)
        u, v = (A - B), (C - B)
        if u.length < 1e-6 or v.length < 1e-6:
            out.append(b)
            continue
        k = min(r, u.length / 2, v.length / 2)
        p0 = B + u.normalized() * k
        p1 = B + v.normalized() * k
        for i in range(steps + 1):
            t = i / steps
            # Quadratic Bezier through the corner: close enough to an arc at these sizes.
            q = p0 * (1 - t) ** 2 + B * 2 * t * (1 - t) + p1 * t * t
            out.append((q.x, q.y))
    out.append(points[-1])
    return out


# ---------- parts ----------


def base():
    """Birch ply: 12 plies, alternating light and dark on the edge, the top and bottom edges softly rounded."""
    w, d, t, r, n = BASE["w"], BASE["d"], BASE["t"], BASE["r"], BASE["plies"]
    edge = 0.14
    seg = 6
    ply = t / n
    rings = []
    steps = 3
    for k in range(steps + 1):
        a = math.pi / 2 * k / steps
        rings.append((edge - edge * math.cos(a), edge - edge * math.sin(a)))
    for i in range(1, n):
        z = i * ply
        if edge < z < t - edge:
            rings.append((z, 0.0))
    for k in range(steps + 1):
        a = math.pi / 2 * k / steps
        rings.append((t - edge + edge * math.sin(a), edge - edge * math.cos(a)))
    p = P("Ply")
    p.loft([rrect_ring(w, d, r, seg, z, inset) for z, inset in rings], caps=(True, True))
    ob = piece(p, "base", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    faces_role(ob, lambda poly: poly.normal.z > 0.999 and poly.center.z > t - 1e-3, "BasePrint")
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return finish("Proto_Base", [ob])


def column():
    """Foot, column, head, axle and stem, and the dial plate on top. Built in Blender axes: the beam's plane is at
    y = -axle_z (three z = +axle_z), the axle at z = axle_y."""
    C = COLUMN
    ay, az = C["axle_y"], C["axle_z"]
    objs = []
    # Foot: a graphite disc with a rounded top edge.
    R, H = C["foot_r"], C["foot_h"]
    prof = [(0, 0), (R, 0), (R, H - 0.3)]
    for k in range(1, 5):
        a = math.pi / 2 * k / 4
        prof.append((R - 0.3 + 0.3 * math.cos(a), H - 0.3 + 0.3 * math.sin(a)))
    prof.append((0, H))
    p = P("Graphite")
    revolve(p, prof, 64)
    objs.append(piece(p, "foot", smooth=40))
    # A steel collar where the column meets the foot.
    p = P("Steel")
    revolve(p, [(0, H - 0.01), (1.25, H - 0.01), (1.25, H + 0.25), (1.05, H + 0.42), (0, H + 0.42)], 48)
    objs.append(piece(p, "collar", smooth=40))
    # Column.
    top = ay - C["head_lo"]
    p = P("Steel")
    p.cyl((0, 0, H), C["r"], top - H + 0.05, n=40)
    objs.append(piece(p, "shaft", smooth=40))
    # Head: a graphite block behind the beam, the axle's bearing.
    hw, hd = C["head_w"], C["head_d"]
    p = P("Graphite")
    p.box(-hw / 2, hw / 2, -hd / 2, hd / 2, top, ay + C["head_hi"])
    objs.append(piece(p, "head", bevel=0.14, segs=3, angle=30, smooth=30))
    # Axle: forward (-y here) out of the head's front, through the beam, ending inside the beam's hub.
    p = P("Steel")
    p.cyl((0, -hd / 2 + 0.05, ay), C["axle_r"], az - hd / 2 + 0.55, n=24, axis=(0, -1, 0))
    objs.append(piece(p, "axle", smooth=40))
    # Stem: up from the head to the dial plate, behind it.
    stem_y = -(az - DIAL["front"] - DIAL["t"] - C["stem_r"] + 0.02)
    p = P("Steel")
    p.cyl((0, stem_y, ay + C["head_hi"] - 0.05), C["stem_r"], DIAL["r0"] - C["head_hi"] + 0.6, n=20)
    objs.append(piece(p, "stem", smooth=40))
    # Dial: an annular sector about the axle, its face toward the viewer, a hair behind the needle's plane.
    r0, r1, half = DIAL["r0"], DIAL["r1"], math.radians(DIAL["half"])
    pts = []
    n = 34
    for i in range(n + 1):
        a = -half + 2 * half * i / n
        pts.append((r1 * math.sin(a), ay + r1 * math.cos(a)))
    for i in range(n + 1):
        a = half - 2 * half * i / n
        pts.append((r0 * math.sin(a), ay + r0 * math.cos(a)))
    front = -(az - DIAL["front"])
    back = front + DIAL["t"]
    p = P("Graphite")
    # prism along Y: profile points are (x, z); extruded from y = front to y = back.
    p.prism(pts, front, back, axis="Y")
    dial = piece(p, "dial", bevel=0.09, segs=2, angle=25, smooth=25)
    faces_role(dial, lambda poly: poly.normal.y < -0.995 and poly.center.y < front + 0.01, "DialPrint")
    x1 = r1 * math.sin(half)
    planar_uv(dial, -x1, x1, ay + r0 * math.cos(half), ay + r1, axes=("x", "z"))
    objs.append(dial)
    return finish("Proto_Column", objs)


def beam():
    """Origin at the pivot. The beam runs along X; its thickness along Y; the needle rises along Z."""
    B = BEAM
    objs = []
    hf, h0, h1, t = B["half"], B["h0"], B["h1"], B["t"]
    prof = [(-hf, -h1), (0, -h0), (hf, -h1), (hf, h1), (0, h0), (-hf, h1)]
    p = P("Graphite")
    p.prism(prof, -t / 2, t / 2, axis="Y")
    objs.append(piece(p, "body", bevel=0.1, segs=2, angle=25, smooth=25))
    for sx in (-1, 1):
        x = sx * B["arm"]
        p = P("Steel")
        p.box(x - B["end_w"] / 2, x + B["end_w"] / 2, -B["end_t"] / 2, B["end_t"] / 2, -B["end_h"] / 2, B["end_h"] / 2)
        objs.append(piece(p, f"end{sx}", bevel=0.1, segs=2, angle=30, smooth=30))
        # The hook: a short rod down to a ball the pan's ring hangs on.
        p = P("Steel")
        p.cyl((x, 0, -B["end_h"] / 2 + 0.05), 0.12, B["hang"] - B["end_h"] / 2 - 0.25, n=16, axis=(0, 0, -1))
        p.uvsphere((x, 0, -B["hang"] + 0.17), (0.2, 0.2, 0.2), seg=16, rings=8)
        objs.append(piece(p, f"hook{sx}", smooth=50))
    # Hub over the axle, on the front face.
    p = P("Steel")
    revolve(p, [(0, 0), (B["hub_r"], 0), (B["hub_r"], 0.14), (B["hub_r"] - 0.1, 0.22), (0.42, 0.22), (0.38, 0.27), (0, 0.27)], 40)
    hub = piece(p, "hub", smooth=40)
    hub.data.transform(Matrix.Translation((0, -t / 2 + 0.02, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    objs.append(hub)
    # Needle: a tapered steel blade up from the middle; its top `tip` cm yellow.
    nb, nt, tip = B["needle_base"], B["needle"], B["tip"]

    def blade(z0, z1, w0, w1, role):
        q = P(role)
        rings = []
        for z, w in ((z0, w0), (z1, w1)):
            rings.append([Vector((-w / 2, -0.04, z)), Vector((w / 2, -0.04, z)), Vector((w / 2, 0.04, z)), Vector((-w / 2, 0.04, z))])
        q.loft(rings, caps=(True, True))
        return piece(q, f"blade-{role}", smooth=20)

    wa, wb = 0.26, 0.07
    split = nt - tip
    w_split = wa + (wb - wa) * (split - nb) / (nt - nb)
    objs.append(blade(nb, split, wa, w_split, "Steel"))
    objs.append(blade(split, nt, w_split, wb, "Accent"))
    return finish("Proto_Beam", objs)


def pan():
    """Origin at the hang point. A ring, three rods to the rim (two at the front corners, one behind, so the loads'
    faces show), and a shallow dish whose floor is PAN['floor'] below the hang point."""
    A = PAN
    objs = []
    # Ring: in the XZ plane, its top at the hang point.
    p = P("Steel")
    R, r = A["ring_R"], 0.09
    rings = []
    for i in range(24):
        a = 2 * math.pi * i / 24
        c = Vector((R * math.sin(a), 0, -R + R * math.cos(a)))
        rings.append([c + Vector((r * math.cos(2 * math.pi * k / 8) * math.sin(a), r * math.sin(2 * math.pi * k / 8), r * math.cos(2 * math.pi * k / 8) * math.cos(a))) for k in range(8)])
    bm = p.bm
    rows = [[bm.verts.new(v) for v in ring] for ring in rings]
    rows.append(rows[0])
    faces = []
    for X, Y in zip(rows[:-1], rows[1:]):
        for k in range(8):
            faces.append(bm.faces.new((X[k], X[(k + 1) % 8], Y[(k + 1) % 8], Y[k])))
    p._done(faces, "Steel")
    objs.append(piece(p, "ring", smooth=60))
    # Collar where the rods meet.
    top = Vector((0, 0, -2 * R - 0.2))
    p = P("Steel")
    p.uvsphere(top, (0.24, 0.24, 0.24), seg=20, rings=10)
    objs.append(piece(p, "collar", smooth=60))
    # Dish: a thin shell, its floor flat to r 8, flaring to a rolled lip at r 10.
    drop = A["drop"]
    prof = [(0, -drop), (8.1, -drop), (9.3, -drop + 0.5), (9.95, -drop + 1.0), (10.1, -drop + 1.15), (10.05, -drop + 1.3),
            (9.85, -drop + 1.25), (9.15, -drop + 0.75), (8.0, -drop + 0.22), (0, -drop + 0.22)]
    p = P("PanSteel")
    revolve(p, prof, 72)
    objs.append(piece(p, "dish", smooth=50))
    # Rods: front left, front right (three z > 0 is y < 0 here) and back.
    foot_z = -drop + 0.8
    for phi in (30, 150, 270):
        a = math.radians(phi)
        end = Vector((A["rod_at"] * math.cos(a), -A["rod_at"] * math.sin(a), foot_z))
        p = P("Steel")
        p.bar(top, end, A["rod_r"] * 2, n=10)
        p.uvsphere(end, (0.17, 0.17, 0.17), seg=12, rings=6)
        objs.append(piece(p, f"rod{phi}", smooth=50))
    return finish("Proto_Pan", objs)


def coin():
    r, t = COIN["r"], COIN["t"]
    p = P("CoinEdge")
    revolve(p, [(0, 0), (r - 0.08, 0), (r, 0.035), (r, t - 0.035), (r - 0.08, t), (0, t)], 40)
    ob = piece(p, "coin", smooth=50)
    faces_role(ob, lambda poly: abs(poly.normal.z) > 0.999, "CoinFace")
    planar_uv(ob, -r, r, -r, r)
    return finish("Proto_Coin", [ob])


def tray():
    T = TRAY
    w, d, h, wall, fl, r = T["w"], T["d"], T["h"], T["wall"], T["floor"], T["r"]
    p = P("Birch")
    rings = [rrect_ring(w, d, r, 6, 0.0), rrect_ring(w, d, r, 6, h), rrect_ring(w, d, r, 6, h, wall), rrect_ring(w, d, r, 6, fl, wall)]
    p.loft(rings, caps=(True, True))
    return finish("Proto_Tray", [piece(p, "tray", bevel=0.07, segs=2, angle=30, smooth=30)])


def dish():
    S = DISH
    prof = [(0, 0), (2.35, 0), (2.7, 0.42), (S["r"], 0.6), (2.75, S["h"]), (2.6, 0.62), (2.2, S["floor"] + 0.02), (0, S["floor"])]
    p = P("Steel")
    revolve(p, round_profile(prof, 0.08, 2), 56)
    return finish("Proto_Dish", [piece(p, "dish", smooth=50)])


def rail():
    p = P("Steel")
    p.prism(rrect(RAIL["l"], RAIL["w"], RAIL["w"] / 2 - 0.01, seg=6), 0, RAIL["t"])
    return finish("Proto_Rail", [piece(p, "rail", bevel=0.04, segs=2, angle=30, smooth=30)])


def carriage():
    C = CARRIAGE
    body = P("Accent")
    body.prism(rrect(C["x"], C["z"], 0.35, seg=4), 0, C["y"])
    b = piece(body, "carriage", bevel=0.1, segs=3, angle=30, smooth=30)
    # The index: a thin steel wedge forward (three +z is -y here), its point at `point` from the centre.
    idx = P("Steel")
    idx.prism([(-0.38, -C["z"] / 2 + 0.2), (0.38, -C["z"] / 2 + 0.2), (0, -C["point"])], 0.0, 0.1)
    i = piece(idx, "index", bevel=0.02, segs=1, angle=30, smooth=30)
    return finish("Proto_Carriage", [b, i])


def flag():
    F = FLAG
    p = P("Steel")
    p.cyl((0, 0, 0), F["r"], F["h"], n=16)
    p.uvsphere((0, 0, F["h"] + 0.12), (0.22, 0.22, 0.22), seg=16, rings=8)
    pin = piece(p, "pin", smooth=50)
    q = P("Accent")
    top = F["h"] - 0.3
    q.prism([(F["r"], top), (F["r"] + F["w"], top - F["fh"] / 2), (F["r"], top - F["fh"])], -0.03, 0.03, axis="Y")
    pennant = piece(q, "pennant", bevel=0.012, segs=1, angle=30, smooth=30)
    return finish("Proto_Flag", [pin, pennant])


def card():
    C = CARD
    hw, hd, hh = C["holder_w"], C["holder_d"], C["holder_h"]
    p = P("Birch")
    p.prism(rrect(hw, hd, 0.35, seg=4), 0, hh)
    holder = piece(p, "holder", bevel=0.08, segs=2, angle=30, smooth=30)
    # The card, built upright (face toward -y), then leant back about its foot in the holder's slot.
    w, h, t = C["w"], C["h"], C["t"]
    z0 = hh - C["sink"]
    q = P("Card")
    q.box(-w / 2, w / 2, -t / 2, t / 2, z0, z0 + h)
    c = piece(q, "card", smooth=20)
    faces_role(c, lambda poly: poly.normal.y < -0.99, "CardPrint")
    planar_uv(c, -w / 2, w / 2, z0, z0 + h, axes=("x", "z"))
    c.data.transform(Matrix.Translation((0, 0, z0)) @ Matrix.Rotation(math.radians(-C["tilt"]), 4, "X") @ Matrix.Translation((0, 0, -z0)))
    return finish("Proto_Card", [holder, c])


PARTS = [base, column, beam, pan, coin, tray, dish, rail, carriage, flag, card]


# ---------- export ----------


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


# ---------- the assembled balance, for the sheet (positions from layout.ts; Blender y = -three z) ----------

BZ = -8.0
TOP = BASE["t"]
PIVOT = (0.0, TOP + COLUMN["axle_y"], BZ)


def assemble(by, tilt=6.0):
    made = []

    def put(name, x, y, z, rx=0.0, ry=0.0, rz=0.0):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = (x, -z, y)
        o.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Base", 0, 0, 0)
    put("Proto_Column", 0, TOP, BZ - COLUMN["axle_z"])
    # Blender's Y rotation: positive turns +x toward -z (down); the left pan down is a negative turn here.
    put("Proto_Beam", PIVOT[0], PIVOT[1], PIVOT[2], ry=-tilt)
    a = math.radians(tilt)
    for sx in (-1, 1):
        hx = sx * BEAM["arm"] * math.cos(a) + BEAM["hang"] * math.sin(a)
        hy = sx * BEAM["arm"] * math.sin(a) - BEAM["hang"] * math.cos(a)
        put("Proto_Pan", PIVOT[0] + hx, PIVOT[1] + hy, PIVOT[2])
    put("Proto_Tray", -20, TOP, 8)
    put("Proto_Dish", 0, TOP, 8)
    put("Proto_Card", 20, TOP, 8)
    put("Proto_Rail", 0, TOP, 18.5)
    put("Proto_Carriage", -30 + 0.6 * 80, TOP + RAIL["t"], 18.5)
    put("Proto_Flag", -30 + 0.6 * 60, TOP, 16.8)
    for i in range(6):
        for k in range(8):
            put("Proto_Coin", -20 + (i % 3 - 1) * 2.6, TOP + TRAY["floor"] + k * COIN["t"], 8 + (i // 3 - 0.5) * 2.6)
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    built = []
    for fn in PARTS:
        ob = fn()
        lo, hi = K.bounds([ob])
        dims = hi - lo
        print(f"PART {ob.name:16s} {K.tris(ob):6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  z {lo.z:7.3f}..{hi.z:7.3f}  "
              f"mats {[m.name for m in ob.data.materials]}  uv {bool(ob.data.uv_layers)}")
        built.append(ob)
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "af3116-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "af3116-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "af3116-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Column": (20, 12), "Proto_Beam": (12, 18), "Proto_Pan": (25, 20), "Proto_Coin": (30, 40),
             "Proto_Card": (15, 18), "Proto_Flag": (30, 15), "Proto_Carriage": (35, 30)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled", az=12, el=24))
    K.compose(paths, os.path.join(cache, "af3116-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "af3116-assembled.png"), size=(1400, 1000), label="af3116 kit, assembled", az=14, el=22)


if __name__ == "__main__":
    main()

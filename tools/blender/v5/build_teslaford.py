"""
The Tesla vs Ford (ACCT 1201) desk kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Every part is one object named Proto_<Name>. Front is -Y here (three.js +Z). Materials are named by role so the site
swaps in its own; the printed faces carry 0..1 UVs (v runs up here; the glTF exporter flips it to run down the image).

  Plinth   the balance's birch-ply base, 34 x 12 x 2.4 cm, its plies banded on the edges; origin at its foot
  Pillar   the steel column on the plinth: flange, column, collar, the bearing head with its two cheeks, and the
           index plate above the pivot (an arc from 4.6 to 7.6 cm round the pivot, +-20 degrees; printable front)
  Beam     the steel beam, 40 cm end to end, taller at the middle, with the pivot boss and axle, the end hooks and
           the yellow pointer; origin at the pivot (24 cm above the foot), so the site turns it about Z
  Pan      a hanging pan: the ring on the hook, three cords and a 12.8 cm steel dish; origin at the hook
  Weight   a graphite weight, 4.2 cm across and 1 cm tall; the site stretches it in Y to its ratio's height
  Post     a line post: a cast foot, a 52.8 cm steel rod, the wire's eyelet (toward +X) and a ball top
  Clip     a 32 mm binder clip with its handles up; origin where the wire passes through the handles
  Sheet    a letter sheet (21.6 x 27.9 cm) hanging from its top edge, a little bowed; printable front
  Report   the final report: 11 letter sheets in a stack, stapled, its cover printable

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_teslaford.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/teslaford-kit.glb, public/v5/models/teslaford-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/teslaford-sheet.png (every part, then the model assembled) and .cache/v5/teslaford-assembled.png.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Ply": dict(color="#e3cc9f", roughness=0.78),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "PanSteel": dict(color="#d5d8db", roughness=0.2, metallic=1.0),
    "Graphite": dict(color="#3d4148", roughness=0.42, metallic=0.35),
    "Weight": dict(color="#2e3136", roughness=0.33, metallic=0.7),
    "Accent": dict(color="#ffd21f", roughness=0.35, coat=0.6),
    "Cord": dict(color="#2a2723", roughness=0.9),
    "DialPrint": dict(color="#f2efe6", roughness=0.55),
    "ClipBlack": dict(color="#1c1d20", roughness=0.25, coat=0.8, metallic=0.3),
    "Paper": dict(color="#f3f0e8", roughness=0.86),
    "SheetPrint": dict(color="#f4f1ea", roughness=0.84),
    "ReportPrint": dict(color="#f2efe7", roughness=0.85),
}

PLINTH = dict(w=34.0, d=12.0, t=2.4, r=1.0, plies=12)
PIVOT_Z = 24.0
BEAM = dict(half=20.0, end_h=0.8, mid_h=1.7, t=0.5, hook_x=19.8)
# Where a pan's ring rests on its J hook, from the pivot (x outward, z down): the pans hang from here.
HOOK = (20.1, -1.45)
POINTER = dict(z0=1.0, z1=7.2, w0=0.32, w1=0.06, t=0.07)
DIAL = dict(r0=4.6, r1=7.6, a=20.0, y0=0.45, y1=0.6)
PAN = dict(r=6.4, rim_z=-12.6, bottom_z=-13.95, shell=0.1, cord_r=6.28, cord_top=-0.8)
WEIGHT = dict(r=2.1, ch=0.06)
POST = dict(foot_r=4.0, foot_h=1.2, rod_r=0.45, h=52.8, wire_z=52.3, eye_x=0.95)
CLIP = dict(w=3.2, lip_z=-4.0, arc_z=-2.84, half=0.64)
SHEET = dict(w=21.6, h=27.9, t=0.012, bulge=0.3)
REPORT = dict(n=11, t=0.01)


# ---------- helpers ----------


def fill_slots(ob, role):
    me = ob.data
    for i, m in enumerate(me.materials):
        if m is None:
            me.materials[i] = K.MATS[role]


def faces_role(ob, pred, role):
    me = ob.data
    names = [m.name for m in me.materials]
    if role not in names:
        me.materials.append(K.MATS[role])
        names.append(role)
    i = names.index(role)
    for p in me.polygons:
        if pred(p):
            p.material_index = i


def uv_planar(ob, axis_u, u0, u1, axis_v, v0, v1):
    """UVs for every corner: u across world axis_u from u0 to u1, v across axis_v from v0 to v1 (clamped)."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    iu, iv = "xyz".index(axis_u), "xyz".index(axis_v)
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = min(1.0, max(0.0, (co[iu] - u0) / (u1 - u0)))
            v = min(1.0, max(0.0, (co[iv] - v0) / (v1 - v0)))
            uv.data[li].uv = (u, v)


def lathe(p, profile, n=48, role=None, caps=(True, True)):
    """A surface of revolution about Z through (r, z) profile points, in order."""
    rings = [[(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)] for r, z in profile]
    return p.loft(rings, caps=caps, role=role)


def ring(p, centre, normal, R, r, n=28, m=8, role=None):
    """A torus: radius R about `normal` through centre, tube radius r."""
    c = Vector(centre)
    a, b = K.frame(normal)
    path = [c + a * (R * math.cos(2 * math.pi * i / n)) + b * (R * math.sin(2 * math.pi * i / n)) for i in range(n)]
    rings = []
    for i, q in enumerate(path):
        out = (q - c).normalized()
        nrm = Vector(normal).normalized()
        rings.append([q + out * (r * math.cos(2 * math.pi * k / m)) + nrm * (r * math.sin(2 * math.pi * k / m)) for k in range(m)])
    rings.append(rings[0])
    # loft joins consecutive rings; the last ring repeats the first, so the torus closes.
    bm = p.bm
    rows = [[bm.verts.new(v) for v in rg] for rg in rings[:-1]]
    rows.append(rows[0])
    faces = []
    for A, B in zip(rows[:-1], rows[1:]):
        for k in range(m):
            j = (k + 1) % m
            faces.append(bm.faces.new((A[k], A[j], B[j], B[k])))
    return p._done(faces, role)


def rrect_ring(w, d, r, seg, z, inset=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


# ---------- the balance ----------


def plinth():
    """Birch ply: 12 plies, alternating light and dark on the edge, the top and bottom edges softly rounded."""
    w, d, t, r, n = PLINTH["w"], PLINTH["d"], PLINTH["t"], PLINTH["r"], PLINTH["plies"]
    edge, seg, steps = 0.14, 6, 3
    ply = t / n
    p = P("Ply")
    rings = []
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
    p.loft([rrect_ring(w, d, r, seg, z, inset) for z, inset in rings], caps=(True, True))
    ob = piece(p, "plinth", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    return finish("Proto_Plinth", [ob])


def pillar():
    z0 = PLINTH["t"]
    parts = []
    # Flange and column, turned.
    p = P("Steel")
    lathe(p, [(0.01, z0), (2.3, z0), (2.3, z0 + 0.3), (2.1, z0 + 0.48), (1.0, z0 + 0.62), (0.8, z0 + 0.8), (0.8, 21.3), (1.1, 21.3), (1.1, 22.0), (0.01, 22.0)], n=48)
    parts.append(piece(p, "column", smooth=50))
    # The bearing head and its two cheeks, which hold the axle front and back of the beam.
    h = P("Steel")
    h.box(-1.25, 1.25, -0.95, 0.95, 22.0, 23.3)
    for y0, y1 in ((-0.74, -0.42), (0.42, 0.74)):
        pts = [(-0.85, 23.3), (0.85, 23.3), (0.85, 24.4)] + [(0.85 * math.cos(math.radians(a)), 24.4 + 0.85 * math.sin(math.radians(a))) for a in range(15, 180, 15)] + [(-0.85, 24.4)]
        h.prism(pts, y0, y1, axis="Y")
    parts.append(piece(h, "head", bevel=0.05, segs=2, angle=30, smooth=30))
    # The index plate's post, up behind the pointer from the back cheek.
    post = P("Steel")
    y0, y1 = DIAL["y0"], DIAL["y1"]
    post.box(-0.26, 0.26, y0, y1 + 0.05, 24.6, PIVOT_Z + DIAL["r0"] * math.cos(math.radians(DIAL["a"])) + 0.4)
    parts.append(piece(post, "dialpost", bevel=0.03, segs=1, angle=30, smooth=30))
    # The index plate: an arc round the pivot, its front printed.
    a = math.radians(DIAL["a"])
    n = 24
    outer = [(DIAL["r1"] * math.sin(-a + 2 * a * i / n), PIVOT_Z + DIAL["r1"] * math.cos(-a + 2 * a * i / n)) for i in range(n + 1)]
    inner = [(DIAL["r0"] * math.sin(a - 2 * a * i / n), PIVOT_Z + DIAL["r0"] * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]
    plate = P("Steel")
    plate.prism(outer + inner, y0, y1, axis="Y")
    pl = piece(plate, "plate", bevel=0.025, segs=1, angle=30, smooth=30)
    faces_role(pl, lambda poly: poly.normal.y < -0.9, "DialPrint")
    xs = DIAL["r1"] * math.sin(a)
    zlo = PIVOT_Z + DIAL["r0"] * math.cos(a)
    uv_planar(pl, "x", -xs, xs, "z", zlo, PIVOT_Z + DIAL["r1"])
    parts.append(pl)
    ob = finish("Proto_Pillar", parts)
    print("DIAL UV box x", -xs, xs, "z", zlo, PIVOT_Z + DIAL["r1"])
    return ob


def beam():
    """Origin at the pivot. The bar tapers from 1.7 cm at the middle to 0.8 at the ends."""
    L, he, hm, t = BEAM["half"], BEAM["end_h"] / 2, BEAM["mid_h"] / 2, BEAM["t"] / 2
    parts = []
    bar = P("Steel")
    pts = [(-L, -he), (0, -hm), (L, -he), (L, he), (0, hm), (-L, he)]
    bar.prism(pts, -t, t, axis="Y")
    parts.append(piece(bar, "bar", bevel=0.06, segs=2, angle=20, smooth=25))
    boss = P("Steel")
    boss.cyl((0, -0.33, 0), 1.2, 0.66, n=40, axis=(0, 1, 0))
    boss.cyl((0, -0.74, 0), 0.22, 1.48, n=20, axis=(0, 1, 0))
    parts.append(piece(boss, "boss", bevel=0.04, segs=2, angle=30, smooth=30))
    ends = P("Steel")
    for s in (-1, 1):
        x = s * BEAM["hook_x"]
        # A collar round the bar's end, a finial, and a J hook below it that the pan's ring hangs on.
        ends.box(x - 0.45, x + 0.45, -0.36, 0.36, -0.52, 0.52)
        ends.uvsphere((s * (L + 0.32), 0, 0), (0.36, 0.36, 0.36), seg=16, rings=10)
        path = [(x, 0, -0.5), (x, 0, -1.05), (x + s * 0.12, 0, -1.42), (x + s * 0.38, 0, -1.5), (x + s * 0.58, 0, -1.32), (x + s * 0.6, 0, -1.12)]
        ends.tube(K.catmull(path, 4), 0.07, n=8)
    parts.append(piece(ends, "ends", bevel=0.03, segs=1, angle=40, smooth=35))
    ptr = P("Accent")
    w0, w1, z0, z1, pt = POINTER["w0"] / 2, POINTER["w1"] / 2, POINTER["z0"], POINTER["z1"], POINTER["t"] / 2
    ptr.prism([(-w0, z0), (w0, z0), (w1, z1), (-w1, z1)], -pt, pt, axis="Y")
    parts.append(piece(ptr, "pointer", bevel=0.012, segs=1, angle=30, smooth=30))
    return finish("Proto_Beam", parts)


def pan():
    """Origin at the hook: the ring, a knot, three cords to the rim, and the dish."""
    parts = []
    top = P("Steel")
    ring(top, (0, 0, -0.32), (1, 0, 0), 0.28, 0.055, n=24, m=8)
    top.uvsphere((0, 0, -0.74), (0.16, 0.16, 0.16), seg=14, rings=8)
    parts.append(piece(top, "ring", smooth=60))
    cords = P("Cord")
    rim_z = PAN["rim_z"]
    for deg in (90, 210, 330):
        a = math.radians(deg)
        end = Vector((PAN["cord_r"] * math.cos(a), PAN["cord_r"] * math.sin(a), rim_z + 0.08))
        cords.tube([Vector((0, 0, PAN["cord_top"])), end], 0.055, n=6)
        cords.uvsphere(end, (0.12, 0.12, 0.12), seg=10, rings=6, role="Steel")
    parts.append(piece(cords, "cords", smooth=60))
    dish = P("PanSteel")
    r, bz, s = PAN["r"], PAN["bottom_z"], PAN["shell"]
    outer = [(0.01, bz), (4.3, bz), (4.9, bz + 0.06), (5.5, bz + 0.3), (5.95, bz + 0.72), (6.25, rim_z - 0.08), (r, rim_z)]
    inner = [(r - 0.12, rim_z + 0.05), (6.12, rim_z - 0.1), (5.82, bz + 0.74), (5.38, bz + 0.34), (4.82, bz + s + 0.05), (4.25, bz + s), (0.01, bz + s)]
    lathe(dish, outer + inner, n=56)
    parts.append(piece(dish, "dish", smooth=50))
    lip = P("PanSteel")
    ring(lip, (0, 0, rim_z + 0.02), (0, 0, 1), r - 0.04, 0.075, n=56, m=8)
    parts.append(piece(lip, "lip", smooth=70))
    print("PAN seat z", bz + s)
    return finish("Proto_Pan", parts)


def weight():
    p = P("Weight")
    r, c = WEIGHT["r"], WEIGHT["ch"]
    lathe(p, [(0.01, 0), (r - c, 0), (r, c), (r, 1 - c), (r - c, 1), (0.01, 1)], n=56)
    return finish("Proto_Weight", [piece(p, "weight", smooth=40)])


# ---------- the line ----------


def post():
    parts = []
    foot = P("Graphite")
    fr, fh = POST["foot_r"], POST["foot_h"]
    lathe(foot, [(0.01, 0), (fr - 0.1, 0), (fr, 0.1), (fr, fh - 0.45), (fr - 0.3, fh - 0.12), (fr - 0.6, fh), (POST["rod_r"] + 0.25, fh + 0.15), (0.01, fh + 0.15)], n=56)
    parts.append(piece(foot, "foot", smooth=40))
    rod = P("Steel")
    lathe(rod, [(0.01, fh), (POST["rod_r"], fh), (POST["rod_r"], POST["h"]), (0.01, POST["h"])], n=28)
    rod.uvsphere((0, 0, POST["h"] + 0.55), (0.75, 0.75, 0.75), seg=24, rings=14)
    # The eyelet the wire runs through, on a short stem toward +X.
    wz, ex = POST["wire_z"], POST["eye_x"]
    rod.bar((0.3, 0, wz), (ex - 0.28, 0, wz), 0.12, n=8)
    ring(rod, (ex, 0, wz), (1, 0, 0), 0.28, 0.07, n=24, m=8)
    parts.append(piece(rod, "rod", smooth=40))
    return finish("Proto_Post", parts)


def clip():
    """Origin on the wire. The black body hangs below with its jaws at the bottom; the handles fold up round the wire."""
    W, lip, az, hf = CLIP["w"], CLIP["lip_z"], CLIP["arc_z"], CLIP["half"]
    parts = []
    body = P("ClipBlack")
    pts = [(-0.08, lip), (-hf, az)] + [(-hf * math.cos(math.radians(a)), az + hf * math.sin(math.radians(a))) for a in range(15, 180, 15)] + [(hf, az), (0.08, lip)]
    body.prism(pts, -W / 2, W / 2, axis="X")
    parts.append(piece(body, "body", bevel=0.05, segs=2, angle=35, smooth=30))
    wires = P("Steel")
    for s in (-1, 1):
        y = s
        path = [
            (-1.25, y * 0.16, lip + 0.12),
            (-1.25, y * (hf + 0.08), az),
            (-1.18, y * 0.6, az + 1.0),
            (-0.85, y * 0.3, -0.75),
            (-0.4, y * 0.12, 0.05),
            (0.0, y * 0.1, 0.16),
            (0.4, y * 0.12, 0.05),
            (0.85, y * 0.3, -0.75),
            (1.18, y * 0.6, az + 1.0),
            (1.25, y * (hf + 0.08), az),
            (1.25, y * 0.16, lip + 0.12),
        ]
        wires.tube(K.catmull(path, 5), 0.05, n=8)
    parts.append(piece(wires, "handles", smooth=60))
    return finish("Proto_Clip", parts)


def sheet_offset(x, z):
    """The hanging sheet's small bow toward the viewer (-Y), and its top corners' droop; z runs 0 (top) to -H."""
    s = -z / SHEET["h"]
    u = abs(x) / (SHEET["w"] / 2)
    bow = -SHEET["bulge"] * math.sin(math.pi * min(1.0, s * 1.05)) * min(1.0, s / 0.12)
    curl = -0.22 * u * u * (1 - s) ** 2
    droop = -0.18 * u * u * max(0.0, 1 - s * 4)
    return bow + curl, droop


def sheet():
    """Front face printable, back plain; built as a grid so it can bow."""
    W, H, t = SHEET["w"], SHEET["h"], SHEET["t"]
    nx, nz = 16, 28
    xs = [-W / 2 + W * i / nx for i in range(nx + 1)]
    zs = [-H + H * k / nz for k in range(nz + 1)]  # bottom to top

    def pt(x, z, side):
        dy, dz = sheet_offset(x, z)
        return Vector((x, dy + side * t / 2, z + dz))

    p = P("SheetPrint", "Paper")
    front = [[pt(x, z, -1) for x in xs] for z in zs]
    p.loft(front, caps=(False, False), closed=False, fix=False, role="SheetPrint")
    back = [[pt(x, z, 1) for x in reversed(xs)] for z in zs]
    p.loft(back, caps=(False, False), closed=False, fix=False, role="Paper")
    # The four edges, wound to face out.
    bm = p.bm
    def strip(a, b):
        A = [bm.verts.new(v) for v in a]
        B = [bm.verts.new(v) for v in b]
        fs = [bm.faces.new((A[i], A[i + 1], B[i + 1], B[i])) for i in range(len(A) - 1)]
        for f in fs:
            f.material_index = p.mi("Paper")
    strip([pt(x, zs[-1], -1) for x in xs], [pt(x, zs[-1], 1) for x in xs])  # top
    strip([pt(x, zs[0], 1) for x in xs], [pt(x, zs[0], -1) for x in xs])  # bottom
    strip([pt(xs[0], z, -1) for z in zs], [pt(xs[0], z, 1) for z in zs])  # left
    strip([pt(xs[-1], z, 1) for z in zs], [pt(xs[-1], z, -1) for z in zs])  # right
    ob = piece(p, "sheet", smooth=80)
    uv_planar(ob, "x", -W / 2, W / 2, "z", -H, 0.0)
    return finish("Proto_Sheet", [ob], normals="none")


def report():
    """11 sheets, nudged as a stack is; the top one's face printable; a staple at the top left."""
    rnd = random.Random(1201)
    w, d, t, n = SHEET["w"], SHEET["h"], REPORT["t"], REPORT["n"]
    objs = []
    for i in range(n):
        top = i == n - 1
        p = P("Paper")
        dx = 0.0 if top else rnd.uniform(-0.06, 0.06)
        dy = 0.0 if top else rnd.uniform(-0.06, 0.06)
        a = 0.0 if top else math.radians(rnd.uniform(-0.35, 0.35))
        ca, sa = math.cos(a), math.sin(a)
        pts = [(dx + x * ca - y * sa, dy + x * sa + y * ca) for x, y in [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]]
        p.prism(pts, i * t, (i + 1) * t)
        ob = piece(p, f"rep_{i}", smooth=10)
        if top:
            faces_role(ob, lambda poly: poly.normal.z > 0.7, "ReportPrint")
        objs.append(ob)
    st = P("Steel")
    cx, cy, top_z = -w / 2 + 1.1, d / 2 - 1.1, n * t
    a = math.radians(45)
    dx, dy = 0.6 * math.cos(a), 0.6 * math.sin(a)
    st.bar((cx - dx, cy - dy, top_z + 0.012), (cx + dx, cy + dy, top_z + 0.012), 0.06, 0.024, up=(0, 0, 1))
    objs.append(piece(st, "staple", smooth=30))
    ob = finish("Proto_Report", objs, normals="none")
    uv_planar(ob, "x", -w / 2, w / 2, "y", -d / 2, d / 2)
    return ob


PARTS = [plinth, pillar, beam, pan, weight, post, clip, sheet, report]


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


# ---------- the assembled model, for the sheet ----------

LINE_Y = 24.0  # Blender +Y is away from the camera
BAL_Y = -8.0
SHEET_X = (-24.3, 0.0, 24.3)


def assemble(by, tilt_deg=6.0, heights=(3.2, 6.0)):
    made = []

    def put(name, loc, rz=0.0, rx=0.0, ry=0.0, scale=None):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        if scale:
            o.scale = scale
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Plinth", (0, BAL_Y, 0))
    put("Proto_Pillar", (0, BAL_Y, 0))
    tilt = math.radians(tilt_deg)
    put("Proto_Beam", (0, BAL_Y, PIVOT_Z), ry=-tilt_deg)
    seat = PAN["bottom_z"] + PAN["shell"]
    for s, h in zip((-1, 1), heights):
        hx, hz = s * HOOK[0], HOOK[1]
        # Blender's Y rotation by -tilt lowers the -X end, as the site's +Z turn does.
        x = hx * math.cos(tilt) - hz * math.sin(tilt)
        z = PIVOT_Z + hx * math.sin(tilt) + hz * math.cos(tilt)
        put("Proto_Pan", (x, BAL_Y, z))
        put("Proto_Weight", (x, BAL_Y, z + seat), scale=(1, 1, h))
    for s in (-1, 1):
        put("Proto_Post", (s * 39, LINE_Y, 0), rz=0 if s < 0 else 180)
    for x in SHEET_X:
        put("Proto_Clip", (x, LINE_Y, POST["wire_z"]))
        put("Proto_Sheet", (x, LINE_Y, POST["wire_z"] - 3.0))
    put("Proto_Report", (0, -30, 0), rz=2)
    # The wire, for the picture only (the site draws its own).
    p = P("Steel")
    p.bar((-39 + POST["eye_x"], LINE_Y, POST["wire_z"]), (39 - POST["eye_x"], LINE_Y, POST["wire_z"]), 0.16, n=8)
    wire = piece(p, "wire", smooth=60)
    made.append(wire)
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
        print(f"PART {ob.name:14s} {K.tris(ob):6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  z {lo.z:7.3f}..{hi.z:7.3f}  "
              f"mats {[m.name for m in ob.data.materials]}  uv {bool(ob.data.uv_layers)}")
        built.append(ob)
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "teslaford-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "teslaford-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "teslaford-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Beam": (8, 10), "Proto_Pillar": (24, 14), "Proto_Clip": (35, 18), "Proto_Sheet": (20, 12), "Proto_Post": (30, 12), "Proto_Report": (20, 50)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (32, 24))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    bal = [o for o in made if o.data.name in ("Proto_Plinth", "Proto_Pillar", "Proto_Beam", "Proto_Pan", "Proto_Weight")]
    for o in made:
        o.hide_render = o not in bal
    paths.append(studio.shoot(bal, os.path.join(tiles, "20-balance.png"), size=(480, 380), label="balance, 6 degrees", az=6, el=10))
    for o in made:
        o.hide_render = False
    paths.append(studio.shoot(made, os.path.join(tiles, "21-assembled.png"), size=(480, 380), label="assembled", az=8, el=22))
    K.compose(paths, os.path.join(cache, "teslaford-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "teslaford-assembled.png"), size=(1400, 1000), label="teslaford kit, assembled", az=10, el=20)


if __name__ == "__main__":
    main()

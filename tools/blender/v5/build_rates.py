"""
The Rate Shifts (CS 3200) study board's kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Every part is one object named Proto_<Name> at the world origin, modifiers applied, its origin at the centre of its
footprint on Z = 0 and its front toward -Y (three.js +Z). Materials are named by role so the site swaps in its own.
The sizes mirror src/components/v5/scenes/rates/layout.ts.

  Board    birch ply, 92 x 50 x 1.8 cm, 12 plies banded on the edges; its top prints (UVs 0..1 over the top, u along X,
           v from the front edge to the back), the site prints the study's year onto it
  Card     a 13F filing card: chipboard 9 x 1.75 x 0.12 cm, its top prints (UVs 0..1 like the board's)
  Piece    a fund's piece: a turned cylinder 1.8 cm across, 1.5 cm tall, rounded over on top
  Pin      a tally pin: a steel shaft 2.3 cm long with a point, under a 1 cm round head
  Strip    a birch tally strip 21.4 x 2.2 x 0.7 cm with ten holes 2 cm apart
  Tray     a birch tray 12.6 x 5.8 x 1.1 cm: a pocket 0.7 deep, ten round sockets in two rows of five
  Fin      the hike: a red acrylic plate 5.2 cm tall across 25.9 cm (along Y), 3.5 mm thick, in a steel foot
  Flag     a steel pin 10 cm tall with a ball, and a 4.6 x 3 cm paper pennant along +X; its front (-Y) face prints
  Base     the database's stand: a birch base 10 cm across, a steel collar and an 11 cm spindle
  Disc     a table: a white disc 8.8 cm across, 3.8 mm thick, its edge rounded
  Cap      the stored function: a yellow knurled cap 3 cm across

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_rates.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/rates-kit.glb, public/v5/models/rates-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/rates-sheet.png (every part, then the parts assembled as the story's last step).
"""

import math
import os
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
    "BoardPrint": dict(color="#efe9dc", roughness=0.74),
    "Ply": dict(color="#e0c899", roughness=0.78),
    "PlyDark": dict(color="#c4a272", roughness=0.8),
    "CardPrint": dict(color="#f6f2e8", roughness=0.8),
    "CardEdge": dict(color="#b9ad98", roughness=0.86),
    "Piece": dict(color="#f2efe8", roughness=0.4, coat=0.5, coat_roughness=0.2),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "PinHead": dict(color="#f4f2ec", roughness=0.28, coat=0.8, coat_roughness=0.08),
    "Strip": dict(color="#e3cb9d", roughness=0.7),
    "Tray": dict(color="#dcc293", roughness=0.72),
    "Acrylic": dict(color="#c8372d", roughness=0.12, coat=1.0, coat_roughness=0.04),
    "FlagPrint": dict(color="#ffd21f", roughness=0.7),
    "FlagBack": dict(color="#f3c514", roughness=0.72),
    "Disc": dict(color="#f3f2ee", roughness=0.24, coat=0.9, coat_roughness=0.06),
    "Accent": dict(color="#ffd21f", roughness=0.34, coat=0.6),
}

BOARD = dict(w=92.0, d=50.0, t=1.8, r=1.0, plies=12)
CARD = dict(w=9.0, d=1.75, t=0.12, bevel=0.025)
PIECE = dict(r=0.9, h=1.5, round=0.2)
PIN = dict(shaft=2.3, r=0.09, tip=0.25, head=0.5)
STRIP = dict(w=21.4, d=2.2, h=0.7, pitch=2.0, hole=0.17, r=0.3)
TRAY = dict(w=12.6, d=5.8, h=1.1, r=0.5, wall=0.4, pocket=0.7, pitch=2.3, row=1.15, socket=1.0, socket_d=0.2)
FIN = dict(length=25.9, h=5.2, t=0.35, foot_w=0.9, foot_h=0.5, r=0.7)
FLAG = dict(h=10.0, r=0.11, ball=0.32, y0=6.8, y1=9.8, len=4.6, gap=0.14, wave=0.26, t=0.02)
DB = dict(base_r=5.0, base_h=0.8, collar_r=0.9, collar_h=0.3, spindle_r=0.3, spindle_h=11.0, finial=0.4,
          disc_r=4.4, disc_h=0.38, cap_r=1.5, cap_h=1.1, pitch=0.52)


# ---------- helpers ----------


def faces_role(ob, pred, role):
    """Give the faces where pred(poly) is true this role's material."""
    me = ob.data
    names = [m.name if m else None for m in me.materials]
    if role not in names:
        me.materials.append(K.MATS[role])
        names.append(role)
    i = names.index(role)
    for p in me.polygons:
        if pred(p):
            p.material_index = i


def fill_slots(ob, role):
    """A boolean cutter leaves an empty material slot: give it a role."""
    me = ob.data
    for i, m in enumerate(me.materials):
        if m is None:
            me.materials[i] = K.MATS[role]


def planar_uv(ob, x0, x1, y0, y1, axis="Z"):
    """UVs for every corner: u across X from x0 to x1, v from y0 to y1 across Y (axis Z: a top face, v from the front
    edge to the back) or across Z (axis Y: a front face, v from the bottom up). Clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = min(1.0, max(0.0, (co.x - x0) / (x1 - x0)))
            c = co.y if axis == "Z" else co.z
            v = min(1.0, max(0.0, (c - y0) / (y1 - y0)))
            uv.data[li].uv = (u, v)


def rrect_ring(w, d, r, seg, z, inset=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


def revolve(p, prof, n, role=None, closed=False):
    """A solid of revolution about Z from an (r, z) profile. Open profiles start and end on the axis; closed ones are
    a loop off the axis (a ring)."""
    bm = p.bm
    rows = []
    for r, z in prof:
        if r < 1e-6:
            rows.append([bm.verts.new((0, 0, z))])
        else:
            rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    pairs = list(zip(rows[:-1], rows[1:]))
    if closed:
        pairs.append((rows[-1], rows[0]))
    faces = []
    for A, B in pairs:
        if len(A) == 1 and len(B) == 1:
            continue
        if len(A) == 1:
            faces += [bm.faces.new((A[0], B[(i + 1) % n], B[i])) for i in range(n)]
        elif len(B) == 1:
            faces += [bm.faces.new((A[i], A[(i + 1) % n], B[0])) for i in range(n)]
        else:
            faces += [bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])) for i in range(n)]
    return p._done(faces, role)


def arc(cx, cz, r, a0, a1, steps):
    """Points along a quarter (or any) arc in the (r, z) profile plane, degrees."""
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / steps)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * k / steps))) for k in range(steps + 1)]


def cutter_cyl(x, y, z0, z1, r, n=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    return bpy.context.active_object


def drop_uvs(ob):
    """The boolean cutters bring their own UVs; an unprinted part needs none."""
    me = ob.data
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])


def cut(ob, cutters):
    """Subtract each cutter (applied one at a time, then removed)."""
    for c in cutters:
        D.boolean(ob, c)
        D.apply_all(ob)
        bpy.data.objects.remove(c)


# ---------- parts ----------


def board():
    """Birch ply: 12 plies, alternating light and dark on the edge, the top and bottom edges softly rounded; the top
    prints."""
    w, d, t, r, n = BOARD["w"], BOARD["d"], BOARD["t"], BOARD["r"], BOARD["plies"]
    edge = 0.12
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
    ob = piece(p, "board", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    faces_role(ob, lambda poly: poly.normal.z > 0.999 and poly.center.z > t - 1e-3, "BoardPrint")
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return finish("Proto_Board", [ob])


def card():
    """A chipboard filing card; its top prints, its edges stay grey-brown."""
    w, d, t = CARD["w"], CARD["d"], CARD["t"]
    p = P("CardEdge")
    p.prism(rrect(w, d, 0.06, seg=2), 0, t)
    ob = piece(p, "card", bevel=CARD["bevel"], segs=2, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.z > 0.999 and poly.center.z > t - 1e-3, "CardPrint")
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return finish("Proto_Card", [ob])


def fund_piece():
    """A turned piece: a straight side, a small chamfer at the foot, rounded over on top."""
    R, H, q = PIECE["r"], PIECE["h"], PIECE["round"]
    prof = [(0, 0), (R - 0.05, 0), (R, 0.05), (R, H - q)]
    prof += arc(R - q, H - q, q, 0, 90, 6)[1:]
    prof.append((0, H))
    p = P("Piece")
    revolve(p, prof, 48)
    return finish("Proto_Piece", [piece(p, "piece", smooth=50)])


def pin():
    """A map pin: a point at Z = 0, the shaft, a short collar, the round head."""
    s, r, tip, hr = PIN["shaft"], PIN["r"], PIN["tip"], PIN["head"]
    shaft = P("Steel")
    revolve(shaft, [(0, 0), (r * 0.25, 0.02), (r, tip), (r, s), (0, s)], 16)
    a = piece(shaft, "shaft", smooth=50)
    head = P("PinHead")
    head.uvsphere((0, 0, s + hr * 0.82), (hr, hr, hr), seg=32, rings=16)
    b = piece(head, "head", smooth=60)
    return finish("Proto_Pin", [a, b])


def strip():
    """A birch strip with ten holes for the pins."""
    w, d, h = STRIP["w"], STRIP["d"], STRIP["h"]
    p = P("Strip")
    p.prism(rrect(w, d, STRIP["r"], seg=4), 0, h)
    ob = piece(p, "strip", bevel=0.05, segs=2, angle=30, smooth=30)
    cut(ob, [cutter_cyl((i - 4.5) * STRIP["pitch"], 0, -0.1, h + 0.1, STRIP["hole"], 20) for i in range(10)])
    fill_slots(ob, "Strip")
    drop_uvs(ob)
    return finish("Proto_Strip", [ob])


def tray():
    """A birch tray: a rounded box with a pocket and ten shallow sockets, hedge row behind (+Y), pension row in front."""
    w, d, h, wall = TRAY["w"], TRAY["d"], TRAY["h"], TRAY["wall"]
    p = P("Tray")
    p.prism(rrect(w, d, TRAY["r"], seg=5), 0, h)
    ob = piece(p, "tray", bevel=0.06, segs=2, angle=30, smooth=30)
    pocket = P("Tray")
    pocket.prism(rrect(w - 2 * wall, d - 2 * wall, TRAY["r"] - 0.2, seg=5), h - TRAY["pocket"], h + 1.0)
    pc = piece(pocket, "pocket")
    floor = h - TRAY["pocket"]
    cutters = [pc]
    for row in (-1, 1):
        for i in range(5):
            cutters.append(cutter_cyl((i - 2) * TRAY["pitch"], row * TRAY["row"], floor - TRAY["socket_d"], floor + 0.1, TRAY["socket"], 40))
    cut(ob, cutters)
    fill_slots(ob, "Tray")
    drop_uvs(ob)
    return finish("Proto_Tray", [ob])


def fin():
    """The hike: a red acrylic plate standing across the lanes (its length along Y), in a steel foot."""
    L, H, t, r = FIN["length"], FIN["h"], FIN["t"], FIN["r"]
    prof = [(-L / 2, 0.05), (L / 2, 0.05)]
    prof += [(L / 2 - r + r * math.cos(math.radians(a)), H - r + r * math.sin(math.radians(a))) for a in range(0, 91, 15)]
    prof += [(-L / 2 + r + r * math.cos(math.radians(a)), H - r + r * math.sin(math.radians(a))) for a in range(90, 181, 15)]
    plate = P("Acrylic")
    plate.prism(prof, -t / 2, t / 2, axis="X")
    a = piece(plate, "plate", bevel=0.05, segs=3, angle=30, smooth=30)
    foot = P("Steel")
    fw, fh = FIN["foot_w"], FIN["foot_h"]
    foot.prism([(y, z) for y, z in [(-L / 2 - 0.3, 0), (L / 2 + 0.3, 0), (L / 2 + 0.3, fh), (-L / 2 - 0.3, fh)]], -fw / 2, fw / 2, axis="X")
    b = piece(foot, "foot", bevel=0.05, segs=2, angle=30, smooth=30)
    return finish("Proto_Fin", [a, b])


def flag():
    """A steel pin with a ball, and a paper pennant along +X with a gentle wave; the pennant's front face prints."""
    h, r = FLAG["h"], FLAG["r"]
    pole = P("Steel")
    revolve(pole, [(0, 0), (r * 0.3, 0.03), (r, 0.3), (r, h), (0, h)], 16)
    pole.uvsphere((0, 0, h + FLAG["ball"] * 0.7), (FLAG["ball"],) * 3, seg=24, rings=12)
    a = piece(pole, "pole", smooth=50)

    x0, x1, z0, z1, t = FLAG["gap"], FLAG["gap"] + FLAG["len"], FLAG["y0"], FLAG["y1"], FLAG["t"]
    nx, nz = 24, 6
    sheet = P("FlagPrint", "FlagBack")
    bm = sheet.bm

    def wave(x):
        k = (x - x0) / (x1 - x0)
        return FLAG["wave"] * math.sin(k * math.pi * 1.6) * (0.25 + 0.75 * k)

    def grid(y_off):
        return [[bm.verts.new((x0 + (x1 - x0) * i / nx, wave(x0 + (x1 - x0) * i / nx) + y_off, z0 + (z1 - z0) * j / nz)) for j in range(nz + 1)] for i in range(nx + 1)]

    front = grid(-t / 2)
    back = grid(t / 2)
    faces = []
    for i in range(nx):
        for j in range(nz):
            f = bm.faces.new((front[i][j], front[i + 1][j], front[i + 1][j + 1], front[i][j + 1]))
            f.material_index = sheet.mi("FlagPrint")
            g = bm.faces.new((back[i][j], back[i][j + 1], back[i + 1][j + 1], back[i + 1][j]))
            g.material_index = sheet.mi("FlagBack")
            faces += [f, g]
    # The edges, closing the sheet.
    rim = [(front[i][0], front[i + 1][0], back[i + 1][0], back[i][0]) for i in range(nx)]
    rim += [(front[i + 1][nz], front[i][nz], back[i][nz], back[i + 1][nz]) for i in range(nx)]
    rim += [(front[0][j + 1], front[0][j], back[0][j], back[0][j + 1]) for j in range(nz)]
    rim += [(front[nx][j], front[nx][j + 1], back[nx][j + 1], back[nx][j]) for j in range(nz)]
    for q in rim:
        e = bm.faces.new(q)
        e.material_index = sheet.mi("FlagBack")
    b = piece(sheet, "pennant", smooth=60)
    # UVs: u along the pennant, v up it (the canvas's top is the pennant's top edge).
    planar_uv(b, x0, x1, z0, z1, axis="Y")
    return finish("Proto_Flag", [a, b])


def base():
    """The database's stand: a birch base rounded over, a steel collar, the spindle and a ball on its tip."""
    R, H = DB["base_r"], DB["base_h"]
    q = 0.22
    prof = [(0, 0), (R - 0.06, 0), (R, 0.06), (R, H - q)]
    prof += arc(R - q, H - q, q, 0, 90, 5)[1:]
    prof.append((0, H))
    wood = P("Ply")
    revolve(wood, prof, 72)
    a = piece(wood, "base", smooth=45)
    st = P("Steel")
    cr, ch = DB["collar_r"], DB["collar_h"]
    revolve(st, [(0, H - 0.02), (cr, H - 0.02), (cr, H + ch - 0.04), (cr - 0.04, H + ch), (DB["spindle_r"], H + ch), (DB["spindle_r"], DB["spindle_h"]), (0, DB["spindle_h"])], 32)
    st.uvsphere((0, 0, DB["spindle_h"]), (DB["finial"],) * 3, seg=24, rings=12)
    b = piece(st, "spindle", smooth=50)
    return finish("Proto_Base", [a, b])


def disc():
    """A table: a white disc with a rounded edge."""
    R, H = DB["disc_r"], DB["disc_h"]
    q = 0.12
    prof = [(0, 0)] + arc(R - q, q, q, -90, 0, 4) + arc(R - q, H - q, q, 0, 90, 4) + [(0, H)]
    p = P("Disc")
    revolve(p, prof, 96)
    return finish("Proto_Disc", [piece(p, "disc", smooth=50)])


def cap():
    """The stored function: a yellow cap, knurled round its side, chamfered on top."""
    R, H = DB["cap_r"], DB["cap_h"]
    n = 40
    body = P("Accent")
    star = [(math.cos(math.pi * i / n) * (R if i % 2 == 0 else R - 0.07), math.sin(math.pi * i / n) * (R if i % 2 == 0 else R - 0.07)) for i in range(2 * n)]
    body.prism(star, 0, H - 0.3)
    a = piece(body, "knurl", bevel=0.012, segs=1, angle=50, smooth=25)
    top = P("Accent")
    revolve(top, [(0, H - 0.32), (R - 0.04, H - 0.32), (R - 0.04, H - 0.26), (R - 0.3, H), (0, H)], 64)
    b = piece(top, "dome", smooth=40)
    return finish("Proto_Cap", [a, b])


PARTS = [board, card, fund_piece, pin, strip, tray, fin, flag, base, disc, cap]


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


# ---------- the assembled board, for the sheet (positions from layout.ts, in Blender axes: y = -z) ----------

T0, CM = -30.0, 5.0
BOARD_CX = 2.0


def lane_z(k):
    return -10.25 + k * 2.3 + (1.3 if k >= 5 else 0.0)


def assemble(by):
    made = []
    top = BOARD["t"]

    def put(name, x, z, h=0.0, rz=0.0):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = (x, -z, h)
        o.rotation_euler = (0, 0, math.radians(rz))
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Board", BOARD_CX, 0)
    for k in range(10):
        for q in range(4):
            put("Proto_Card", T0 + CM * (q * 3 + 1.5), lane_z(k), top)
    put("Proto_Fin", T0 + CM * 11.5, (lane_z(0) - 1.15 - 0.8 + lane_z(9) + 1.15 + 0.8) / 2, top)
    put("Proto_Flag", T0 + CM * 7.5, -16.2, top)
    for z, n in ((17.1, 3), (20.5, 4)):
        put("Proto_Strip", 3.6, z, top)
        for i in range(10):
            put("Proto_Pin", 3.6 + (i - 4.5) * 2.0, z, top + STRIP["h"] - 0.6)
    trays = {"sold": -4.9, "in": 5.7}
    for zc in trays.values():
        put("Proto_Tray", 40.2, zc, top)
    floor = top + TRAY["h"] - TRAY["pocket"] - TRAY["socket_d"]
    for i in range(3):
        put("Proto_Piece", 40.2 + (i - 2) * 2.3, trays["in"] - 1.15, floor)
    for i in range(2):
        put("Proto_Piece", 40.2 + (i - 2) * 2.3, trays["sold"] - 1.15, floor)
    for i in range(5):
        put("Proto_Piece", 40.2 + (i - 2) * 2.3, trays["sold"] + 1.15, floor)
    bx, bz = -36.6, -18.6
    put("Proto_Base", bx, bz, top)
    for i in range(11):
        put("Proto_Disc", bx, bz, top + DB["base_h"] + DB["collar_h"] + 0.78 * i)
    put("Proto_Cap", bx, bz, top + DB["base_h"] + DB["collar_h"] + 0.78 * 10 + DB["disc_h"] + 0.06)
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
        src = os.path.join(cache, "models", "rates-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "rates-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "rates-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Fin": (60, 20), "Proto_Flag": (20, 12), "Proto_Strip": (25, 40), "Proto_Tray": (25, 45), "Proto_Card": (20, 40)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled", az=8, el=40))
    K.compose(paths, os.path.join(cache, "rates-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "rates-assembled.png"), size=(1400, 900), label="rates kit, assembled", az=8, el=42)


if __name__ == "__main__":
    main()

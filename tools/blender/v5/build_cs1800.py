"""
The CS 1800 pegboard's kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Every part is one object named Proto_<Name> at the world origin, modifiers applied, its origin at the centre of its
footprint on Z = 0 and its front toward -Y (three.js +Z). Materials are named by role so the site swaps in its own.

  Board     a birch-ply board, 72 x 48 x 1.8 cm, 12 plies banded on the edges; its top prints (UVs 0..1 over the top,
            u along X, v from the front edge to the back), the site etches the layout onto it
  Peg       a steel peg, 5 mm across and 3 cm proud of the board, chamfered, on a thin washer
  Cap       the peg's plastic cap, 16 mm across, 6 mm tall, rounded over (the site prints its number on top)
  Rack      a birch display stand for a truth table: two cheeks, a back panel at 68 degrees, five ledges with lips
  Tile      a 25 mm square tile, 5 mm thick, rounded; its front faces -Y
  Hoop      a steel wire ring, 12.6 cm across, wire 3.2 mm
  Bead      a birch ball, 17 mm across
  Domino    a white block 9 mm x 3 cm x 6 cm (thickness along X, width along Y, height along Z), rounded
  Ferrule   a steel collar where a growth wire enters the board
  Rail      a flat steel strip 21 cm long, the track for the n carriage
  Carriage  the n carriage: a yellow block that rides the rail, with a steel boss for its rod

The rack's numbers are mirrored in src/components/v5/scenes/cs1800/layout.ts (RACK), which stands the tiles on it.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_cs1800.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/cs1800-kit.glb, public/v5/models/cs1800-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/cs1800-sheet.png (every part, then the parts assembled as the story's last step).
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "BoardPrint": dict(color="#e3cc9f", roughness=0.72),
    "Ply": dict(color="#e0c899", roughness=0.78),
    "PlyDark": dict(color="#c4a272", roughness=0.8),
    "Rack": dict(color="#e6d0a4", roughness=0.7),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "Cap": dict(color="#f3f1eb", roughness=0.32, coat=0.8, coat_roughness=0.1),
    "Tile": dict(color="#f1ebdc", roughness=0.36, coat=0.5, coat_roughness=0.15),
    "Bead": dict(color="#dfc28f", roughness=0.58),
    "Domino": dict(color="#f4f2ec", roughness=0.4, coat=0.4),
    "Accent": dict(color="#ffd21f", roughness=0.34, coat=0.6),
}

BOARD = dict(w=72.0, d=48.0, t=1.8, r=1.0, plies=12)
PEG = dict(r=0.25, h=3.0, washer_r=0.5, washer_h=0.1)
CAP = dict(r=0.8, h=0.6, round=0.16)
TILE = dict(w=2.5, h=2.5, t=0.5, bevel=0.07)
HOOP = dict(R=6.3, r=0.16)
BEAD = dict(r=0.85)
DOMINO = dict(t=0.9, w=3.0, h=6.0, bevel=0.1)
FERRULE = dict(r=0.34, hole=0.13, h=0.3)
RAIL = dict(l=21.0, w=1.0, t=0.18)
CARRIAGE = dict(x=1.7, y=1.6, z=1.1)

# The truth-table stand (mirrored in layout.ts RACK). Panel: its front face rises from O at ALPHA degrees toward the
# back (+Y here); s runs up the slope, d out of the panel toward the viewer.
RACK = dict(alpha=68.0, length=16.2, o_y=-2.2, o_z=0.9, panel_t=0.6, inner=5.9, cheek=0.8, ledge0=0.9, pitch=3.05,
            tiers=5, ledge_s=0.45, ledge_d=0.85, lip_s=0.35, lip_d=0.23, cheek_d=1.0, base_front=0.6, base_back=0.4)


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


def planar_uv(ob, x0, x1, y0, y1):
    """UVs for every corner, u across X from x0 to x1 and v across Y from y0 (front) to y1 (back), clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = min(1.0, max(0.0, (co.x - x0) / (x1 - x0)))
            v = min(1.0, max(0.0, (co.y - y0) / (y1 - y0)))
            uv.data[li].uv = (u, v)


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


# ---------- parts ----------


def board():
    """Birch ply: 12 plies, alternating light and dark on the edge, the top and bottom edges softly rounded."""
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


def peg():
    r, h = PEG["r"], PEG["h"]
    p = P("Steel")
    revolve(p, [(0, 0), (PEG["washer_r"], 0), (PEG["washer_r"], PEG["washer_h"]), (r, PEG["washer_h"]), (r, h - 0.08), (r - 0.06, h), (0, h)], 24)
    return finish("Proto_Peg", [piece(p, "peg", smooth=50)])


def cap():
    R, H, q = CAP["r"], CAP["h"], CAP["round"]
    prof = [(0, 0), (R, 0), (R, H - q)]
    for k in range(1, 6):
        a = math.pi / 2 * k / 5
        prof.append((R - q + q * math.cos(a), H - q + q * math.sin(a)))
    prof.append((0, H))
    p = P("Cap")
    revolve(p, prof, 40)
    return finish("Proto_Cap", [piece(p, "cap", smooth=50)])


def rack_frame():
    """The stand's slope frame: O (the panel face's foot), es up the slope, ed out of the panel toward the viewer."""
    a = math.radians(RACK["alpha"])
    es = Vector((0.0, math.cos(a), math.sin(a)))
    ed = Vector((0.0, -math.sin(a), math.cos(a)))
    O = Vector((0.0, RACK["o_y"], RACK["o_z"]))
    return O, es, ed


def rack():
    """The stand: a base plate, a back panel at alpha with five ledges and lips, and two cheeks that frame them."""
    R = RACK
    O, es, ed = rack_frame()

    def at(s, dd):
        v = O + es * s + ed * dd
        return (v.y, v.z)

    L = R["length"]
    half = R["inner"]
    objs = []
    # Back panel.
    p = P("Rack")
    p.prism([at(0, 0), at(0, -R["panel_t"]), at(L, -R["panel_t"]), at(L, 0)], -half, half, axis="X")
    objs.append(piece(p, "panel", bevel=0.04, segs=2, angle=30, smooth=30))
    # Ledges with lips.
    for k in range(R["tiers"]):
        s0 = R["ledge0"] + R["pitch"] * k
        p = P("Rack")
        prof = [at(s0 - R["ledge_s"], 0), at(s0 - R["ledge_s"], R["ledge_d"]), at(s0 + R["lip_s"], R["ledge_d"]),
                at(s0 + R["lip_s"], R["ledge_d"] - R["lip_d"]), at(s0, R["ledge_d"] - R["lip_d"]), at(s0, 0)]
        p.prism(prof, -half, half, axis="X")
        objs.append(piece(p, f"ledge{k}", bevel=0.03, segs=2, angle=30, smooth=30))
    # Cheeks: the panel's slope, standing proud of its face by cheek_d, down a vertical back edge to the base.
    top = O + es * L
    front = O + ed * R["cheek_d"]
    proud = top + ed * R["cheek_d"]
    back = top - ed * R["panel_t"]
    for sx in (-1, 1):
        x0, x1 = (half, half + R["cheek"]) if sx > 0 else (-half - R["cheek"], -half)
        prof = [(front.y, R["o_z"]), (front.y, front.z), (proud.y, proud.z), (back.y, back.z), (back.y, R["o_z"])]
        p = P("Rack")
        p.prism(prof, x0, x1, axis="X")
        objs.append(piece(p, f"cheek{sx}", bevel=0.05, segs=2, angle=30, smooth=30))
    # Base plate: a little proud of the cheeks all round.
    p = P("Rack")
    y0 = front.y - R["base_front"]
    y1 = back.y + R["base_back"]
    p.prism(rrect(2 * (half + R["cheek"]) + 0.8, y1 - y0, 0.3, seg=3, cy=(y0 + y1) / 2), 0, R["o_z"])
    objs.append(piece(p, "base", bevel=0.05, segs=2, angle=30, smooth=30))
    return finish("Proto_Rack", objs)


def tile():
    w, h, t = TILE["w"], TILE["h"], TILE["t"]
    p = P("Tile")
    # Profile in (x, z), extruded along Y from the front (-t/2) to the back.
    p.prism([(x, z + h / 2) for x, z in rrect(w, h, 0.18, seg=4)], -t / 2, t / 2, axis="Y")
    return finish("Proto_Tile", [piece(p, "tile", bevel=TILE["bevel"], segs=2, angle=30, smooth=30)])


def hoop():
    R, r = HOOP["R"], HOOP["r"]
    n, m = 128, 12
    p = P("Steel")
    rings = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = math.cos(a), math.sin(a)
        rings.append([Vector(((R + r * math.cos(2 * math.pi * k / m)) * c, (R + r * math.cos(2 * math.pi * k / m)) * s, r + r * math.sin(2 * math.pi * k / m))) for k in range(m)])
    rings.append(rings[0])
    bm = p.bm
    rows = [[bm.verts.new(v) for v in ring] for ring in rings[:-1]]
    rows.append(rows[0])
    faces = []
    for A, B in zip(rows[:-1], rows[1:]):
        for k in range(m):
            faces.append(bm.faces.new((A[k], A[(k + 1) % m], B[(k + 1) % m], B[k])))
    p._done(faces, "Steel")
    return finish("Proto_Hoop", [piece(p, "hoop", smooth=60)])


def bead():
    p = P("Bead")
    p.uvsphere((0, 0, BEAD["r"]), (BEAD["r"], BEAD["r"], BEAD["r"]), seg=32, rings=16)
    return finish("Proto_Bead", [piece(p, "bead", smooth=60)])


def domino():
    t, w, h = DOMINO["t"], DOMINO["w"], DOMINO["h"]
    p = P("Domino")
    p.prism(rrect(t, w, 0.12, seg=3), 0, h)
    return finish("Proto_Domino", [piece(p, "domino", bevel=DOMINO["bevel"], segs=3, angle=30, smooth=30)])


def ferrule():
    R, q, h = FERRULE["r"], FERRULE["hole"], FERRULE["h"]
    n = 28
    p = P("Steel")
    bm = p.bm
    prof = [(q, 0), (R, 0), (R, h - 0.06), (R - 0.06, h), (q + 0.03, h), (q, h - 0.03)]
    rows = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in prof]
    faces = []
    for k in range(len(rows)):
        A, B = rows[k], rows[(k + 1) % len(rows)]
        for i in range(n):
            faces.append(bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])))
    p._done(faces, "Steel")
    return finish("Proto_Ferrule", [piece(p, "ferrule", smooth=50)])


def rail():
    p = P("Steel")
    p.prism(rrect(RAIL["l"], RAIL["w"], RAIL["w"] / 2 - 0.01, seg=6), 0, RAIL["t"])
    return finish("Proto_Rail", [piece(p, "rail", bevel=0.03, segs=2, angle=30, smooth=30)])


def carriage():
    x, y, z = CARRIAGE["x"], CARRIAGE["y"], CARRIAGE["z"]
    body = P("Accent")
    body.prism(rrect(x, y, 0.25, seg=4), 0, z)
    b = piece(body, "carriage", bevel=0.08, segs=3, angle=30, smooth=30)
    boss = P("Steel")
    boss.cyl((0, 0, z - 0.02), 0.24, 0.28, n=24, caps=(False, True))
    s = piece(boss, "boss", bevel=0.03, segs=1, angle=40, smooth=40)
    return finish("Proto_Carriage", [b, s])


PARTS = [board, peg, cap, rack, tile, hoop, bead, domino, ferrule, rail, carriage]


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

GRID = [(-7.5, -9), (0, -9), (7.5, -9), (7.5, -1.5), (0, -1.5), (-7.5, -1.5), (-7.5, 6), (0, 6), (7.5, 6)]
RACK_AT = (-25.0, -14.0)
HOOPS = [(-28.5, 13.5), (-20.5, 13.5)]
BEADS = [(-31.8, 11.0), (-32.6, 15.3), (-28.9, 17.6), (-24.5, 11.8), (-24.5, 15.2), (-17.4, 11.6), (-19.2, 17.3)]
DOMINO_X0, DOMINO_PITCH, DOMINO_Z = 12.2, 2.75, 15.0
WIRE_Z = [-8.0, -10.5, -13.0, -15.5, -18.0]
RAIL_AT = (23.0, -5.6)


def assemble(by):
    made = []
    top = BOARD["t"]

    def put(name, x, z, h=0.0, rx=0.0, ry=0.0, rz=0.0):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = (x, -z, h)
        o.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Board", 0, 0)
    for x, z in GRID:
        put("Proto_Peg", x, z, top)
        put("Proto_Cap", x, z, top + PEG["h"])
    put("Proto_Rack", RACK_AT[0], RACK_AT[1], top)
    O, es, ed = rack_frame()
    for k in range(RACK["tiers"]):
        # A tile's origin is its bottom centre: on the ledge, its back against the panel, leaning with it.
        foot = O + es * (RACK["ledge0"] + RACK["pitch"] * k) + ed * (TILE["t"] / 2)
        for c in range(4):
            put("Proto_Tile", RACK_AT[0] + (c - 1.5) * 2.85, RACK_AT[1] - foot.y, top + foot.z, rx=-(90 - RACK["alpha"]))
    for x, z in HOOPS:
        put("Proto_Hoop", x, z, top)
    for x, z in BEADS:
        put("Proto_Bead", x, z, top)
    for i in range(7):
        put("Proto_Domino", DOMINO_X0 + DOMINO_PITCH * i, DOMINO_Z, top)
    for z in WIRE_Z:
        put("Proto_Ferrule", 14.0, z, top)
    put("Proto_Rail", RAIL_AT[0], RAIL_AT[1], top)
    put("Proto_Carriage", 32.0, RAIL_AT[1], top + RAIL["t"])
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
        src = os.path.join(cache, "models", "cs1800-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "cs1800-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "cs1800-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Rack": (30, 20), "Proto_Tile": (20, 15), "Proto_Domino": (40, 18), "Proto_Carriage": (35, 30)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled", az=10, el=40))
    K.compose(paths, os.path.join(cache, "cs1800-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "cs1800-assembled.png"), size=(1400, 1000), label="cs1800 kit, assembled", az=8, el=42)


if __name__ == "__main__":
    main()

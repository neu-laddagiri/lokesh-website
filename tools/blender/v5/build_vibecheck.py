"""
The DS 3500 Vibe Check kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Vibe Check's architecture as a presentation model: a birch-ply base holds a steel rack with two clear acrylic shelves.
The app's pages stand on the top shelf as printed screens (the Streamlit front end); the FastAPI back end, its six
endpoint ports and a clear cache box sit on the middle shelf; SQLite is a card cabinet on the base, a drawer per genre
(19 x 6 = 114). A yellow lift car rides two rods in the shelves' cut-away front right corner and carries each request
down and back. The load script is a graphite machine with a yellow cleaning cartridge; the README lies on the base; the
tests are 51 pins in a birch block; his parts are marked with yellow flags.

Dimensions mirror src/components/v5/scenes/vibecheck/layout.ts, written in three.js axes: a three.js point (x, y, z) is
Blender (x, -z, y) here (see B()). Parts the site moves are built about their own origin; the base and the rack are
built where they stand. Materials are named by role so the site swaps in its own.

  Base        the birch plinth (12 plies, rounded corners) on four rubber feet; its top carries a planar UV (PlyTop) for
              the site's grain print; the repo's steel nameplate on the front edge
  Rack        four steel posts (turned feet, domed caps), the L-rails each shelf slides in on, the lift's two rods with
              their top bracket, pulley and foot blocks, and the buffer pad at the bottom stop
  Shelf       a clear acrylic shelf, its front right corner cut away for the lift
  Card        a printed screen: front face CardPrint with UVs 0..1 (u left to right, v up), origin at its bottom centre
  Stand       a birch block with a slot that leans the screen back
  Api         the graphite back end on rubber feet: six port bores, a vent grille, a steel plate for its print
  Port        an endpoint port facing +Z (three.js): steel bezel, a ring that lights (PortLight), the dark bore
  Cache       an open clear box; CacheLid, its lid, origin on the hinge line, closing toward +Z
  Cabinet     the card cabinet's white carcass: 19 x 6 openings, a recessed plinth, a top that overhangs a little
  Drawer      one drawer, origin at the centre of its front's outer face: birch front, label frame and card, a steel
              knob, the box behind, and the index cards inside
  Loader      the load script: a graphite body with a slot for the cartridge and a steel mouth the drawers leave by
  Cartridge   the cleaning cartridge, yellow, origin at its bottom centre
  Car         the lift's car, origin at its floor's bottom centre: open top, bushings on the rods, a bridge with an eye
  IndexCard   an index card lying flat (an answer, and the cache's copy)
  Slider      the Popularity Explorer's rail, ten ranges marked across its top; Knob, the yellow knob that steps along it
  Readme      a saddle-stitched booklet lying flat; its cover (Paper) takes the site's print
  TestBlock   a birch block with 51 holes, 17 by 3; Pin, a steel pin with a pearl head, origin where it enters the block
  Flag        a steel pin with a small yellow flag, origin where it enters the surface

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_vibecheck.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/vibecheck-kit.glb, public/v5/models/vibecheck-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/vibecheck-sheet.png (every part) and .cache/v5/vibecheck-assembled.png (the story's last step, roughly).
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
    "Ply": dict(color="#e3cc9f", roughness=0.74),
    "PlyTop": dict(color="#e6d0a4", roughness=0.72),
    "PlyDark": dict(color="#c9a977", roughness=0.78),
    "Steel": dict(color="#c3c7cb", roughness=0.32, metallic=0.9),
    "Rubber": dict(color="#1d1e21", roughness=0.92),
    "Acrylic": dict(color="#dfe8ec", roughness=0.05),
    "AcrylicEdge": dict(color="#cfe0e6", roughness=0.08),
    "White": dict(color="#f1efe9", roughness=0.62),
    "Recess": dict(color="#3a3b3f", roughness=0.8),
    "Label": dict(color="#f6f2e6", roughness=0.8),
    "DrawerBox": dict(color="#ece5d6", roughness=0.85),
    "CardStock": dict(color="#f4efe2", roughness=0.88),
    "Anodised": dict(color="#2a2d33", roughness=0.36, metallic=0.5, coat=0.45),
    "PortHole": dict(color="#0e0f11", roughness=0.6),
    "PortLight": dict(color="#8a8170", roughness=0.5),
    "Accent": dict(color="#ffd400", roughness=0.3, coat=1.0, coat_roughness=0.1),
    "CardPrint": dict(color="#f7f4ec", roughness=0.6),
    "CardBack": dict(color="#eeeae0", roughness=0.7),
    "CardEdge": dict(color="#e4dfd3", roughness=0.8),
    "Pearl": dict(color="#f3f1ea", roughness=0.35),
    "Paper": dict(color="#f8f6f0", roughness=0.82),
    "PageEdge": dict(color="#ece8dd", roughness=0.9),
}

# ---------- layout.ts, in three.js axes ----------

BASE = dict(x0=-26.0, x1=26.0, z0=-17.0, z1=15.0, y0=0.3, y1=2.1, r=1.4, plies=12)
FLOOR = BASE["y1"]
POST = dict(x=22.7, zf=0.7, zb=-14.7, r=0.6, top=36.4)
SHELF = dict(x0=-21.9, x1=21.9, z0=-14.5, z1=0.5, t=0.8, notch_x=16.0, notch_z=-10.6)
MID, TOP = 17.0, 28.6
MID_Y, TOP_Y = MID + SHELF["t"], TOP + SHELF["t"]
CAR = dict(x=18.3, z=-7.2, w=3.6, d=3.6, h=3.0, floor=0.3)
RODS = dict(x=(17.3, 19.3), z=-9.9, r=0.25, top=35.2)
CAB = dict(x0=-21.4, x1=15.4, z0=-14.0, z1=-2.0, h=13.3, cols=19, rows=6, wall=0.7, plinth=0.5)
PX = (CAB["x1"] - CAB["x0"] - 2 * CAB["wall"]) / CAB["cols"]
PY = (CAB["h"] - CAB["plinth"] - 2 * CAB["wall"]) / CAB["rows"]
DIV = 0.14
DRAWER = dict(w=PX - 0.2, h=PY - 0.2, t=0.3, depth=11.0)
API = dict(x0=-20.4, x1=9.6, h=4.8, z0=-12.6, z1=-3.4, feet=0.15, plate_x=-17.6)
PORTS = dict(y=2.3, x=(-13.2, -9.8, -6.4, -3.0, 0.4, 3.8))
CACHE = dict(x0=11.0, x1=15.4, h=4.4, z0=-9.8, z1=-4.6, t=0.25)
CARD = dict(w=7.8, h=5.4, t=0.1, tilt=0.17, z=-6.4, stand_h=1.0, slot=0.75)
PAGES = (-16.6, -7.4, 1.8, 11.0)
SLIDER = dict(x=11.0, z=-2.2, w=8.4, h=0.5, d=1.0)
LOADER = dict(x=-20.6, z=6.4, w=7.6, h=6.0, d=6.0)
CARTRIDGE = dict(w=3.6, h=2.8, t=0.9, x=-22.0, z=7.4)
MOUTH = dict(x=1.2, z=-1.55, half=1.1)
README = dict(x=-8.6, z=8.8, w=6.0, d=8.4, t=0.35, yaw=0.12)
TESTS = dict(n=51, cols=17, rows=3, x0=2.7, z0=8.45, pitch=0.95, h=0.7)
NAMEPLATE = dict(w=17.0, h=1.05)


def B(x, y, z):
    """A three.js point (Y up, front +Z) in Blender axes (Z up, front -Y)."""
    return Vector((x, -z, y))


# ---------- helpers ----------


def tbox(p, x0, x1, y0, y1, z0, z1, role=None):
    """A box given in three.js axes."""
    return p.box(x0, x1, -z1, -z0, y0, y1, role)


def tround(p, x0, x1, z0, z1, y0, y1, r, seg=4, role=None):
    """A box with rounded vertical edges (rounded in plan), three.js axes."""
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    return p.prism(rrect(x1 - x0, z1 - z0, r, seg, cx, -cz), y0, y1, "Z", role)


def tcyl(p, x, y, z, r, h, axis="y", n=24, role=None, r2=None, caps=(True, True)):
    """A cylinder in three.js axes from (x, y, z) along +axis for h."""
    d = {"x": (1, 0, 0), "y": (0, 0, 1), "z": (0, -1, 0), "-z": (0, 1, 0)}[axis]
    return p.cyl(B(x, y, z), r, h, n=n, axis=d, r2=r2, role=role, caps=caps)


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


def uv_from(ob, fn, pick=None):
    """UVs for every corner (of the faces pick(poly) selects, else all): fn(co) -> (u, v), clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        if pick and not pick(p):
            continue
        for li in p.loop_indices:
            u, v = fn(me.vertices[me.loops[li].vertex_index].co)
            uv.data[li].uv = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))


def resmooth(ob, smooth=35):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(smooth)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < lim
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def carve(ob, cutters, bevel=None, segs=2, angle=30, smooth=35):
    """Subtract the cutters (P pieces) from ob, then bevel what is left and mark hard edges by angle."""
    objs = [piece(c, "cut") for c in cutters]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    cutter = bpy.context.view_layer.objects.active
    m = ob.modifiers.new("Bool", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    D.apply_all(ob)
    bpy.data.objects.remove(cutter, do_unlink=True)
    if bevel:
        b = ob.modifiers.new("Bevel", "BEVEL")
        b.width = bevel
        b.segments = segs
        b.limit_method = "ANGLE"
        b.angle_limit = math.radians(angle)
        b.use_clamp_overlap = True
        b.miter_outer = "MITER_ARC"
        D.apply_all(ob)
    return resmooth(ob, smooth)


def lathe_y(name, profile, n, role, x=0.0, z=0.0, y0=0.0):
    """A solid of revolution about the three.js Y axis through (x, z): profile is (r, y) pairs, open at the ends."""
    p = P(role)
    rings = []
    for r, y in profile:
        rings.append([B(x + max(r, 1e-4) * math.cos(2 * math.pi * i / n), y0 + y, z + max(r, 1e-4) * math.sin(2 * math.pi * i / n)) for i in range(n)])
    p.loft(rings, caps=(True, True))
    return p


def rrect_ring(w, d, r, seg, z, inset=0.0, cx=0.0, cy=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg, cx, cy)]


def done(objs, name):
    ob = finish(name, objs)
    return ob


# ---------- the base ----------


def base():
    """Birch ply: banded plies on the edges, top and bottom edges rounded, a planar UV on the top for the grain."""
    x0, x1, z0, z1 = BASE["x0"], BASE["x1"], BASE["z0"], BASE["z1"]
    w, d, t, r, n = x1 - x0, z1 - z0, BASE["y1"] - BASE["y0"], BASE["r"], BASE["plies"]
    cx, cy = (x0 + x1) / 2, -(z0 + z1) / 2
    edge, seg, ply = 0.16, 8, t / n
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
    p.loft([rrect_ring(w, d, r, seg, BASE["y0"] + z, inset, cx, cy) for z, inset in rings], caps=(True, True))
    ob = piece(p, "plinth", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int((poly.center.z - BASE["y0"]) / ply) % 2 == 1, "PlyDark")
    faces_role(ob, lambda poly: poly.normal.z > 0.99 and poly.center.z > BASE["y1"] - 0.01, "PlyTop")
    # u left to right, v toward the back (three.js -z, Blender +y): the image's top row lies along the back edge.
    uv_from(ob, lambda co: ((co.x - x0) / w, (co.y + z1) / d), pick=lambda poly: poly.normal.z > 0.99 and poly.center.z > BASE["y1"] - 0.01)
    objs = [ob]
    for sx in (-1, 1):
        for sz in (-1, 1):
            f = P("Rubber")
            tcyl(f, sx * (w / 2 - 2.6), 0.0, sz * (d / 2 - 2.6) + (z0 + z1) / 2, 1.3, BASE["y0"] + 0.02, n=32)
            objs.append(piece(f, "foot", bevel=0.06, segs=2, angle=40, smooth=40))
    # The repo's nameplate on the front edge, with two screws.
    nw, nh = NAMEPLATE["w"], NAMEPLATE["h"]
    yc = (BASE["y0"] + BASE["y1"]) / 2
    pl = P("Steel")
    pl.prism(rrect(nw, nh, 0.18, 4, 0.0, yc), -z1 - 0.07, -z1 + 0.01, axis="Y")
    objs.append(piece(pl, "nameplate", bevel=0.025, segs=2, angle=30, smooth=30))
    for sx in (-1, 1):
        sc = P("Steel")
        sc.uvsphere(B(sx * (nw / 2 - 0.42), yc, z1 + 0.07), (0.16, 0.06, 0.16), seg=16, rings=6)
        objs.append(piece(sc, "screw", smooth=70))
    return done(objs, "Proto_Base")


# ---------- the rack and the lift's rods ----------


def rack():
    objs = []
    # Posts: a turned foot collar, the shaft, a domed cap.
    prof = [(0.0, 0.0), (0.95, 0.0), (0.95, 0.32), (0.8, 0.42), (0.6, 0.5), (0.6, POST["top"] - FLOOR - 0.35)]
    for k in range(1, 7):
        a = math.pi / 2 * k / 6
        prof.append((0.6 * math.cos(a), POST["top"] - FLOOR - 0.35 + 0.35 * math.sin(a)))
    for sx in (-1, 1):
        for z in (POST["zf"], POST["zb"]):
            objs.append(resmooth(piece(lathe_y("post", prof, 28, "Steel", sx * POST["x"], z, FLOOR), "post"), 50))
    # L-rails under each shelf on both sides, from post to post.
    for level in (MID, TOP):
        for sx in (-1, 1):
            r = P("Steel")
            xin, xout = POST["x"] - POST["r"] - 0.85, POST["x"] - POST["r"] + 0.05
            web0 = POST["x"] - POST["r"] - 0.12
            if sx > 0:
                tbox(r, xin, xout, level - 0.16, level, POST["zb"], POST["zf"])
                tbox(r, web0, xout, level - 1.1, level - 0.16, POST["zb"], POST["zf"])
            else:
                tbox(r, -xout, -xin, level - 0.16, level, POST["zb"], POST["zf"])
                tbox(r, -xout, -web0, level - 1.1, level - 0.16, POST["zb"], POST["zf"])
            objs.append(piece(r, "rail", bevel=0.03, segs=1, angle=40, smooth=30))
    # The lift's rods, their foot blocks, the top bracket and the pulley.
    for x in RODS["x"]:
        rod = P("Steel")
        tcyl(rod, x, FLOOR, RODS["z"], RODS["r"], RODS["top"] + 0.6 - FLOOR, n=20)
        objs.append(piece(rod, "rod", smooth=60))
    foot = P("Steel")
    tround(foot, RODS["x"][0] - 0.75, RODS["x"][1] + 0.75, RODS["z"] - 0.7, RODS["z"] + 0.7, FLOOR, FLOOR + 0.5, 0.3)
    objs.append(piece(foot, "rodfoot", bevel=0.06, segs=2, angle=40, smooth=40))
    br = P("Steel")
    tround(br, RODS["x"][0] - 0.75, RODS["x"][1] + 0.75, RODS["z"] - 0.75, RODS["z"] + 0.55, RODS["top"], RODS["top"] + 1.0, 0.3)
    objs.append(piece(br, "bracket", bevel=0.08, segs=2, angle=40, smooth=40))
    # The pulley: a grooved wheel on an axle along x, behind the cable's line.
    wheel_z = RODS["z"] - 0.6
    wy = RODS["top"] + 1.0 + 0.62
    for dx in (-0.42, 0.42):
        cheek = P("Steel")
        tbox(cheek, CAR["x"] + dx - 0.08, CAR["x"] + dx + 0.08, RODS["top"] + 1.0, wy + 0.25, wheel_z - 0.45, wheel_z + 0.45)
        objs.append(piece(cheek, "cheek", bevel=0.03, segs=1, angle=40, smooth=30))
    wheel = P("Steel")
    n = 32
    rings = []
    for dx, rr in ((-0.3, 0.6), (-0.12, 0.6), (-0.06, 0.48), (0.06, 0.48), (0.12, 0.6), (0.3, 0.6)):
        rings.append([B(CAR["x"] + dx, wy + rr * math.cos(2 * math.pi * i / n), wheel_z + rr * math.sin(2 * math.pi * i / n)) for i in range(n)])
    wheel.loft(rings, caps=(True, True))
    objs.append(piece(wheel, "wheel", smooth=50))
    axle = P("Steel")
    tcyl(axle, CAR["x"] - 0.55, wy, wheel_z, 0.09, 1.1, axis="x", n=12)
    objs.append(piece(axle, "axle", smooth=60))
    # The buffer the car rests on at the bottom stop.
    pad = P("Rubber")
    tround(pad, CAR["x"] - 1.1, CAR["x"] + 1.1, CAR["z"] - 0.9, CAR["z"] + 0.9, FLOOR, FLOOR + 0.12, 0.3)
    objs.append(piece(pad, "buffer", bevel=0.03, segs=1, angle=40, smooth=40))
    return done(objs, "Proto_Rack")


# ---------- the shelves ----------


def shelf():
    x0, x1, z0, z1, t = SHELF["x0"], SHELF["x1"], SHELF["z0"], SHELF["z1"], SHELF["t"]
    nx, nz = SHELF["notch_x"], SHELF["notch_z"]
    # The outline in three.js plan (x, z), the front right corner cut away; Blender plan is (x, -z).
    pts3 = [(x0, z1), (nx, z1), (nx, nz), (x1, nz), (x1, z0), (x0, z0)]
    pts = [(x, -z) for x, z in pts3][::-1]
    p = P("Acrylic")
    p.prism(pts, 0.0, t, "Z")
    ob = piece(p, "shelf", bevel=0.07, segs=2, angle=40, smooth=30)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.7, "AcrylicEdge")
    return done([ob], "Proto_Shelf")


# ---------- the front end ----------


def card():
    w, h, t = CARD["w"], CARD["h"], CARD["t"]
    p = P("CardEdge")
    p.prism(rrect(w, h, 0.28, 5, 0.0, h / 2), -t / 2, t / 2, axis="Y")
    ob = piece(p, "card", bevel=0.02, segs=1, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.y < -0.9, "CardPrint")
    faces_role(ob, lambda poly: poly.normal.y > 0.9, "CardBack")
    # v up the card (the exporter writes 1 - v, so the image's top row is the card's top).
    uv_from(ob, lambda co: ((co.x + w / 2) / w, co.z / h))
    return done([ob], "Proto_Card")


def stand():
    w, h, d = 6.4, CARD["stand_h"], 1.8
    p = P("Ply")
    tround(p, -w / 2, w / 2, -d / 2, d / 2, 0.0, h, 0.25)
    ob = piece(p, "stand")
    # The slot leans back with the screen: built in the screen's own frame (its bottom edge at the origin), turned back
    # by the tilt (three.js rotation.x = -tilt is Blender X by -tilt), and set where the screen's bottom edge sits.
    c = P("Steel")
    sw, st = CARD["w"] - 1.6, 0.2
    tbox(c, -sw / 2, sw / 2, -0.4, CARD["slot"] + 0.4, -st / 2, st / 2)
    rot = Matrix.Translation(Vector((0, 0, h - CARD["slot"]))) @ Matrix.Rotation(-CARD["tilt"], 4, "X")
    bmesh.ops.transform(c.bm, matrix=rot, verts=c.bm.verts[:])
    ob = carve(ob, [c], bevel=0.05, segs=2, angle=35)
    faces_role(ob, lambda poly: poly.normal.z > 0.99 and poly.center.z > h - 0.01, "Ply")
    return done([ob], "Proto_Stand")


# ---------- the back end ----------


def api():
    x0, x1, z0, z1, h, fh = API["x0"], API["x1"], API["z0"], API["z1"], API["h"], API["feet"]
    p = P("Anodised")
    tround(p, x0, x1, z0, z1, fh, fh + h, 0.5, seg=6)
    ob = piece(p, "api")
    cutters = []
    for x in PORTS["x"]:
        c = P("Steel")
        tcyl(c, x, fh + PORTS["y"], z1 - 0.9, 0.79, 1.4, axis="z", n=40)
        cutters.append(c)
    # The vent grille across the top's middle.
    for k in range(16):
        x = -17.2 + k * 1.45
        c = P("Steel")
        tround(c, x - 0.2, x + 0.2, -10.6, -5.4, fh + h - 0.45, fh + h + 0.4, 0.19, seg=3)
        cutters.append(c)
    ob = carve(ob, cutters, bevel=0.1, segs=2, angle=35)
    objs = [ob]
    # Rubber feet, seen through the shelf.
    for x in (x0 + 1.4, x1 - 1.4):
        for z in (z0 + 1.3, z1 - 1.3):
            f = P("Rubber")
            tcyl(f, x, 0.0, z, 0.55, fh + 0.05, n=24)
            objs.append(piece(f, "foot", bevel=0.03, segs=1, angle=40, smooth=40))
    # The steel plate its print goes on, at the front's left end.
    pl = P("Steel")
    pl.prism(rrect(4.4, 2.5, 0.2, 4, API["plate_x"], fh + 2.3), -z1 - 0.1, -z1 + 0.02, axis="Y")
    objs.append(piece(pl, "plate", bevel=0.025, segs=2, angle=30, smooth=30))
    return done(objs, "Proto_Api")


def port():
    """Built about the three.js z axis: the bezel's face at z = 0.08, the bore going back to z = -0.5."""
    objs = []
    n = 40

    def ring(role, prof):
        p = P(role)
        rings = [[B(max(r, 1e-4) * math.cos(2 * math.pi * i / n), max(r, 1e-4) * math.sin(2 * math.pi * i / n), z) for i in range(n)] for r, z in prof]
        p.loft(rings, caps=(False, False))
        return p

    # Bezel: a flared lip proud of the face, then a short sleeve into the bore.
    bez = ring("Steel", [(0.52, -0.5), (0.52, -0.05), (0.58, 0.06), (0.8, 0.08), (0.86, 0.03), (0.86, -0.2)])
    objs.append(piece(bez, "bezel", smooth=50))
    # The ring that lights fills the bore's mouth, round a small dark centre, so a lit port reads from across the room.
    lit = ring("PortLight", [(0.52, -0.16), (0.17, -0.16)])
    objs.append(piece(lit, "light", smooth=50))
    hole = ring("PortHole", [(0.17, -0.16), (0.17, -0.3), (0.0, -0.3)])
    objs.append(piece(hole, "hole", smooth=50))
    return finish("Proto_Port", objs)


def cache():
    x0, x1, z0, z1, h, t = CACHE["x0"], CACHE["x1"], CACHE["z0"], CACHE["z1"], CACHE["h"], CACHE["t"]
    objs = []
    p = P("Acrylic")
    tbox(p, x0, x1, 0.0, t, z0, z1)
    tbox(p, x0, x0 + t, t, h, z0, z1)
    tbox(p, x1 - t, x1, t, h, z0, z1)
    tbox(p, x0 + t, x1 - t, t, h, z0, z0 + t)
    tbox(p, x0 + t, x1 - t, t, h, z1 - t, z1)
    objs.append(piece(p, "box", bevel=0.04, segs=1, angle=40, smooth=30))
    for x in (x0 + 0.9, x1 - 0.9):
        hg = P("Steel")
        tcyl(hg, x - 0.45, h + 0.05, z0 - 0.08, 0.12, 0.9, axis="x", n=12)
        objs.append(piece(hg, "hinge", smooth=60))
    return done(objs, "Proto_Cache")


def cache_lid():
    w, d, t = CACHE["x1"] - CACHE["x0"] + 0.2, CACHE["z1"] - CACHE["z0"] + 0.25, 0.25
    p = P("Acrylic")
    tbox(p, -w / 2, w / 2, 0.0, t, 0.0, d)
    objs = [piece(p, "lid", bevel=0.04, segs=1, angle=40, smooth=30)]
    k = P("Steel")
    tround(k, -0.6, 0.6, d - 0.55, d - 0.15, t, t + 0.28, 0.12)
    objs.append(piece(k, "knob", bevel=0.05, segs=1, angle=40, smooth=40))
    return done(objs, "Proto_CacheLid")


# ---------- SQLite: the cabinet and its drawers ----------


def cabinet():
    x0, x1, z0, z1, h, wl, pl = CAB["x0"], CAB["x1"], CAB["z0"], CAB["z1"], CAB["h"], CAB["wall"], CAB["plinth"]
    objs = []
    plinth = P("Recess")
    tbox(plinth, x0 + 0.45, x1 - 0.45, 0.0, pl, z0 + 0.45, z1 - 0.45)
    objs.append(piece(plinth, "plinth", bevel=0.04, segs=1, angle=40))
    shell = P("White")
    tbox(shell, x0, x1, pl, pl + wl, z0, z1)  # bottom
    tbox(shell, x0, x0 + wl, pl + wl, h - wl, z0, z1)  # sides
    tbox(shell, x1 - wl, x1, pl + wl, h - wl, z0, z1)
    tbox(shell, x0 + wl, x1 - wl, pl + wl, h - wl, z0, z0 + 0.3)  # back
    objs.append(piece(shell, "shell", bevel=0.06, segs=2, angle=40))
    top = P("White")
    tround(top, x0 - 0.25, x1 + 0.25, z0 - 0.15, z1 + 0.28, h - wl, h, 0.3, seg=4)
    objs.append(piece(top, "top", bevel=0.14, segs=3, angle=40))
    # The grid: full-width shelves between the rows, full-height stiles between the columns.
    y_in0, y_in1 = pl + wl, h - wl
    for k in range(1, CAB["rows"]):
        y = y_in0 + PY * k
        g = P("White")
        tbox(g, x0 + wl, x1 - wl, y - DIV / 2, y + DIV / 2, z0 + 0.3, z1)
        objs.append(piece(g, "rowdiv", bevel=0.025, segs=1, angle=40))
    for k in range(1, CAB["cols"]):
        x = x0 + wl + PX * k
        g = P("White")
        tbox(g, x - DIV / 2, x + DIV / 2, y_in0, y_in1, z0 + 0.3, z1)
        objs.append(piece(g, "coldiv", bevel=0.025, segs=1, angle=40))
    return done(objs, "Proto_Cabinet")


def drawer():
    """Origin at the centre of the front's outer face; the box runs back (three.js -z)."""
    w, h, t, dep = DRAWER["w"], DRAWER["h"], DRAWER["t"], DRAWER["depth"]
    objs = []
    fr = P("Ply")
    fr.prism(rrect(w, h, 0.07, 3, 0.0, 0.0), 0.0, t, axis="Y")
    objs.append(piece(fr, "front", bevel=0.035, segs=2, angle=40, smooth=35))
    # Label frame (steel) and its card, above a knob.
    ly, lw, lh = 0.4, 0.94, 0.42
    frm = P("Steel")
    for (a0, a1, b0, b1) in ((-lw / 2, lw / 2, ly + lh / 2 - 0.06, ly + lh / 2), (-lw / 2, lw / 2, ly - lh / 2, ly - lh / 2 + 0.06),
                             (-lw / 2, -lw / 2 + 0.06, ly - lh / 2, ly + lh / 2), (lw / 2 - 0.06, lw / 2, ly - lh / 2, ly + lh / 2)):
        tbox(frm, a0, a1, b0, b1, 0.0, 0.045)
    objs.append(piece(frm, "frame", smooth=30))
    lab = P("Label")
    tbox(lab, -lw / 2 + 0.05, lw / 2 - 0.05, ly - lh / 2 + 0.05, ly + lh / 2 - 0.05, 0.0, 0.02)
    objs.append(piece(lab, "label", smooth=30))
    knob = P("Steel")
    # A 3 mm knob: 114 of them, so few facets (it is a dot at any distance the story shows).
    tcyl(knob, 0.0, -0.36, 0.0, 0.08, 0.2, axis="z", n=8)
    knob.uvsphere(B(0.0, -0.36, 0.25), (0.15, 0.1, 0.15), seg=10, rings=6)
    objs.append(piece(knob, "knob", smooth=70))
    # The box behind the front, and the cards in it.
    bw, bh, bt = 1.5, 1.38, 0.07
    yb0 = -0.76
    box = P("DrawerBox")
    tbox(box, -bw / 2, -bw / 2 + bt, yb0, yb0 + bh, -dep, -t)
    tbox(box, bw / 2 - bt, bw / 2, yb0, yb0 + bh, -dep, -t)
    tbox(box, -bw / 2 + bt, bw / 2 - bt, yb0, yb0 + bt, -dep, -t)
    tbox(box, -bw / 2 + bt, bw / 2 - bt, yb0 + bt, yb0 + bh * 0.8, -dep, -dep + bt)
    objs.append(piece(box, "box", smooth=30))
    cards = P("CardStock")
    tbox(cards, -bw / 2 + bt + 0.04, bw / 2 - bt - 0.04, yb0 + bt, yb0 + bh - 0.18, -dep + 0.6, -t - 0.9)
    for z in (-3.2, -6.4):
        tbox(cards, -bw / 2 + bt + 0.04, 0.05, yb0 + bt, yb0 + bh - 0.02, z - 0.03, z)
    objs.append(piece(cards, "cards", smooth=30))
    return done(objs, "Proto_Drawer")


# ---------- the load script ----------


def loader():
    w, h, d = LOADER["w"], LOADER["h"], LOADER["d"]
    p = P("Anodised")
    tround(p, -w / 2, w / 2, -d / 2, d / 2, 0.15, h, 0.6, seg=6)
    ob = piece(p, "body")
    cx, cz = CARTRIDGE["x"] - LOADER["x"], CARTRIDGE["z"] - LOADER["z"]
    mx, mz, mh = MOUTH["x"], MOUTH["z"], MOUTH["half"]
    slot = P("Steel")
    tbox(slot, cx - CARTRIDGE["w"] / 2 - 0.15, cx + CARTRIDGE["w"] / 2 + 0.15, h - 3.0, h + 0.5, cz - CARTRIDGE["t"] / 2 - 0.12, cz + CARTRIDGE["t"] / 2 + 0.12)
    mouth = P("Steel")
    tbox(mouth, mx - mh, mx + mh, h - 2.2, h + 0.5, mz - mh, mz + mh)
    ob = carve(ob, [slot, mouth], bevel=0.12, segs=2, angle=35)
    objs = [ob]
    # Steel bezels: a frame round the slot, a collar round the mouth that stands proud.
    bz = P("Steel")
    sw, st = CARTRIDGE["w"] + 0.3, CARTRIDGE["t"] + 0.24
    for (a0, a1, b0, b1) in ((cx - sw / 2 - 0.3, cx + sw / 2 + 0.3, cz - st / 2 - 0.3, cz - st / 2), (cx - sw / 2 - 0.3, cx + sw / 2 + 0.3, cz + st / 2, cz + st / 2 + 0.3),
                             (cx - sw / 2 - 0.3, cx - sw / 2, cz - st / 2, cz + st / 2), (cx + sw / 2, cx + sw / 2 + 0.3, cz - st / 2, cz + st / 2)):
        tbox(bz, a0, a1, h, h + 0.12, b0, b1)
    objs.append(piece(bz, "slotbezel", bevel=0.03, segs=1, angle=40, smooth=30))
    col = P("Steel")
    o, i = mh + 0.28, mh + 0.02
    for (a0, a1, b0, b1) in ((mx - o, mx + o, mz - o, mz - i), (mx - o, mx + o, mz + i, mz + o), (mx - o, mx - i, mz - i, mz + i), (mx + i, mx + o, mz - i, mz + i)):
        tbox(col, a0, a1, h - 0.1, h + 0.75, b0, b1)
    objs.append(piece(col, "collar", bevel=0.05, segs=2, angle=40, smooth=30))
    dark = P("PortHole")
    tbox(dark, mx - mh + 0.01, mx + mh - 0.01, h - 2.15, h - 2.1, mz - mh + 0.01, mz + mh - 0.01)
    tbox(dark, cx - CARTRIDGE["w"] / 2 - 0.14, cx + CARTRIDGE["w"] / 2 + 0.14, h - 2.95, h - 2.9, cz - 0.55, cz + 0.55)
    objs.append(piece(dark, "dark", smooth=30))
    # The print's plate on the front, and rubber feet.
    pl = P("Steel")
    pl.prism(rrect(5.6, 1.7, 0.18, 4, 0.0, 3.6), -d / 2 - 0.1, -d / 2 + 0.02, axis="Y")
    objs.append(piece(pl, "plate", bevel=0.025, segs=2, angle=30, smooth=30))
    for sx in (-1, 1):
        for sz in (-1, 1):
            f = P("Rubber")
            tcyl(f, sx * (w / 2 - 1.0), 0.0, sz * (d / 2 - 1.0), 0.5, 0.2, n=20)
            objs.append(piece(f, "foot", bevel=0.03, segs=1, angle=40, smooth=40))
    return done(objs, "Proto_Loader")


def cartridge():
    w, h, t = CARTRIDGE["w"], CARTRIDGE["h"], CARTRIDGE["t"]
    p = P("Accent")
    p.prism(rrect(w, h, 0.22, 4, 0.0, h / 2), -t / 2, t / 2, axis="Y")
    objs = [piece(p, "body", bevel=0.06, segs=2, angle=40, smooth=35)]
    grip = P("Accent")
    for k in range(5):
        x = -0.9 + k * 0.45
        tbox(grip, x - 0.09, x + 0.09, h, h + 0.22, -t / 2 + 0.12, t / 2 - 0.12)
    objs.append(piece(grip, "grip", bevel=0.03, segs=1, angle=40, smooth=30))
    con = P("Steel")
    tbox(con, -w / 2 + 0.5, w / 2 - 0.5, -0.05, 0.35, -t / 2 + 0.18, t / 2 - 0.18)
    objs.append(piece(con, "contacts", bevel=0.02, segs=1, angle=40, smooth=30))
    return done(objs, "Proto_Cartridge")


# ---------- the lift ----------


def car():
    w, d, h, f = CAR["w"], CAR["d"], CAR["h"], CAR["floor"]
    hw, hd, wt = w / 2, d / 2, 0.24
    objs = []
    p = P("Accent")
    tbox(p, -hw, hw, 0.0, f, -hd, hd)
    tbox(p, -hw, -hw + wt, f, h, -hd, hd)
    tbox(p, hw - wt, hw, f, h, -hd, hd)
    tbox(p, -hw + wt, hw - wt, f, h, -hd, -hd + wt)
    tbox(p, -hw + wt, hw - wt, f, f + 0.7, hd - wt, hd)
    objs.append(piece(p, "car", bevel=0.06, segs=2, angle=40, smooth=35))
    bz = RODS["z"] - CAR["z"]
    for dx in (RODS["x"][0] - CAR["x"], RODS["x"][1] - CAR["x"]):
        bu = P("Steel")
        n = 24
        rings = []
        for rr, y in ((0.27, 0.0), (0.44, 0.0), (0.44, h + 0.2), (0.27, h + 0.2)):
            rings.append([B(dx + rr * math.cos(2 * math.pi * i / n), y, bz + rr * math.sin(2 * math.pi * i / n)) for i in range(n)])
        bu.loft(rings + [rings[0]], caps=(False, False))
        objs.append(piece(bu, "bushing", smooth=50))
        arm = P("Steel")
        tbox(arm, dx - 0.28, dx + 0.28, 0.5, h - 0.4, bz + 0.3, -hd + 0.02)
        objs.append(piece(arm, "arm", bevel=0.04, segs=1, angle=40, smooth=30))
    bridge = P("Steel")
    tbox(bridge, RODS["x"][0] - CAR["x"] - 0.2, RODS["x"][1] - CAR["x"] + 0.2, h + 0.2, h + 0.5, bz - 0.22, bz + 0.22)
    objs.append(piece(bridge, "bridge", bevel=0.05, segs=1, angle=40, smooth=30))
    eye = P("Steel")
    n = 16
    rings = []
    for k in range(n + 1):
        a = math.pi * k / n
        rings.append(B(0.22 * math.cos(a), h + 0.5 + 0.22 * math.sin(a), bz))
    eye.tube(rings, 0.05, n=8)
    objs.append(piece(eye, "eye", smooth=60))
    return done(objs, "Proto_Car")


def index_card():
    p = P("CardStock")
    p.prism(rrect(2.8, 1.8, 0.1, 3, 0.0, 0.0), -0.015, 0.015, "Z")
    return done([piece(p, "indexcard", smooth=30)], "Proto_IndexCard")


# ---------- the Popularity Explorer's ranges ----------


def slider():
    w, h, d = SLIDER["w"], SLIDER["h"], SLIDER["d"]
    p = P("Anodised")
    tround(p, -w / 2, w / 2, -d / 2, d / 2, 0.0, h, 0.2, seg=4)
    ob = piece(p, "rail")
    cuts = []
    # The track the knob rides in, and a groove between every two ranges.
    t = P("Steel")
    tbox(t, -w / 2 + 0.3, w / 2 - 0.3, h - 0.16, h + 0.3, -0.12, 0.12)
    cuts.append(t)
    span = w - 0.8
    for k in range(11):
        x = -w / 2 + 0.4 + span * k / 10
        g = P("Steel")
        tbox(g, x - 0.035, x + 0.035, h - 0.06, h + 0.3, 0.18, d / 2 + 0.3)
        cuts.append(g)
    ob = carve(ob, cuts, bevel=0.03, segs=1, angle=35)
    return done([ob], "Proto_Slider")


def knob():
    p = P("Accent")
    p.prism(rrect(0.62, 0.9, 0.22, 4, 0.0, 0.0), 0.0, 0.62, "Z")
    ob = piece(p, "knob", bevel=0.08, segs=3, angle=40, smooth=40)
    return done([ob], "Proto_Knob")


# ---------- the README ----------


def readme():
    w, d, t = README["w"], README["d"], README["t"]
    objs = []
    pages = P("PageEdge")
    tbox(pages, -w / 2 + 0.05, w / 2 - 0.12, 0.03, t - 0.03, -d / 2 + 0.08, d / 2 - 0.08)
    objs.append(piece(pages, "pages", bevel=0.02, segs=1, angle=40, smooth=30))
    cov = P("Paper")
    tround(cov, -w / 2, w / 2, -d / 2, d / 2, t - 0.03, t, 0.12, seg=3)
    tround(cov, -w / 2, w / 2, -d / 2, d / 2, 0.0, 0.03, 0.12, seg=3)
    objs.append(piece(cov, "covers", smooth=30))
    spine = P("Paper")
    tbox(spine, -w / 2 - 0.02, -w / 2 + 0.06, 0.0, t, -d / 2, d / 2)
    objs.append(piece(spine, "spine", bevel=0.03, segs=2, angle=40, smooth=40))
    for z in (-d / 4, d / 4):
        sp = P("Steel")
        tbox(sp, -w / 2 - 0.04, -w / 2 + 0.02, 0.02, t - 0.02, z - 0.45, z + 0.45)
        objs.append(piece(sp, "staple", smooth=30))
    return done(objs, "Proto_Readme")


# ---------- the tests ----------


def test_block():
    pitch = TESTS["pitch"]
    w = (TESTS["cols"] - 1) * pitch + 1.3
    d = (TESTS["rows"] - 1) * pitch + 1.3
    p = P("Ply")
    tround(p, -w / 2, w / 2, -d / 2, d / 2, 0.0, TESTS["h"], 0.3, seg=4)
    ob = piece(p, "block")
    cuts = []
    for i in range(TESTS["n"]):
        x = -((TESTS["cols"] - 1) * pitch) / 2 + (i % TESTS["cols"]) * pitch
        z = -((TESTS["rows"] - 1) * pitch) / 2 + (i // TESTS["cols"]) * pitch
        c = P("Steel")
        tcyl(c, x, TESTS["h"] - 0.55, z, 0.13, 1.0, n=12)
        cuts.append(c)
    ob = carve(ob, cuts, bevel=0.05, segs=2, angle=35)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and poly.center.z < TESTS["h"] - 0.07 and abs(poly.center.x) < w / 2 - 0.2 and abs(poly.center.y) < d / 2 - 0.2, "PortHole")
    return done([ob], "Proto_TestBlock")


def pin():
    objs = []
    s = P("Steel")
    tcyl(s, 0.0, -1.4, 0.0, 0.055, 2.0, n=8)
    objs.append(piece(s, "shaft", smooth=60))
    hd = P("Pearl")
    hd.uvsphere(B(0.0, 0.78, 0.0), (0.24, 0.24, 0.24), seg=14, rings=9)
    objs.append(piece(hd, "head", smooth=80))
    return done(objs, "Proto_Pin")


def flag():
    objs = []
    s = P("Steel")
    tcyl(s, 0.0, -0.6, 0.0, 0.065, 3.9, n=12)
    s.uvsphere(B(0.0, 3.32, 0.0), (0.13, 0.13, 0.13), seg=14, rings=8)
    objs.append(piece(s, "pin", smooth=60))
    f = P("Accent")
    # A small pennant with a gentle wave along its length.
    nseg = 8
    rows = []
    for k in range(nseg + 1):
        u = k / nseg
        x = 0.07 + 1.45 * u
        z = 0.08 * math.sin(u * math.pi * 1.3)
        top, bot = 3.15, 3.15 - 0.95 * (1.0 - 0.28 * u)
        rows.append((x, z, bot, top))
    bm = f.bm
    lay = []
    for x, z, bot, top in rows:
        lay.append((bm.verts.new(B(x, bot, z - 0.015)), bm.verts.new(B(x, top, z - 0.015)), bm.verts.new(B(x, top, z + 0.015)), bm.verts.new(B(x, bot, z + 0.015))))
    faces = []
    for a, b in zip(lay[:-1], lay[1:]):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(bm.faces.new((a[i], b[i], b[j], a[j])))
    faces.append(bm.faces.new(lay[0][::-1]))
    faces.append(bm.faces.new(lay[-1]))
    f._done(faces, "Accent")
    objs.append(piece(f, "flag", smooth=40))
    return done(objs, "Proto_Flag")


# ---------- build ----------


def build():
    parts = [base(), rack(), shelf(), card(), stand(), api(), port(), cache(), cache_lid(), cabinet(), drawer(), loader(), cartridge(),
             car(), index_card(), slider(), knob(), readme(), test_block(), pin(), flag()]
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


def put(by, made, name, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = by[name].copy()
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.hide_render = False
    made.append(o)
    return o


def assemble(by, open_drawer=True):
    """The story's last step, roughly: every part in place, one drawer out, the car at the top, the pins in."""
    made = []
    put(by, made, "Proto_Base")
    put(by, made, "Proto_Rack")
    put(by, made, "Proto_Shelf", B(0, MID, 0))
    put(by, made, "Proto_Shelf", B(0, TOP, 0))
    for x in PAGES:
        put(by, made, "Proto_Stand", B(x, TOP_Y, CARD["z"]))
        put(by, made, "Proto_Card", B(x, TOP_Y + CARD["stand_h"] - CARD["slot"], CARD["z"]), (-CARD["tilt"], 0, 0))
    put(by, made, "Proto_Api", B(0, MID_Y, 0))
    for x in PORTS["x"]:
        put(by, made, "Proto_Port", B(x, MID_Y + API["feet"] + PORTS["y"], API["z1"]))
    put(by, made, "Proto_Cache", B(0, MID_Y, 0))
    put(by, made, "Proto_CacheLid", B((CACHE["x0"] + CACHE["x1"]) / 2, MID_Y + CACHE["h"], CACHE["z0"] - 0.12))
    put(by, made, "Proto_IndexCard", B(13.2, MID_Y + 1.6, -7.2), (math.radians(80), 0, 0))
    put(by, made, "Proto_Cabinet", B(0, FLOOR, 0))
    for c in range(CAB["cols"]):
        for r in range(CAB["rows"]):
            x = CAB["x0"] + CAB["wall"] + PX * (c + 0.5)
            y = FLOOR + CAB["plinth"] + CAB["wall"] + PY * (r + 0.5)
            out = 5.2 if (open_drawer and c == CAB["cols"] - 1 and r == 3) else 0.0
            put(by, made, "Proto_Drawer", B(x, y, CAB["z1"] + out))
    put(by, made, "Proto_Loader", B(LOADER["x"], FLOOR, LOADER["z"]))
    put(by, made, "Proto_Cartridge", B(CARTRIDGE["x"], FLOOR + LOADER["h"] - 1.9, CARTRIDGE["z"]))
    put(by, made, "Proto_Car", B(CAR["x"], TOP_Y - CAR["floor"], CAR["z"]))
    put(by, made, "Proto_IndexCard", B(CAR["x"], TOP_Y + 0.05, CAR["z"] + 0.2))
    put(by, made, "Proto_Slider", B(SLIDER["x"], TOP_Y, SLIDER["z"]))
    put(by, made, "Proto_Knob", B(SLIDER["x"] + 2.0, TOP_Y + SLIDER["h"] - 0.15, SLIDER["z"]))
    put(by, made, "Proto_Readme", B(README["x"], FLOOR, README["z"]), (0, 0, README["yaw"]))
    bw = (TESTS["cols"] - 1) * TESTS["pitch"]
    bd = (TESTS["rows"] - 1) * TESTS["pitch"]
    put(by, made, "Proto_TestBlock", B(TESTS["x0"] + bw / 2, FLOOR, TESTS["z0"] + bd / 2))
    for i in range(TESTS["n"]):
        put(by, made, "Proto_Pin", B(TESTS["x0"] + (i % TESTS["cols"]) * TESTS["pitch"], FLOOR + TESTS["h"], TESTS["z0"] + (i // TESTS["cols"]) * TESTS["pitch"]))
    for x, y, z in ((14.2, TOP_Y, -6.0), (-12.9, TOP_Y, -6.0), (-21.0, FLOOR + LOADER["h"], 4.6), (-6.0, FLOOR + README["t"], 11.0), (-9.8, MID_Y + API["h"] + API["feet"], -4.4)):
        put(by, made, "Proto_Flag", B(x, y, z))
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
        src = os.path.join(cache, "models", "vibecheck-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "vibecheck-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "vibecheck-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Card": (12, 8), "Proto_Port": (20, 10), "Proto_Drawer": (35, 25), "Proto_Flag": (30, 12)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(420, 330), label=f"{o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    K.compose(paths, os.path.join(cache, "vibecheck-sheet.png"), cols=6)
    by = {o.name: o for o in built}
    made = assemble(by)
    studio.shoot(made, os.path.join(cache, "vibecheck-assembled.png"), size=(1400, 1100), label="assembled", az=-16, el=24)
    studio.shoot(made, os.path.join(cache, "vibecheck-right.png"), size=(1200, 1000), label="lift side", az=32, el=18,
                 box=((8.0, -2.0, 0.0), (24.0, 12.0, 37.5)))


if __name__ == "__main__":
    main()

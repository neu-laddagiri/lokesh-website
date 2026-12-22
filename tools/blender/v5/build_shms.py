"""
The SHMS rollout model for the v5 scroll story (MG 4057): a white architect's plan model of a fictional hospital's
ward floor, and a long schedule board, built at desk scale (1 unit = 1 cm). Blender is Z-up; the glTF is Y-up.

Every dimension comes from src/components/v5/scenes/shms/model.json, which the site's layout.ts reads too. Desk axes
there: x right, z toward the viewer, y up; here Blender's y = -z. The plan parts are centred on the plan's origin, the
board parts on the board's origin, and the small parts (rail, slider, milestone, pin) sit at the world origin for the
site to place or instance.

Parts (one object each, transforms and modifiers applied, materials named by role):
    Proto_PlanBase    birch ply base with a card skin (Ply, Card)
    Proto_PlanPlate   the white floor plate (Card)
    Proto_Walls       foam-board walls cut 2 cm high, with door, window and corridor openings (Wall)
    Proto_Glass       window panes (Glass)
    Proto_TitleBoard  the title block's mount board (Card)
    Proto_Board       the schedule board: ply with a card face (Ply, Card)
    Proto_RiskCard    the risk matrix card that lies on the board (Card)
    Proto_Rail        a steel rod on two end brackets; origin on the board face under the rod's middle (Metal, Graphite)
    Proto_Slider      the playhead's slider; origin on the board face under the rod axis; pointer toward +z (desk)
                      (Accent, Metal)
    Proto_Milestone   a diamond peg, origin at its base centre (Graphite)
    Proto_StringPin   a dressmaker's pin, origin where the needle enters the board (Red, Metal)
    Print_Floor, Print_Title, Print_Board, Print_Risk
                      the printed faces: one quad each, UV 0..1, v = 1 at the back edge, so a canvas painted with its
                      top at the far side reads upright from the front (the site sets flipY = false)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_shms.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/shms-kit.glb, public/v5/models/shms-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/shms-sheet.png (the parts and both assemblies).
"""

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece  # noqa: E402

LAYOUT = json.load(open(os.path.join(D.REPO, "src", "components", "v5", "scenes", "shms", "model.json"), encoding="utf-8"))
PL, BD = LAYOUT["plan"], LAYOUT["board"]

# Role materials (the site swaps in its own by these names). All differ, or the compressor's dedup() would merge them.
ROLES = {
    "Ply": dict(color="#d4b88a", roughness=0.72),
    "Card": dict(color="#efebe2", roughness=0.86),
    "Wall": dict(color="#f7f5f0", roughness=0.8),
    "Glass": dict(color="#9db3be", roughness=0.08),
    "Graphite": dict(color="#4a4e55", roughness=0.46, metallic=0.25),
    "Metal": dict(color="#b8bcc1", roughness=0.3, metallic=1.0),
    "Accent": dict(color="#f2b31a", roughness=0.35, coat=0.6, coat_roughness=0.1),
    "Red": dict(color="#c81d17", roughness=0.25, coat=1.0, coat_roughness=0.05),
    "Print": dict(color="#ffffff", roughness=0.8),
}

# ---------------------------------------------------------------- the plan's dimensions (desk cm)

HB = PL["base"]["h"]
FLOOR = HB + PL["plate"]["h"]  # top of the floor plate: the walls stand here
BAYS, BAYW, WD, CW = PL["bays"], PL["bayW"], PL["wardD"], PL["corridorW"]
ET, IT, WH, SILL = PL["extT"], PL["intT"], PL["wallH"], PL["sill"]
IX = BAYS * BAYW / 2  # interior half width
OX = IX + ET  # outer half width
Z0 = PL["backZ"]  # back (north) outer face
ZN0 = Z0 + ET  # back wards: back face
ZN1 = ZN0 + WD  # back wards: front face (the corridor wall)
ZC0 = ZN1 + IT  # corridor
ZC1 = ZC0 + CW
ZS0 = ZC1 + IT  # front wards
ZS1 = ZS0 + WD
Z1 = ZS1 + ET  # front (south) outer face
CENTRES = [-IX + BAYW * (k + 0.5) for k in range(BAYS)]
PARTITIONS = [-IX + BAYW * k for k in range(1, BAYS)]


def dbox(p, x0, x1, z0, z1, y0, y1, role=None):
    """A box in desk coordinates (x right, z toward the viewer, y up)."""
    return p.box(x0, x1, -z1, -z0, y0, y1, role)


def wall_x(p, xa, xb, za, zb, openings, y0, h):
    """A wall along x from xa to xb, between za and zb, with openings (o0, o1, sill): sill 0 is a full-height gap."""
    x = xa
    for o0, o1, sill in sorted(openings):
        if o0 > x + 1e-6:
            dbox(p, x, o0, za, zb, y0, y0 + h)
        if sill > 0:
            dbox(p, o0, o1, za, zb, y0, y0 + sill)
        x = o1
    if xb > x + 1e-6:
        dbox(p, x, xb, za, zb, y0, y0 + h)


def wall_z(p, za, zb, xa, xb, openings, y0, h):
    """A wall along z from za to zb, between xa and xb, with openings (o0, o1, sill)."""
    z = za
    for o0, o1, sill in sorted(openings):
        if o0 > z + 1e-6:
            dbox(p, xa, xb, z, o0, y0, y0 + h)
        if sill > 0:
            dbox(p, xa, xb, o0, o1, y0, y0 + sill)
        z = o1
    if zb > z + 1e-6:
        dbox(p, xa, xb, z, zb, y0, y0 + h)


def windows():
    half = PL["windowW"] / 2
    return [(c + s * PL["windowOffset"] - half, c + s * PL["windowOffset"] + half) for c in CENTRES for s in (-1, 1)]


def doors():
    half = PL["doorW"] / 2
    return [(c - half, c + half, 0) for c in CENTRES]


def print_quad(name, x0, x1, z0, z1, y):
    """A printed face: one quad at height y over [x0, x1] x [z0, z1] (desk), UV u = x, v = 1 at the back (z0)."""
    bm = bmesh.new()
    vs = [bm.verts.new((x0, -z1, y)), bm.verts.new((x1, -z1, y)), bm.verts.new((x1, -z0, y)), bm.verts.new((x0, -z0, y))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.verify()
    for lp in f.loops:
        co = lp.vert.co
        lp[uv].uv = ((co.x - x0) / (x1 - x0), (-co.y - z1) / (z0 - z1))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    me.materials.append(K.MATS["Print"])
    return ob


# ---------------------------------------------------------------- the plan model


def plan_base():
    w, d = PL["base"]["w"] / 2, PL["base"]["d"] / 2
    sk = PL["base"]["skin"]
    ply = P("Ply")
    dbox(ply, -w, w, -d, d, 0, HB - sk)
    skin = P("Card")
    dbox(skin, -w, w, -d, d, HB - sk, HB)
    return finish("Proto_PlanBase", [piece(ply, bevel=0.05, segs=2), piece(skin, bevel=0.015, segs=1)])


def plan_plate():
    p = P("Card")
    dbox(p, -OX, OX, Z0, Z1, HB, FLOOR)
    return finish("Proto_PlanPlate", [piece(p, bevel=0.02, segs=1)])


def walls():
    p = P("Wall")
    win = [(a, b, SILL) for a, b in windows()]
    # Outside walls: windows along the back and the front; the corridor runs out through both ends.
    wall_x(p, -OX, OX, Z0, ZN0, win, FLOOR, WH)
    wall_x(p, -OX, OX, ZS1, Z1, win, FLOOR, WH)
    for xa, xb in ((-OX, -IX), (IX, OX)):
        wall_z(p, ZN0, ZS1, xa, xb, [(ZC0, ZC1, 0)], FLOOR, WH)
    # The corridor's walls, a door into each ward.
    wall_x(p, -IX, IX, ZN1, ZC0, doors(), FLOOR, WH)
    wall_x(p, -IX, IX, ZC1, ZS0, doors(), FLOOR, WH)
    # Partitions between the wards.
    for x in PARTITIONS:
        dbox(p, x - IT / 2, x + IT / 2, ZN0, ZN1, FLOOR, FLOOR + WH)
        dbox(p, x - IT / 2, x + IT / 2, ZS0, ZS1, FLOOR, FLOOR + WH)
    return finish("Proto_Walls", [piece(p, bevel=0.022, segs=2)])


def glass():
    p = P("Glass")
    t = 0.05
    for zc in ((Z0 + ZN0) / 2, (ZS1 + Z1) / 2):
        for a, b in windows():
            dbox(p, a, b, zc - t / 2, zc + t / 2, FLOOR + SILL, FLOOR + WH - 0.06)
    return finish("Proto_Glass", [piece(p)])


def title_board():
    t = PL["title"]
    p = P("Card")
    dbox(p, t["x0"], t["x1"], t["z0"], t["z1"], HB, HB + t["h"])
    return finish("Proto_TitleBoard", [piece(p, bevel=0.03, segs=2)])


# ---------------------------------------------------------------- the board


def board():
    w, d = BD["w"] / 2, BD["d"] / 2
    sk = BD["skin"]
    ply = P("Ply")
    dbox(ply, -w, w, -d, d, 0, BD["h"] - sk)
    skin = P("Card")
    dbox(skin, -w, w, -d, d, BD["h"] - sk, BD["h"])
    return finish("Proto_Board", [piece(ply, bevel=0.05, segs=2), piece(skin, bevel=0.015, segs=1)])


def risk_card():
    r = BD["risk"]
    p = P("Card")
    dbox(p, r["x0"], r["x1"], r["z0"], r["z1"], BD["h"], BD["h"] + r["h"])
    return finish("Proto_RiskCard", [piece(p, bevel=0.015, segs=1)])


RAIL = BD["rail"]
RAIL_LEN = BD["timeline"]["x1"] - BD["timeline"]["x0"] + 2 * RAIL["overhang"]


def rail():
    """The rod runs the timeline's length plus an overhang each end, held by a bracket at each end."""
    y, r = RAIL["y"], RAIL["r"]
    half = RAIL_LEN / 2
    rod = P("Metal")
    rod.cyl((-half - 0.3, 0, y), r, RAIL_LEN + 0.6, n=20, axis=(1, 0, 0))
    br = P("Graphite")
    screws = P("Metal")
    for s in (-1, 1):
        cx = s * (half + 0.2)
        # An upright on a flange; a cap screw on top, and two screws through the flange into the board.
        br.box(cx - 0.2, cx + 0.2, -0.26, 0.26, 0, y + 0.22)
        br.box(cx - 0.5, cx + 0.5, -0.3, 0.3, 0, 0.06)
        screws.cyl((cx, 0, y + 0.22), 0.07, 0.04, n=12)
        for sx in (-1, 1):
            screws.cyl((cx + sx * 0.36, 0, 0.06), 0.06, 0.025, n=10)
    return finish("Proto_Rail", [piece(rod, smooth=50), piece(br, bevel=0.03, segs=2), piece(screws, bevel=0.01, segs=1)])


def slider():
    """A yellow slider riding the rod: a rounded block with a thumbscrew on top. The playhead's cross-bar (drawn by the
    site) joins the two sliders' inner faces (+z, desk) at the rod's height."""
    y = RAIL["y"]
    body = P("Accent")
    body.box(-0.36, 0.36, -0.3, 0.3, y - 0.26, y + 0.28)
    knob = P("Metal")
    knob.cyl((0, 0, y + 0.28), 0.13, 0.05, n=24)
    knob.cyl((0, 0, y + 0.33), 0.1, 0.12, n=24)
    return finish("Proto_Slider", [piece(body, bevel=0.06, segs=3), piece(knob, bevel=0.012, segs=1, smooth=50)])


def milestone():
    a = 0.3
    p = P("Graphite")
    p.prism([(0, -a), (a, 0), (0, a), (-a, 0)], 0, 0.12)
    return finish("Proto_Milestone", [piece(p, bevel=0.025, segs=2)])


def string_pin():
    head = P("Red")
    head.uvsphere((0, 0, 0.3), (0.065, 0.065, 0.065), seg=16, rings=10)
    needle = P("Metal")
    needle.cyl((0, 0, -0.05), 0.011, 0.31, n=8, caps=(True, False))
    return finish("Proto_StringPin", [piece(head, smooth=70), piece(needle, smooth=70)])


def prints():
    t = PL["title"]
    r = BD["risk"]
    w, d = BD["w"] / 2, BD["d"] / 2
    return [
        print_quad("Print_Floor", -OX + 0.02, OX - 0.02, Z0 + 0.02, Z1 - 0.02, FLOOR + 0.003),
        print_quad("Print_Title", t["x0"] + 0.03, t["x1"] - 0.03, t["z0"] + 0.03, t["z1"] - 0.03, HB + t["h"] + 0.003),
        print_quad("Print_Board", -w + 0.02, w - 0.02, -d + 0.02, d - 0.02, BD["h"] + 0.003),
        print_quad("Print_Risk", r["x0"] + 0.015, r["x1"] - 0.015, r["z0"] + 0.015, r["z1"] - 0.015,
                   BD["h"] + r["h"] + 0.003),
    ]


# ---------------------------------------------------------------- export and sheet


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT", export_texcoords=True, export_normals=True,
                              export_tangents=False)
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def sheet(plan, board_parts, smalls):
    """Tiles: the plan model, a corner of it close up, the board with its hardware placed, and each small part."""
    by = {o.name: o for o in plan + board_parts + smalls}
    made = []

    def put(name, loc, rz=0.0):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(rz))
        made.append(o)
        return o

    # The board's hardware, placed the way the site will: rails on both long edges, the playhead's sliders at day 76.
    tl = BD["timeline"]
    xm = (tl["x0"] + tl["x1"]) / 2
    xs = tl["x0"] + 76 * BD["day"]
    for z, rz in zip(RAIL["z"], (0, 180)):
        put("Proto_Rail", (xm, -z, BD["h"]))
        put("Proto_Slider", (xs, -z, BD["h"]), rz)
    for day in (8, 51, 165, 186, 195):
        put("Proto_Milestone", (tl["x0"] + day * BD["day"], 6.45, BD["h"]))
    for k in range(12):
        put("Proto_StringPin", (tl["x0"] + (k * 2 + 1) * BD["day"], 5.65 - k * 0.32, BD["h"]))
    studio = K.Studio(samples=48, exposure=0.6)
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name != "StudioFloor":
            o.hide_render = True
    cache = os.path.join(D.REPO, ".cache", "v5", "shms-tiles")
    os.makedirs(cache, exist_ok=True)
    shots = [
        ("plan model", plan, None, (30, 42)),
        ("plan corner: doors, windows, corridor end", plan, ((-OX - 1, -6, 0), (-8, 13, FLOOR + WH)), (35, 38)),
        ("board with rails, sliders, milestones, pins", board_parts + made, None, (20, 50)),
        ("board, the playhead at day 76", board_parts + made, ((xs - 4, -9.6, 0), (xs + 4, 9.6, 2)), (25, 45)),
        ("slider", [by["Proto_Slider"]], None, (60, 24)),
        ("milestone and string pin", [by["Proto_Milestone"], by["Proto_StringPin"]], None, (38, 26)),
    ]
    by["Proto_StringPin"].location = (0.8, 0, 0)
    paths = []
    for i, (label, objs, box, (az, el)) in enumerate(shots):
        for o in bpy.data.objects:
            if o.type == "MESH" and o.name != "StudioFloor":
                o.hide_render = o not in objs
        paths.append(studio.shoot(objs, os.path.join(cache, f"{i:02d}.png"), size=(720, 480), label=f"{i:02d}  {label}",
                                  az=az, el=el, box=box))
    K.compose(paths, os.path.join(D.REPO, ".cache", "v5", "shms-sheet.png"), cols=2)


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    plan = [plan_base(), plan_plate(), walls(), glass(), title_board()]
    board_parts = [board(), risk_card()]
    smalls = [rail(), slider(), milestone(), string_pin()]
    pr = prints()
    for o in plan + board_parts + smalls:
        lo, hi = K.bounds([o])
        print(f"PART {o.name:18s} {K.tris(o):6d} tris  x {lo.x:7.2f}..{hi.x:7.2f}  y {lo.y:7.2f}..{hi.y:7.2f}  "
              f"z {lo.z:6.3f}..{hi.z:6.3f}  mats {[m.name for m in o.data.materials]}")
    print("TOTAL", sum(K.tris(o) for o in plan + board_parts + smalls), "tris")
    if "--no-export" not in argv:
        src = os.path.join(D.REPO, ".cache", "v5", "models", "shms-kit.glb")
        export(plan + board_parts + smalls + pr, src)
        K.compress(src, os.path.join(D.REPO, "public", "v5", "models", "shms-kit.glb"))
    if "--no-sheet" not in argv:
        for o in pr:
            o.hide_render = True
        sheet(plan, board_parts + [pr[2], pr[3]], smalls)


if __name__ == "__main__":
    main()

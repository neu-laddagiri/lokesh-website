"""
The DS 3000 referee study's desk kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Every part is one object named Proto_<Name> at the world origin, modifiers applied, its origin at the centre of its
footprint on Z = 0 and its front toward -Y (three.js +Z). Materials are named by role so the site swaps in its own.

  Card     a referee's yellow card: 8 x 11 cm, 0.7 mm thick, 0.5 cm corners (the v4 desk's card, call-data.ts CARD),
           with a 0.1 mm edge round-over
  Board    a birch-ply base, 48 x 33.2 x 1.8 cm, its plies banded on the edges
  Felt     the green felt on the board, inset 0.6 cm; planar UVs 0..1 over its top (the site paints the chalk lines)
  Goal     a wire goal at the pitch's 1:250 (7.32 x 2.44 m), its mouth toward -X
  Bundle   20 match sheets (A6, 0.1 mm each), a little uneven; the top sheet's face is printable (UVs 0..1)
  Leaf     one sheet, the fixture list; printable top
  Rule     a 34 cm steel rule, 3 cm wide, 1.2 mm thick, with a hang hole; printable top (UVs 0..1)
  Jaw      a sliding stop that straddles the rule, with a knurled thumbscrew; its faces at x = +-0.45 are the index
  Bridge   the bar that joins the two jaws behind the rule, 1 cm long (the site stretches it along X)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_referee.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/referee-kit.glb, public/v5/models/referee-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/referee-sheet.png (every part, then the parts assembled as the story's last step).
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
    "CardFace": dict(color="#ffd400", roughness=0.3, coat=1.0, coat_roughness=0.08),
    "CardEdge": dict(color="#f4c000", roughness=0.46, coat=0.25, coat_roughness=0.35),
    "Ply": dict(color="#e3cc9f", roughness=0.78),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "Felt": dict(color="#2f6d3e", roughness=0.96),
    "GoalWhite": dict(color="#f3f1ea", roughness=0.4, coat=0.5),
    "Paper": dict(color="#f2efe6", roughness=0.86),
    "SheetPrint": dict(color="#f3f0e7", roughness=0.85),
    "LeafPrint": dict(color="#f1eee5", roughness=0.84),
    "Steel": dict(color="#c3c7cb", roughness=0.32, metallic=1.0),
    "RulePrint": dict(color="#cfd3d6", roughness=0.4, metallic=0.4),
    "Anodised": dict(color="#22252a", roughness=0.36, metallic=0.5, coat=0.45),
    "Knurl": dict(color="#b9bdc1", roughness=0.42, metallic=1.0),
}

CARD = dict(w=8.0, d=11.0, t=0.07, r=0.5, bevel=0.01)
BOARD = dict(w=48.0, d=33.2, t=1.8, r=0.8, plies=12)
FELT = dict(inset=0.6, t=0.12, r=0.35)
SHEET = dict(w=10.5, d=14.8, t=0.01, per=20)
RULE = dict(x0=-16.2, x1=17.8, w=3.0, t=0.12, r=0.25, hole_x=16.8, hole_r=0.28)
JAW = dict(x=0.9, y=4.4, z=1.2, slot_y=1.56, slot_z=0.16)
BRIDGE = dict(y=0.5, z=0.45)
GOAL = dict(w=7.32 / 2.5, h=2.44 / 2.5, deep=0.42, r=0.035)


# ---------- helpers ----------


def fill_slots(ob, role):
    """A boolean cutter leaves an empty material slot: give it a role."""
    me = ob.data
    for i, m in enumerate(me.materials):
        if m is None:
            me.materials[i] = K.MATS[role]


def by_normal(ob, up_role, side_role, thresh=0.7):
    """Faces facing up or down get up_role, the rest side_role."""
    me = ob.data
    names = [m.name for m in me.materials]
    for role in (up_role, side_role):
        if role not in names:
            me.materials.append(K.MATS[role])
            names.append(role)
    iu, isd = names.index(up_role), names.index(side_role)
    for p in me.polygons:
        p.material_index = iu if abs(p.normal.z) > thresh else isd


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


def rrect_ring(w, d, r, seg, z, inset=0.0):
    """A rounded rectangle's outline at height z, shrunk by `inset` on every side (for round-overs)."""
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


# ---------- parts ----------


def card():
    p = P("CardFace")
    p.prism(rrect(CARD["w"], CARD["d"], CARD["r"], seg=4), 0, CARD["t"])
    ob = piece(p, "card", bevel=CARD["bevel"], segs=2, angle=30, smooth=30)
    # Only the flat faces are glossy: the thin bevel and the side are the duller cut edge, so a stack of hundreds
    # reads as fine lines rather than bright and dark bands.
    by_normal(ob, "CardFace", "CardEdge", thresh=0.98)
    return finish("Proto_Card", [ob])


def board():
    """Birch ply: 12 plies, alternating light and dark on the edge, the top and bottom edges softly rounded."""
    w, d, t, r, n = BOARD["w"], BOARD["d"], BOARD["t"], BOARD["r"], BOARD["plies"]
    edge = 0.12
    seg = 6
    ply = t / n
    p = P("Ply")
    # Rings: bottom round-over, then one ring per ply boundary, then the top round-over.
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
    vr = [rrect_ring(w, d, r, seg, z, inset) for z, inset in rings]
    p.loft(vr, caps=(True, True))
    ob = piece(p, "board", smooth=40)
    # Band the straight sides by ply: odd plies dark.
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    return finish("Proto_Board", [ob])


def felt():
    w = BOARD["w"] - 2 * FELT["inset"]
    d = BOARD["d"] - 2 * FELT["inset"]
    t = FELT["t"]
    z0 = BOARD["t"]
    edge = 0.04
    rings = [(z0, 0.0), (z0 + t - edge, 0.0)]
    for k in range(1, 4):
        a = math.pi / 2 * k / 3
        rings.append((z0 + t - edge + edge * math.sin(a), edge - edge * math.cos(a)))
    p = P("Felt")
    p.loft([rrect_ring(w, d, FELT["r"], 5, z, inset) for z, inset in rings], caps=(True, True))
    ob = piece(p, "felt", smooth=40)
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return finish("Proto_Felt", [ob])


def goal():
    """Posts and crossbar, two back stanchions, a back bar and two ground bars, in white enamel wire. The goal line is
    at x = 0; the frame sits behind it toward +X (the site turns the one at the left end)."""
    W, H, Dp, r = GOAL["w"], GOAL["h"], GOAL["deep"], GOAL["r"]
    p = P("GoalWhite")
    y0, y1 = -W / 2, W / 2
    n = 8
    # Front frame: posts and crossbar, with round corners.
    p.tube([(0, y0, 0), (0, y0, H - r)], r, n=n, caps=(True, False))
    p.tube([(0, y1, 0), (0, y1, H - r)], r, n=n, caps=(True, False))
    arc = []
    for k in range(5):
        a = math.pi / 2 * k / 4
        arc.append((0, y0 + r - r * math.cos(a), H - r + r * math.sin(a)))
    p.tube(arc + [(0, y1 - r + r * math.cos(math.pi / 2 * k / 4), H - r + r * math.sin(math.pi / 2 * k / 4)) for k in range(4, -1, -1)], r, n=n, caps=(False, False))
    # Back stanchions from the crossbar ends down to the ground at the back.
    for y in (y0, y1):
        p.tube([(0, y, H - r), (Dp * 0.35, y, H - r * 1.5), (Dp, y, H * 0.35), (Dp, y, 0)], r * 0.8, n=n, caps=(False, True))
        p.tube([(0, y, r * 0.8), (Dp, y, r * 0.8)], r * 0.8, n=n)
    p.tube([(Dp, y0, r * 0.8), (Dp, y1, r * 0.8)], r * 0.8, n=n)
    return finish("Proto_Goal", [piece(p, "goal", smooth=60)])


def sheet_stack(name, count, role_top, seed):
    """`count` sheets, each a thin box nudged a little (paper never stacks perfectly), the top one's face printable."""
    rnd = random.Random(seed)
    w, d, t = SHEET["w"], SHEET["d"], SHEET["t"]
    objs = []
    for i in range(count):
        top = i == count - 1
        p = P("Paper")
        dx = 0.0 if top else rnd.uniform(-0.05, 0.05)
        dy = 0.0 if top else rnd.uniform(-0.05, 0.05)
        a = 0.0 if top else math.radians(rnd.uniform(-0.3, 0.3))
        ca, sa = math.cos(a), math.sin(a)
        pts = [(dx + x * ca - y * sa, dy + x * sa + y * ca) for x, y in [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]]
        p.prism(pts, i * t, (i + 1) * t)
        ob = piece(p, f"{name}_{i}", smooth=10)
        if top:
            faces_role(ob, lambda poly: poly.normal.z > 0.7, role_top)
        objs.append(ob)
    ob = finish(name, objs, normals="none")
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return ob


def bundle():
    return sheet_stack("Proto_Bundle", SHEET["per"], "SheetPrint", 7)


def leaf():
    return sheet_stack("Proto_Leaf", 1, "LeafPrint", 3)


def rule():
    x0, x1, w, t = RULE["x0"], RULE["x1"], RULE["w"], RULE["t"]
    L = x1 - x0
    p = P("Steel")
    p.prism(rrect(L, w, RULE["r"], seg=5, cx=(x0 + x1) / 2), 0, t)
    ob = piece(p, "rule", bevel=0.02, segs=2, angle=30, smooth=30)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=RULE["hole_r"], depth=1.0, location=(RULE["hole_x"], 0, t / 2))
    cutter = bpy.context.active_object
    D.boolean(ob, cutter)
    D.apply_all(ob)
    bpy.data.objects.remove(cutter)
    fill_slots(ob, "Steel")
    by_normal(ob, "RulePrint", "Steel", thresh=0.95)
    # Only the top prints: the bottom face goes back to steel.
    faces_role(ob, lambda poly: poly.normal.z < -0.9, "Steel")
    planar_uv(ob, x0, x1, -w / 2, w / 2)
    return finish("Proto_Rule", [ob])


def jaw():
    """An inverted U straddling the rule (the slot clears it by 0.6 mm a side), standing on the mat on both legs."""
    hx, Y, Z, sy, sz = JAW["x"] / 2, JAW["y"] / 2, JAW["z"], JAW["slot_y"], JAW["slot_z"]
    prof = [(-Y, 0), (-sy, 0), (-sy, sz), (sy, sz), (sy, 0), (Y, 0), (Y, Z), (-Y, Z)]
    body = P("Anodised")
    body.prism(prof, -hx, hx, axis="X")
    b = piece(body, "jaw", bevel=0.05, segs=2, angle=30, smooth=30)
    # The thumbscrew: a short neck and a knurled knob on top.
    screw = P("Knurl")
    screw.cyl((0, 0, Z - 0.02), 0.15, 0.16, n=20, caps=(False, False))
    n = 28
    lo, hi = Z + 0.14, Z + 0.56
    star = [(math.cos(2 * math.pi * i / (2 * n)) * (0.42 if i % 2 == 0 else 0.385), math.sin(2 * math.pi * i / (2 * n)) * (0.42 if i % 2 == 0 else 0.385)) for i in range(2 * n)]
    screw.prism(star, lo, hi)
    s = piece(screw, "screw", bevel=0.015, segs=1, angle=50, smooth=25)
    return finish("Proto_Jaw", [b, s])


def bridge():
    p = P("Anodised")
    p.box(-0.5, 0.5, -BRIDGE["y"] / 2, BRIDGE["y"] / 2, 0, BRIDGE["z"])
    return finish("Proto_Bridge", [piece(p, "bridge", bevel=0.05, segs=2, angle=30, smooth=30)])


PARTS = [card, board, felt, goal, bundle, leaf, rule, jaw, bridge]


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


# ---------- the assembled scene, for the sheet ----------

LAYOUT = dict(cols=(-10.0, 10.0), counts=(223, 197), gap=14, ledger=(-34.5, 6.0), rule_y=-21.0)


def assemble(by):
    """Linked copies laid out as the story's last step: columns of cards, the gap, the ledger, the rule and bracket."""
    made = []
    rnd = random.Random(11)

    def put(name, loc, rz=0.0, scale=None):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(rz))
        if scale:
            o.scale = scale
        o.hide_render = False
        made.append(o)
        return o

    top = BOARD["t"] + FELT["t"]
    put("Proto_Board", (0, 0, 0))
    put("Proto_Felt", (0, 0, 0))
    put("Proto_Goal", (21.0, 0, top))
    put("Proto_Goal", (-21.0, 0, top), rz=180)
    for x, n in zip(LAYOUT["cols"], LAYOUT["counts"]):
        for i in range(n):
            put("Proto_Card", (x + rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1), top + i * CARD["t"]), rz=rnd.uniform(-1.6, 1.6))
    for i in range(LAYOUT["gap"]):
        put("Proto_Card", (rnd.uniform(-0.08, 0.08), rnd.uniform(-0.08, 0.08), top + i * CARD["t"]), rz=rnd.uniform(-1.4, 1.4))
    lx, ly = LAYOUT["ledger"]
    put("Proto_Leaf", (lx, ly, 0))
    for i in range(19):
        put("Proto_Bundle", (lx + rnd.uniform(-0.12, 0.12), ly + rnd.uniform(-0.12, 0.12), SHEET["t"] + i * SHEET["per"] * SHEET["t"]), rz=rnd.uniform(-1.2, 1.2))
    ry = LAYOUT["rule_y"]
    put("Proto_Rule", (0, ry, 0))
    # The axis: -0.40 at x = -15, +0.20 at x = +15 (50 cm per card per match).
    ax = lambda v: -15 + (v + 0.4) * 50  # noqa: E731
    lo, hi = ax(-0.30), ax(0.04)
    put("Proto_Jaw", (lo - JAW["x"] / 2, ry, 0))
    put("Proto_Jaw", (hi + JAW["x"] / 2, ry, 0))
    put("Proto_Bridge", ((lo + hi) / 2, ry + 1.88, 0), scale=(hi - lo + 0.6, 1, 1))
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
        src = os.path.join(cache, "models", "referee-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "referee-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "referee-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Goal": (-40, 22), "Proto_Rule": (10, 40), "Proto_Jaw": (30, 24)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled: the last step", az=20, el=30))
    rule_parts = [o for o in made if o.data.name in ("Proto_Rule", "Proto_Jaw", "Proto_Bridge")]
    for o in made:
        o.hide_render = o not in rule_parts
    paths.append(studio.shoot(rule_parts, os.path.join(tiles, "21-rule.png"), size=(480, 380), label="rule, jaws at -0.30 and +0.04", az=0, el=40))
    K.compose(paths, os.path.join(cache, "referee-sheet.png"), cols=4)
    # A bigger look at the whole assembly.
    for o in made:
        o.hide_render = False
    studio.shoot(made, os.path.join(cache, "referee-assembled.png"), size=(1400, 1000), label="referee kit, assembled", az=18, el=32)


if __name__ == "__main__":
    main()

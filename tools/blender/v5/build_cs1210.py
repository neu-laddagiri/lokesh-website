"""
CS 1210's desk model for the v5 scroll story: the co-op search kept as a card file (1 unit = 1 cm; Z up here, Y up in
the glTF).

An open birch tray with box-jointed corners holds index cards on end, a follower block behind them. A steel label
holder on its front face takes a printed label. Guide cards (pressboard, the site's material) carry printed tabs, yellow
clips mark cards, and a graphite stand holds one card upright. Nothing on the model is a logo; the site paints the
plain prints.

The measurements live in src/components/v5/scenes/cs1210/kit.json, shared with the site, in three.js axes (x right, y
up, z toward the viewer); T() turns them into Blender's. Materials are named by role so the site swaps in its own.

  Tray      0.9 cm birch walls with box joints at the four corners (the end grain shows), a floor between them;
            centred on the origin, standing on Z = 0 (UVs along the grain, 20 cm to a unit)
  Holder    a steel frame with two rivets and the printable label behind its window, on the tray's front face, in
            the tray's own space (UVs 0..1 over the label)
  Follower  a birch block whose front face leans back with the cards, a finger notch in its top; origin at the foot
            of its front face
  Card      a 5 x 3 inch index card standing on its long edge; origin at the middle of its bottom edge (guide cards
            are the same card, thicker, in the site's pressboard)
  Tab       a guide card's tab, its front printable (UVs 0..1); origin at the middle of its foot, the card's top edge
  Clip      a yellow clip that rides a card's top edge; origin on the edge
  Stand     a graphite block with a slot leaning back 12 degrees; origin at the middle of its underside

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_cs1210.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/cs1210-kit.glb, public/v5/models/cs1210-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/cs1210-sheet.png (every part, then the file as the story ends) and .cache/v5/cs1210-assembled.png.
"""

import json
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

L = json.load(open(os.path.join(D.REPO, "src", "components", "v5", "scenes", "cs1210", "kit.json"), encoding="utf8"))

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Birch": dict(color="#e2c99a", roughness=0.62),
    "EndGrain": dict(color="#c7a06b", roughness=0.74),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "LabelPrint": dict(color="#f4f1ea", roughness=0.8),
    "Card": dict(color="#f3efe6", roughness=0.86),
    "Board": dict(color="#b5a595", roughness=0.84),
    "TabFace": dict(color="#b8a898", roughness=0.83),
    "Accent": dict(color="#ffd21f", roughness=0.3, coat=1.0, coat_roughness=0.08),
    "Graphite": dict(color="#4a5260", roughness=0.42, metallic=0.5),
}

TR, CD = L["tray"], L["card"]


def T(x, y, z):
    """three.js axes (x right, y up, z toward the viewer) to Blender's (x right, y away, z up)."""
    return Vector((x, -z, y))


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


def grain_uv(ob, along, unit=20.0):
    """Box-projected UVs with u along the grain (Blender axis `along`), `unit` cm to a UV unit."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    a = "xyz".index(along)
    for p in me.polygons:
        n = p.normal
        k = max(range(3), key=lambda i: abs(n[i]))
        b = next(i for i in range(3) if i not in (a, k)) if k != a else (a + 1) % 3
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co[a] / unit, co[b] / unit)


def face_uv(ob, pred, x0, x1, z0, z1):
    """UVs for an upright face (Blender X across, Blender Z up): u from x0 to x1, v from z0 (bottom) to z1 (top). The
    glTF exporter flips v, so the top of the face reads the top of the site's canvas. Other faces get (0, 0)."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        on = pred(p)
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if on:
                uv.data[li].uv = ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0))
            else:
                uv.data[li].uv = (0.0, 0.0)


def no_uv(ob):
    """A part without print still gets a UV layer, so every mesh in the kit has the same attributes."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")


def resmooth(ob, angle=35):
    """After a boolean: every face smooth, edges sharper than `angle` hard (as piece() leaves them)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(angle)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < lim
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()


def box3(p, x0, x1, y0, y1, z0, z1, role=None):
    """A box given in three.js axes."""
    a, b = T(x0, y0, z1), T(x1, y1, z0)
    return p.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), min(a.z, b.z), max(a.z, b.z), role)


def ring_prism(p, outer, inner, y0, y1, role=None):
    """A flat ring (two loops with the same number of points, in Blender X and Z) between Blender Y = y0 and y1."""
    bm = p.bm
    n = len(outer)
    lo_o = [bm.verts.new((x, y0, z)) for x, z in outer]
    hi_o = [bm.verts.new((x, y1, z)) for x, z in outer]
    lo_i = [bm.verts.new((x, y0, z)) for x, z in inner]
    hi_i = [bm.verts.new((x, y1, z)) for x, z in inner]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((lo_o[i], lo_o[j], hi_o[j], hi_o[i])))
        faces.append(bm.faces.new((hi_i[i], hi_i[j], lo_i[j], lo_i[i])))
        faces.append(bm.faces.new((lo_o[j], lo_o[i], lo_i[i], lo_i[j])))
        faces.append(bm.faces.new((hi_o[i], hi_o[j], hi_i[j], hi_i[i])))
    return p._done(faces, role)


# ---------- parts ----------


def tray():
    """Four walls with box joints: at each corner the rows alternate between the end wall's fingers (their end grain
    faces sideways) and the side wall's (theirs faces front or back). A floor fills the inside, flush underneath."""
    W, Lg, H, t, F, n = TR["w"], TR["l"], TR["h"], TR["wall"], TR["floor"], TR["fingers"]
    fh = H / n
    e = 0.045
    pieces = []

    def part(build, along, end_axis, end_at):
        p = P("Birch")
        build(p)
        ob = piece(p, "w", bevel=e, segs=2, angle=40, smooth=35)
        grain_uv(ob, along)
        if end_axis is not None:
            k = "xyz".index(end_axis)
            faces_role(ob, lambda poly: abs(poly.normal[k]) > 0.9 and abs(abs(poly.center[k]) - end_at) < 0.02, "EndGrain")
        pieces.append(ob)

    for sz in (-1, 1):
        z0, z1 = sorted((sz * (Lg / 2 - t), sz * Lg / 2))
        # The end wall between the sides, and its fingers in the even rows at both corners.
        part(lambda p: box3(p, -W / 2 + t, W / 2 - t, 0, H, z0, z1), "x", None, 0)
        for k in range(0, n, 2):
            for sx in (-1, 1):
                x0, x1 = sorted((sx * (W / 2 - t), sx * W / 2))
                part(lambda p, x0=x0, x1=x1, k=k: box3(p, x0, x1, k * fh, (k + 1) * fh, z0, z1), "x", "x", W / 2)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (W / 2 - t), sx * W / 2))
        part(lambda p: box3(p, x0, x1, 0, H, -Lg / 2 + t, Lg / 2 - t), "y", None, 0)
        for k in range(1, n, 2):
            for sz in (-1, 1):
                z0, z1 = sorted((sz * (Lg / 2 - t), sz * Lg / 2))
                part(lambda p, z0=z0, z1=z1, k=k: box3(p, x0, x1, k * fh, (k + 1) * fh, z0, z1), "y", "y", Lg / 2)
    # The floor, with its own grain along the tray.
    part(lambda p: box3(p, -W / 2 + t, W / 2 - t, 0.0, F, -Lg / 2 + t, Lg / 2 - t), "y", None, 0)
    return finish("Proto_Tray", pieces)


def holder():
    """The label holder: a steel frame on the front face, two rivets, and the label behind its window."""
    Hd = L["holder"]
    w, h, b, th, cy = Hd["w"], Hd["h"], Hd["border"], Hd["t"], Hd["y"]
    face = TR["l"] / 2  # the front face, three.js z
    p = P("Steel")
    outer = [(x, cy + z) for x, z in rrect(w, h, 0.16, seg=4)]
    inner = [(x, cy + z) for x, z in rrect(w - 2 * b, h - 2 * b, 0.07, seg=4)]
    ring_prism(p, outer, inner, -face - th, -face)
    for sx in (-1, 1):
        p.uvsphere(T(sx * (w / 2 - b / 2), cy, face + th), (0.085, 0.045, 0.085), seg=20, rings=8)
    frame_ob = piece(p, "holder", bevel=0.025, segs=2, angle=40, smooth=40)
    no_uv(frame_ob)
    lab = P("LabelPrint")
    lw, lh = w - b, h - b
    a, c = T(-lw / 2, cy - lh / 2, face + 0.012), T(lw / 2, cy + lh / 2, face + 0.012)
    lab.quad([(a.x, a.y, a.z), (c.x, a.y, a.z), (c.x, a.y, c.z), (a.x, a.y, c.z)])
    lab_ob = piece(lab, "label", smooth=10)
    face_uv(lab_ob, lambda poly: True, -lw / 2, lw / 2, cy - lh / 2, cy + lh / 2)
    # The frame has no print: give it the same UV layer name, so the join keeps one layer.
    ob = finish("Proto_Holder", [lab_ob, frame_ob])
    return ob


def follower():
    """The follower block: its front leans back with the cards (9 degrees), its back is upright, and a finger notch is
    cut into its top. Origin at the foot of the front face."""
    Fo = L["follower"]
    w, h, d = Fo["w"], Fo["h"], Fo["d"]
    lean = math.radians(9)
    top = h * math.tan(lean)
    # Profile in (three z, three y), extruded along x.
    prof = [(0.0, 0.0), (0.0 - top, h), (-d, h), (-d, 0.0)]
    p = P("Birch")
    pts = [(T(0, y, z).y, T(0, y, z).z) for z, y in prof]
    # prism along Blender X: _map("X", u, v, a) = (a, u, v), so the points are (Blender Y, Blender Z).
    p.prism(pts, -w / 2, w / 2, axis="X")
    ob = piece(p, "follower", bevel=0.07, segs=3, angle=40, smooth=35)
    cut = bpy.data.objects.new("notch", bpy.data.meshes.new("notch"))
    D.link(cut)
    cb = bmesh.new()
    bmesh.ops.create_cone(cb, cap_ends=True, segments=40, radius1=Fo["notch"], radius2=Fo["notch"], depth=d * 3,
                          matrix=Matrix.Translation(T(0, h + 0.35, -d / 2)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    cb.to_mesh(cut.data)
    cb.free()
    # The cut faces take the cutter's material: give it the block's, so no empty slot is added.
    cut.data.materials.append(K.MATS["Birch"])
    D.boolean(ob, cut)
    D.apply_all(ob)
    bpy.data.objects.remove(cut)
    resmooth(ob, 35)
    grain_uv(ob, "x")
    faces_role(ob, lambda poly: abs(poly.normal.x) > 0.9, "EndGrain")
    return finish("Proto_Follower", [ob])


def card():
    """A 5 x 3 inch index card on its long edge, corners rounded; origin at the middle of its bottom edge."""
    w, h, t, r = CD["w"], CD["h"], CD["t"], CD["r"]
    p = P("Card")
    # prism along Blender Y: _map("Y", u, v, a) = (u, a, v): points are (Blender X, Blender Z).
    p.prism(rrect(w, h, r, seg=4, cx=0.0, cy=h / 2), -t / 2, t / 2, axis="Y")
    ob = piece(p, "card", smooth=30)
    no_uv(ob)
    return finish("Proto_Card", [ob])


def tab():
    """A guide card's tab: a little narrower at the top, its top corners rounded; the front is printable."""
    Tb = L["tab"]
    w0, w1, h, r, t = Tb["w0"], Tb["w1"], Tb["h"], Tb["r"], Tb["t"]
    pts = [(-w0 / 2, 0.0), (w0 / 2, 0.0)]
    seg = 6
    # Right corner: an arc from the slanted side round to the top.
    for i in range(seg + 1):
        a = math.radians(0 + 90 * i / seg)
        pts.append((w1 / 2 - r + r * math.cos(a), h - r + r * math.sin(a)))
    for i in range(seg + 1):
        a = math.radians(90 + 90 * i / seg)
        pts.append((-w1 / 2 + r + r * math.cos(a), h - r + r * math.sin(a)))
    p = P("Board")
    p.prism(pts, -t / 2, t / 2, axis="Y")
    ob = piece(p, "tab", smooth=30)
    front = lambda poly: poly.normal.y < -0.9  # noqa: E731 (three.js +z is Blender -y)
    faces_role(ob, front, "TabFace")
    face_uv(ob, front, -w0 / 2, w0 / 2, 0.0, h)
    return finish("Proto_Tab", [ob])


def clip():
    """A clip that rides the card's top edge: an inverted U round the edge, legs down both faces."""
    C = L["clip"]
    w, drop, leg, gap, crown = C["w"], C["drop"], C["leg"], C["gap"], C["crown"]
    gi = gap / 2
    go = gi + leg
    seg = 10
    # Profile in (three z, three y): outside up the front, over the crown, down the back; then the inside back up.
    out = [(go, -drop)]
    cy_o = crown - go
    for i in range(seg + 1):
        a = math.radians(0 + 180 * i / seg)
        out.append((go * math.cos(a), cy_o + go * math.sin(a)))
    out.append((-go, -drop))
    inn = [(-gi, -drop)]
    for i in range(seg + 1):
        a = math.radians(180 - 180 * i / seg)
        inn.append((gi * math.cos(a), gi * math.sin(a)))
    inn.append((gi, -drop))
    prof = out + inn
    pts = [(T(0, y, z).y, T(0, y, z).z) for z, y in prof]
    p = P("Accent")
    p.prism(pts, -w / 2, w / 2, axis="X")
    ob = piece(p, "clip", bevel=0.02, segs=2, angle=40, smooth=50)
    no_uv(ob)
    return finish("Proto_Clip", [ob])


def stand():
    """A graphite block with a slot leaning back 12 degrees, cut right across it."""
    S = L["stand"]
    w, d, h = S["w"], S["d"], S["h"]
    p = P("Graphite")
    box3(p, -w / 2, w / 2, 0, h, -d / 2, d / 2)
    ob = piece(p, "stand", bevel=0.16, segs=4, angle=40, smooth=40)
    lean = math.radians(S["lean"])
    depth = S["depth"]
    extra = 0.6
    length = depth + extra
    # Down the slot from where it meets the top: toward +z (the card's top leans back, to -z).
    mid = depth / 2 - extra / 2
    centre = T(0, h - mid * math.cos(lean), mid * math.sin(lean))
    cut = bpy.data.objects.new("slot", bpy.data.meshes.new("slot"))
    D.link(cut)
    cb = bmesh.new()
    # Rotating about Blender X by -lean tips the cutter's top toward Blender +Y (three.js -z): leaning back.
    M = Matrix.Translation(centre) @ Matrix.Rotation(-lean, 4, "X") @ Matrix.Diagonal((w + 2, S["slot"], length, 1))
    bmesh.ops.create_cube(cb, size=1.0, matrix=M)
    cb.to_mesh(cut.data)
    cb.free()
    cut.data.materials.append(K.MATS["Graphite"])
    D.boolean(ob, cut)
    D.apply_all(ob)
    bpy.data.objects.remove(cut)
    resmooth(ob, 40)
    no_uv(ob)
    return finish("Proto_Stand", [ob])


PARTS = [tray, holder, follower, card, tab, clip, stand]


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


# ---------- the assembled file, for the sheet ----------


def assemble(by):
    """Copies laid out as the story ends: the course's guide card at the front, 132 cards leaning back, eleven clipped,
    the follower behind them, three guide cards parked at the back, and one card in the stand."""
    made = []
    lean = math.radians(9)
    Lg, t, F = TR["l"], TR["wall"], TR["floor"]

    def put(name, loc, rx=0.0, rz=0.0, sy=1.0):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (rx, 0, rz)
        o.scale = (1, sy, 1)
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Tray", (0, 0, 0))
    put("Proto_Holder", (0, 0, 0))
    zf = Lg / 2 - t - 0.25
    # Blender rotation about X by -lean tips the card's top toward +Y (three.js -z): leaning back.
    guide = L["tab"]["t"] / CD["t"]
    put("Proto_Card", T(0, F, zf), rx=-lean, sy=guide)
    put("Proto_Tab", T(-4.76, F + CD["h"] * math.cos(lean), zf - CD["h"] * math.sin(lean)), rx=-lean)
    clipped = {8, 19, 30, 41, 52, 63, 74, 85, 96, 107, 118}
    z = zf - 0.34
    for i in range(132):
        put("Proto_Card", T(0, F, z), rx=-lean)
        if i in clipped:
            put("Proto_Clip", T(3.8, F + CD["h"] * math.cos(lean), z - CD["h"] * math.sin(lean)), rx=-lean)
        z -= 0.22
    put("Proto_Follower", T(0, F, z - 0.02))
    for k, x in enumerate((-1.59, 1.59, 4.76)):
        zb = -Lg / 2 + t + CD["h"] * math.sin(lean) + 0.15 + (2 - k) * 0.34
        put("Proto_Card", T(0, F, zb), rx=-lean, sy=guide)
        put("Proto_Tab", T(x, F + CD["h"] * math.cos(lean), zb - CD["h"] * math.sin(lean)), rx=-lean)
    S = L["stand"]
    sx, sz = 16.0, 18.0
    put("Proto_Stand", T(sx, 0, sz))
    sl = math.radians(S["lean"])
    put("Proto_Card", T(sx, S["h"] - S["depth"] * math.cos(sl), sz + S["depth"] * math.sin(sl)), rx=-sl)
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
              f"mats {[m.name for m in ob.data.materials]}  uv {[u.name for u in ob.data.uv_layers]}")
        built.append(ob)
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "cs1210-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "cs1210-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "cs1210-tiles")
    os.makedirs(tiles, exist_ok=True)
    for f in os.listdir(tiles):
        os.remove(os.path.join(tiles, f))
    paths = []
    views = {"Proto_Tray": (24, 32), "Proto_Holder": (10, 8), "Proto_Follower": (30, 24), "Proto_Card": (16, 14),
             "Proto_Tab": (10, 10), "Proto_Clip": (40, 20), "Proto_Stand": (24, 22)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled: the last step", az=-22, el=28))
    Lg = TR["l"]
    box = (T(-8, 0, Lg / 2 + 1), T(8, 9.5, Lg / 2 - 9))
    paths.append(studio.shoot(made, os.path.join(tiles, "21-front.png"), size=(480, 380), label="the front: label, guide card", az=-14, el=16, box=box, floor_z=0))
    box = (T(-8, 0, -2), T(8, 10, -Lg / 2))
    paths.append(studio.shoot(made, os.path.join(tiles, "22-back.png"), size=(480, 380), label="the back: follower, parked guides", az=-30, el=30, box=box, floor_z=0))
    box = (T(10, 0, 21), T(22, 9, 15))
    paths.append(studio.shoot(made, os.path.join(tiles, "23-stand.png"), size=(480, 380), label="the stand", az=-10, el=14, box=box, floor_z=0))
    K.compose(paths, os.path.join(cache, "cs1210-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "cs1210-assembled.png"), size=(1400, 1000), label="CS 1210, assembled", az=-22, el=26)


if __name__ == "__main__":
    main()

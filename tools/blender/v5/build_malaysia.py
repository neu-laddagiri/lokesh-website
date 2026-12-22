"""
ECON 1115's Malaysia poster as a desk model for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

Sizes come from src/components/v5/scenes/malaysia/model.json (the site reads the same file). Parts that stand still are
built where they stand, origin at the world origin; parts the site moves or repeats are built at their own origin:

  Plinth     birch ply, 68 x 14.4 x 2.4 cm, 16 plies banded on the edges
  Ledge      a sloped ply strip along the front that carries the tape
  Tape       a paper strip on the ledge; its face is printable (UVs 0..1, v up the slope)
  Rail       a steel flat bar, the zero line, 2000 to 2026
  Standoffs  two steel posts under the rail
  EndL/EndR  ply boards at the rail's ends; their fronts are printable (the % of GDP scale)
  Rod        the plotter's steel rod, on two brackets
  Saving     a laser-cut ply plate, 1.6 x 0.3 cm, 1 cm tall (the site sets each year's height)
  Invest     the same plate in white
  Sleeve     a yellow sleeve that fits over a saving plate, 1 cm tall
  Deficit    a graphite tab that hangs 1 cm under its origin
  Band       a tracing-paper band in a graphite clip, full height
  Carriage   the plotter's carriage (origin on the rod's axis) and its arm up the slope
  Pen        the pen and its slider (origin at the tip), square to the tape

Every height the contact sheet assembles comes from src/lib/v5/malaysia.ts, parsed here so there is one copy.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_malaysia.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/malaysia-kit.glb, public/v5/models/malaysia-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/malaysia-sheet.png and .cache/v5/malaysia-assembled.png.
"""

import json
import math
import os
import re
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

M = json.load(open(os.path.join(K.REPO, "src", "components", "v5", "scenes", "malaysia", "model.json"), encoding="utf-8"))

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them. Instanced parts (the
# plates, sleeves and tabs) get roles of their own: the site gives them their own materials.
ROLES = {
    "Ply": dict(color="#e3cc9f", roughness=0.76),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "PlatePly": dict(color="#e0c596", roughness=0.72),
    "Burnt": dict(color="#5e4029", roughness=0.86),
    "White": dict(color="#f5f4f0", roughness=0.4, coat=0.3),
    "WhiteEdge": dict(color="#e2dfd6", roughness=0.45),
    "Accent": dict(color="#ffd21f", roughness=0.44),
    "AccentEdge": dict(color="#eebd00", roughness=0.5),
    "Graphite": dict(color="#3a3d44", roughness=0.5, metallic=0.15),
    "Clip": dict(color="#33363c", roughness=0.42, metallic=0.2),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "Anodised": dict(color="#2d3036", roughness=0.36, metallic=0.5, coat=0.4),
    "PenBody": dict(color="#1f2125", roughness=0.38, coat=0.5),
    "Tracing": dict(color="#f2f2ee", roughness=0.55),
    "Paper": dict(color="#f2efe6", roughness=0.86),
    "TapePrint": dict(color="#f4f1e8", roughness=0.84),
    "ScaleL": dict(color="#e5cfa3", roughness=0.77),
    "ScaleR": dict(color="#e6d0a4", roughness=0.78),
}

PITCH = M["pitch"]
PCT = M["cmPerPct"]


def B(x, y, z):
    """A point in the site's axes (three.js: Y up, +Z toward the viewer) as a Blender point (Z up, front toward -Y)."""
    return Vector((x, -z, y))


def box3(p, x0, x1, y0, y1, z0, z1, role=None):
    """A box given in the site's axes."""
    return p.box(x0, x1, -z1, -z0, y0, y1, role)


def roles_by(ob, pick, yes, no):
    """Faces where pick(poly) is true get role `yes`, the rest `no`."""
    me = ob.data
    names = [m.name for m in me.materials]
    for role in (yes, no):
        if role not in names:
            me.materials.append(K.MATS[role])
            names.append(role)
    iy, ino = names.index(yes), names.index(no)
    for poly in me.polygons:
        poly.material_index = iy if pick(poly) else ino


def uv_project(ob, fn):
    """UVs for every corner from fn(vertex co) -> (u, v), clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for poly in me.polygons:
        for li in poly.loop_indices:
            u, v = fn(me.vertices[me.loops[li].vertex_index].co)
            uv.data[li].uv = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))


# ---------- the ledge's slope (site axes) ----------

LG = M["ledge"]
TP = M["tape"]
SLOPE = math.atan2(LG["hBack"] - LG["hFront"], LG["zFront"] - LG["zBack"])
SIN, COS = math.sin(SLOPE), math.cos(SLOPE)
TOP = M["plinth"]["t"]


def tape_pt(s, lift=0.0):
    """(y, z) of a point on the ledge's top surface s cm up the slope from its front edge, lifted along the normal."""
    return (TOP + LG["hFront"] + s * SIN + lift * COS, LG["zFront"] - s * COS + lift * SIN)


# ---------- parts ----------


def plinth():
    pl = M["plinth"]
    w, d, t, r, n, edge = pl["w"], pl["d"], pl["t"], pl["r"], pl["plies"], pl["edge"]
    cy = -pl["z"]  # Blender y of its centre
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
    p.loft([[Vector((x, y, z)) for x, y in rrect(w - 2 * ins, d - 2 * ins, max(0.01, r - ins), 6, 0.0, cy)] for z, ins in rings])
    ob = piece(p, "plinth", smooth=40)
    me = ob.data
    names = [m.name for m in me.materials]
    if "PlyDark" not in names:
        me.materials.append(K.MATS["PlyDark"])
        names.append("PlyDark")
    dark = names.index("PlyDark")
    for poly in me.polygons:
        if abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1:
            poly.material_index = dark
    return finish("Proto_Plinth", [ob])


def ledge():
    yb, zb = TOP + LG["hBack"], LG["zBack"]
    yf, zf = TOP + LG["hFront"], LG["zFront"]
    prof = [(-zf, TOP), (-zf, yf), (-zb, yb), (-zb, TOP)]
    p = P("Ply")
    p.prism(prof, LG["x0"], LG["x1"], axis="X")
    ob = piece(p, "ledge", bevel=0.03, segs=2, angle=30, smooth=30)
    # The cut ends show their plies darker.
    roles_by(ob, lambda poly: abs(poly.normal.x) > 0.9, "PlyDark", "Ply")
    return finish("Proto_Ledge", [ob])


def tape():
    y0, z0 = tape_pt(TP["s0"])
    y1, z1 = tape_pt(TP["s1"])
    y2, z2 = tape_pt(TP["s1"], TP["t"])
    y3, z3 = tape_pt(TP["s0"], TP["t"])
    prof = [(-z0, y0), (-z1, y1), (-z2, y2), (-z3, y3)]
    p = P("Paper")
    p.prism(prof, TP["x0"], TP["x1"], axis="X")
    ob = piece(p, "tape", smooth=10)
    # The printed face points along the slope's normal: (0, -SIN, COS) in Blender.
    roles_by(ob, lambda poly: poly.normal.dot(Vector((0, -SIN, COS))) > 0.95, "TapePrint", "Paper")

    def uv(co):
        # s up the slope from the ledge's front edge, read back from the point's height.
        s = (co.z - TOP - LG["hFront"] - TP["t"] * COS) / SIN
        return (co.x - TP["x0"]) / (TP["x1"] - TP["x0"]), (s - TP["s0"]) / (TP["s1"] - TP["s0"])

    uv_project(ob, uv)
    return finish("Proto_Tape", [ob], normals="none")


def rail():
    r = M["rail"]
    p = P("Steel")
    box3(p, -r["half"], r["half"], r["bottom"], r["bottom"] + r["t"], r["z"] - r["d"] / 2, r["z"] + r["d"] / 2)
    return finish("Proto_Rail", [piece(p, "rail", bevel=0.03, segs=2, angle=30, smooth=30)])


def standoffs():
    so, r = M["standoff"], M["rail"]
    objs = []
    for x in so["x"]:
        p = P("Steel")
        p.cyl(B(x, TOP, r["z"]), so["r"], r["bottom"] - TOP, n=20)
        p.cyl(B(x, TOP, r["z"]), so["r"] + 0.22, 0.16, n=20)
        objs.append(piece(p, "standoff", smooth=40))
    return finish("Proto_Standoffs", objs)


def end_board(name, side, role):
    e, r = M["end"], M["rail"]
    x0, x1 = side * e["x"] - e["w"] / 2, side * e["x"] + e["w"] / 2
    zf, zb = r["z"] + e["t"] / 2, r["z"] - e["t"] / 2
    y0, y1 = TOP, TOP + e["h"]
    n = e["plies"]
    rings = []
    for k in range(n + 1):
        z = zf - (zf - zb) * k / n
        yb = -z
        rings.append([Vector((x0, yb, y0)), Vector((x1, yb, y0)), Vector((x1, yb, y1)), Vector((x0, yb, y1))])
    p = P("Ply")
    p.loft(rings, caps=(True, True))
    ob = piece(p, name.lower(), smooth=20)
    me = ob.data
    for m in ("PlyDark", role):
        if m not in [mm.name for mm in me.materials]:
            me.materials.append(K.MATS[m])
    names = [m.name for m in me.materials]
    i_dark, i_print = names.index("PlyDark"), names.index(role)
    ply = (zf - zb) / n
    for poly in me.polygons:
        if poly.normal.y < -0.9:
            poly.material_index = i_print
        elif abs(poly.normal.y) < 0.5 and int((-poly.center.y - zb) / ply) % 2 == 1:
            poly.material_index = i_dark

    def uv(co):
        return (co.x - x0) / (x1 - x0), (co.z - y0) / (y1 - y0)

    uv_project(ob, uv)
    return finish(name, [ob], normals="none")


def rod():
    rd = M["rod"]
    p = P("Steel")
    p.cyl(B(rd["x0"], rd["y"], rd["z"]), rd["r"], rd["x1"] - rd["x0"], n=18, axis=(1, 0, 0))
    rodp = piece(p, "rod", smooth=40)
    q = P("Anodised")
    for x in (-rd["bracket"], rd["bracket"]):
        box3(q, x - 0.4, x + 0.4, TOP, rd["y"] + 0.42, rd["z"] - 0.45, rd["z"] + 0.45)
    brackets = piece(q, "brackets", bevel=0.05, segs=2, angle=30, smooth=30)
    return finish("Proto_Rod", [rodp, brackets])


def plate(name, w, t, r, face, edge, y0=0.0, y1=1.0):
    p = P(face)
    p.prism(rrect(w, t, r, seg=3), y0, y1, axis="Z")
    ob = piece(p, name.lower(), smooth=40)
    roles_by(ob, lambda poly: abs(poly.normal.y) > 0.9, face, edge)
    return finish(name, [ob])


def saving():
    pl = M["plate"]
    return plate("Proto_Saving", pl["w"], pl["t"], pl["r"], "PlatePly", "Burnt")


def invest():
    pl = M["plate"]
    return plate("Proto_Invest", pl["w"], pl["t"], pl["r"], "White", "WhiteEdge")


def sleeve():
    s = M["sleeve"]
    return plate("Proto_Sleeve", s["w"], s["t"], s["r"], "Accent", "AccentEdge")


def deficit():
    t = M["tab"]
    p = P("Graphite")
    p.prism(rrect(t["w"], t["t"], t["r"], seg=3), -1.0, 0.0, axis="Z")
    return finish("Proto_Deficit", [piece(p, "deficit", smooth=40)])


def band():
    b = M["band"]
    p = P("Tracing")
    box3(p, -b["w"] / 2, b["w"] / 2, 0.2, b["h"], -b["t"] / 2, b["t"] / 2)
    sheet = piece(p, "sheet", smooth=10)
    q = P("Clip")
    box3(q, -b["w"] / 2 - 0.06, b["w"] / 2 + 0.06, 0.0, 0.7, -0.22, 0.22)
    clip = piece(q, "clip", bevel=0.04, segs=2, angle=30, smooth=30)
    return finish("Proto_Band", [sheet, clip])


def carriage():
    """Origin on the rod's axis. A block rides the rod; the arm runs from its top up the slope, 1.2 cm over the tape."""
    rd, arm = M["rod"], M["arm"]
    p = P("Anodised")
    box3(p, -0.7, 0.7, -0.45, 0.85, -0.5, 0.5)
    block = piece(p, "block", bevel=0.06, segs=2, angle=30, smooth=30)

    def arm_pt(s):
        y, z = tape_pt(s, TP["t"] + arm["h"])
        return B(0.0, y - rd["y"], z - rd["z"])

    q = P("Steel")
    # Along the slope (Blender: (0, COS, SIN)), its flat face square to the tape's normal (Blender: (0, -SIN, COS)).
    q.bar(arm_pt(arm["s0"]), arm_pt(arm["s1"]), arm["w"], arm["t"], up=Vector((0, -SIN, COS)), caps=True)
    bar = piece(q, "arm", bevel=0.02, segs=1, angle=30, smooth=30)
    return finish("Proto_Carriage", [block, bar])


def pen():
    """Origin at the tip, which touches the tape; the pen stands square to the tape, its slider around the arm."""
    arm = M["arm"]
    nb = Vector((0, -SIN, COS))  # the tape's normal, Blender axes
    along = Vector((0, COS, SIN))  # up the slope
    tip = P("Steel")
    tip.cyl(Vector((0, 0, 0)), 0.025, 0.28, n=16, axis=nb, r2=0.1)
    t = piece(tip, "tip", smooth=50)
    body = P("PenBody")
    body.cyl(nb * 0.28, 0.13, arm["h"] - 0.28 - 0.16, n=18, axis=nb, caps=(True, False))
    b = piece(body, "body", smooth=50)
    sl = P("Anodised")
    sl.bar(nb * (arm["h"] - 0.17), nb * (arm["h"] + 0.19), 0.66, 0.6, up=along, caps=True)
    s = piece(sl, "slider", bevel=0.04, segs=2, angle=30, smooth=30)
    return finish("Proto_Pen", [t, b, s])


PARTS = [plinth, ledge, tape, rail, standoffs, lambda: end_board("Proto_EndL", -1, "ScaleL"),
         lambda: end_board("Proto_EndR", 1, "ScaleR"), rod, saving, invest, sleeve, deficit, band, carriage, pen]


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


def series():
    """The poster's readings, from src/lib/v5/malaysia.ts (one copy of the data)."""
    src = open(os.path.join(K.REPO, "src", "lib", "v5", "malaysia.ts"), encoding="utf-8").read()
    out = {}
    for name in ("saving", "investment", "government", "gdp"):
        m = re.search(name + r":\s*\[([^\]]*)\]", src)
        out[name] = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", m.group(1))]
    return out


def assemble(by):
    """Linked copies placed as the story's last step: every plate, sleeve and tab, the bands, the plotter at 2026."""
    s = series()
    n = len(s["saving"])
    r, pl = M["rail"], M["plate"]
    zero = r["bottom"] + r["t"]
    made = [by[k] for k in ("Proto_Plinth", "Proto_Ledge", "Proto_Tape", "Proto_Rail", "Proto_Standoffs", "Proto_EndL", "Proto_EndR", "Proto_Rod")]

    def put(name, x, y, z, sy=1.0):
        src = by[name]
        o = bpy.data.objects.new(name + "_copy", src.data)
        D.link(o)
        o.location = B(x, y, z)
        o.scale = (1, 1, sy)
        made.append(o)
        return o

    for i in range(n):
        x = (i - (n - 1) / 2) * PITCH
        S, I, G = s["saving"][i], s["investment"][i], s["government"][i]
        put("Proto_Saving", x, zero, r["z"] - pl["gap"], S * PCT)
        put("Proto_Invest", x, zero, r["z"] + pl["gap"], I * PCT)
        if S > I:
            put("Proto_Sleeve", x, zero + I * PCT, r["z"] - pl["gap"], (S - I) * PCT)
        if G < 0:
            put("Proto_Deficit", x, r["bottom"], r["z"], -G * PCT)
    for year in (2009, 2020):
        put("Proto_Band", (year - 2000 - (n - 1) / 2) * PITCH, TOP, M["band"]["z"])
    gx = (n - 1) / 2 * PITCH
    g = M["gdp"]
    v = g["vLo"] + (s["gdp"][-1] - g["lo"]) / (g["hi"] - g["lo"]) * (g["vHi"] - g["vLo"])
    y, z = tape_pt(TP["s0"] + v, TP["t"])
    put("Proto_Pen", gx, y, z)
    put("Proto_Carriage", gx, M["rod"]["y"], M["rod"]["z"])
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
        src = os.path.join(cache, "models", "malaysia-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "malaysia-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "malaysia-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Tape": (10, 50), "Proto_Rail": (10, 30), "Proto_Rod": (10, 30), "Proto_Pen": (40, 20), "Proto_Carriage": (50, 24)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    for o in made:
        o.hide_render = False
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled: the last step", az=22, el=18))
    K.compose(paths, os.path.join(cache, "malaysia-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "malaysia-assembled.png"), size=(1600, 900), label="Malaysia model, assembled", az=20, el=16)
    studio.shoot(made, os.path.join(cache, "malaysia-front.png"), size=(1600, 900), label="front", az=0, el=6)


if __name__ == "__main__":
    main()

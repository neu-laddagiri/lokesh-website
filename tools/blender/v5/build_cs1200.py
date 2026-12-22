"""
CS 1200's desk model for the v5 scroll story: the seminar counted on a bead frame (1 unit = 1 cm; Z up here, Y up in
the glTF).

A birch frame on a ply base holds three steel rods. The bottom rod carries 14 white week beads, the middle rod 7 glass
drops on rings (the Odyssey droplets), and the top rod is the repository: it splits into a hinged branch and joins
again, and carries one yellow bead. In front of the frame lie a cork pad, where three slips are pinned (the campus
resource commitments), and the title plate. Nothing on the model is a logo; the site paints the plain print.

The measurements live in src/components/v5/scenes/cs1200/abacus.json, shared with the site, in three.js axes (x right,
y up, z toward the viewer); T() turns them into Blender's. Static parts are exported where they stand; the parts the
site moves have their own origin (noted below). Materials are named by role so the site swaps in its own.

  Base      birch ply, 62 x 20 x 2.4 cm, banded edges, a printable top (UVs 0..1 over the top)
  Frame     two uprights and a top bar in solid birch (UVs along the grain, 20 cm to a unit)
  Rods      the three steel rods with ferrules, and on the repository rod the two joints of the branch
  WeekBead  a white barrel bead, 2.7 cm long, its hole along X; origin at its centre
  Drop      a glass drop on a ring; origin on the rod's axis
  Branch    the branch: out of the rod at the split, up 4 cm, level, and down into the joint at the merge; origin at the
            split, on the rod's axis (it turns there)
  Bead      the yellow bead, its hole along X; origin at its centre
  Cork      the cork pad
  Slip      a paper slip, printable top; origin at the centre of its underside
  Pin       a map pin with a graphite head; origin at its tip
  Plate     the title plate, graphite, printable top

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_cs1200.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/cs1200-kit.glb, public/v5/models/cs1200-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/cs1200-sheet.png (every part, then the model as the story ends) and .cache/v5/cs1200-assembled.png.
"""

import json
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

L = json.load(open(os.path.join(D.REPO, "src", "components", "v5", "scenes", "cs1200", "abacus.json"), encoding="utf8"))

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Birch": dict(color="#e6d3ad", roughness=0.7),
    "Ply": dict(color="#e3cc9f", roughness=0.78),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "Frame": dict(color="#dcc192", roughness=0.62),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "WeekBead": dict(color="#f1efe9", roughness=0.35, coat=0.6, coat_roughness=0.2),
    "Glass": dict(color="#dbe9ee", roughness=0.05),
    "Bead": dict(color="#ffd21f", roughness=0.3, coat=1.0, coat_roughness=0.08),
    "Cork": dict(color="#b88a58", roughness=0.92),
    "SlipPrint": dict(color="#f6f4ee", roughness=0.85),
    "Paper": dict(color="#f2f0ea", roughness=0.87),
    "PinHead": dict(color="#4a5260", roughness=0.25, coat=1.0, coat_roughness=0.05),
    "Needle": dict(color="#c4c7cb", roughness=0.2, metallic=1.0),
    "PlatePrint": dict(color="#55606e", roughness=0.4, metallic=0.5),
    "Graphite": dict(color="#4a5260", roughness=0.42, metallic=0.5),
}

BT = L["base"]["t"]
RZ = L["rods"]["z"]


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


def planar_uv(ob, x0, x1, y0, y1):
    """UVs for every corner: u across Blender X from x0 to x1, v across Blender Y from y0 to y1, clamped to 0..1."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            u = min(1.0, max(0.0, (co.x - x0) / (x1 - x0)))
            v = min(1.0, max(0.0, (co.y - y0) / (y1 - y0)))
            uv.data[li].uv = (u, v)


def grain_uv(ob, along, unit=20.0):
    """Box-projected UVs with u along the grain (Blender axis `along`), `unit` cm to a UV unit."""
    me = ob.data
    uv = me.uv_layers.new(name="UVMap") if not me.uv_layers else me.uv_layers[0]
    a = "xyz".index(along)
    for p in me.polygons:
        n = p.normal
        # Across the grain: the axis that is neither the grain nor the face's normal.
        k = max(range(3), key=lambda i: abs(n[i]))
        b = next(i for i in range(3) if i not in (a, k)) if k != a else (a + 1) % 3
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co[a] / unit, co[b] / unit)


def no_uv(ob):
    """A part without print still gets a UV layer, so every mesh in the kit has the same attributes."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")


def rrect_ring(w, d, r, seg, z, inset=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


def closed_loft(p, rings, role=None):
    """Rings joined in a loop (the last back to the first): a closed surface such as a bead with its hole."""
    bm = p.bm
    rows = [[bm.verts.new(Vector(v)) for v in ring] for ring in rings]
    n = len(rows[0])
    faces = []
    for k in range(len(rows)):
        A, B = rows[k], rows[(k + 1) % len(rows)]
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((A[i], A[j], B[j], B[i])))
    return p._done(faces, role)


def bez(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def branch_path(n=20):
    """The branch's centreline from the split (u along the rod, v up from its axis): out of the rod, up, level, and
    back down into the rod at the merge, leaving and arriving along it. layout.ts draws the same curve for the bead."""
    B = L["branch"]
    span, h, b = B["m"] - B["s"], B["rise"], B["bend"]
    up = bez((0.0, 0.0), (0.5 * b, 0.0), (0.5 * b, h), (b, h), n)
    down = bez((span - b, h), (span - 0.5 * b, h), (span - 0.5 * b, 0.0), (span, 0.0), n)
    return up + down


def barrel(role, R, ln, hole, n=36):
    """A barrel bead centred on the origin, its hole along X: a closed surface (outside, ends, hole)."""
    re = R * 0.8
    p = P(role)
    e = min(0.08, ln * 0.04)
    prof = [(-ln / 2, hole), (-ln / 2, re - 2 * e), (-ln / 2 + e, re - 0.25 * e)]
    m = 12
    for i in range(1, m):
        x = -ln / 2 + 1.5 * e + (ln - 3 * e) * i / m
        k = 2 * x / ln
        prof.append((x, re + (R - re) * (1 - k * k)))
    prof += [(ln / 2 - e, re - 0.25 * e), (ln / 2, re - 2 * e), (ln / 2, hole)]
    closed_loft(p, [p.ring_pts(T(x, 0, 0), (1, 0, 0), rr, n) for x, rr in prof])
    return p


# ---------- parts ----------


def base():
    """Birch ply: banded plies on the edges, softly rounded top and bottom edges, a printable top."""
    B = L["base"]
    w, d, t, r, n = B["w"], B["d"], B["t"], B["r"], B["plies"]
    edge = 0.14
    seg = 6
    ply = t / n
    p = P("Ply")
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
    p.loft([rrect_ring(w, d, r, seg, z, inset) for z, inset in rings], caps=(True, True))
    ob = piece(p, "base", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    faces_role(ob, lambda poly: poly.normal.z > 0.99 and poly.center.z > t - 0.01, "Birch")
    planar_uv(ob, -w / 2, w / 2, -d / 2, d / 2)
    return finish("Proto_Base", [ob])


def frame():
    """Two uprights and a top bar, solid birch with eased edges, the rods' holes hidden by their ferrules."""
    F = L["frame"]
    inner, u, top, bar = F["inner"] / 2, F["upright"], F["top"], F["bar"]
    y0, y1 = -F["z1"], -F["z0"]
    pieces = []
    for sx in (-1, 1):
        p = P("Frame")
        x0, x1 = sorted((sx * inner, sx * (inner + u)))
        p.box(x0, x1, y0, y1, BT, top)
        ob = piece(p, "upright", bevel=F["r"], segs=3, angle=30, smooth=35)
        grain_uv(ob, "z")
        pieces.append(ob)
    p = P("Frame")
    p.box(-(inner + u), inner + u, y0, y1, top, top + bar)
    ob = piece(p, "bar", bevel=F["r"], segs=3, angle=30, smooth=35)
    grain_uv(ob, "x")
    pieces.append(ob)
    return finish("Proto_Frame", pieces)


def rods():
    """The three rods, set 0.4 cm into the uprights, a ferrule where each enters; on the repository rod, the joints
    where the branch leaves (it turns about the first) and comes back."""
    R, B = L["rods"], L["branch"]
    inner = L["frame"]["inner"] / 2
    p = P("Steel")
    n = 28
    for key in ("weeks", "drops", "repo"):
        y = R[key]
        p.cyl(T(-inner - 0.4, y, RZ), R["r"], 2 * inner + 0.8, n=n, axis=(1, 0, 0))
        for sx in (-1, 1):
            # A ferrule: a short collar against the upright's face, eased at its edge.
            x0 = sx * inner - (0.22 if sx > 0 else 0.0)
            p.cyl(T(x0, y, RZ), R["ferrule"], 0.22, n=n, axis=(1, 0, 0))
    y = R["repo"]
    lx, ld, lu = B["lump"]
    for x, dx in ((B["s"], 0.1), (B["m"], -0.1)):
        p.uvsphere(T(x + dx, y + 0.08, RZ), (lx, ld, lu), seg=28, rings=14)
    ob = piece(p, "rods", smooth=40)
    no_uv(ob)
    return finish("Proto_Rods", [ob])


def week_bead():
    W = L["weekBead"]
    ob = piece(barrel("WeekBead", W["r"], W["len"], W["hole"], n=40), "weekbead", smooth=50)
    no_uv(ob)
    return finish("Proto_WeekBead", [ob])


def bead():
    Bd = L["bead"]
    ob = piece(barrel("Bead", Bd["r"], Bd["len"], Bd["hole"], n=40), "bead", smooth=50)
    no_uv(ob)
    return finish("Proto_Bead", [ob])


def drop():
    """A glass drop on a ring. Origin on the rod's axis: the ring goes round the rod, a short wire runs down to a
    steel cap, and the drop hangs from the cap, pointed at the top like a drop of water."""
    Dd = L["drop"]
    top, H, R = Dd["top"], Dd["h"], Dd["r"]
    glass = P("Glass")
    k = R / 0.7698  # sin(t) * sin(t / 2) peaks at about 0.7698
    m = 44
    rings = []
    for i in range(1, m):
        t = math.pi * i / m
        rr = k * math.sin(t) * math.sin(t / 2)
        yy = -top - H * (1 - math.cos(t)) / 2
        rings.append(glass.ring_pts(T(0, yy, 0), (0, 0, 1), rr, 32))
    glass.loft(rings, caps=(True, True))
    g = piece(glass, "glass", smooth=70)
    steel = P("Steel")
    cap_lo, cap_hi = -top - 0.08, -top + 0.22
    steel.cyl(T(0, cap_lo, 0), 0.2, cap_hi - cap_lo, n=24, axis=(0, 0, 1))
    steel.uvsphere(T(0, cap_hi, 0), (0.2, 0.2, 0.09), seg=24, rings=8)
    ring_r, wire = Dd["ring"], Dd["wire"]
    loop = [T(0, ring_r * math.sin(2 * math.pi * i / 36), ring_r * math.cos(2 * math.pi * i / 36)) for i in range(37)]
    steel.tube(loop, wire, n=10, caps=(False, False))
    steel.tube([T(0, -ring_r, 0), T(0, cap_hi + 0.05, 0)], wire, n=10, caps=(False, False))
    s = piece(steel, "ring", smooth=60)
    ob = finish("Proto_Drop", [g, s])
    no_uv(ob)
    return ob


def branch():
    """The branch, in its own frame: origin at the split on the rod's axis, the rod along +X."""
    B = L["branch"]
    p = P("Steel")
    p.tube([T(u, v, 0) for u, v in branch_path(20)], B["r"], n=20, caps=(True, True))
    ob = piece(p, "branch", smooth=45)
    no_uv(ob)
    return finish("Proto_Branch", [ob])


def cork():
    C = L["cork"]
    w, d = C["x1"] - C["x0"], C["z1"] - C["z0"]
    cx, cz = (C["x0"] + C["x1"]) / 2, (C["z0"] + C["z1"]) / 2
    p = P("Cork")
    p.prism(rrect(w, d, 0.5, seg=4, cx=cx, cy=-cz), BT, BT + C["t"])
    ob = piece(p, "cork", bevel=0.06, segs=2, angle=30, smooth=30)
    planar_uv(ob, C["x0"], C["x1"], -C["z1"], -C["z0"])
    return finish("Proto_Cork", [ob])


def slip():
    S = L["slip"]
    p = P("Paper")
    p.box(-S["w"] / 2, S["w"] / 2, -S["d"] / 2, S["d"] / 2, 0, S["t"])
    ob = piece(p, "slip", smooth=10)
    faces_role(ob, lambda poly: poly.normal.z > 0.9, "SlipPrint")
    planar_uv(ob, -S["w"] / 2, S["w"] / 2, -S["d"] / 2, S["d"] / 2)
    return finish("Proto_Slip", [ob])


def pin():
    """The v5 map pin (build_pin.py), here with a graphite head: a 0.9 cm head on a flared collar, a steel needle, its
    tip at the origin."""
    Pn = L["pin"]
    height, hr, nr = Pn["h"], Pn["head"], Pn["needle"]
    tip = 0.16
    head = P("PinHead")
    head.uvsphere((0, 0, height - hr), (hr, hr, hr), seg=32, rings=16)
    n = 28
    rings = [(1.56, 0.07), (1.6, 0.085), (1.66, 0.115), (1.72, 0.16), (1.79, 0.21)]
    head.loft([head.ring_pts(Vector((0, 0, z)), (0, 0, 1), r, n) for z, r in rings], caps=(True, False))
    steel = P("Needle")
    steel.cyl((0, 0, tip), nr, 1.6 - tip, n=12, caps=(False, False))
    bm = steel.bm
    ring = [bm.verts.new(v) for v in steel.ring_pts(Vector((0, 0, tip)), (0, 0, 1), nr, 12, phase=math.pi / 12)]
    apex = bm.verts.new((0, 0, 0))
    steel._done([bm.faces.new((ring[(i + 1) % 12], ring[i], apex)) for i in range(12)], None)
    ob = finish("Proto_Pin", [piece(head, smooth=60), piece(steel, smooth=60)])
    no_uv(ob)
    return ob


def plate():
    """The title plate: graphite anodised aluminium (the course's colour), its top printable."""
    Pl = L["plate"]
    w, d = Pl["x1"] - Pl["x0"], Pl["z1"] - Pl["z0"]
    cx, cz = (Pl["x0"] + Pl["x1"]) / 2, (Pl["z0"] + Pl["z1"]) / 2
    p = P("Graphite")
    p.prism(rrect(w, d, 0.3, seg=4, cx=cx, cy=-cz), BT, BT + Pl["t"])
    ob = piece(p, "plate", bevel=0.04, segs=2, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.z > 0.98, "PlatePrint")
    planar_uv(ob, Pl["x0"], Pl["x1"], -Pl["z1"], -Pl["z0"])
    return finish("Proto_Plate", [ob])


PARTS = [base, frame, rods, week_bead, drop, branch, bead, cork, slip, pin, plate]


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


def assemble(by):
    """Copies laid out as the story ends: every bead counted to the right, the branch down in its joint, three slips
    pinned."""
    made = []

    def put(name, loc):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.hide_render = False
        made.append(o)
        return o

    for name in ("Proto_Base", "Proto_Frame", "Proto_Rods", "Proto_Cork", "Proto_Plate"):
        put(name, (0, 0, 0))
    inner = L["frame"]["inner"] / 2
    R, W, Dd, B = L["rods"], L["weekBead"], L["drop"], L["branch"]
    for k in range(W["count"]):
        put("Proto_WeekBead", T(inner - W["len"] / 2 - W["len"] * k, R["weeks"], RZ))
    for j in range(Dd["count"]):
        put("Proto_Drop", T(inner - Dd["edge"] - Dd["pitch"] * j, R["drops"], RZ))
    put("Proto_Branch", T(B["s"], R["repo"], RZ))
    put("Proto_Bead", T(L["bead"]["end"], R["repo"], RZ))
    S, C = L["slip"], L["cork"]
    for x in S["x"]:
        put("Proto_Slip", T(x, BT + C["t"], S["z"]))
        put("Proto_Pin", T(x, BT + C["t"] + S["t"] - L["pin"]["sink"], S["pinZ"]))
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    # The check renders see through the glass (the site draws its own).
    bsdf = K.MATS["Glass"].node_tree.nodes.get("Principled BSDF")
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 1.0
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
        src = os.path.join(cache, "models", "cs1200-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "cs1200-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "cs1200-tiles")
    os.makedirs(tiles, exist_ok=True)
    for f in os.listdir(tiles):
        os.remove(os.path.join(tiles, f))
    paths = []
    views = {"Proto_Base": (20, 30), "Proto_Frame": (16, 14), "Proto_Rods": (12, 16), "Proto_Branch": (6, 10),
             "Proto_Drop": (30, 12), "Proto_Plate": (15, 40)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    paths.append(studio.shoot(made, os.path.join(tiles, "20-assembled.png"), size=(480, 380), label="assembled: the last step", az=12, el=16))
    R, B = L["rods"], L["branch"]
    box = (T(B["s"] - 1.5, R["repo"] - 1.5, RZ + 1.0), T(B["m"] + 1.5, R["repo"] + B["rise"] + 1.0, RZ - 1.0))
    paths.append(studio.shoot(made, os.path.join(tiles, "21-branch.png"), size=(480, 380), label="the repository rod, merged", az=4, el=6, box=box, floor_z=0))
    box = (T(4, R["drops"] - 4.2, RZ + 1.2), T(25, R["drops"] + 0.8, RZ - 1.2))
    paths.append(studio.shoot(made, os.path.join(tiles, "22-drops.png"), size=(480, 380), label="seven drops", az=8, el=8, box=box, floor_z=0))
    C = L["cork"]
    box = (T(C["x0"], BT, C["z1"]), T(C["x1"], BT + 3.4, C["z0"]))
    paths.append(studio.shoot(made, os.path.join(tiles, "23-cork.png"), size=(480, 380), label="the cork pad", az=6, el=42, box=box, floor_z=0))
    K.compose(paths, os.path.join(cache, "cs1200-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "cs1200-assembled.png"), size=(1400, 1000), label="CS 1200, assembled", az=14, el=16)


if __name__ == "__main__":
    main()

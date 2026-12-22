"""
The complaint archive for the v5 banking story (DS 2500, CFPB complaints): a seven-drawer card cabinet in birch ply,
its drawers, label cards, followers, the complaint slips and the guide cards, built at real size (1 unit = 1 cm).
Blender is Z-up with fronts facing -Y; the glTF exporter writes Y-up with fronts facing +Z.

Proportions are an ordinary library card catalogue's: 3 x 5 inch cards (12.7 x 7.6 cm) standing on edge, about
1,000 to a drawer, a brass label frame and cup pull on each front, a follower block behind the cards. Wood is birch
plywood: veneer faces carry a grain UV (20 cm per unit), cut edges carry a ply UV (one ply, 1.5 mm, per V unit), so
the site can stripe the edges like real ply.

Parts (each one object named Proto_<Name> at the origin, transforms and modifiers applied):
    Cabinet     the case: seven bays in a row, front plane at Y = 0, back at +Y, on Z = 0
    Drawer      front, box and hardware; origin at the centre of the front's outer face line, Z = 0 at its bottom
    LabelCard   the card in the label frame, centred on its origin, front face -Y (UV 0..1 for printing)
    Follower    the block behind the cards; origin at the centre of its front face's bottom edge
    Slip        one complaint slip; origin at its bottom centre; the top 0.9 cm is the colour band
    Divider     a pressboard guide card, slip-sized; origin at its bottom centre
    Tab         a guide card's tab; origin at its bottom centre; front face printable (UV 0..1)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_banking.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/banking-kit.glb, public/v5/models/banking-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/banking-sheet.png (every part, plus the cabinet assembled with three drawers out and filled).
"""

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

# ---------- dimensions (cm); src/components/v5/scenes/banking/archive-layout.ts mirrors these ----------

N = 7
# Cards packed on edge, 1,000 to 26 cm. Each is modelled a hair thicker than its place in the run (0.28 against
# 0.26 mm), so a run's top is one level surface: any gap or step between cards this fine turns to moire on screen.
SLIP_W, SLIP_H, SLIP_T, BAND = 12.7, 7.6, 0.028, 0.9
PITCH = 0.026

BAY_W, BAY_H = 15.0, 9.6
SIDE_T, DIV_T, TOP_T, BOT_T, BACK_T = 1.6, 1.2, 1.8, 1.6, 0.6
PLINTH_H, PLINTH_IN = 2.4, 1.2
CAB_D = 42.0
CAB_W = N * BAY_W + (N - 1) * DIV_T + 2 * SIDE_T
CAB_H = PLINTH_H + BOT_T + BAY_H + TOP_T
TOP_OVER = 0.4
BAY_Z = PLINTH_H + BOT_T  # the bay floor


def bay_x(i):
    return -CAB_W / 2 + SIDE_T + BAY_W / 2 + i * (BAY_W + DIV_T)


# Drawer: a 1.6 ply front set flush in its bay (0.15 gaps), a 0.6 ply box, a 0.5 ply bottom.
DR_RUN = 0.1  # the drawer rides this far above the bay floor
FR_W, FR_T = BAY_W - 0.3, 1.6
FR_Z0, FR_Z1 = 0.05, BAY_H - 0.25 - DR_RUN + 0.05  # front panel, in drawer coordinates
BOX_IN = SLIP_W + 0.6  # inside width
BOX_T, BOX_H, BOX_BOT = 0.6, 6.5, 0.5
DR_L = 40.0
RUN_Y0 = FR_T + 0.4  # the first card stands here
LABEL = dict(w=7.5, h=2.6, z=6.55, t=0.03)  # card in the frame
PULL_Z = 2.75

FOLLOW = dict(w=BOX_IN - 0.4, d=1.8, h=6.2)

PLY = 0.15
GRAIN = 20.0

ROLES = {
    "Birch": dict(color="#e2cda4", roughness=0.62),
    "PlyEdge": dict(color="#d8bf92", roughness=0.7),
    "Brass": dict(color="#b8955a", roughness=0.32, metallic=1.0),
    "Card": dict(color="#f3efe4", roughness=0.86),
    "Band": dict(color="#ffd21f", roughness=0.74),
    "Pressboard": dict(color="#c8c2a7", roughness=0.9),
    "Tab": dict(color="#ffd11e", roughness=0.7),
    "TabFace": dict(color="#ffd320", roughness=0.69),
    "Label": dict(color="#f6f2e8", roughness=0.8),
}


# ---------- wood with UVs ----------


def uv_layer(bm):
    return bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")


def board(p, lo, hi, k, face="Birch", edge="PlyEdge"):
    """An axis-aligned ply board from lo to hi, thickness along axis k (0 x, 1 y, 2 z). Veneer faces get a grain UV
    along the board's longer side; cut edges get a ply UV (V counts plies across the thickness)."""
    bm = p.bm
    uvl = uv_layer(bm)
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    c = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    v = [bm.verts.new(q) for q in c]
    quads = [((0, 3, 2, 1), 2), ((4, 5, 6, 7), 2), ((0, 1, 5, 4), 1), ((2, 3, 7, 6), 1), ((1, 2, 6, 5), 0), ((3, 0, 4, 7), 0)]
    size = [x1 - x0, y1 - y0, z1 - z0]
    faces = []
    for idx, axis in quads:
        f = bm.faces.new([v[i] for i in idx])
        faces.append(f)
        others = [a for a in range(3) if a != axis]
        if axis == k:
            f.material_index = p.mi(face)
            a, b = sorted(others, key=lambda a: -size[a])
            for loop in f.loops:
                co = loop.vert.co
                loop[uvl].uv = (co[a] / GRAIN, co[b] / GRAIN)
        else:
            f.material_index = p.mi(edge)
            along = [a for a in others if a != k][0]
            for loop in f.loops:
                co = loop.vert.co
                loop[uvl].uv = (co[along] / 10.0, (co[k] - lo[k]) / PLY)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def planar_uv(p, faces, axis_u, axis_v, u0, u1, v0, v1):
    uvl = uv_layer(p.bm)
    for f in faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uvl].uv = ((co[axis_u] - u0) / (u1 - u0), (co[axis_v] - v0) / (v1 - v0))


# ---------- parts ----------


def cabinet():
    """Seven bays in one row: sides, dividers, bottom and top in 16-18 mm birch ply, a 6 mm back set in, and a
    recessed plinth. The top overhangs the sides and front a little."""
    p = P("Birch", "PlyEdge")
    hw = CAB_W / 2
    # Sides, full height above the plinth.
    for s in (-1, 1):
        xa, xb = (s * hw - s * SIDE_T, s * hw)
        board(p, (min(xa, xb), 0, PLINTH_H), (max(xa, xb), CAB_D, CAB_H - TOP_T), 0)
    # Bottom, between the sides.
    board(p, (-hw + SIDE_T, 0, PLINTH_H), (hw - SIDE_T, CAB_D - BACK_T, BAY_Z), 2)
    # Dividers between the bays.
    for i in range(N - 1):
        xc = bay_x(i) + BAY_W / 2 + DIV_T / 2
        board(p, (xc - DIV_T / 2, 0, BAY_Z), (xc + DIV_T / 2, CAB_D - BACK_T, BAY_Z + BAY_H), 0)
    # Top, overhanging.
    board(p, (-hw - TOP_OVER, -TOP_OVER, CAB_H - TOP_T), (hw + TOP_OVER, CAB_D, CAB_H), 2)
    # Back, set between the sides.
    board(p, (-hw + SIDE_T, CAB_D - BACK_T, PLINTH_H), (hw - SIDE_T, CAB_D, CAB_H - TOP_T), 1)
    # Plinth: a recessed frame.
    pl = P("Birch", "PlyEdge")
    x0, x1 = -hw + PLINTH_IN, hw - PLINTH_IN
    y0, y1 = PLINTH_IN, CAB_D - PLINTH_IN
    board(pl, (x0, y0, 0), (x1, y0 + 1.2, PLINTH_H), 1)
    board(pl, (x0, y1 - 1.2, 0), (x1, y1, PLINTH_H), 1)
    board(pl, (x0, y0 + 1.2, 0), (x0 + 1.2, y1 - 1.2, PLINTH_H), 0)
    board(pl, (x1 - 1.2, y0 + 1.2, 0), (x1, y1 - 1.2, PLINTH_H), 0)
    obs = [piece(p, "cab", bevel=0.07, segs=2, angle=40), piece(pl, "plinth", bevel=0.05, segs=1, angle=40)]
    return finish("Proto_Cabinet", obs)


def label_frame(p, zc):
    """A brass channel frame, open at the top so the card slides in and out: two side bars and a bottom bar, each a
    wall standing off the front with a lip over the card's edge."""
    w, h = LABEL["w"] + 0.5, LABEL["h"] + 0.2
    x0, x1 = -w / 2, w / 2
    z0, z1 = zc - LABEL["h"] / 2 - 0.2, zc - LABEL["h"] / 2 - 0.2 + h
    wall, lip, deep, lipt = 0.16, 0.34, 0.24, 0.1
    for s in (-1, 1):
        xo = s * w / 2
        xi = xo - s * wall
        p.box(min(xo, xi), max(xo, xi), -deep, 0, z0, z1)
        xl = xo - s * lip
        p.box(min(xo, xl), max(xo, xl), -deep, -deep + lipt, z0, z1)
    p.box(x0, x1, -deep, 0, z0, z0 + wall)
    p.box(x0, x1, -deep, -deep + lipt, z0, z0 + lip)
    # Two screw heads on the side bars.
    for s in (-1, 1):
        p.uvsphere((s * (w / 2 - wall / 2 - 0.02), -deep - 0.005, zc - 0.25), (0.09, 0.04, 0.09), seg=10, rings=5)


def cup_pull(p, zc):
    """A brass cup (bin) pull: a back plate with a hood curving out and down, closed at the ends."""
    pw, ph, pt = 7.2, 2.4, 0.12
    p.box(-pw / 2, pw / 2, -pt, 0, zc - ph / 2, zc + ph / 2)
    hw = 3.1
    # Hood profile in (y, z): an arc from the plate at the top, out to y = -1.05, down to an open lip.
    outer, inner = [], []
    n = 10
    for i in range(n + 1):
        a = math.radians(90 - 120 * i / n)  # 90 (top) to -30 (lower lip)
        yo, zo = -pt - 0.95 * math.cos(a) * 1.0, zc + 0.15 + 0.95 * math.sin(a)
        outer.append((yo, zo))
        yi, zi = -pt - 0.85 * math.cos(a), zc + 0.15 + 0.85 * math.sin(a)
        inner.append((yi, zi))
    pts = outer + inner[::-1]
    p.prism(pts, -hw, hw, axis="X")
    # Mounting tabs either side of the hood.
    for s in (-1, 1):
        p.uvsphere((s * (pw / 2 - 0.35), -pt - 0.01, zc), (0.1, 0.05, 0.1), seg=10, rings=5)


def drawer():
    """Front, box and hardware. Origin: the front's outer face (Y = 0), centred, Z = 0 at the box's bottom."""
    w = P("Birch", "PlyEdge")
    hx = FR_W / 2
    board(w, (-hx, 0, FR_Z0), (hx, FR_T, FR_Z1), 1)
    bo = BOX_IN / 2
    for s in (-1, 1):
        xa, xb = s * bo, s * (bo + BOX_T)
        board(w, (min(xa, xb), FR_T, 0), (max(xa, xb), DR_L, BOX_H), 0)
    board(w, (-bo, DR_L - BOX_T, 0), (bo, DR_L, BOX_H), 1)
    board(w, (-bo, FR_T, 0), (bo, DR_L - BOX_T, BOX_BOT), 2)
    front = piece(w, "drawer-wood", bevel=0.06, segs=2, angle=40)
    b = P("Brass")
    label_frame(b, LABEL["z"])
    cup_pull(b, PULL_Z)
    brass = piece(b, "drawer-brass", bevel=0.02, segs=1, angle=40, smooth=50)
    return finish("Proto_Drawer", [front, brass])


def label_card():
    p = P("Label")
    w, h, t = LABEL["w"], LABEL["h"], LABEL["t"]
    faces = p.box(-w / 2, w / 2, -t / 2, t / 2, -h / 2, h / 2)
    planar_uv(p, faces, 0, 2, -w / 2, w / 2, -h / 2, h / 2)
    return finish("Proto_LabelCard", [piece(p, "label", smooth=10)])


def follower():
    """A birch block with a finger notch, riding behind the cards."""
    p = P("Birch", "PlyEdge")
    w, d, h = FOLLOW["w"], FOLLOW["d"], FOLLOW["h"]
    board(p, (-w / 2, 0, 0), (w / 2, d, h), 1)
    ob = piece(p, "follower", bevel=0.08, segs=2, angle=40)
    # Finger notch: a half-round cut from the top edge.
    cut = P("Birch")
    cut.cyl((0, -0.5, h), 1.1, d + 1.0, n=24, axis=(0, 1, 0))
    cutter = piece(cut, "notch")
    D.boolean(ob, cutter)
    D.apply_all(ob)
    bpy.data.objects.remove(cutter)
    return finish("Proto_Follower", [ob])


def slip():
    """A 3 x 5 inch card on edge: plain card below, the colour band above (the site tints the band per slip)."""
    p = P("Card", "Band")
    hw, ht = SLIP_W / 2, SLIP_T / 2
    p.box(-hw, hw, -ht, ht, 0, SLIP_H - BAND, role="Card", bottom=False, top=False)
    p.box(-hw, hw, -ht, ht, SLIP_H - BAND, SLIP_H, role="Band", bottom=False)
    return finish("Proto_Slip", [piece(p, "slip", smooth=10)], normals=None)


def divider():
    p = P("Pressboard")
    p.box(-SLIP_W / 2, SLIP_W / 2, -0.025, 0.025, 0, SLIP_H - 0.05)
    return finish("Proto_Divider", [piece(p, "divider", bevel=0.01, segs=1, angle=40)])


def tab():
    """A guide card's tab, 4 x 1.5 cm with rounded top corners; the front (-Y) face is printable."""
    p = P("Tab", "TabFace")
    w, h, t, r = 4.0, 1.5, 0.05, 0.35
    pts = [(-w / 2, 0.0), (w / 2, 0.0)]
    for cx, a0 in ((w / 2 - r, 0), (-w / 2 + r, 90)):
        for i in range(5):
            a = math.radians(a0 + 90 * i / 4)
            pts.append((cx + r * math.cos(a), h - r + r * math.sin(a)))
    # Prism along Y: the cap at -Y (the front) is the printable face.
    faces = p.prism(pts, -t / 2, t / 2, axis="Y", role="Tab")
    for f in faces:
        f.normal_update()
    front = [f for f in faces if f.normal.y < -0.9]
    for f in front:
        f.material_index = p.mi("TabFace")
    planar_uv(p, front, 0, 2, -w / 2, w / 2, 0, h)
    return finish("Proto_Tab", [piece(p, "tab", smooth=10)], normals=None)


PARTS = [cabinet, drawer, label_card, follower, slip, divider, tab]


# ---------- the check sheet ----------


def slips_block(name, n, x, y0, z, bands, pitch=PITCH):
    """n slips as one mesh (for the check render only): bands is a list of (count, material name)."""
    p = P("Card")
    hw, ht = SLIP_W / 2, SLIP_T / 2
    i = 0
    for count, role in bands:
        for _ in range(count):
            y = y0 + i * pitch
            p.box(x - hw, x + hw, y - ht, y + ht, z, z + SLIP_H - BAND, role="Card", bottom=False)
            p.box(x - hw, x + hw, y - ht, y + ht, z + SLIP_H - BAND, z + SLIP_H, role=role, bottom=False)
            i += 1
    me = bpy.data.meshes.new(name)
    p.bm.to_mesh(me)
    p.bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    for r in p.roles:
        ob.data.materials.append(K.MATS[r])
    return ob


def assembly(built, studio, tiles, start):
    by = {o.name: o for o in built}
    for extra, col in (("BandYellow", "#ffd21f"), ("BandBlue", "#2f6fe4"), ("BandGreen", "#1f9d6b"), ("BandPlain", "#efe9da")):
        K.MATS[extra] = D.material(extra, D.srgb(col), roughness=0.74)
    made = []

    def put(name, loc):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.hide_render = False
        made.append(o)
        return o

    cab = put("Proto_Cabinet", (0, 0, 0))
    shares = [455, 339, 360, 215, 108, 299, 212]  # checking or savings slips per 1,000 (report Figure 2)
    pulls = [30, 30, 30, 30, 30, 30, 34]
    for i in range(N):
        out = -pulls[i]
        put("Proto_Drawer", (bay_x(i), out, BAY_Z + DR_RUN))
        put("Proto_LabelCard", (bay_x(i), out - 0.08, BAY_Z + DR_RUN + LABEL["z"]))
        put("Proto_Follower", (bay_x(i), out + RUN_Y0 + 1000 * PITCH + 0.05, BAY_Z + DR_RUN + BOX_BOT))
        bands = [(shares[i], "BandYellow"), (1000 - shares[i], "BandPlain")]
        if i == N - 1:
            bands = [(212, "BandYellow"), (283, "BandBlue"), (340, "BandGreen"), (165, "BandPlain")]
        made.append(slips_block(f"slips{i}", 1000, bay_x(i), out + RUN_Y0, BAY_Z + DR_RUN + BOX_BOT, bands))
    shots = [
        ("assembled: seven drawers out, 1,000 slips each", (-14, 34)),
        ("assembled, from the left", (-48, 22)),
    ]
    paths = []
    for k, (label, (az, el)) in enumerate(shots):
        paths.append(studio.shoot(made, os.path.join(tiles, f"{start + k:02d}-assembly.png"), size=(960, 620),
                                  label=f"{start + k:02d}  {label}", az=az, el=el, margin=0.92))
    # A close look at one drawer's front and its cards.
    x = bay_x(N - 1)
    box = ((x - 9, -pulls[-1] - 2, 0), (x + 9, -pulls[-1] + 30, CAB_H))
    paths.append(studio.shoot(made, os.path.join(tiles, f"{start + 2:02d}-assembly.png"), size=(960, 620),
                              label=f"{start + 2:02d}  one drawer: label frame, cup pull, cards, follower", az=-24, el=30,
                              box=box, margin=0.95))
    for o in made:
        bpy.data.objects.remove(o)
    return paths


def build_all():
    D.reset()
    K.make_materials(ROLES)
    built = []
    for fn in PARTS:
        ob = fn()
        lo, hi = K.bounds([ob])
        d = hi - lo
        print(f"PART {ob.name:18s} {K.tris(ob):6d} tris  {d.x:7.3f} x {d.y:7.3f} x {d.z:7.3f}  "
              f"lo {lo.x:7.2f} {lo.y:7.2f} {lo.z:7.2f}  mats {[m.name for m in ob.data.materials]}")
        built.append(ob)
    return built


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


def main():
    argv = D.args()
    built = build_all()
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris; cabinet {CAB_W:.1f} x {CAB_D:.1f} x {CAB_H:.1f}")
    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "banking-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "banking-kit.glb"))
    if "--no-sheet" in argv:
        return
    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "banking-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Slip": (30, 20), "Proto_Tab": (20, 10), "Proto_LabelCard": (20, 10), "Proto_Divider": (30, 20)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (-32, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 310),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    sheet_parts = os.path.join(cache, "banking-parts.png")
    K.compose(paths, sheet_parts, cols=4)
    big = assembly(built, studio, tiles, len(built) + 1)
    K.compose(big, os.path.join(cache, "banking-assembly.png"), cols=1)


if __name__ == "__main__":
    main()

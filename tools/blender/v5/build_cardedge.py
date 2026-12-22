"""
The CardEdge card table for the v5 scroll story (/projects/cardedge): a poker table topper (felt, wooden racetrack,
padded rail, base and feet), a one-deck dealing shoe, a poker-size playing card, a casino chip, and
the parts of the equity gauge that runs along the near racetrack (a steel rule, the 95% interval's band and jaws, the
estimate's needle, and a marker flag). Everything at true size: 1 unit = 1 cm.

Every part is one object named Proto_<Name> at the world origin. Blender is Z-up with +Y away from the player; the
glTF is Y-up, so +Y here is -Z on the site. Materials are named by role so the site can swap in its own; surfaces the
site paints at runtime carry 0..1 UVs (v up = away from the player, or toward the card's top):
    Felt   the table's playing surface (u across the table, v from the player's side to the dealer's)
    Face   a card's face (v toward the card's top); Back: its back (u mirrored, so it reads from below)
    Inlay  a chip's centre label, both sides
    Print  the rule's top face (u from its left end to its right, v from the rail side to the felt side)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_cardedge.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/cardedge-kit.glb, public/v5/models/cardedge-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/cardedge-sheet.png (every part, plus the table set as it stands in the story's first step).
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

# Role materials, close to what the site draws (each value differs, or gltf-transform's dedup() would merge them).
ROLES = {
    "Felt": dict(color="#1e5a43", roughness=0.95),
    "Wood": dict(color="#8a5a36", roughness=0.48),
    "Rail": dict(color="#1c1c1f", roughness=0.55, coat=0.3, coat_roughness=0.4),
    "Base": dict(color="#2b2724", roughness=0.62),
    "Rubber": dict(color="#252629", roughness=0.92),
    "Shoe": dict(color="#141416", roughness=0.16, coat=1.0, coat_roughness=0.05),
    "Metal": dict(color="#b8bcc1", roughness=0.3, metallic=1.0),
    "Graphite": dict(color="#4a4e55", roughness=0.46, metallic=0.25),
    "Pages": dict(color="#f2efe7", roughness=0.74),
    "Back": dict(color="#2a6fd6", roughness=0.5),
    "Face": dict(color="#fbfaf6", roughness=0.44),
    "Edge": dict(color="#efede6", roughness=0.62),
    "Clay": dict(color="#c4302b", roughness=0.56),
    "Spot": dict(color="#f6f3ea", roughness=0.52),
    "Inlay": dict(color="#f7f4ec", roughness=0.4),
    "Steel": dict(color="#c9ccd0", roughness=0.32, metallic=1.0),
    "Print": dict(color="#d8dadc", roughness=0.36, metallic=0.9),
    "Accent": dict(color="#f2b31a", roughness=0.42, coat=0.6, coat_roughness=0.1),
    "Flag": dict(color="#c81d17", roughness=0.4, coat=0.5, coat_roughness=0.1),
}

# ---------------------------------------------------------------- the table's plan (cm)

FELT_W, FELT_D, FELT_R = 70.0, 42.0, 3.0  # the playing surface
TRACK = 4.0  # racetrack width, all round
RAIL = 5.0  # padded rail width
FELT_Z = 2.5  # top of the felt
TRACK_Z = 2.85  # top of the racetrack
BASE_Z = 0.6  # the base board sits on feet this tall
SEG = 12  # points per rounded corner

# The rule lies on the near racetrack (Blender -Y), centred along it.
RULE_L, RULE_W, RULE_T = 60.0, 2.8, 0.25
RULE_Y = -(FELT_D / 2 + TRACK / 2)  # -23
RULE_Z = TRACK_Z  # its underside


def rounded(w, d, r, z=0.0):
    return [(x, y, z) for x, y in K.rrect(w, d, r, SEG)]


def sweep(p, profile, role, closed=True):
    """Sweep an (offset, z) profile around the felt's outline: each point becomes the felt's rounded rectangle grown
    by `offset` all round, at height z. closed: the profile is a loop and the result a solid ring (normals fixed);
    open: the caller orders the profile so the faces point out."""
    bm = p.bm
    rows = []
    for off, z in profile:
        rows.append([bm.verts.new(v) for v in rounded(FELT_W + 2 * off, FELT_D + 2 * off, FELT_R + off, z)])
    n = len(rows[0])
    pairs = list(zip(rows[:-1], rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
    faces = []
    for A, B in pairs:
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((A[i], A[j], B[j], B[i])))
    return p._done(faces, role, fix=closed)


def arc(cx, cz, rx, rz, a0, a1, n):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + rz * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def set_uvs(ob, role, fn):
    """Planar UVs for the faces of one role: fn(co) -> (u, v). Other faces keep (0, 0)."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    idx = {i for i, m in enumerate(me.materials) if m and m.name == role}
    for poly in me.polygons:
        if poly.material_index not in idx:
            continue
        for li in poly.loop_indices:
            u, v = fn(me.vertices[me.loops[li].vertex_index].co)
            uv[li].uv = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))


def table():
    """The table topper, 88 x 60 x 5.4: felt 70 x 42 (corners r 3), a 4 cm wooden racetrack 0.35 proud of the felt,
    a 5 cm padded rail whose crest stands 2.6 above the racetrack, a base board and six rubber feet."""
    felt = P("Felt")
    felt.quad(rounded(FELT_W, FELT_D, FELT_R, FELT_Z), role="Felt")
    track = P("Wood")
    # The felt is turned down into a groove at the racetrack's inner edge; the wood's edge is eased.
    sweep(track, [(0.0, FELT_Z - 0.3), (0.0, TRACK_Z - 0.06), (0.05, TRACK_Z - 0.012), (0.12, TRACK_Z), (TRACK, TRACK_Z),
                  (TRACK, FELT_Z - 0.3)], "Wood")
    rail = P("Rail")
    inner = arc(TRACK + 2.3, 3.55, 2.3, 1.95, 180, 90, 8)  # up the inner face to the crest
    outer = arc(TRACK + 2.3, 3.45, 2.7, 2.05, 90, 0, 8)  # over and down the outer face
    prof = [(TRACK, TRACK_Z)] + inner + outer[1:] + [(TRACK + RAIL, 2.45), (TRACK + 0.4, 2.45)]
    sweep(rail, prof, "Rail")
    base = P("Base")
    o = TRACK + RAIL
    sweep(base, [(o - 0.5, BASE_Z), (o - 0.18, BASE_Z + 0.08), (o, BASE_Z + 0.35), (o, 2.46)], "Base", closed=False)
    under = P("Base")
    under.quad(list(reversed(rounded(FELT_W + 2 * (o - 0.5), FELT_D + 2 * (o - 0.5), FELT_R + o - 0.5, BASE_Z))), role="Base")
    feet = P("Rubber")
    for x in (-36.0, 0.0, 36.0):
        for y in (-22.0, 22.0):
            feet.cyl((x, y, 0.0), 1.8, BASE_Z, n=20, caps=(True, False))
    ob = finish("Proto_Table", [
        piece(felt),
        piece(track, smooth=50),
        piece(rail, smooth=60),
        piece(base, smooth=50),
        piece(under),
        piece(feet, bevel=0.08, segs=2),
    ], normals=None)
    set_uvs(ob, "Felt", lambda co: ((co.x + FELT_W / 2) / FELT_W, (co.y + FELT_D / 2) / FELT_D))
    return ob


# ---------------------------------------------------------------- cards and chips

CARD_W, CARD_H, CARD_T, CARD_R = 6.35, 8.89, 0.03, 0.32  # poker size, 0.3 mm stock


def card():
    """A poker-size playing card, 6.35 x 8.89 x 0.03 with 3.2 mm corners, lying face up, centred on the origin. Its
    top edge is +Y (away from the player on the site)."""
    pts = K.rrect(CARD_W, CARD_H, CARD_R, 6)
    p = P("Edge", "Face", "Back")
    h = CARD_T / 2
    faces = p.prism(pts, -h, h, axis="Z", role="Edge")  # sides, then the bottom cap, then the top cap
    faces[-1].material_index = p.mi("Face")
    faces[-2].material_index = p.mi("Back")
    ob = finish("Proto_Card", [piece(p, smooth=20)], normals=None)
    set_uvs(ob, "Face", lambda co: ((co.x + CARD_W / 2) / CARD_W, (co.y + CARD_H / 2) / CARD_H))
    set_uvs(ob, "Back", lambda co: (1 - (co.x + CARD_W / 2) / CARD_W, (co.y + CARD_H / 2) / CARD_H))
    return ob


CHIP_R, CHIP_H = 1.95, 0.33  # 39 mm casino chip, 3.3 mm thick


def chip():
    """A 39 mm casino chip, 3.3 mm thick, origin at the centre of its underside. Six edge spots wrap the rim and
    the outer ring of both faces; a slightly recessed label (Inlay) sits inside a narrow groove on each face."""
    R, H, n = CHIP_R, CHIP_H, 72
    # Closed profile (r, z), from the underside's label rim, round the edge, to the top's label rim.
    prof = [(1.31, 0.004), (1.33, 0.008), (1.44, 0.008), (1.47, 0.0), (R - 0.035, 0.0), (R - 0.012, 0.008), (R, 0.03),
            (R, H - 0.03), (R - 0.012, H - 0.008), (R - 0.035, H), (1.47, H), (1.44, H - 0.008), (1.33, H - 0.008),
            (1.31, H - 0.004)]
    OUTER = range(3, 10)  # profile segments on the outer ring, the bevels and the side: where spots show
    p = P("Clay", "Spot", "Inlay")
    bm = p.bm
    rows = []
    for r, z in prof:
        rows.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    spot_i, clay_i, inlay_i = p.mi("Spot"), p.mi("Clay"), p.mi("Inlay")
    faces = []
    for k in range(len(rows) - 1):
        A, B = rows[k], rows[k + 1]
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((A[i], A[j], B[j], B[i]))
            centre = (i + 0.5) * 360 / n
            off = (centre + 30) % 60 - 30  # degrees from the nearest spot centre (spots at 0, 60, ...)
            f.material_index = spot_i if (k in OUTER and abs(off) < 10) else clay_i
            faces.append(f)
    top = bm.faces.new(rows[-1])
    bot = bm.faces.new(list(reversed(rows[0])))
    top.material_index = bot.material_index = inlay_i
    faces += [top, bot]
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    ob = finish("Proto_Chip", [piece(p, smooth=40, mat_sharp=False)], normals=None)

    def inlay_uv(co):
        u, v = (co.x / 1.31 + 1) / 2, (co.y / 1.31 + 1) / 2
        return (u, v) if co.z > H / 2 else (1 - u, v)

    set_uvs(ob, "Inlay", inlay_uv)
    return ob


# ---------------------------------------------------------------- the shoe


def shoe():
    """A one-deck dealing shoe, 10 x 15 x 9, in black acrylic, mouth toward -Y (the player). The deck leans against
    the sloped front plate; its front card's back shows through the mouth, where a steel lip lets a card slide out.
    A weighted wedge holds the deck from behind. Origin at the centre of its footprint."""
    W, L = 5.0, 7.5  # half width, half length
    T = 0.5  # wall thickness
    IN = W - T  # inner half width
    body = P("Shoe")
    # Side walls: tall at the back, the top edge falling toward the front, a rounded nose down to the mouth.
    side = [(L, 0.0), (L, 8.6)] + arc(L - 0.45, 8.6, 0.45, 0.4, 0, 90, 4)[1:] + [(-2.4, 6.05)] + \
        arc(-2.4, 2.4, 5.1, 3.65, 90, 180, 8)[1:] + [(-L, 0.0)]
    for x0, x1 in ((IN, W), (-W, -IN)):
        body.prism(side, x0, x1, axis="X")
    # The floor: an inclined deck that runs down to the mouth.
    floor = [(L, 0.0), (L, 3.0), (-3.4, 1.42), (-6.0, 1.0), (-L, 0.72), (-L, 0.0)]
    body.prism(floor, -IN, IN, axis="X")
    # The front plate, sloped back at about 40 degrees; its lower edge stands clear of the floor (the mouth).
    body.prism([(-6.55, 2.95), (-6.15, 2.68), (-2.55, 5.72), (-2.95, 6.05)], -IN, IN, axis="X")
    # A low back stop at the rear of the floor.
    body.prism([(L, 3.0), (L, 3.9), (L - 0.45, 3.9), (L - 0.45, 2.93)], -IN, IN, axis="X")
    lip = P("Metal")
    lip.prism([(-L - 0.05, 0.69), (-5.9, 1.02), (-5.9, 1.1), (-L - 0.05, 0.79)], -IN, IN, axis="X")

    # The deck: 47 cards (1.4 cm of stock), long edge across the shoe, each card leaning back at 52 degrees with its
    # lower edge on the floor, so the stack is a sheared block: front card at the mouth, the rest behind it.
    lean = math.radians(52)
    up = Vector((0.0, math.cos(lean), math.sin(lean)))  # up a card, from its lower edge to its upper edge
    fwd = Vector((0.0, -math.sin(lean), math.cos(lean)))  # out of the front card's back
    slope = Vector((0.0, 2.6, 0.42)).normalized()  # up the floor, toward the back
    b0 = Vector((0.0, -6.2, 0.98))  # the front card's lower edge, just behind the lip
    run = 1.4 / math.sin(lean - math.atan2(0.42, 2.6))  # the stack's 1.4 cm, measured along the floor
    b1 = b0 + slope * run  # the last card's lower edge
    hw = CARD_H / 2  # the card's long edge runs across x
    deck = P("Pages", "Back")
    sec = [(b0.y, b0.z), (b1.y, b1.z), ((b1 + up * CARD_W).y, (b1 + up * CARD_W).z), ((b0 + up * CARD_W).y, (b0 + up * CARD_W).z)]
    faces = deck.prism(sec, -hw, hw, axis="X", role="Pages")
    back_i = deck.mi("Back")
    for f in faces:
        f.normal_update()
        if f.normal.dot(fwd) > 0.95:
            f.material_index = back_i
    # The wedge: a weighted block whose face rests on the last card, sloping down to the floor at the back, with a knob.
    wedge = P("Graphite")
    t1 = b1 + up * CARD_W
    wedge.prism([(b1.y, b1.z), (t1.y, t1.z), (t1.y + 1.9, t1.z), (3.2, 2.36)], -IN + 0.15, IN - 0.15, axis="X")
    wedge.cyl((0.0, t1.y + 1.1, t1.z), 0.5, 0.85, n=18)
    wedge.uvsphere((0.0, t1.y + 1.1, t1.z + 0.9), (0.68, 0.68, 0.42), seg=18, rings=8)
    ob = finish("Proto_Shoe", [
        piece(body, bevel=0.06, segs=2, smooth=40),
        piece(lip, bevel=0.015, segs=1),
        piece(deck, bevel=0.02, segs=1, mat_sharp=True),
        piece(wedge, bevel=0.05, segs=2, smooth=45),
    ])

    # The front card's back: u across the shoe, v up the card.
    def back_uv(co):
        rel = Vector(co) - b0
        return ((co.x + hw) / (2 * hw), max(0.0, min(1.0, rel.dot(up) / CARD_W)))

    set_uvs(ob, "Back", back_uv)
    return ob


# ---------------------------------------------------------------- the equity gauge


def rule():
    """A steel rule, 60 x 2.8 x 0.25, origin at the centre of its underside. The site prints its top (Print):
    ticks and figures on the rail side (-Y), a groove on the felt side (+Y) where the interval's band rides."""
    p = P("Steel", "Print")
    hl, hw = RULE_L / 2, RULE_W / 2
    faces = p.box(-hl, hl, -hw, hw, 0.0, RULE_T, role="Steel")
    faces[-1].material_index = p.mi("Print")  # the top cap
    ob = finish("Proto_Rule", [piece(p, bevel=0.03, segs=2, angle=60)], normals=None)
    set_uvs(ob, "Print", lambda co: ((co.x + hl) / RULE_L, (co.y + hw) / RULE_W))
    return ob


# The gauge's moving parts share the rule's frame: x along the rule, y across it (+Y the felt side), z = 0 on the
# rule's top face. The band rides in the groove, y 0.2 to 1.2.
GROOVE = (0.2, 1.2)


def band():
    """The 95% interval: a yellow bar 1 cm long (the site stretches it along x), 1.0 wide and 0.5 tall."""
    p = P("Accent")
    p.box(-0.5, 0.5, GROOVE[0], GROOVE[1], 0.0, 0.5)
    return finish("Proto_Band", [piece(p, bevel=0.05, segs=2)])


def nib(p, y0, y1, w0, z0, z1):
    """A pointed steel blade lying over the ticks: w0 wide at y0, coming to a point at y1 on x = 0."""
    p.prism([(-w0 / 2, y0), (w0 / 2, y0), (0.03, y1 + 0.12), (0.0, y1), (-0.03, y1 + 0.12)], z0, z1, "Z")


def jaw():
    """One end of the interval: a graphite slider that caps the band, with a steel pointer whose tip marks the value
    (x = 0) across the ticks."""
    body = P("Graphite")
    body.box(-0.34, 0.34, GROOVE[0] - 0.08, GROOVE[1] + 0.08, 0.0, 0.9)
    blade = P("Metal")
    nib(blade, GROOVE[0], -1.15, 0.42, 0.015, 0.075)
    return finish("Proto_Jaw", [piece(body, bevel=0.06, segs=2), piece(blade, smooth=20)])


def needle():
    """The estimate: a steel post standing on the band with a round red head (from above it reads as the estimate's
    dot), and a red pointer across the ticks that reaches further than the jaws' (the middle of the interval)."""
    post = P("Metal")
    post.cyl((0, 0.7, 0.5), 0.06, 1.35, n=12)
    head = P("Flag")
    head.uvsphere((0, 0.7, 2.0), (0.36, 0.36, 0.36), seg=24, rings=12)
    blade = P("Flag")
    nib(blade, GROOVE[0], -1.3, 0.34, 0.02, 0.09)
    return finish("Proto_Needle", [piece(post, smooth=60), piece(head, smooth=60), piece(blade, smooth=20)])


def flag():
    """A marker flag that stands beside the rule: a steel post 4 tall with a ball finial and a flag 2.2 x 1.0 (Flag,
    coloured by the site) flying toward +X. Origin at the foot of the post."""
    post = P("Metal")
    post.cyl((0, 0, 0), 0.08, 4.0, n=12)
    post.uvsphere((0, 0, 4.05), (0.14, 0.14, 0.14), seg=12, rings=6)
    cloth = P("Flag")
    cloth.box(0.07, 2.2, -0.035, 0.035, 2.95, 3.95)
    return finish("Proto_Flag", [piece(post, smooth=60), piece(cloth, bevel=0.025, segs=1)])


# ---------------------------------------------------------------- build, export, check

BUILDERS = [table, shoe, card, chip, rule, band, jaw, needle, flag]


def export_with_uvs(objs, path):
    """kit_common.export drops texture coordinates; the painted surfaces need them."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_materials="EXPORT", export_texcoords=True, export_normals=True,
                              export_tangents=False)
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def assembly(by):
    """Linked copies of the parts, set out as the story's first step has them (the site's layout, in Blender axes:
    the site's z is -y here). Returns the copies."""
    made = []

    def put(name, loc, rz=0.0, scale=(1, 1, 1)):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(rz))
        o.scale = scale
        o.hide_render = False
        made.append(o)
        return o

    put("Proto_Table", (0, 0, 0))
    put("Proto_Shoe", (26.5, 11.5, FELT_Z), -55)  # mouth toward the board and the player
    for i, x in enumerate((-14.0, -7.0, 0.0)):
        put("Proto_Card", (x, 9.0, FELT_Z + CARD_T / 2 + 0.001 * i))
    for x, rz in ((-1.6, 6.0), (1.9, -7.0)):
        put("Proto_Card", (x, -13.4, FELT_Z + CARD_T / 2), rz)
    for k in range(6):
        put("Proto_Chip", (-8.0, -2.0, FELT_Z + k * CHIP_H))
    for k in range(2):
        put("Proto_Chip", (10.5, -10.8, FELT_Z + k * CHIP_H))
    put("Proto_Rule", (0, RULE_Y, RULE_Z))
    top = RULE_Z + RULE_T
    x = lambda p: -28 + 56 * p  # noqa: E731
    lo, hi, est = 0.32, 0.37, 0.346
    put("Proto_Band", ((x(lo) + x(hi)) / 2, RULE_Y, top), 0, (x(hi) - x(lo), 1, 1))
    put("Proto_Jaw", (x(lo), RULE_Y, top))
    put("Proto_Jaw", (x(hi), RULE_Y, top))
    put("Proto_Needle", (x(est), RULE_Y, top))
    put("Proto_Flag", (x(0.25), RULE_Y + RULE_W / 2 + 0.35, TRACK_Z))
    put("Proto_Flag", (x(0.35), RULE_Y + RULE_W / 2 + 0.35, TRACK_Z))
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    built = []
    for fn in BUILDERS:
        ob = fn()
        lo, hi = K.bounds([ob])
        dims = hi - lo
        print(f"PART {ob.name:16s} {K.tris(ob):6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  "
              f"z {lo.z:7.3f}..{hi.z:7.3f}  mats {[m.name for m in ob.data.materials]}  uv {bool(ob.data.uv_layers)}")
        built.append(ob)
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    src = os.path.join(cache, "models", "cardedge-kit.glb")
    if "--no-export" not in argv:
        export_with_uvs(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "cardedge-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "cardedge-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Shoe": (215, 24), "Proto_Card": (20, 50), "Proto_Chip": (30, 34), "Proto_Rule": (10, 40)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (32, 28))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assembly(by)
    shots = [("the table set: hand, flop, pot, call, shoe, gauge", None, (0, 50)),
             ("the gauge: band 32-37%, needle 34.6%, flags 25% and 35%", ((-16, -26, 2.4), (2, -20, 6)), (0, 48)),
             ("the shoe from the player's side", ((19, 5, 2.4), (34, 18, 12)), (-30, 22))]
    for k, (label, box, (az, el)) in enumerate(shots):
        paths.append(studio.shoot(made, os.path.join(tiles, f"{len(built) + k + 1:02d}-assembly.png"), size=(480, 380),
                                  label=f"{len(built) + k + 1:02d}  {label}", az=az, el=el, box=box))
    big = studio.shoot(made, os.path.join(cache, "cardedge-table.png"), size=(1400, 900), az=0, el=46,
                       label="CardEdge table, first step (1 unit = 1 cm)")
    print("BIG", big)
    K.compose(paths, os.path.join(cache, "cardedge-sheet.png"), cols=4)


if __name__ == "__main__":
    main()

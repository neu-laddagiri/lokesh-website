"""
The MKTG 2201 Spotify Match kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).

The model is a record player and its crates: a birch-ply turntable with a steel platter, a tonearm and a toggle
marked Match; records (12-inch LPs and a 7-inch single); two birch-ply record crates, each holding 100 sleeves behind a
printed divider card. Dimensions mirror src/components/v5/scenes/spotifymatch/layout.ts, which is written in three.js
axes: a three.js point (x, y, z) is Blender (x, -z, y) here (see B()). Parts the site moves are built about their own
origin; the turntable's body is built where it stands. Materials are named by role so the site swaps in its own.

  Deck      the turntable's body: a 13-ply birch plinth on four feet, the bearing collar, the platter, the felt mat,
            the spindle, the tonearm's pillar, its rest and cue lever, and the toggle's plate (printable top, UVs 0..1)
  Arm       the tonearm about its pivot: bearing yoke, tapered tube along +Z (three.js), the counterweight behind, an
            offset headshell with a yellow finger lift, and the cartridge
  Bat       the toggle's lever about its pivot, along +Y, a yellow tip
  Record    a 12-inch LP lying flat: raised label and edge bead, the grooved band between them; polar UVs on the
            grooves (u around, v from the inner groove to the outer), planar UVs on the label (both 0..1)
  Single    a 7-inch single with the large centre hole, the same roles
  Crate     a birch-ply record crate: side walls that slope from the back down to a low front, a finger notch in the
            front, a hand hole in each side; cut edges are their own role
  Sleeve    a plain LP jacket standing up (the site tints each copy)
  Divider   a divider card with a tab, standing; printable front (UVs 0..1 over the card and its tab)

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_spotifymatch.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/spotifymatch-kit.glb, public/v5/models/spotifymatch-kit.glb (meshopt, via
tools/v5/compress.mjs), .cache/v5/spotifymatch-sheet.png (every part) and .cache/v5/spotifymatch-assembled.png.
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
from kit_common import P, finish, piece, rrect  # noqa: E402

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Ply": dict(color="#e3cc9f", roughness=0.74),
    "PlyDark": dict(color="#c9a977", roughness=0.78),
    "PlyEdge": dict(color="#d6bb88", roughness=0.8),
    "Anodised": dict(color="#2a2d33", roughness=0.36, metallic=0.5, coat=0.45),
    "Rubber": dict(color="#1d1e21", roughness=0.92),
    "Alu": dict(color="#c9ccd0", roughness=0.3, metallic=1.0),
    "Felt": dict(color="#34363b", roughness=0.95),
    "Steel": dict(color="#c3c7cb", roughness=0.32, metallic=0.9),
    "Cartridge": dict(color="#1a1b1e", roughness=0.5),
    "Accent": dict(color="#ffd400", roughness=0.3, coat=1.0, coat_roughness=0.1),
    "TogglePrint": dict(color="#d2d5d8", roughness=0.4, metallic=0.4),
    "Vinyl": dict(color="#121214", roughness=0.3, coat=0.4),
    "VinylEdge": dict(color="#151517", roughness=0.24),
    "LabelPrint": dict(color="#f3efe5", roughness=0.8),
    "LabelBack": dict(color="#ebe6da", roughness=0.82),
    "Sleeve": dict(color="#f2f0ea", roughness=0.86),
    "DividerPrint": dict(color="#f6f4ee", roughness=0.84),
    "DividerBack": dict(color="#efece4", roughness=0.86),
    "DividerEdge": dict(color="#e2ded3", roughness=0.9),
}

# ---------- layout.ts, in three.js axes ----------

PLINTH = dict(x0=-22.5, x1=22.5, z0=-18.0, z1=18.0, y0=1.6, y1=6.0, r=1.2, plies=13)
FEET = dict(x=19.2, z=14.6, r=1.7, pad=0.3)
SPINDLE = dict(x=-4.5, z=0.0)
COLLAR = dict(r=3.4, y1=6.75)
PLATTER = dict(r=15.0, y0=6.75, y1=8.55)
MAT = dict(r=14.7, y1=8.83)
RECORD = dict(r=15.24, t=0.19, label=5.0, groove_in=5.35, groove_out=14.65, hole=0.36, groove_t=0.155, groove_b=0.035)
SINGLE = dict(r=8.89, t=0.17, label=4.5, groove_in=4.8, groove_out=8.4, hole=1.905, groove_t=0.138, groove_b=0.032)
ARM = dict(x=15.5, y=10.2, z=-10.0, tube_y=1.25, tube_end=20.5, offset=math.radians(22.0), stylus_a=3.6, stylus_y=-1.18)
REST = dict(z=3.0)
TOGGLE = dict(x=-18.3, z=13.2, w=3.6, d=4.8, y=6.55)
CRATE = dict(w=35.6, d=36.0, h_back=24.0, h_front=14.0, t=1.2)
SLEEVE = dict(w=31.4, h=31.4, t=0.3)
DIVIDER = dict(w=32.0, h=32.0, tab_w=11.0, tab_h=3.4, t=0.1)


def B(x, y, z):
    """A three.js point (Y up, front +Z) in Blender axes (Z up, front -Y)."""
    return Vector((x, -z, y))


# ---------- helpers ----------


def fill_slots(ob, role):
    me = ob.data
    for i, m in enumerate(me.materials):
        if m is None:
            me.materials[i] = K.MATS[role]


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


def rrect_ring(w, d, r, seg, z, inset=0.0, cx=0.0, cy=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg, cx, cy)]


def lathe(name, profile, n, cx=0.0, cy=0.0, z0=0.0, bands=None):
    """A solid of revolution about the Blender Z axis through (cx, cy). profile: (r, z) points around the section,
    closed. bands: per profile edge i (from point i to i+1), (role, uv) where uv is None, ("polar", r_in, r_out) or
    ("planar", R). Returns the object, with UVs set on the bands that ask for them."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    m = len(profile)
    rings = []
    for r, z in profile:
        if r < 1e-6:
            # A point on the axis: one vertex the fan shares.
            rings.append([bm.verts.new((cx, cy, z0 + z))] * n)
            continue
        rings.append([bm.verts.new((cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n), z0 + z)) for i in range(n)])
    roles = []
    for k in range(m):
        role, uv = bands[k] if bands else ("Steel", None)
        if role not in roles:
            roles.append(role)
        A, Bv = rings[k], rings[(k + 1) % m]
        ra, rb = profile[k][0], profile[(k + 1) % m][0]
        if ra < 1e-6 and rb < 1e-6:
            continue
        for i in range(n):
            j = (i + 1) % n
            if ra < 1e-6:
                f = bm.faces.new((A[i], Bv[j], Bv[i]))
            elif rb < 1e-6:
                f = bm.faces.new((A[i], A[j], Bv[i]))
            else:
                f = bm.faces.new((A[i], A[j], Bv[j], Bv[i]))
            f.material_index = roles.index(role)
            if uv:
                for lp in f.loops:
                    co = lp.vert.co
                    if uv[0] == "polar":
                        rr = math.hypot(co.x - cx, co.y - cy)
                        seg = i if lp.vert in (A[i], Bv[i]) else i + 1
                        # The exporter writes v as 1 - v: in the GLB, v runs from the inner groove (0) to the outer (1).
                        lp[uvl].uv = (seg / n, 1.0 - min(1.0, max(0.0, (rr - uv[1]) / (uv[2] - uv[1]))))
                    else:
                        R = uv[1]
                        # u left to right; v up toward the far edge (three.js -z, Blender +y). The exporter writes v as
                        # 1 - v, so in the GLB the image's top row lies along the far edge.
                        lp[uvl].uv = (min(1.0, max(0.0, (co.x - cx + R) / (2 * R))), min(1.0, max(0.0, (R + (co.y - cy)) / (2 * R))))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    for r in roles:
        me.materials.append(K.MATS[r])
    return ob


def smooth_by_angle(ob, deg=35):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(deg)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < lim
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    return ob


# ---------- the turntable's body ----------


def plinth():
    """Birch ply: banded plies on the edges, the top and bottom edges softly rounded, the top a birch face."""
    x0, x1, z0, z1 = PLINTH["x0"], PLINTH["x1"], PLINTH["z0"], PLINTH["z1"]
    w, d, t, r, n = x1 - x0, z1 - z0, PLINTH["y1"] - PLINTH["y0"], PLINTH["r"], PLINTH["plies"]
    edge, seg, ply = 0.14, 6, t / n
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
    p.loft([rrect_ring(w, d, r, seg, PLINTH["y0"] + z, inset) for z, inset in rings], caps=(True, True))
    ob = piece(p, "plinth", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int((poly.center.z - PLINTH["y0"]) / ply) % 2 == 1, "PlyDark")
    return ob


def deck():
    objs = [plinth()]
    # Feet: anodised cups on rubber pads.
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = B(sx * FEET["x"], 0, sz * FEET["z"])
            f = P("Anodised")
            f.cyl((c.x, c.y, FEET["pad"]), FEET["r"], PLINTH["y0"] - FEET["pad"], n=32)
            objs.append(piece(f, "foot", bevel=0.08, segs=2, angle=40, smooth=40))
            pad = P("Rubber")
            pad.cyl((c.x, c.y, 0.0), FEET["r"] - 0.15, FEET["pad"], n=32)
            objs.append(piece(pad, "pad", bevel=0.05, segs=1, angle=40, smooth=40))
    s = B(SPINDLE["x"], 0, SPINDLE["z"])
    # The bearing collar under the platter.
    col = P("Anodised")
    col.cyl((s.x, s.y, PLINTH["y1"]), COLLAR["r"], COLLAR["y1"] - PLINTH["y1"], n=48)
    objs.append(piece(col, "collar", bevel=0.06, segs=2, angle=40, smooth=40))
    # The platter: a satin aluminium disc, stepped in at the foot, chamfered at the top.
    R, y0, y1 = PLATTER["r"], PLATTER["y0"], PLATTER["y1"]
    prof = [(0.0, 0.0), (R - 0.45, 0.0), (R - 0.45, 0.32), (R - 0.06, 0.36), (R, 0.45), (R, y1 - y0 - 0.14), (R - 0.14, y1 - y0), (0.0, y1 - y0)]
    pl = lathe("platter", prof, 128, s.x, s.y, y0, bands=[("Alu", None)] * len(prof))
    objs.append(smooth_by_angle(pl, 35))
    # The felt mat.
    mr, my0, my1 = MAT["r"], PLATTER["y1"], MAT["y1"]
    prof = [(0.0, 0.0), (mr - 0.05, 0.0), (mr, 0.05), (mr, my1 - my0 - 0.05), (mr - 0.06, my1 - my0), (0.0, my1 - my0)]
    mt = lathe("mat", prof, 128, s.x, s.y, my0, bands=[("Felt", None)] * len(prof))
    objs.append(smooth_by_angle(mt, 35))
    # The spindle, its tip rounded.
    sp = P("Steel")
    prof = [(0.36, 0.0), (0.36, 1.25)] + [(0.36 * math.cos(math.pi / 2 * k / 6), 1.25 + 0.36 * math.sin(math.pi / 2 * k / 6)) for k in range(1, 7)]
    ring_pts = []
    for r, z in prof:
        ring_pts.append([Vector((s.x + max(r, 1e-4) * math.cos(2 * math.pi * i / 20), s.y + max(r, 1e-4) * math.sin(2 * math.pi * i / 20), MAT["y1"] + z)) for i in range(20)])
    sp.loft(ring_pts, caps=(True, True))
    objs.append(piece(sp, "spindle", smooth=60))
    # The tonearm's pillar: a steel foot plate, an anodised column, a collar where the arm's bearing sits.
    a = B(ARM["x"], 0, ARM["z"])
    base = P("Steel")
    base.cyl((a.x, a.y, PLINTH["y1"]), 2.6, 0.3, n=48)
    objs.append(piece(base, "armplate", bevel=0.06, segs=2, angle=40, smooth=40))
    col2 = P("Anodised")
    col2.cyl((a.x, a.y, PLINTH["y1"] + 0.3), 1.1, ARM["y"] - 0.15 - PLINTH["y1"] - 0.3, n=40)
    objs.append(piece(col2, "pillar", bevel=0.05, segs=2, angle=40, smooth=40))
    ring = P("Steel")
    ring.cyl((a.x, a.y, ARM["y"] - 0.75), 1.32, 0.45, n=40)
    objs.append(piece(ring, "pillarring", bevel=0.05, segs=2, angle=40, smooth=40))
    # The arm rest: a post with a cradle under the tube at rest (the arm points to +Z in three.js).
    rz = ARM["z"] + 13.0
    rp = B(ARM["x"], 0, rz)
    post = P("Anodised")
    post.cyl((rp.x, rp.y, PLINTH["y1"]), 0.42, 0.5, n=24)
    post.cyl((rp.x, rp.y, PLINTH["y1"] + 0.5), 0.28, ARM["y"] + ARM["tube_y"] - 0.55 - PLINTH["y1"] - 0.5, n=20)
    objs.append(piece(post, "restpost", bevel=0.03, segs=1, angle=40, smooth=40))
    # A shallow anodised cradle the tube rests in, its lips just higher than the tube's underside.
    cradle = P("Anodised")
    cy0 = ARM["y"] + ARM["tube_y"] - 0.62
    cradle.box(rp.x - 0.5, rp.x + 0.5, rp.y - 0.28, rp.y + 0.28, cy0, cy0 + 0.2)
    for sx in (-1, 1):
        cradle.box(rp.x + sx * 0.5 - 0.1, rp.x + sx * 0.5 + 0.1, rp.y - 0.28, rp.y + 0.28, cy0, cy0 + 0.42)
    objs.append(piece(cradle, "cradle", bevel=0.04, segs=1, angle=40, smooth=40))
    # The cue lever beside the pillar.
    cl = B(ARM["x"] + 3.6, 0, ARM["z"] - 2.4)
    cue = P("Anodised")
    cue.cyl((cl.x, cl.y, PLINTH["y1"]), 0.55, 1.6, n=24)
    objs.append(piece(cue, "cue", bevel=0.05, segs=1, angle=40, smooth=40))
    lever = P("Steel")
    lever.bar(Vector((cl.x, cl.y, PLINTH["y1"] + 1.45)), Vector((cl.x + 0.3, cl.y - 2.2, PLINTH["y1"] + 1.75)), 0.22, 0.16, up=(0, 0, 1), caps=True)
    lever.uvsphere((cl.x + 0.32, cl.y - 2.3, PLINTH["y1"] + 1.78), (0.26, 0.26, 0.26), seg=14, rings=8)
    objs.append(piece(lever, "lever", smooth=60))
    # The toggle: a printed steel plate, a threaded bushing and a hex nut.
    tc = B(TOGGLE["x"], 0, TOGGLE["z"])
    plate = P("Steel")
    plate.prism(rrect(TOGGLE["w"], TOGGLE["d"], 0.35, seg=5, cx=tc.x, cy=tc.y), PLINTH["y1"], PLINTH["y1"] + 0.1)
    pl_ob = piece(plate, "toggleplate", bevel=0.02, segs=1, angle=30, smooth=30)
    faces_role(pl_ob, lambda poly: poly.normal.z > 0.95, "TogglePrint")
    x0, z0 = TOGGLE["x"] - TOGGLE["w"] / 2, TOGGLE["z"] - TOGGLE["d"] / 2
    # u left to right; v up toward the plate's back edge (three.js -z), which the exporter makes the image's top row.
    uv_from(pl_ob, lambda co: ((co.x - x0) / TOGGLE["w"], 1.0 - ((-co.y) - z0) / TOGGLE["d"]))
    objs.append(pl_ob)
    bush = P("Steel")
    bush.cyl((tc.x, tc.y, PLINTH["y1"] + 0.1), 0.45, TOGGLE["y"] - PLINTH["y1"] - 0.1, n=24)
    objs.append(piece(bush, "bushing", bevel=0.03, segs=1, angle=40, smooth=40))
    nut = P("Steel")
    nut.cyl((tc.x, tc.y, PLINTH["y1"] + 0.1), 0.7, 0.24, n=6, phase=0.0)
    objs.append(piece(nut, "nut", bevel=0.03, segs=1, angle=40, smooth=20))
    return finish("Proto_Deck", objs)


# ---------- the tonearm and the toggle's lever (about their own origins) ----------


def arm():
    """Built about the pivot, the tube along three.js +Z (Blender -Y); the site turns it about Y (yaw) and X (lift)."""
    objs = []
    ty = ARM["tube_y"]
    hub = P("Anodised")
    hub.cyl((0, 0, -0.15), 0.95, ty - 0.55, n=32)
    objs.append(piece(hub, "hub", bevel=0.05, segs=2, angle=40, smooth=40))
    yoke = P("Anodised")
    yoke.box(-1.3, 1.3, -0.75, 0.75, ty - 0.7, ty + 0.62)
    objs.append(piece(yoke, "yoke", bevel=0.12, segs=3, angle=40, smooth=40))
    pin = P("Steel")
    pin.cyl((-1.45, 0, ty), 0.3, 2.9, n=20, axis=(1, 0, 0))
    objs.append(piece(pin, "pin", bevel=0.04, segs=1, angle=40, smooth=40))
    # The tube: tapered, from behind the pivot to the headshell.
    tube = P("Alu")
    tube.cyl(B(0, ty, -1.8), 0.42, ARM["tube_end"] + 1.8, n=20, axis=B(0, 0, 1), r2=0.32)
    objs.append(piece(tube, "tube", smooth=60))
    stub = P("Alu")
    stub.cyl(B(0, ty, -1.8), 0.36, 5.1, n=18, axis=B(0, 0, -1))
    objs.append(piece(stub, "stub", smooth=60))
    # The counterweight, a groove round its middle.
    cw = P("Steel")
    cw.cyl(B(0, ty, -3.3), 1.45, 1.35, n=40, axis=B(0, 0, -1))
    cw.cyl(B(0, ty, -4.65), 1.32, 0.25, n=40, axis=B(0, 0, -1))
    cw.cyl(B(0, ty, -4.9), 1.45, 1.5, n=40, axis=B(0, 0, -1))
    objs.append(piece(cw, "weight", bevel=0.08, segs=2, angle=40, smooth=40))
    # The headshell: a plate turned inward by the offset angle, a yellow finger lift on its outer side.
    phi = ARM["offset"]
    ax = Vector((-math.sin(phi), 0.0, math.cos(phi)))  # along the headshell, three.js
    nx = Vector((math.cos(phi), 0.0, math.sin(phi)))  # across it, outward (+x)
    root = Vector((0.0, 0.0, ARM["tube_end"]))
    hp0 = root + ax * -0.6
    hp1 = root + ax * 4.3
    hy = ty - 0.45
    head = P("Anodised")
    head.bar(B(hp0.x, hy, hp0.z), B(hp1.x, hy, hp1.z), 1.9, 0.22, up=(0, 0, 1), caps=True)
    objs.append(piece(head, "headshell", bevel=0.06, segs=2, angle=40, smooth=40))
    collar = P("Alu")
    c0 = root + ax * -0.9
    collar.cyl(B(c0.x, ty, c0.z), 0.46, 1.1, n=20, axis=B(ax.x, 0, ax.z))
    objs.append(piece(collar, "headcollar", bevel=0.04, segs=1, angle=40, smooth=40))
    f0 = root + ax * 3.0 + nx * 0.85
    f1 = root + ax * 3.5 + nx * 2.2
    lift = P("Accent")
    lift.bar(B(f0.x, hy + 0.05, f0.z), B(f1.x, hy + 0.55, f1.z), 0.55, 0.12, up=(0, 0, 1), caps=True)
    objs.append(piece(lift, "fingerlift", bevel=0.03, segs=1, angle=40, smooth=40))
    # The cartridge under the headshell, and its stylus at the tip's spot.
    k0 = root + ax * 2.35
    k1 = root + ax * 4.0
    cart = P("Cartridge")
    cart.bar(B(k0.x, -0.05, k0.z), B(k1.x, -0.05, k1.z), 1.45, 1.55, up=(0, 0, 1), caps=True)
    objs.append(piece(cart, "cartridge", bevel=0.06, segs=2, angle=40, smooth=40))
    st0 = root + ax * (ARM["stylus_a"] - 0.35)
    st1 = root + ax * ARM["stylus_a"]
    sty = P("Steel")
    sty.bar(B(st0.x, -0.82, st0.z), B(st1.x, ARM["stylus_y"] + 0.02, st1.z), 0.06, 0.06, up=(0, 0, 1), caps=True)
    objs.append(piece(sty, "stylus", smooth=60))
    return finish("Proto_Arm", objs)


def bat():
    objs = []
    b = P("Steel")
    b.cyl((0, 0, -0.1), 0.21, 2.35, n=20, r2=0.15)
    objs.append(piece(b, "bat", smooth=60))
    tip = P("Accent")
    tip.uvsphere((0, 0, 2.45), (0.3, 0.3, 0.3), seg=20, rings=12)
    objs.append(piece(tip, "tip", smooth=80))
    return finish("Proto_Bat", objs)


# ---------- records ----------


def disc(name, spec, n=128):
    """A record lying flat at the origin, bottom at z = 0: label, lip, grooves and edge bead, both faces."""
    R, t, L, gi, go, h = spec["r"], spec["t"], spec["label"], spec["groove_in"], spec["groove_out"], spec["hole"]
    gt, gb = spec["groove_t"], spec["groove_b"]
    top = [(h, t), (L, t), (gi, gt), (go, gt), (go + 0.2, t), (R - 0.08, t), (R, t - 0.06), (R, 0.06), (R - 0.08, 0.0)]
    bottom = [(go + 0.2, 0.0), (go, gb), (gi, gb), (L, 0.0), (h, 0.0)]
    prof = top + bottom
    polar = ("polar", gi, go)
    planar = ("planar", L)
    bands = [
        ("LabelPrint", planar),  # label top
        ("VinylEdge", None),  # lip down to the grooves
        ("Vinyl", polar),  # grooves (top)
        ("VinylEdge", None),  # bead up
        ("VinylEdge", None),
        ("VinylEdge", None),
        ("VinylEdge", None),  # rim
        ("VinylEdge", None),
        ("VinylEdge", None),  # bead (bottom)
        ("VinylEdge", None),
        ("Vinyl", polar),  # grooves (bottom)
        ("VinylEdge", None),
        ("LabelBack", None),  # label bottom
        ("VinylEdge", None),  # the hole's wall
    ]
    ob = lathe(name, prof, n, bands=bands)
    smooth_by_angle(ob, 30)
    return finish(f"Proto_{name}", [ob])


# ---------- the crate, a sleeve, a divider ----------


def crate():
    """Birch ply. The side walls run the full depth and slope from the back (24 cm) to the front (14 cm); the front
    and back walls sit between them. Faces are the ply's face; tops, ends and cut holes are its edge."""
    W, Dd, hb, hf, t = CRATE["w"], CRATE["d"], CRATE["h_back"], CRATE["h_front"], CRATE["t"]
    objs = []
    # Side walls: the profile in (Blender y, z) = (-three z, three y).
    prof = [(Dd / 2, 0.0), (-Dd / 2, 0.0), (-Dd / 2, hf), (Dd / 2, hb)]
    for sx in (-1, 1):
        x_out = sx * W / 2
        x_in = x_out - sx * t
        p = P("Ply")
        p.prism(prof, min(x_out, x_in), max(x_out, x_in), axis="X")
        ob = piece(p, "side", bevel=0.08, segs=2, angle=30, smooth=30)
        # The hand hole: a stadium through the wall, 5 cm behind the middle, 15.5 cm up.
        pts = rrect(8.5, 2.8, 1.39, seg=8, cx=B(0, 0, -5.0).y, cy=15.5)
        cut = P("PlyEdge")
        cut.prism(pts, sx * W / 2 - 3, sx * W / 2 + 3, axis="X")
        cutter = piece(cut, "holecut")
        D.boolean(ob, cutter)
        D.apply_all(ob)
        bpy.data.objects.remove(cutter)
        fill_slots(ob, "PlyEdge")
        faces_role(ob, lambda poly: abs(poly.normal.x) < 0.9, "PlyEdge")
        objs.append(ob)
    # Front wall (low, with a finger notch) and back wall.
    xin = W / 2 - t
    fy0, fy1 = B(0, 0, Dd / 2).y, B(0, 0, Dd / 2 - t).y
    fw = P("Ply")
    fw.box(-xin, xin, min(fy0, fy1), max(fy0, fy1), 0.0, hf)
    front = piece(fw, "front", bevel=0.08, segs=2, angle=30, smooth=30)
    cut = P("PlyEdge")
    cut.cyl((0, fy0 + 1.5, hf), 3.4, 3.0, n=40, axis=(0, -1, 0))
    cutter = piece(cut, "notchcut")
    D.boolean(front, cutter)
    D.apply_all(front)
    bpy.data.objects.remove(cutter)
    fill_slots(front, "PlyEdge")
    faces_role(front, lambda poly: abs(poly.normal.y) < 0.9, "PlyEdge")
    objs.append(front)
    by0, by1 = B(0, 0, -Dd / 2).y, B(0, 0, -Dd / 2 + t).y
    bw = P("Ply")
    bw.box(-xin, xin, min(by0, by1), max(by0, by1), 0.0, hb)
    back = piece(bw, "back", bevel=0.08, segs=2, angle=30, smooth=30)
    faces_role(back, lambda poly: abs(poly.normal.y) < 0.9, "PlyEdge")
    objs.append(back)
    fl = P("Ply")
    fl.box(-xin, xin, min(fy1, by1), max(fy1, by1), 0.0, t)
    floor = piece(fl, "floor", bevel=0.03, segs=1, angle=30, smooth=30)
    faces_role(floor, lambda poly: abs(poly.normal.z) < 0.9, "PlyEdge")
    objs.append(floor)
    return finish("Proto_Crate", objs)


def sleeve():
    w, h, t = SLEEVE["w"], SLEEVE["h"], SLEEVE["t"]
    p = P("Sleeve")
    p.box(-w / 2, w / 2, -t / 2, t / 2, 0.0, h)
    return finish("Proto_Sleeve", [piece(p, "sleeve", bevel=0.05, segs=1, angle=30, smooth=30)])


def divider():
    """A card standing in the XY plane (three.js), its printed face toward +Z, the tab at its top left."""
    w, h, tw, th, t = DIVIDER["w"], DIVIDER["h"], DIVIDER["tab_w"], DIVIDER["tab_h"], DIVIDER["t"]
    # The outline in (x, height), counter-clockwise; corners rounded a little.
    r, rt = 0.35, 0.7
    pts = []

    def arc(cx, cy, rad, a0, a1, n=5):
        for i in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))

    x0, x1 = -w / 2, w / 2
    arc(x0 + r, r, r, 180, 270)
    arc(x1 - r, r, r, 270, 360)
    arc(x1 - r, h - r, r, 0, 90)
    # Along the top to the tab, up the tab, across, and down at the card's left edge.
    tx1 = x0 + tw
    pts.append((tx1 + 0.4, h))
    arc(tx1 - rt, h + th - rt, rt, 0, 90)
    arc(x0 + rt, h + th - rt, rt, 90, 180)
    p = P("DividerEdge")
    # The profile lies in Blender (x, z); extrude through Blender y (three.js z).
    p.prism(pts, -t / 2, t / 2, axis="Y")
    ob = piece(p, "divider", bevel=0.02, segs=1, angle=30, smooth=30)
    faces_role(ob, lambda poly: poly.normal.y < -0.9, "DividerPrint")
    faces_role(ob, lambda poly: poly.normal.y > 0.9, "DividerBack")
    H = h + th
    # v up the card (the exporter writes 1 - v, so the image's top row is the tab's top).
    uv_from(ob, lambda co: ((co.x - x0) / w, co.z / H))
    return finish("Proto_Divider", [ob])


# ---------- build ----------


def build():
    parts = [deck(), arm(), bat(), disc("Record", RECORD), disc("Single", SINGLE), crate(), sleeve(), divider()]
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


def assemble(by):
    """The story's last step, roughly: the record on the platter, the arm on it, the toggle on, the two records and
    the single on the desk in front, the crates behind with some sleeves raised."""
    made = []
    put(by, made, "Proto_Deck")
    s = B(SPINDLE["x"], MAT["y1"], SPINDLE["z"])
    put(by, made, "Proto_Record", s)
    # Arm on the record (a yaw near the outer groove).
    put(by, made, "Proto_Arm", B(ARM["x"], ARM["y"], ARM["z"]), (0, 0, math.radians(-24)))
    put(by, made, "Proto_Bat", B(TOGGLE["x"], TOGGLE["y"], TOGGLE["z"]), (math.radians(-20), 0, 0))
    put(by, made, "Proto_Record", B(-10.5, 0, 37.0))
    put(by, made, "Proto_Record", B(10.5, RECORD["t"], 39.5))
    put(by, made, "Proto_Single", B(10.5, 2 * RECORD["t"], 39.5))
    for cx in (-19.2, 19.2):
        c = B(cx, 0, -47.0)
        put(by, made, "Proto_Crate", c)
        put(by, made, "Proto_Divider", B(cx, CRATE["t"], -47.0 + 16.4))
        for k in range(100):
            z = -47.0 + 16.0 - 0.16 - 0.32 * k
            up = 7.0 if (cx < 0 and k % 5 in (1, 3)) else 0.0
            put(by, made, "Proto_Sleeve", B(cx, CRATE["t"] + up, z))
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
        src = os.path.join(cache, "models", "spotifymatch-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "spotifymatch-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "spotifymatch-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Deck": (30, 28), "Proto_Arm": (60, 30), "Proto_Record": (30, 40), "Proto_Single": (30, 40), "Proto_Divider": (10, 10)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (38, 26))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380), label=f"{o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    K.compose(paths, os.path.join(cache, "spotifymatch-sheet.png"), cols=4)
    by = {o.name: o for o in built}
    made = assemble(by)
    studio.shoot(made, os.path.join(cache, "spotifymatch-assembled.png"), size=(1400, 1100), label="assembled", az=-14, el=34)
    deck_only = [o for o in made if o.name.startswith(("Proto_Deck", "Proto_Arm", "Proto_Bat", "Proto_Record"))][:4]
    studio.shoot(deck_only, os.path.join(cache, "spotifymatch-deck.png"), size=(1300, 1000), label="turntable", az=-24, el=30)


if __name__ == "__main__":
    main()

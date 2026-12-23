"""
The co-op search video: one continuous camera move over the desk, from the title set in type to the badge.

  1. Title, cut letters dropped onto the cutting mat.
  2. The pile: 132 tickets land in a heap; the search in numbers is dealt beside it.
  3. The sort: the INTERVIEW stamp marks 11 tickets, then every ticket is filed into one of four trays.
  4. The one yes: the single ticket rises and walks Verisk's dated steps along a yellow strap.
  5. Athens to Boston: a stepped card map of the North Atlantic; a pin flies the great circle and pins the office.
  6. The badge drops onto the desk; hold.

Every word and number comes from coop_facts.py (src/lib/coop-data.json). Which ticket lands in which tray is
illustrative (a seeded shuffle); the counts are exact. Map data: Natural Earth (public domain), see prep_map.py.

Run from the repo root after prep_fonts.py, prep_map.py and prep_textures.py:
    blender --background --factory-startup --python tools/blender/v5/coop_video/build.py -- wide
    blender --background --factory-startup --python tools/blender/v5/coop_video/build.py -- tall
Writes .cache/v5/coop_video/coop-<variant>.blend (render with render.py).

Units: 1 Blender unit = 1 cm, Z up, the desk at Z = 0, the camera looking up the desk (+Y).
"""

import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import coop_facts as F  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
VARIANT = ARGS[0] if ARGS else "wide"
WIDE = VARIANT == "wide"
CACHE = os.path.join(F.REPO, ".cache", "v5", "coop_video")
TEX = os.path.join(CACHE, "tex")
FONTS = os.path.join(CACHE, "fonts")
MAPDIR = os.path.join(CACHE, "map")

FPS = 30
DURATION = 26.8
NF = int(round(DURATION * FPS))
TIMES = np.arange(NF) / FPS  # index i is frame i + 1

# Shared with prep_textures.py.
STRAP_CM_PER_DAY = 1.5
STRAP_LEAD = 1.6
STRAP_TAIL = 1.2
STRAP_W = 2.0
STRAP_LEN = STRAP_LEAD + F.SPAN_DAYS * STRAP_CM_PER_DAY + STRAP_TAIL

TICKET_W, TICKET_H, TICKET_T = 2.5, 5.0, 0.03


# =====================================================================================================================
# Layout: where everything sits on the desk, per format. Scenes 1 to 3 are arranged differently for the tall frame.
# =====================================================================================================================

if WIDE:
    L = dict(
        title_c=(0.0, 9.0), title_w=30.0,
        cards=dict(x0=-21.0, y_top=44.6, w=9.6, h=5.9, gap=0.6, num=3.3, lab=0.95),
        heap_c=(7.4, 36.2), heap_sigma=(2.9, 2.1),
        stamp_rest=(17.8, 41.0), invites_card=(19.4, 30.4), invites_wh=(8.2, 5.9),
        trays_y0=53.4, labels_y=49.6, note_y=46.2,
    )
else:
    L = dict(
        title_c=(0.0, 10.0), title_w=21.0,
        cards=dict(x0=-9.3, y_top=41.4, w=9.0, h=5.4, gap=0.6, num=3.1, lab=0.88),
        heap_c=(0.4, 47.2), heap_sigma=(2.9, 1.8),
        stamp_rest=(8.6, 53.6), invites_card=(-5.0, 54.05), invites_wh=(8.0, 5.4),
        trays_y0=64.4, labels_y=60.9, note_y=57.6,
    )
STRAP_Y = 90.0 if WIDE else 101.0
STRAP_X0 = -14.9
MAP_C = (0.0, 124.0) if WIDE else (0.0, 142.0)
BADGE_AT = (-36.6, MAP_C[1] - 10.8)
TRAY_PITCH = 6.2
TRAY_OUT_W = 4.2
TRAY_IN_LEN = 18.4
TRAY_WALL = 0.24
TRAY_H = 1.1
SLOT_PITCH = 0.205
LEAN = math.radians(17)


# =====================================================================================================================
# Small maths: easing, spans, quaternions.
# =====================================================================================================================

def clamp01(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def prog(t, a, b):
    return clamp01((t - a) / (b - a)) if b > a else (1.0 if t >= b else 0.0)


def e_out(x):
    return 1 - (1 - x) ** 3


def e_in(x):
    return x ** 3


def e_io(x):
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def e_sine(x):
    return -(math.cos(math.pi * x) - 1) / 2


def back_out(x, s=1.5):
    x -= 1
    return x * x * ((s + 1) * x + s) + 1


def lerp(a, b, f):
    return a + (b - a) * f


def vlerp(a, b, f):
    return Vector(a).lerp(Vector(b), f)


def quat_from_euler(rx=0.0, ry=0.0, rz=0.0):
    from mathutils import Euler
    return Euler((rx, ry, rz), "XYZ").to_quaternion()


def yaw_q(a):
    return Quaternion((0, 0, 1), a)


def bezier(p0, p1, p2, p3, u):
    a = (1 - u) ** 3
    b = 3 * (1 - u) ** 2 * u
    c = 3 * (1 - u) * u * u
    d = u ** 3
    return p0 * a + p1 * b + p2 * c + p3 * d


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i: i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# =====================================================================================================================
# Tracks: every moving object gets per-frame arrays, baked to keyframes at the end.
# =====================================================================================================================

class Track:
    def __init__(self, ob):
        self.ob = ob
        ob.rotation_mode = "QUATERNION"
        self.loc = np.tile(np.array(ob.location, dtype=np.float64), (NF, 1))
        self.quat = np.tile(np.array(ob.rotation_quaternion, dtype=np.float64), (NF, 1))
        self.scale = np.tile(np.array(ob.scale, dtype=np.float64), (NF, 1))

    def set(self, i, loc=None, quat=None, scale=None):
        if loc is not None:
            self.loc[i] = tuple(loc)
        if quat is not None:
            self.quat[i] = tuple(quat)
        if scale is not None:
            self.scale[i] = (scale, scale, scale) if isinstance(scale, (int, float)) else tuple(scale)


TRACKS = {}
TEXT_SCHEDULE = {}
PROP_KEYS = []  # (id_data, data_path, [(frame, value)])


def track(ob):
    if ob.name not in TRACKS:
        TRACKS[ob.name] = Track(ob)
    return TRACKS[ob.name]


def schedule_text(ob, entries):
    """entries: [(time, body)], from the start; the render script sets each body from its time on."""
    out = []
    for t, body in entries:
        f = int(math.floor(t * FPS + 1e-6)) + 1
        if out and out[-1][1] == body:
            continue
        if out and out[-1][0] == f:
            out[-1] = [f, body]
        else:
            out.append([f, body])
    TEXT_SCHEDULE[ob.name] = out
    ob.data.body = out[0][1]


def counter_entries(t0, t1, value, ease=e_out, fmt=str):
    """A number rolling from 0 to value between t0 and t1."""
    entries = [(0.0, fmt(0))]
    for i in range(NF):
        t = TIMES[i]
        if t < t0:
            continue
        n = int(round(value * ease(prog(t, t0, t1))))
        entries.append((t, fmt(n)))
    return entries


def new_channelbag(ob_or_id, name):
    act = bpy.data.actions.new(name)
    id_type = "OBJECT" if isinstance(ob_or_id, bpy.types.Object) else ob_or_id.id_type
    slot = act.slots.new(id_type=id_type, name=name)
    layer = act.layers.new("Layer")
    strip = layer.strips.new(type="KEYFRAME")
    cb = strip.channelbag(slot, ensure=True)
    ad = ob_or_id.animation_data_create()
    ad.action = act
    ad.action_slot = slot
    return cb


def write_curve(cb, path, index, values, interp=1):
    v = np.asarray(values, dtype=np.float64)
    same_prev = np.zeros(len(v), dtype=bool)
    same_next = np.zeros(len(v), dtype=bool)
    same_prev[1:] = np.abs(v[1:] - v[:-1]) < 1e-7
    same_next[:-1] = np.abs(v[:-1] - v[1:]) < 1e-7
    idx = np.nonzero(~(same_prev & same_next))[0]
    fc = cb.fcurves.new(path, index=index)
    fc.keyframe_points.add(len(idx))
    co = np.empty(len(idx) * 2, dtype=np.float32)
    co[0::2] = idx + 1
    co[1::2] = v[idx]
    fc.keyframe_points.foreach_set("co", co)
    fc.keyframe_points.foreach_set("interpolation", np.full(len(idx), interp, dtype=np.int32))
    fc.update()


def bake_tracks():
    for tr in TRACKS.values():
        ob = tr.ob
        q = tr.quat.copy()
        for i in range(1, NF):
            if np.dot(q[i], q[i - 1]) < 0:
                q[i] = -q[i]
        chans = [("location", tr.loc, 3), ("rotation_quaternion", q, 4), ("scale", tr.scale, 3)]
        moving = [(p, a, n) for p, a, n in chans if not np.allclose(a, a[0], atol=1e-7)]
        for p, a, n in chans:
            setattr(ob, p, tuple(a[0]))
        if not moving:
            continue
        cb = new_channelbag(ob, ob.name)
        for p, a, n in moving:
            for k in range(n):
                write_curve(cb, p, k, a[:, k])


def key_prop(id_data, path, entries, interp=1):
    """entries: [(time, value)] for one float property, linear between, held at the ends."""
    PROP_KEYS.append((id_data, path, entries, interp))


def bake_props():
    groups = {}
    for id_data, path, entries, interp in PROP_KEYS:
        groups.setdefault(id_data, []).append((path, entries, interp))
    for id_data, items in groups.items():
        cb = new_channelbag(id_data, f"{id_data.name}_props")
        for path, entries, interp in items:
            fc = cb.fcurves.new(path)
            fc.keyframe_points.add(len(entries))
            co = np.empty(len(entries) * 2, dtype=np.float32)
            co[0::2] = [t * FPS + 1 for t, _ in entries]
            co[1::2] = [v for _, v in entries]
            fc.keyframe_points.foreach_set("co", co)
            fc.keyframe_points.foreach_set("interpolation", np.full(len(entries), interp, dtype=np.int32))
            fc.update()


# =====================================================================================================================
# Kit: materials, meshes, text.
# =====================================================================================================================

def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def bsdf(name, color, rough=0.5, metal=0.0, coat=0.0, coat_rough=0.12, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1.0)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = coat_rough
    if "Specular IOR Level" in p.inputs:
        p.inputs["Specular IOR Level"].default_value = spec
    return m


def image(path):
    return bpy.data.images.load(path, check_existing=True)


def image_mat(name, path, rough=0.6, coat=0.0, scale=None, extension="EXTEND", interp="Cubic", coat_rough=0.12):
    m = bsdf(name, (1, 1, 1), rough, coat=coat, coat_rough=coat_rough)
    nt = m.node_tree
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = image(path)
    t.extension = extension
    t.interpolation = interp
    if scale:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale[0], scale[1], 1)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
    nt.links.new(t.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def rounded_rect(w, h, r, seg=6):
    if r <= 0:
        return [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180),
                       (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def plate_mesh(name, w, h, t, r=0.0, seg=6):
    """A slab centred on its origin: material 0 on top (UV over the footprint), 1 on the sides and bottom."""
    bm = bmesh.new()
    pts = rounded_rect(w, h, r, seg)
    top = [bm.verts.new((x, y, t / 2)) for x, y in pts]
    bot = [bm.verts.new((x, y, -t / 2)) for x, y in pts]
    ft = bm.faces.new(top)
    ft.material_index = 0
    fb = bm.faces.new(list(reversed(bot)))
    fb.material_index = 1
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new([bot[i], bot[j], top[j], top[i]])
        f.material_index = 1
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for lp in f.loops:
            x, y, _ = lp.vert.co
            lp[uv].uv = ((x + w / 2) / w, (y + h / 2) / h)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


def ticket_mesh(name, curl=0.05):
    """A ticket with a little curl along its length: the ends lift `curl` cm. Top UV over the face."""
    nx, ny = 3, 14
    w, h, t = TICKET_W, TICKET_H, TICKET_T
    bm = bmesh.new()

    def z_of(y):
        return curl * (2 * y / h) ** 2

    top, bot = {}, {}
    for j in range(ny + 1):
        y = -h / 2 + h * j / ny
        for i in range(nx + 1):
            x = -w / 2 + w * i / nx
            top[i, j] = bm.verts.new((x, y, z_of(y) + t / 2))
            bot[i, j] = bm.verts.new((x, y, z_of(y) - t / 2))
    uv = bm.loops.layers.uv.new("UVMap")
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new([top[i, j], top[i + 1, j], top[i + 1, j + 1], top[i, j + 1]])
            f.material_index = 0
            g = bm.faces.new([bot[i, j + 1], bot[i + 1, j + 1], bot[i + 1, j], bot[i, j]])
            g.material_index = 1
    ring = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + \
           [(0, j) for j in range(ny, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        f = bm.faces.new([bot[a], bot[b], top[b], top[a]])
        f.material_index = 1
    for f in bm.faces:
        for lp in f.loops:
            x, y, _ = lp.vert.co
            lp[uv].uv = ((x + w / 2) / w, (y + h / 2) / h)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def obj(name, me, mats, loc=(0, 0, 0), parent=None):
    ob = link(bpy.data.objects.new(name, me))
    for m in mats:
        me.materials.append(m)
    ob.location = loc
    if parent:
        ob.parent = parent
        ob.matrix_parent_inverse = Matrix.Identity(4)
    return ob


def plate(name, w, h, t, mats, r=0.0, loc=(0, 0, 0), parent=None, bevel=0.0):
    ob = obj(name, plate_mesh(name, w, h, t, r), mats, loc, parent)
    if bevel > 0:
        m = ob.modifiers.new("Bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
        m.angle_limit = math.radians(40)
    return ob


FONT_CACHE = {}


def font(name):
    if name not in FONT_CACHE:
        FONT_CACHE[name] = bpy.data.fonts.load(os.path.join(FONTS, name + ".ttf"), check_existing=True)
    return FONT_CACHE[name]


def text(name, body, fnt, size, loc=(0, 0, 0), align="LEFT", valign="BOTTOM_BASELINE", mat=None, wrap=0.0,
         spacing=1.0, parent=None, extrude=0.0, bevel=0.0):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.font = font(fnt)
    cu.size = size
    cu.align_x = align
    cu.align_y = valign
    cu.space_line = spacing
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.resolution_u = 5
    if wrap:
        cu.text_boxes[0].width = wrap
        cu.text_boxes[0].x = -wrap / 2 if align == "CENTER" else (-wrap if align == "RIGHT" else 0)
    ob = link(bpy.data.objects.new(name, cu))
    if mat:
        cu.materials.append(mat)
    ob.location = loc
    if parent:
        ob.parent = parent
        ob.matrix_parent_inverse = Matrix.Identity(4)
    return ob


def text_width(fnt, body, size):
    """Measured width of a line of text in cm."""
    ob = text("_measure", body, fnt, size)
    bpy.context.view_layer.update()
    w = ob.dimensions.x
    bpy.data.objects.remove(ob)
    return w


def empty(name, loc=(0, 0, 0), parent=None):
    ob = link(bpy.data.objects.new(name, None))
    ob.empty_display_size = 1
    ob.location = loc
    if parent:
        ob.parent = parent
        ob.matrix_parent_inverse = Matrix.Identity(4)
    return ob


def mesh_from(ob):
    """Evaluated geometry of a curve or text object as a new mesh object (the source is removed)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    name = ob.name
    mw = ob.matrix_world.copy()
    bpy.data.objects.remove(ob)
    out = link(bpy.data.objects.new(name, me))
    out.matrix_world = mw
    return out


# =====================================================================================================================
# Scene setup
# =====================================================================================================================

bpy.ops.wm.read_factory_settings(use_empty=True)
SCN = bpy.context.scene
SCN.unit_settings.system = "METRIC"
SCN.unit_settings.scale_length = 0.01
SCN.render.fps = FPS
SCN.frame_start = 1
SCN.frame_end = NF
SCN.render.engine = "BLENDER_EEVEE"
if WIDE:
    SCN.render.resolution_x, SCN.render.resolution_y = 1920, 1080
else:
    SCN.render.resolution_x, SCN.render.resolution_y = 1080, 1920
SCN.render.resolution_percentage = 100
try:
    SCN.view_settings.view_transform = "Khronos PBR Neutral"
except TypeError:
    SCN.view_settings.view_transform = "AgX"
SCN.view_settings.look = "None"
SCN.view_settings.exposure = -0.15
SCN.render.film_transparent = False
ee = SCN.eevee
ee.taa_render_samples = 64
ee.use_raytracing = True
ee.use_shadows = True
ee.shadow_ray_count = 2
ee.shadow_step_count = 8
SCN.render.use_motion_blur = True
SCN.render.motion_blur_shutter = 0.3
ee.motion_blur_steps = 2

world = bpy.data.worlds.new("Studio")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.80, 0.80, 0.82, 1)
bg.inputs[1].default_value = 0.75
SCN.world = world

sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.energy = 3.2
sun_data.angle = math.radians(5.0)
sun = link(bpy.data.objects.new("Sun", sun_data))
sun_dir = Vector((0.52, 0.36, -0.78)).normalized()
sun.rotation_mode = "QUATERNION"
sun.rotation_quaternion = sun_dir.to_track_quat("-Z", "Y")

# ---------------------------------------------------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------------------------------------------------

M = {}
M["mat"] = image_mat("Mat", os.path.join(TEX, "mat.png"), rough=0.78, scale=(40, 40), extension="REPEAT",
                     interp="Linear")
M["ink"] = bsdf("Ink", srgb("#151515"), rough=0.42, coat=0.25)
M["print_ink"] = bsdf("PrintInk", srgb("#161616"), rough=0.6)
M["print_grey"] = bsdf("PrintGrey", srgb("#4f4d47"), rough=0.6)
M["yellow"] = bsdf("Yellow", srgb("#ffd21f"), rough=0.5, coat=0.1)
M["yellow_card"] = bsdf("YellowCard", srgb("#ffd21f"), rough=0.62)
M["card"] = bsdf("Card", srgb("#fbfbf8"), rough=0.42, coat=0.25, coat_rough=0.2)
M["card_edge"] = bsdf("CardEdge", srgb("#efeee9"), rough=0.6)
M["paper"] = bsdf("Paper", srgb("#f4f0e5"), rough=0.7)
M["ticket"] = image_mat("TicketFace", os.path.join(TEX, "ticket.png"), rough=0.62)
M["steel"] = bsdf("Steel", srgb("#b4b7bd"), rough=0.33, metal=0.85, coat=0.15)
M["flock"] = image_mat("Flock", os.path.join(TEX, "flock.png"), rough=0.95, scale=(1, 1), extension="REPEAT")
M["flock"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.08, 0.08, 0.09, 1)
_fl = M["flock"].node_tree
_mix = _fl.nodes.new("ShaderNodeMix")
_mix.data_type = "RGBA"
_mix.blend_type = "MULTIPLY"
_mix.inputs["Factor"].default_value = 1.0
_mix.inputs["B"].default_value = (*srgb("#4f5056"), 1)
_fl.links.new(_fl.nodes["Image Texture"].outputs["Color"], _mix.inputs["A"])
_fl.links.new(_mix.outputs["Result"], _fl.nodes["Principled BSDF"].inputs["Base Color"])
M["wood_top"] = image_mat("StampTop", os.path.join(TEX, "stamp_top.png"), rough=0.7)
M["wood"] = bsdf("Wood", srgb("#b48a57"), rough=0.72)
M["rubber"] = bsdf("Rubber", srgb("#d9a300"), rough=0.75)
M["knob"] = bsdf("Knob", srgb("#151515"), rough=0.25, coat=1.0, coat_rough=0.08)
M["strap"] = image_mat("Strap", os.path.join(TEX, "strap.png"), rough=0.86)
M["strap_edge"] = bsdf("StrapEdge", srgb("#d9a800"), rough=0.85)
M["lanyard"] = image_mat("Lanyard", os.path.join(TEX, "lanyard.png"), rough=0.86, scale=(1, 1), extension="REPEAT")
M["badge"] = image_mat("BadgeFace", os.path.join(TEX, "badge.png"), rough=0.38, coat=0.6, coat_rough=0.15)
M["chrome"] = bsdf("Chrome", srgb("#c3c6ca"), rough=0.22, metal=1.0)
M["pin_white"] = bsdf("PinWhite", srgb("#f4f3ef"), rough=0.3, coat=0.6)

# ---------------------------------------------------------------------------------------------------------------------
# The cutting mat
# ---------------------------------------------------------------------------------------------------------------------

mat_ob = plate("CuttingMat", 400, 400, 0.2, [M["mat"], M["mat"]], loc=(0, 80, -0.1))

# =====================================================================================================================
# Scene 1: the title, cut letters dropped onto the mat
# =====================================================================================================================

TITLE_FONT = "Archivo-BlackCond"


def glyph_parts(body, size, extrude, bevel):
    """One mesh object per letter, origin at the letter's base centre, sitting on Z = 0."""
    ob = text("_line", body, TITLE_FONT, size, extrude=extrude, bevel=bevel)
    ob.data.resolution_u = 6
    m = mesh_from(ob)
    bm = bmesh.new()
    bm.from_mesh(m.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=size * 1e-4)
    bm.to_mesh(m.data)
    bm.free()
    bm = bmesh.new()
    bm.from_mesh(m.data)
    bm.verts.ensure_lookup_table()
    seen = set()
    parts = []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack = [v]
        comp = []
        seen.add(v.index)
        while stack:
            a = stack.pop()
            comp.append(a.index)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen:
                    seen.add(b.index)
                    stack.append(b)
        parts.append(set(comp))
    bm.free()
    # Glyphs whose bounding boxes nest (none in this title, but a dot over an i would) stay separate parts.
    out = []
    me = m.data
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    for k, comp in enumerate(parts):
        ids = sorted(comp)
        pts = co[ids]
        mn, mx = pts.min(axis=0), pts.max(axis=0)
        # Caps and walls of one letter share its footprint: fold them together.
        cx, cy = (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2
        for o in out:
            ox, oy = (o[0][0] + o[1][0]) / 2, (o[0][1] + o[1][1]) / 2
            if abs(ox - cx) < size * 0.03 and abs(oy - cy) < size * 0.03:
                o[2].extend(ids)
                o[0][:] = np.minimum(o[0], mn)
                o[1][:] = np.maximum(o[1], mx)
                break
        else:
            out.append((mn.copy(), mx.copy(), list(ids)))
    out.sort(key=lambda p: p[0][0])
    objs = []
    for n, (mn, mx, ids) in enumerate(out):
        idset = set(ids)
        bm = bmesh.new()
        bm.from_mesh(me)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in idset], context="VERTS")
        c = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
        bmesh.ops.translate(bm, verts=bm.verts[:], vec=-c)
        gme = bpy.data.meshes.new(f"glyph_{body}_{n}")
        bm.to_mesh(gme)
        bm.free()
        g = link(bpy.data.objects.new(f"Glyph_{n:02d}", gme))
        g.location = c
        for p in gme.polygons:
            p.use_smooth = False
        objs.append(g)
    bpy.data.objects.remove(m)
    return objs


def build_title():
    # The same words; a phone sets the second line in two.
    lines = F.TITLE_LINES if WIDE else [F.TITLE_LINES[0], *F.TITLE_LINES[1].rsplit(" ", 1)]
    w1 = max(text_width(TITLE_FONT, ln, 1.0) for ln in lines)
    size = L["title_w"] / w1
    lead = size * 0.93
    cx, cy = L["title_c"]
    x_left = cx - L["title_w"] / 2
    letters = []
    extrude = size * 0.055
    for li, ln in enumerate(lines):
        y = cy + lead * (0.5 - li) - size * 0.36
        parts = glyph_parts(ln, size, extrude, size * 0.006)
        for g in parts:
            g.location.x += x_left
            g.location.y += y
            g.location.z = 0.03 if li >= 1 else 0.0
            g.data.materials.append(M["ink"])
            g.name = f"Title{li}_{g.name}"
            letters.append((li, g))
    # A yellow strip behind each line after the first, like the site's highlight.
    strips = []
    for li in range(1, len(lines)):
        row = [g for l2, g in letters if l2 == li]
        xs = [g.location.x for g in row]
        x0 = min(xs) - size * 0.2
        x1 = max(xs) + size * 0.25
        y2 = cy + lead * (0.5 - li) - size * 0.36
        strip = plate(f"TitleStrip{li}", x1 - x0, size * 0.34, 0.03, [M["yellow_card"], M["yellow_card"]],
                      loc=(x0, y2 + size * 0.03, 0.015))
        # Origin at the strip's left end, so it can be laid from left to right.
        strip.data.transform(Matrix.Translation(((x1 - x0) / 2, 0, 0)))
        strips.append(strip)
    return letters, strips, size


# =====================================================================================================================
# Scene 2: the tickets and the search in numbers
# =====================================================================================================================

def stat_card(name, value_text, label, w, h, number_size, loc, label_size):
    card = plate(name, w, h, 0.06, [M["card"], M["card_edge"]], r=0.24, loc=loc, bevel=0.012)
    pad = 0.48
    num = text(name + "_n", value_text, "Archivo-BlackCond", number_size,
               loc=(-w / 2 + pad - 0.04, h / 2 - pad - number_size * 0.72, 0.031), mat=M["print_ink"], parent=card)
    lab = text(name + "_l", label, "Archivo-SemiBold", label_size,
               loc=(-w / 2 + pad, h / 2 - pad - number_size * 0.72 - 0.34, 0.031), valign="TOP",
               mat=M["print_grey"], parent=card, wrap=w - 2 * pad + 0.05, spacing=0.98)
    return card, num, lab


def fit_number_size(text_body, w, size):
    width = text_width("Archivo-BlackCond", text_body, size)
    if width > w - 1.0:
        size *= (w - 1.0) / width
    return size


# =====================================================================================================================
# Build everything
# =====================================================================================================================

letters, title_strips, title_size = build_title()
bpy.context.view_layer.update()
_tb = [g.matrix_world @ Vector(c) for _, g in letters for c in g.bound_box] + \
    [st.matrix_world @ Vector(c) for st in title_strips for c in st.bound_box]
TITLE_BOUNDS = (min(p.x for p in _tb) - 0.3, max(p.x for p in _tb) + 0.3, min(p.y for p in _tb) - 0.3,
                max(p.y for p in _tb) + 0.3, 0.0, 0.6)
print("title bounds", tuple(round(v, 2) for v in TITLE_BOUNDS))

# Line one drops letter by letter, the yellow strip is laid under line two, then line two drops onto it.
TITLE_LINE_T = [0.0, 0.72] if WIDE else [0.0, 0.62, 1.04]
TITLE_STEP = [0.046, 0.04] if WIDE else [0.046, 0.045, 0.05]
TITLE_FALL = 0.32
_count = [0, 0, 0]
for li, g in letters:
    j = _count[li]
    _count[li] += 1
    t0 = TITLE_LINE_T[li] + TITLE_STEP[li] * j
    rest = g.location.copy()
    r = random.Random(300 + 31 * li + j)
    q0 = quat_from_euler(r.uniform(-0.55, 0.55), r.uniform(-0.45, 0.45), r.uniform(-0.35, 0.35))
    tr = track(g)
    for f in range(NF):
        t = TIMES[f]
        if t < t0:
            tr.set(f, loc=rest + Vector((0, 0, 9)), quat=q0, scale=0.0)
        elif t < t0 + TITLE_FALL:
            u = prog(t, t0, t0 + TITLE_FALL)
            tr.set(f, loc=rest + Vector((0, 0, 9 * (1 - e_in(u)))), quat=q0.slerp(Quaternion(), e_out(u)), scale=1.0)
        else:
            w = prog(t, t0 + TITLE_FALL, t0 + TITLE_FALL + 0.2)
            hop = 0.32 * math.sin(math.pi * w) * (1 - w) if w < 1 else 0.0
            tr.set(f, loc=rest + Vector((0, 0, hop)), quat=Quaternion(), scale=1.0)
for k, st in enumerate(title_strips):
    tr = track(st)
    a = TITLE_LINE_T[k + 1] - 0.12
    for f in range(NF):
        u = e_io(prog(TIMES[f], a, a + 0.38))
        tr.set(f, scale=(max(u, 1e-4), 1, 1) if u > 0 else (0, 0, 0))

# Tickets.
ticket_me = ticket_mesh("TicketMesh")
stamped_mats = []
for k in (1, 2, 3):
    m = image_mat(f"TicketStamped{k}", os.path.join(TEX, f"ticket_stamped_{k}.png"), rough=0.62)
    stamped_mats.append(m)

N = F.TOTAL
rng = random.Random(20261104)
ticket_me.materials.append(M["ticket"])
ticket_me.materials.append(M["paper"])
tickets = [obj(f"Ticket_{i:03d}", ticket_me, [], loc=(0, 0, -50)) for i in range(N)]

# ---- heap: landing poses, stacked on a height field so each ticket rests on the ones below ----
HC = Vector((*L["heap_c"], 0))
SX, SY = L["heap_sigma"]
cell = 0.2
GW, GH = 220, 180
hf = np.zeros((GH, GW))
gx0, gy0 = HC.x - GW * cell / 2, HC.y - GH * cell / 2


def footprint(cx, cy, yaw, nu=5, nv=9):
    ca, sa = math.cos(yaw), math.sin(yaw)
    pts = []
    for a in range(nu):
        u = (a / (nu - 1) - 0.5) * TICKET_W
        for b in range(nv):
            v = (b / (nv - 1) - 0.5) * TICKET_H
            pts.append((u, v, cx + ca * u - sa * v, cy + sa * u + ca * v))
    return pts


def hf_at(x, y):
    i = int((y - gy0) / cell)
    j = int((x - gx0) / cell)
    if 0 <= i < GH and 0 <= j < GW:
        return hf[i, j], i, j
    return 0.0, None, None


# The last 11 to land are the ones the stamp will find, spread over the top of the heap.
INV = F.INVITES
stamp_spots = []
for k in range(INV):
    a = 2 * math.pi * k / INV + 0.4
    rad = 0.55 + 0.35 * ((k * 7) % 3) / 2
    stamp_spots.append((HC.x + math.cos(a) * SX * rad * 1.05, HC.y + math.sin(a) * SY * rad * 1.0))
rng_s = random.Random(11)
rng_s.shuffle(stamp_spots)

heap_pose = []
for i in range(N):
    if i >= N - INV:
        x, y = stamp_spots[i - (N - INV)]
        yaw = rng.uniform(-0.5, 0.5) + (math.pi if rng.random() < 0.5 else 0)
    else:
        while True:
            x = rng.gauss(HC.x, SX)
            y = rng.gauss(HC.y, SY)
            if ((x - HC.x) / (2.3 * SX)) ** 2 + ((y - HC.y) / (2.3 * SY)) ** 2 < 1:
                break
        yaw = rng.uniform(0, 2 * math.pi)
    pts = footprint(x, y, yaw)
    best = None
    for ta in np.linspace(-0.05, 0.05, 7):
        for tb in np.linspace(-0.07, 0.07, 9):
            z0 = max(hf_at(px, py)[0] + TICKET_T * 0.55 - ta * u - tb * v for u, v, px, py in pts)
            mean = z0 + np.mean([ta * u + tb * v for u, v, _, _ in pts])
            if best is None or mean < best[0]:
                best = (mean, z0, ta, tb)
    _, z0, ta, tb = best
    for u, v, px, py in footprint(x, y, yaw, 9, 17):
        h, gi, gj = hf_at(px, py)
        if gi is not None:
            zt = z0 + ta * u + tb * v + TICKET_T * 0.5
            hf[gi, gj] = max(hf[gi, gj], zt)
            if gi + 1 < GH:
                hf[gi + 1, gj] = max(hf[gi + 1, gj], zt)
            if gj + 1 < GW:
                hf[gi, gj + 1] = max(hf[gi, gj + 1], zt)
    # Tilt: ta about the ticket's length axis (across the width), tb along the length.
    q = yaw_q(yaw) @ quat_from_euler(math.atan(tb), -math.atan(ta), 0)
    heap_pose.append((Vector((x, y, z0 + 0.004)), q))

# The stamped ones, and the one yes: the last ticket the stamp marks.
STAMPED = list(range(N - INV, N))
YES = STAMPED[-1]

for k, i in enumerate(STAMPED):
    ob = tickets[i]
    me = ob.data.copy()
    ob.data = me
    me.materials.clear()
    m = M["ticket"].copy()
    m.name = f"TicketFace_{i:03d}"
    nt = m.node_tree
    t2 = nt.nodes.new("ShaderNodeTexImage")
    t2.image = image(os.path.join(TEX, f"ticket_stamped_{k % 3 + 1}.png"))
    t2.extension = "EXTEND"
    t2.interpolation = "Cubic"
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.name = "StampMix"
    nt.links.new(nt.nodes["Image Texture"].outputs["Color"], mix.inputs["A"])
    nt.links.new(t2.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    mix.inputs["Factor"].default_value = 0.0
    me.materials.append(m)
    me.materials.append(M["paper"])
    ob["stamp_mat"] = m.name

# ---- landing schedule: 132 tickets between 2.95 s and 5.65 s, the rate easing in and out ----
LAND0, LAND1 = 3.05, 5.8
land_t = [LAND0 + (LAND1 - LAND0) * e_sine((i + 0.5) / N) for i in range(N)]
FALL = 0.5

for i, ob in enumerate(tickets):
    tr = track(ob)
    p1, q1 = heap_pose[i]
    r2 = random.Random(1000 + i)
    drift = Vector((r2.uniform(-3, 3), r2.uniform(-2, 4), 0))
    p0 = p1 + drift + Vector((0, 0, r2.uniform(17, 24)))
    q0 = q1 @ quat_from_euler(r2.uniform(-1.2, 1.2), r2.uniform(-0.8, 0.8), r2.uniform(-1.5, 1.5))
    tl = land_t[i]
    tr.heap = (p1, q1)
    for f in range(NF):
        t = TIMES[f]
        if t < tl - FALL:
            tr.set(f, loc=p0, quat=q0, scale=0.0)
        elif t < tl:
            u = prog(t, tl - FALL, tl)
            z = lerp(p0.z, p1.z, e_in(u) * 0.75 + u * 0.25)
            xy = vlerp(p0, p1, e_out(u))
            flutter = math.sin(u * 9 + i) * (1 - u) * 0.35
            q = q0.slerp(q1, e_out(u)) @ quat_from_euler(flutter, flutter * 0.6, 0)
            tr.set(f, loc=(xy.x, xy.y, z), quat=q, scale=1.0)
        else:
            # A short slide as it settles.
            u = prog(t, tl, tl + 0.12)
            tr.set(f, loc=p1 + drift.normalized() * 0.25 * (1 - e_out(u)) * (1 if u < 1 else 0), quat=q1, scale=1.0)

# ---- the search in numbers, dealt in from the left ----
cards = []
C = L["cards"]
stat_times = [LAND0 - 0.05, 5.0, 5.45, 5.9, 6.35, 6.8]
for k, (kind, value, label) in enumerate(F.STATS):
    col, row = k % 2, k // 2
    x = C["x0"] + C["w"] / 2 + col * (C["w"] + C["gap"])
    y = C["y_top"] - C["h"] / 2 - row * (C["h"] + C["gap"])
    body = str(value) if kind == "count" else value
    ns = fit_number_size(body if kind == "date" else str(value), C["w"], C["num"])
    card, num, lab = stat_card(f"Stat{k}", body, label, C["w"], C["h"], ns, (x, y, 0.03), C["lab"])
    t0 = stat_times[k] if k < len(stat_times) else stat_times[-1] + 0.55 * (k - len(stat_times) + 1)
    if kind == "count":
        if k == 0:
            # The first counter counts tickets as they land.
            entries = [(0.0, "0")]
            for i in range(NF):
                t = TIMES[i]
                n = sum(1 for tl in land_t if tl <= t)
                entries.append((t, str(n)))
            schedule_text(num, entries)
        else:
            schedule_text(num, counter_entries(t0 + 0.08, t0 + 0.48, value))
    cards.append((card, t0, (x, y)))


def deal(ob, t0, rest, yaw_end=0.0, dur=0.5, frm=(-26, 0), spin=-0.5, z=0.03):
    """Slide a card in across the mat, decelerating, turning to rest."""
    tr = track(ob)
    rest = Vector((rest[0], rest[1], z))
    start = rest + Vector((frm[0], frm[1], 0.0))
    for f in range(NF):
        t = TIMES[f]
        if t < t0:
            tr.set(f, loc=start + Vector((0, 0, 0)), quat=yaw_q(yaw_end + spin), scale=0.0)
        else:
            u = e_out(prog(t, t0, t0 + dur))
            p = start.lerp(rest, u)
            p.z = z + 0.6 * math.sin(math.pi * prog(t, t0, t0 + dur * 0.7)) * (1 - u)
            tr.set(f, loc=p, quat=yaw_q(yaw_end + spin * (1 - u)), scale=1.0)


def drop(ob, t0, rest, yaw_end=0.0, dur=0.42, height=9.0, tilt=0.35, z=0.03, bounce=0.18, seed=0):
    """Drop a flat object onto the mat from above, with a small bounce."""
    tr = track(ob)
    r = random.Random(seed)
    rest = Vector((rest[0], rest[1], z))
    q_end = yaw_q(yaw_end)
    q_start = q_end @ quat_from_euler(r.uniform(-tilt, tilt), r.uniform(-tilt, tilt), r.uniform(-0.4, 0.4))
    for f in range(NF):
        t = TIMES[f]
        if t < t0:
            tr.set(f, loc=rest + Vector((0, 0, height)), quat=q_start, scale=0.0)
        elif t < t0 + dur:
            u = prog(t, t0, t0 + dur)
            tr.set(f, loc=rest + Vector((0, 0, height * (1 - e_in(u)))), quat=q_start.slerp(q_end, e_out(u)), scale=1.0)
        else:
            u = prog(t, t0 + dur, t0 + dur + 0.22)
            hop = bounce * math.sin(math.pi * u) if u < 1 else 0.0
            tr.set(f, loc=rest + Vector((0, 0, hop)), quat=q_end, scale=1.0)


for k, (card, t0, xy) in enumerate(cards):
    deal(card, t0, xy, yaw_end=math.radians([-1.5, 1.2, -0.8, 1.6, -1.2, 0.9][k % 6]), dur=0.5)

# =====================================================================================================================
# Scene 3: the stamp, the invites, the trays
# =====================================================================================================================


def lathe(name, profile, steps=48):
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profile]
    for a, b in zip(vs[:-1], vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi,
                   steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


stamp = empty("StampRig")
pad = plate("StampPad", 2.0, 4.0, 0.26, [M["rubber"], M["rubber"]], r=0.2, loc=(0, 0, 0.13), parent=stamp,
            bevel=0.04)
block = plate("StampBlock", 2.4, 4.4, 1.0, [M["wood_top"], M["wood"]], r=0.28, loc=(0, 0, 0.26 + 0.5),
              parent=stamp, bevel=0.09)
profile = [(0.0, 0.0), (0.62, 0.0), (0.55, 0.2), (0.45, 0.7), (0.47, 1.1), (0.72, 1.42), (1.0, 1.76), (1.07, 2.1),
           (0.94, 2.42), (0.56, 2.62), (0.0, 2.67)]
handle = obj("StampHandle", lathe("StampHandleMesh", profile), [M["knob"]], loc=(0, 0, 1.26), parent=stamp)
SR = Vector((*L["stamp_rest"], 0))
STAMP_REST_Q = yaw_q(math.radians(8))

inv_card, inv_num, inv_lab = stat_card("Invites", "0", F.INVITES_LABEL, *L["invites_wh"], C["num"], (0, 0, 0.03),
                                       C["lab"])
INV_T0 = 8.25

# Stamp choreography: 11 presses, quicker as it goes.
press_t = []
t = 8.7
gap = 0.22
for k in range(INV):
    press_t.append(t)
    t += gap
    gap = max(0.09, gap * 0.84)
STAMP_DONE = press_t[-1] + 0.3


def stamp_pose_over(i, lift):
    p, q = heap_pose[i]
    up = q @ Vector((0, 0, 1))
    return p + up * (TICKET_T / 2 + 0.0) + Vector((0, 0, lift)), q


tr_st = track(stamp)
order = STAMPED[:]  # press order: landing order of the last eleven
for f in range(NF):
    t = TIMES[f]
    if t < press_t[0] - 0.36:
        tr_st.set(f, loc=SR, quat=STAMP_REST_Q)
        continue
    if t >= STAMP_DONE:
        u = prog(t, STAMP_DONE, STAMP_DONE + 0.42)
        p_last, q_last = stamp_pose_over(order[-1], 2.6)
        p = bezier(p_last, p_last + Vector((0, 0, 1.5)), SR + Vector((0, 0, 3.0)), SR, e_io(u))
        tr_st.set(f, loc=p, quat=q_last.slerp(STAMP_REST_Q, e_io(u)))
        continue
    # Which press are we approaching?
    k = 0
    while k + 1 < INV and t >= press_t[k + 1] - (press_t[k + 1] - press_t[k]) * 0.62:
        k += 1
    tp = press_t[k]
    span = 0.36 if k == 0 else (press_t[k] - press_t[k - 1])
    a_start = tp - span * 0.62
    p_top, q_t = stamp_pose_over(order[k], 2.6)
    p_hit, _ = stamp_pose_over(order[k], 0.0)
    if k == 0:
        from_p, from_q = SR, STAMP_REST_Q
    else:
        from_p, from_q = stamp_pose_over(order[k - 1], 2.6)
    if t < tp - span * 0.18:
        u = prog(t, a_start, tp - span * 0.18)
        p = bezier(from_p, from_p + Vector((0, 0, 2.2)), p_top + Vector((0, 0, 1.0)), p_top, e_io(u))
        q = from_q.slerp(q_t, e_io(u))
    elif t < tp:
        u = prog(t, tp - span * 0.18, tp)
        p = p_top.lerp(p_hit, e_in(u))
        q = q_t
    else:
        nxt_start = press_t[k + 1] - (press_t[k + 1] - tp) * 0.62 if k + 1 < INV else STAMP_DONE
        u = prog(t, tp + 0.035, nxt_start)
        p = p_hit.lerp(p_top, e_out(u)) if t > tp + 0.035 else p_hit
        q = q_t
    tr_st.set(f, loc=p, quat=q)

# The ink appears at each press.
for k, i in enumerate(order):
    m = bpy.data.materials[tickets[i]["stamp_mat"]]
    sock = m.node_tree.nodes["StampMix"].inputs["Factor"]
    key_prop(m.node_tree, f'nodes["StampMix"].inputs[0].default_value', [(0.0, 0.0), (press_t[k], 0.0),
                                                                           (press_t[k] + 1 / FPS, 1.0)], interp=0)

drop(inv_card, INV_T0, L["invites_card"], yaw_end=math.radians(1.5), seed=5)
inv_entries = [(0.0, "0")] + [(press_t[k], str(k + 1)) for k in range(INV)]
schedule_text(inv_num, inv_entries)

# ---- trays ----
OUT_LEN = TRAY_IN_LEN + 2 * TRAY_WALL
tray_x = [(-1.5 + k) * TRAY_PITCH for k in range(4)]
tray_y0 = L["trays_y0"]


def tray_object(name, x, y0):
    w, d = TRAY_OUT_W, OUT_LEN
    cu = bpy.data.curves.new(name + "_c", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    for ww, dd, rr in ((w - 0.08, d - 0.08, 0.38), (w - 2 * TRAY_WALL + 0.08, d - 2 * TRAY_WALL + 0.08, 0.2)):
        pts = rounded_rect(ww, dd, rr, 6)
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (px, py) in enumerate(pts):
            sp.points[i].co = (px, py, 0, 1)
        sp.use_cyclic_u = True
    cu.extrude = TRAY_H / 2 - 0.04
    cu.bevel_depth = 0.04
    cu.bevel_resolution = 2
    ob = link(bpy.data.objects.new(name, cu))
    ob.location = (x, y0 + d / 2, TRAY_H / 2)
    walls = mesh_from(ob)
    walls.data.materials.append(M["steel"])
    for p in walls.data.polygons:
        p.use_smooth = True
    floor = plate(name + "_floor", w - 0.3, d - 0.3, 0.14, [M["flock"], M["flock"]], r=0.3,
                  loc=(x, y0 + d / 2, 0.07))
    sc = floor.data.uv_layers.active.data
    for lp in sc:
        lp.uv = (lp.uv[0] * (w / 4), lp.uv[1] * (d / 4))
    return walls, floor


trays = [tray_object(f"Tray_{o[0]}", tray_x[k], tray_y0) for k, o in enumerate(F.OUTCOMES)]
FLOOR_Z = 0.14

# Tray labels.
label_cards = []
for k, (oid, count, label) in enumerate(F.OUTCOMES):
    w, h = 5.9, 4.8
    card = plate(f"TrayLabel_{oid}", w, h, 0.05, [M["card"], M["card_edge"]], r=0.2, loc=(0, 0, 0.025),
                 bevel=0.01)
    num = text(f"TrayLabel_{oid}_n", "0", "Archivo-BlackCond", 2.4, loc=(-w / 2 + 0.34, h / 2 - 0.34 - 1.73, 0.026),
               mat=M["print_ink"], parent=card)
    lab = text(f"TrayLabel_{oid}_l", label, "Archivo-SemiBold", 0.74, loc=(-w / 2 + 0.36, h / 2 - 0.34 - 1.73 - 0.3, 0.026),
               valign="TOP", mat=M["print_grey"], parent=card, wrap=w - 0.6, spacing=0.96)
    label_cards.append((card, num))

note = plate("Note", 15.6 if WIDE else 15.2, 1.45, 0.03, [M["card"], M["card_edge"]], r=0.1, loc=(0, 0, 0.015))
note_t = text("Note_t", F.NOTE, "Archivo-SemiBold", 0.64 if WIDE else 0.58, loc=(0, -0.22, 0.016), align="CENTER",
              mat=M["print_ink"], parent=note)
bpy.context.view_layer.update()
note_w = note_t.dimensions.x + 0.9
note.scale = (1, 1, 1)
note.data.transform(Matrix.Diagonal((note_w / (15.6 if WIDE else 15.2), 1, 1, 1)))

# ---- the sort ----
outcome_of = []
for k, (_, count, _) in enumerate(F.OUTCOMES):
    if F.OUTCOMES[k][0] == "yes":
        continue
    outcome_of += [k] * count
YES_TRAY = [k for k, o in enumerate(F.OUTCOMES) if o[0] == "yes"][0]
r3 = random.Random(20261104)
r3.shuffle(outcome_of)
# Top of the heap leaves first; the yes goes last.
sort_order = [i for i in reversed(range(N)) if i != YES]
SORT0, SORT1 = 10.35, 12.25
FLY = 0.55
slot_next = [0, 0, 0, 0]
sort_plan = {}
for j, i in enumerate(sort_order):
    k = outcome_of[j]
    sort_plan[i] = (k, slot_next[k], SORT0 + (SORT1 - SORT0) * e_sine(j / (len(sort_order) - 1)))
    slot_next[k] += 1
sort_plan[YES] = (YES_TRAY, 0, SORT1 + 0.25)
slot_next[YES_TRAY] += 1
assert [slot_next[k] for k in range(4)] == [o[1] for o in F.OUTCOMES], slot_next


def slot_pose(k, n):
    x = tray_x[k]
    y_back = tray_y0 + TRAY_WALL + TRAY_IN_LEN - 0.3 - TICKET_H * math.sin(LEAN)
    yb = y_back - n * SLOT_PITCH
    q = quat_from_euler(math.pi / 2 - LEAN, 0, 0)
    up = q @ Vector((0, TICKET_H / 2, 0))
    p = Vector((x, yb, FLOOR_Z + 0.02)) + up
    return p, q


for i, ob in enumerate(tickets):
    tr = TRACKS[ob.name]
    k, n, ts = sort_plan[i]
    p0, q0 = heap_pose[i]
    p1, q1 = slot_pose(k, n)
    r4 = random.Random(500 + i)
    spin = quat_from_euler(0, 0, r4.uniform(-0.6, 0.6))
    for f in range(NF):
        t = TIMES[f]
        if t < ts:
            continue
        u = prog(t, ts, ts + FLY)
        c1 = p0 + Vector((0, 0, 6.5))
        c2 = p1 + Vector((0, -0.6, 7.5))
        p = bezier(p0, c1, c2, p1, e_io(u))
        q = q0.slerp(q1, e_io(u))
        if u < 1:
            q = q @ Quaternion((0, 0, 1), math.sin(math.pi * u) * spin.angle)
        tr.set(f, loc=p, quat=q, scale=1.0)

# Tray counters, and labels dealt in as the sort starts.
for k, (card, num) in enumerate(label_cards):
    lands = sorted(ts + FLY for i, (kk, n, ts) in sort_plan.items() if kk == k)
    entries = [(0.0, "0")]
    for i in range(NF):
        t = TIMES[i]
        entries.append((t, str(sum(1 for x in lands if x <= t))))
    schedule_text(num, entries)
    drop(card, SORT0 - 0.35 + 0.08 * k, (tray_x[k], L["labels_y"]), yaw_end=math.radians([-1, 1.2, -0.6, 0.8][k]),
         seed=40 + k, height=7)
deal(note, SORT1 - 0.15, (0, L["note_y"]), frm=(0, -14), spin=0.0, dur=0.55, z=0.015)

# =====================================================================================================================
# Scene 4: the one yes walks the strap
# =====================================================================================================================

strap = plate("Strap", STRAP_LEN, STRAP_W, 0.08, [M["strap"], M["strap_edge"]], r=0.12,
              loc=(STRAP_X0 + STRAP_LEN / 2, STRAP_Y, 0.04), bevel=0.015)


def day_x(d):
    return STRAP_X0 + STRAP_LEAD + d * STRAP_CM_PER_DAY


STRAP_TOP = 0.08
step_cards = []
step_geom = []
# Where each card sits: above (+1) or below (-1) the strap, and its centre x.
placement = [(+1, day_x(0) + 1.5), (-1, day_x(3) + 3.6), (+1, day_x(22) - 2.4), (-1, day_x(22) - 4.0),
             (-1, day_x(24) + 3.4)]
step_t = [14.7, 15.3, 17.2, 17.47, 17.95]
YES_DAYS = [(14.6, 0), (14.95, 0), (15.25, 3), (16.35, 3), (17.15, 22), (17.6, 22), (17.87, 24)]
for k, s in enumerate(F.STEPS):
    side, cx = placement[k]
    n_chars = len(s["label"])
    w = 9.8 if n_chars > 30 else (8.2 if n_chars > 12 else 5.2)
    lab_size = 0.56
    pad = 0.42
    lw = text_width("Archivo-SemiBold", s["label"], lab_size)
    lines = 1 if lw <= w - 2 * pad else (2 if lw <= 2 * (w - 2 * pad) * 0.9 else 3)
    date_size = 1.05
    h = pad + date_size * 0.72 + 0.34 + lines * lab_size * 1.22 + pad - 0.1
    cy = STRAP_Y + side * (STRAP_W / 2 + 1.5 + h / 2)
    card = plate(f"Step{k}", w, h, 0.05, [M["card"], M["card_edge"]], r=0.18, loc=(0, 0, 0.025), bevel=0.01)
    text(f"Step{k}_d", s["date"], "Archivo-BlackCond", date_size, loc=(-w / 2 + pad - 0.03, h / 2 - pad, 0.026),
         valign="TOP", mat=M["print_ink"], parent=card)
    text(f"Step{k}_l", s["label"], "Archivo-SemiBold", lab_size,
         loc=(-w / 2 + pad, h / 2 - pad - date_size * 0.72 - 0.34, 0.026), valign="TOP", mat=M["print_ink"],
         parent=card, wrap=w - 2 * pad + 0.05, spacing=1.0)
    # Leader from the strap's edge to the card.
    lx = day_x(s["day"])
    y_edge = STRAP_Y + side * STRAP_W / 2
    y_card = cy - side * h / 2
    ln = abs(y_card - y_edge)
    leader = plate(f"Leader{k}", 0.05, ln, 0.006, [M["print_ink"], M["print_ink"]], loc=(0, 0, 0.003))
    leader.data.transform(Matrix.Translation((0, side * ln / 2, 0)))
    tr = track(leader)
    for f in range(NF):
        t = TIMES[f]
        u = e_out(prog(t, step_t[k] - 0.08, step_t[k] + 0.18))
        tr.set(f, loc=(lx, y_edge, 0.003), scale=(1, max(u, 0.0001), 1) if u > 0 else (0, 0, 0))
    drop(card, step_t[k], (cx, cy), yaw_end=math.radians([-1.2, 1.0, 0.8, -0.9, 1.4][k]), seed=70 + k, height=5,
         z=0.025, dur=0.32, tilt=0.25)
    step_cards.append(card)
    step_geom.append((cx, cy, w, h))

# The span from application to offer, as a bracket that grows with the ticket, and its count.
offer_day = F.STEPS[3]["day"] if F.STEPS[3]["label"].lower().startswith("offer") else F.DAYS_TO_OFFER
bracket_y = STRAP_Y + STRAP_W / 2 + 0.55
bx0, bx1 = day_x(0), day_x(F.DAYS_TO_OFFER)
bracket = plate("Bracket", bx1 - bx0, 0.12, 0.006, [M["print_ink"], M["print_ink"]], loc=(0, 0, 0.003))
bracket.data.transform(Matrix.Translation(((bx1 - bx0) / 2, 0, 0)))
for k, bx in enumerate((bx0, bx1)):
    tick = plate(f"BracketTick{k}", 0.11, 0.55, 0.006, [M["print_ink"], M["print_ink"]], loc=(bx, bracket_y - 0.2, 0.003))
    tr = track(tick)
    for f in range(NF):
        t = TIMES[f]
        on = t >= (YES_DAYS[1][0] if k == 0 else YES_DAYS[4][0])
        tr.set(f, scale=1.0 if on else 0.0)
days_w, days_h = 10.8, 3.6
days_card = plate("Days", days_w, days_h, 0.06, [M["card"], M["card_edge"]], r=0.22, loc=(0, 0, 0.03), bevel=0.012)
days_n = text("Days_n", str(F.DAYS_TO_OFFER), "Archivo-BlackCond", 2.7,
              loc=(-days_w / 2 + 0.42, -days_h / 2 + 0.5, 0.031), mat=M["print_ink"], parent=days_card)
_dn_w = text_width("Archivo-BlackCond", str(F.DAYS_TO_OFFER), 2.7)
days_l = text("Days_l", F.DAYS_LABEL, "Archivo-SemiBold", 0.74,
              loc=(-days_w / 2 + 0.42 + _dn_w + 0.5, -days_h / 2 + 0.5 + 2.7 * 0.72 - 0.35, 0.031), valign="TOP",
              mat=M["print_grey"], parent=days_card, wrap=4.9, spacing=0.98)
DAYS_T = 17.7
# Above the panel card, at the end of the bracket it counts.
_pcx, _pcy, _pw, _ph = step_geom[2]
drop(days_card, DAYS_T, (_pcx + 0.2, _pcy + _ph / 2 + 0.5 + days_h / 2), yaw_end=math.radians(-0.8), seed=88, height=9)
schedule_text(days_n, counter_entries(DAYS_T + 0.1, DAYS_T + 0.6, F.DAYS_TO_OFFER))

# ---- the yes ticket: out of its tray, onto the strap, along the days ----
yes_tr = TRACKS[tickets[YES].name]
YES_RISE = 13.55
p_tray, q_tray = slot_pose(YES_TRAY, 0)
UPRIGHT = quat_from_euler(math.pi / 2, 0, 0)


def on_strap(day):
    return Vector((day_x(day), STRAP_Y + 0.15, STRAP_TOP + 0.04 + TICKET_H / 2))


p_lift = p_tray + Vector((0, -0.6, 5.2))
p_start = on_strap(0)
YES_UP = YES_RISE + 0.42
for f in range(NF):
    t = TIMES[f]
    if t < YES_RISE:
        continue
    if t < YES_UP:
        u = e_out(prog(t, YES_RISE, YES_UP))
        yes_tr.set(f, loc=p_tray.lerp(p_lift, u), quat=q_tray.slerp(UPRIGHT, u), scale=1.0)
        continue
    if t < YES_DAYS[0][0]:
        u = e_io(prog(t, YES_UP, YES_DAYS[0][0]))
        p = bezier(p_lift, p_lift + Vector((0, 6, 1.5)), p_start + Vector((0, -6, 3.0)), p_start, u)
        yes_tr.set(f, loc=p, quat=UPRIGHT, scale=1.0)
        continue
    # Along the strap: hold on a step day, slide to the next.
    day = YES_DAYS[-1][1]
    for (ta, da), (tb, db) in zip(YES_DAYS[:-1], YES_DAYS[1:]):
        if ta <= t < tb:
            day = lerp(da, db, e_io(prog(t, ta, tb)))
            break
    lean = 0.0
    for (ta, da), (tb, db) in zip(YES_DAYS[:-1], YES_DAYS[1:]):
        if da != db and ta <= t < tb:
            lean = -math.sin(math.pi * prog(t, ta, tb)) * 0.16 * (1 if db > da else -1)
    p = on_strap(day)
    q = Quaternion((0, 1, 0), lean) @ UPRIGHT
    yes_tr.set(f, loc=p, quat=q, scale=1.0)

# The bracket follows the ticket from day 0 to the offer.
tr_b = track(bracket)
for f in range(NF):
    t = TIMES[f]
    if t < YES_DAYS[1][0]:
        tr_b.set(f, loc=(bx0, bracket_y, 0.003), scale=0.0)
        continue
    cur = yes_tr.loc[f][0]
    u = clamp01((cur - bx0) / (bx1 - bx0))
    tr_b.set(f, loc=(bx0, bracket_y, 0.003), scale=(max(u, 0.002), 1, 1))

# =====================================================================================================================
# Scene 5: Athens to Boston on a stepped card map
# =====================================================================================================================

META = json.load(open(os.path.join(MAPDIR, "meta.json"), encoding="utf-8"))
GRID = np.load(os.path.join(MAPDIR, "levels.npy")).astype(np.float64)
MW, MH = META["modelW"], META["modelH"]
DOWN = 2
k5 = np.array([1, 4, 6, 4, 1], dtype=np.float64)
k5 /= k5.sum()
G = GRID
for axis in (0, 1):
    G = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 2, mode="edge"), k5, mode="valid"), axis, G)
G = G[::DOWN, ::DOWN]
ROWS, COLS = G.shape
CW = MW / (COLS - 1)
CH = MH / (ROWS - 1)


def contours(level):
    g = np.pad(G, 1, mode="constant", constant_values=-1e9)
    R, Cc = g.shape
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
    bits = (a >= level) * 8 + (b >= level) * 4 + (c >= level) * 2 + (d >= level) * 1
    centre = (a + b + c + d) / 4 >= level

    def T_(i, j): return i * Cc + j
    def B_(i, j): return (i + 1) * Cc + j
    def L_(i, j): return R * Cc + i * Cc + j
    def R_(i, j): return R * Cc + i * Cc + j + 1
    table = {1: [("L", "B")], 2: [("B", "R")], 3: [("L", "R")], 4: [("T", "R")], 6: [("T", "B")], 7: [("T", "L")],
             8: [("T", "L")], 9: [("T", "B")], 11: [("T", "R")], 12: [("L", "R")], 13: [("B", "R")], 14: [("L", "B")]}
    fn = {"T": T_, "B": B_, "L": L_, "R": R_}
    segs = []
    for case, pairs in table.items():
        ii, jj = np.nonzero(bits == case)
        for p, q in pairs:
            segs.append(np.stack([fn[p](ii, jj), fn[q](ii, jj)], axis=1))
    for case in (5, 10):
        ii, jj = np.nonzero(bits == case)
        hi = centre[ii, jj]
        for mask, pairs in ((hi, [("T", "L"), ("B", "R")] if case == 5 else [("T", "R"), ("L", "B")]),
                            (~hi, [("T", "R"), ("L", "B")] if case == 5 else [("T", "L"), ("B", "R")])):
            for p, q in pairs:
                segs.append(np.stack([fn[p](ii[mask], jj[mask]), fn[q](ii[mask], jj[mask])], axis=1))
    segs = np.concatenate([s for s in segs if len(s)]) if segs else np.zeros((0, 2), dtype=np.int64)

    def point(eid):
        if eid < R * Cc:
            i, j = divmod(int(eid), Cc)
            v0, v1 = g[i, j], g[i, j + 1]
            tt = (level - v0) / (v1 - v0)
            return (j + tt - 1, i - 1)
        i, j = divmod(int(eid) - R * Cc, Cc)
        v0, v1 = g[i, j], g[i + 1, j]
        tt = (level - v0) / (v1 - v0)
        return (j - 1, i + tt - 1)

    adj = {}
    for kk, (e0, e1) in enumerate(segs.tolist()):
        adj.setdefault(e0, []).append(kk)
        adj.setdefault(e1, []).append(kk)
    used = np.zeros(len(segs), dtype=bool)
    loops = []
    for s0 in range(len(segs)):
        if used[s0]:
            continue
        used[s0] = True
        start, cur = segs[s0][0], segs[s0][1]
        chain = [start, cur]
        while cur != start:
            nxt = [kk for kk in adj.get(int(cur), []) if not used[kk]]
            if not nxt:
                break
            kk = nxt[0]
            used[kk] = True
            e0, e1 = segs[kk]
            cur = e1 if e0 == cur else e0
            chain.append(cur)
        if len(chain) > 3:
            loops.append([point(e) for e in chain[:-1]])
    return loops


def grid_to_model(col, row):
    return (col * CW - MW / 2, (ROWS - 1 - row) * CH - MH / 2)


def resample(loop, spacing):
    pts = np.array([grid_to_model(c, r) for c, r in loop])
    closed = np.vstack([pts, pts[:1]])
    seg = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    total = seg.sum()
    n = max(8, int(total / spacing))
    cum = np.concatenate([[0], np.cumsum(seg)])
    tt = np.linspace(0, total, n, endpoint=False)
    out = np.stack([np.interp(tt, cum, closed[:, 0]), np.interp(tt, cum, closed[:, 1])], axis=1)
    out = (np.roll(out, 1, 0) + 2 * out + np.roll(out, -1, 0)) / 4
    return out


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


BOARD_T = 0.5
SEA_T = 0.16
LAND_T = 0.3
tints = META["tints"]
map_root = empty("MapRoot", loc=(MAP_C[0], MAP_C[1], 0))
map_print = image_mat("MapPrint", os.path.join(MAPDIR, "print.png"), rough=0.8)
sea_edge = bsdf("SeaEdge", srgb("#b3bcc5"), rough=0.85)
land_edge = bsdf("LandEdge", srgb("#e9e7e1"), rough=0.85)
ply_edge = bsdf("PlyEdge", srgb("#d6c19c"), rough=0.8)
layer_top = {}
z = BOARD_T
for lev in range(1, 8):
    thick = LAND_T if lev == 7 else SEA_T
    loops = [resample(lp, 0.09) for lp in contours(lev - 0.5)]
    loops = [p for p in loops if area(p) >= 0.03]
    if not loops:
        continue
    cu = bpy.data.curves.new(f"MapLayerCurve{lev}", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = thick / 2
    for p in loops:
        sp = cu.splines.new("POLY")
        sp.points.add(len(p) - 1)
        for i, (x, y) in enumerate(p):
            sp.points[i].co = (float(x), float(y), 0.0, 1.0)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(f"MapLayer{lev}", cu))
    ob.location = (0, 0, z + thick / 2)
    lay = mesh_from(ob)
    lay.parent = map_root
    lay.matrix_parent_inverse = Matrix.Identity(4)
    lay.location = (0, 0, z + thick / 2)
    me = lay.data
    me.materials.append(map_print)
    me.materials.append(land_edge if lev == 7 else sea_edge)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context="FACES")
    uv = bm.loops.layers.uv.verify()
    for fc in bm.faces:
        top_face = fc.normal.z > 0.5
        fc.material_index = 0 if top_face else 1
        for lp in fc.loops:
            co = lp.vert.co
            lp[uv].uv = ((co.x + MW / 2) / MW, (co.y + MH / 2) / MH) if top_face else (0.0, 0.0)
    bm.to_mesh(me)
    bm.free()
    z += thick
    layer_top[lev] = z
    print(f"map layer {lev}: {len(loops)} loops")
board = plate("MapBoard", MW, MH, BOARD_T, [map_print, ply_edge], loc=(0, 0, BOARD_T / 2), parent=map_root)
LAND_TOP = z


def map_world(xy, zz=0.0):
    return Vector((MAP_C[0] + xy[0], MAP_C[1] + xy[1], zz))


ATHENS = map_world(META["origin"]["xy"], LAND_TOP)
BOSTON = map_world(META["office"]["xy"], LAND_TOP)

# Pins with paper flags.


def map_pin(name, head_mat, flag_text, flag_w, side=1):
    root = empty(name)
    needle = obj(name + "_needle", lathe(name + "_needle_m", [(0.0, 0.0), (0.012, 0.0), (0.045, 0.25), (0.045, 2.3),
                                                                (0.0, 2.32)], 16), [M["chrome"]], parent=root)
    head = obj(name + "_head", lathe(name + "_head_m", [(0.0, 2.0), (0.16, 2.02), (0.3, 2.2), (0.34, 2.45),
                                                          (0.3, 2.7), (0.16, 2.86), (0.0, 2.9)], 24),
               [head_mat], parent=root)
    flag = empty(name + "_flagrig", loc=(0, 0, 1.55), parent=root)
    fh = 1.45
    card = plate(name + "_flag", flag_w, fh, 0.02, [M["card"], M["card_edge"]], r=0.08,
                 loc=(side * (flag_w / 2 + 0.06), 0, 0), parent=flag)
    card.rotation_euler = (math.pi / 2, 0, 0)
    text(name + "_flag_t", flag_text, "Archivo-Bold", FLAG_SIZE, loc=(-flag_w / 2 + 0.3, -0.26, 0.011),
         mat=M["print_ink"], parent=card)
    return root, flag


FLAG_SIZE = 0.74
athens_pin, athens_flag = map_pin("AthensPin", M["knob"], F.ORIGIN_CITY,
                                  text_width("Archivo-Bold", F.ORIGIN_CITY, FLAG_SIZE) + 0.7)
office_pin, office_flag = map_pin("OfficePin", M["yellow"], F.OFFICE_LABEL,
                                  text_width("Archivo-Bold", F.OFFICE_LABEL, FLAG_SIZE) + 0.7, side=-1)

# Captions beside the map: the site's two-part sentence.
cap_from = plate("CaptionFrom", 1, 1.7, 0.03, [M["card"], M["card_edge"]], r=0.12, loc=(0, 0, 0.015))
cf_t = text("CaptionFrom_t", F.CAPTION_FROM, "Archivo-SemiBold", 0.8, loc=(0, -0.29, 0.016), align="CENTER",
            mat=M["print_ink"], parent=cap_from)
cap_to = plate("CaptionTo", 1, 1.7, 0.03, [M["card"], M["card_edge"]], r=0.12, loc=(0, 0, 0.015))
ct_t = text("CaptionTo_t", F.CAPTION_TO, "Archivo-SemiBold", 0.8, loc=(0, -0.29, 0.016), align="CENTER",
            mat=M["print_ink"], parent=cap_to)
bpy.context.view_layer.update()
for cap, tt in ((cap_from, cf_t), (cap_to, ct_t)):
    cap.data.transform(Matrix.Diagonal((tt.dimensions.x + 1.0, 1, 1, 1)))

# The route: the great circle, lifted into an arc, drawn as a yellow line behind a flying pin.
route2d = META["route"]
ARC_H = 9.0
pts3 = []
for i, (x, y) in enumerate(route2d):
    s = i / (len(route2d) - 1)
    pts3.append(map_world((x, y), LAND_TOP + 0.02 + ARC_H * math.sin(math.pi * s) ** 0.9))
cum = [0.0]
for a, b in zip(pts3[:-1], pts3[1:]):
    cum.append(cum[-1] + (b - a).length)
ROUTE_LEN = cum[-1]
rc = bpy.data.curves.new("RouteCurve", "CURVE")
rc.dimensions = "3D"
rc.bevel_depth = 0.085
rc.bevel_resolution = 3
rc.bevel_factor_mapping_end = "SPLINE"
rc.use_fill_caps = True
sp = rc.splines.new("POLY")
sp.points.add(len(pts3) - 1)
for i, p in enumerate(pts3):
    sp.points[i].co = (p.x, p.y, p.z, 1)
route = link(bpy.data.objects.new("Route", rc))
rc.materials.append(M["yellow"])

FLY0, FLY1 = 19.85, 21.65
ATH_PIN_T = 19.0
OFF_PIN_T = FLY1


def route_at(frac):
    """Point and tangent at a fraction of the route's length."""
    target = frac * ROUTE_LEN
    for i in range(1, len(cum)):
        if cum[i] >= target:
            u = (target - cum[i - 1]) / max(1e-9, cum[i] - cum[i - 1])
            p = pts3[i - 1].lerp(pts3[i], u)
            tng = (pts3[i] - pts3[i - 1]).normalized()
            return p, tng
    return pts3[-1], (pts3[-1] - pts3[-2]).normalized()


route_entries = [(0.0, 0.0)]
for f in range(NF):
    t = TIMES[f]
    if FLY0 <= t <= FLY1 + 0.04:
        route_entries.append((t, e_io(prog(t, FLY0, FLY1))))
route_entries.append((FLY1 + 0.1, 1.0))
key_prop(rc, "bevel_factor_end", route_entries)

# Athens: the pin drops in and its flag swings up.
tr_a = track(athens_pin)
tr_af = track(athens_flag)
for f in range(NF):
    t = TIMES[f]
    u = prog(t, ATH_PIN_T, ATH_PIN_T + 0.3)
    zz = ATHENS.z - 0.6 * e_out(prog(t, ATH_PIN_T + 0.3, ATH_PIN_T + 0.36)) + 10 * (1 - e_in(u))
    tr_a.set(f, loc=(ATHENS.x, ATHENS.y, zz), scale=0.0 if t < ATH_PIN_T else 1.0)
    v = prog(t, ATH_PIN_T + 0.28, ATH_PIN_T + 0.62)
    tr_af.set(f, quat=Quaternion((0, 0, 1), math.radians(-12)),
              scale=(back_out(v, 2.0), 1, 1) if v > 0 else (0, 0, 0))

# The office pin flies the route head first and pins the office.
tr_o = track(office_pin)
tr_of = track(office_flag)
DOWN_Q = Quaternion()
for f in range(NF):
    t = TIMES[f]
    if t < FLY0:
        p, tng = route_at(0.0)
        tr_o.set(f, loc=p, scale=0.0)
        continue
    u = e_io(prog(t, FLY0, FLY1))
    p, tng = route_at(u)
    # Needle along the direction of flight, turning upright as it lands.
    fwd = tng
    q_fly = (-fwd).to_track_quat("Z", "Y")
    settle = prog(t, FLY1 - 0.35, FLY1)
    q = q_fly.slerp(DOWN_Q, e_io(settle))
    if t >= FLY1:
        # Driven in: a short wobble.
        w = prog(t, FLY1, FLY1 + 0.45)
        q = Quaternion((1, 0, 0), 0.12 * math.sin(w * 3 * math.pi) * (1 - w))
        p = BOSTON - Vector((0, 0, 0.6 * e_out(prog(t, FLY1, FLY1 + 0.07))))
    # The needle tip leads: offset so the tip, not the head, rides the line's end.
    tr_o.set(f, loc=p, quat=q, scale=1.0)
    v = prog(t, FLY1 + 0.12, FLY1 + 0.48)
    tr_of.set(f, quat=Quaternion((0, 0, 1), math.radians(-8)),
              scale=(back_out(v, 2.0), 1, 1) if v > 0 else (0, 0, 0))

cap_y = MAP_C[1] - MH / 2 - 1.6
deal(cap_from, ATH_PIN_T + 0.15, (ATHENS.x - (8.5 if WIDE else 3.3), cap_y), frm=(0, -12), spin=0.0, dur=0.5, z=0.015)
deal(cap_to, FLY1 + 0.2, (BOSTON.x + 9.0, cap_y), frm=(0, -12), spin=0.0, dur=0.5, z=0.015)

# =====================================================================================================================
# Scene 6: the badge
# =====================================================================================================================

badge = plate("Badge", 5.4, 8.6, 0.08, [M["badge"], M["card_edge"]], r=0.35, loc=(0, 0, 0.04), bevel=0.015)
clip = empty("BadgeClipRig", loc=(0, 4.3 + 0.35, 0.0), parent=badge)
clip_body = plate("BadgeClip", 1.7, 0.9, 0.28, [M["chrome"], M["chrome"]], r=0.12, loc=(0, 0.1, 0.12), parent=clip,
                  bevel=0.04)
ring_profile = [(0.42 + 0.07 * math.cos(a), 0.07 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 17)]
ring = obj("BadgeRing", lathe("RingMesh", ring_profile, 40), [M["chrome"]], loc=(0, 0.95, 0.09), parent=clip)

# The lanyard: a flat strap lying on the desk from the clip, curving away.
BADGE_YAW = math.radians(-7)
BADGE_REST = Vector((BADGE_AT[0], BADGE_AT[1], 0.04))
clip_end = BADGE_REST + yaw_q(BADGE_YAW) @ Vector((0, 4.3 + 0.35 + 1.25, 0))
path = [bezier(clip_end, clip_end + Vector((0.6, 6.0, 0)), clip_end + Vector((-7.0, 13.0, 0)),
               clip_end + Vector((-24.0, 24.0, 0)), i / 89) for i in range(90)]


def strip_mesh(name, pts, width, thick):
    bm = bmesh.new()
    uv_len = 0.0
    rows = []
    for i, p in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        tng = (b - a).normalized()
        nrm = Vector((-tng.y, tng.x, 0)).normalized()
        if i > 0:
            uv_len += (p - pts[i - 1]).length
        rows.append((bm.verts.new(p + nrm * width / 2 + Vector((0, 0, thick))),
                     bm.verts.new(p - nrm * width / 2 + Vector((0, 0, thick))), uv_len))
    uv = bm.loops.layers.uv.new("UVMap")
    for (a1, b1, u1), (a2, b2, u2) in zip(rows[:-1], rows[1:]):
        f = bm.faces.new([b1, b2, a2, a1])
        for lp, (uu, vv) in zip(f.loops, ((u1, 0), (u2, 0), (u2, 1), (u1, 1))):
            lp[uv].uv = (uu / 20.0, vv)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


# A ribbon curve: flat (tilted a quarter turn), 1.6 cm wide, laid down from the clip outwards as the badge lands.
lc = bpy.data.curves.new("LanyardCurve", "CURVE")
lc.dimensions = "3D"
lc.twist_mode = "Z_UP"
lc.extrude = 0.8
lc.bevel_depth = 0.025
lc.bevel_resolution = 1
LN = 48
lsp = lc.splines.new("POLY")
lsp.points.add(LN - 1)
for i in range(LN):
    lsp.points[i].tilt = math.pi / 2
lanyard = link(bpy.data.objects.new("Lanyard", lc))
lc.materials.append(M["yellow_card"])
LANYARD_REST = [bezier(clip_end, clip_end + Vector((0.6, 6.0, 0)), clip_end + Vector((-7.0, 13.0, 0)),
                       clip_end + Vector((-24.0, 24.0, 0)), i / (LN - 1)) + Vector((0, 0, 0.06)) for i in range(LN)]
BADGE_T0 = 23.67
tr_bd = track(badge)
q_end = yaw_q(BADGE_YAW)
q_start = q_end @ quat_from_euler(0.28, -0.18, 0.3)
for f in range(NF):
    t = TIMES[f]
    drop_from = BADGE_REST + Vector((0.2, 0.5, 5.5))
    if t < BADGE_T0:
        tr_bd.set(f, loc=drop_from, quat=q_start, scale=0.0)
        continue
    u = prog(t, BADGE_T0, BADGE_T0 + 0.46)
    if u < 1:
        p = drop_from.lerp(BADGE_REST, e_in(u) * 0.6 + u * 0.4)
        p.z = BADGE_REST.z + (drop_from.z - BADGE_REST.z) * (1 - e_in(u))
        tr_bd.set(f, loc=p, quat=q_start.slerp(q_end, e_out(u)), scale=1.0)
    else:
        w = prog(t, BADGE_T0 + 0.46, BADGE_T0 + 0.78)
        hop = 0.35 * math.sin(math.pi * w) if w < 1 else 0.0
        rock = quat_from_euler(0.03 * math.sin(math.pi * w) * (1 - w), 0, 0)
        tr_bd.set(f, loc=BADGE_REST + Vector((0, 0, hop)), quat=q_end @ rock, scale=1.0)

# The lanyard follows the clip down and is laid out along the desk, the far end last.
CLIP_LOCAL = Vector((0, 4.3 + 0.35 + 1.25, 0))


def clip_world(fi):
    fi = max(0, min(NF - 1, fi))
    return Vector(tr_bd.loc[fi]) + Quaternion(tr_bd.quat[fi]) @ CLIP_LOCAL


f0 = int(round(BADGE_T0 * FPS))
disp0 = clip_world(f0) - LANYARD_REST[0]
lpts = np.zeros((NF, LN, 3))
for f in range(NF):
    t = TIMES[f]
    for i in range(LN):
        s_i = i / (LN - 1)
        delay = 0.42 * s_i
        fd = int(round((t - delay) * FPS))
        d = (clip_world(fd) - LANYARD_REST[0]) if t - delay >= BADGE_T0 else disp0
        hang = 14.0 * s_i * (1 - e_out(prog(t, BADGE_T0 + 0.15 * s_i, BADGE_T0 + 0.55 + 0.6 * s_i)))
        lpts[f, i] = LANYARD_REST[i] + d * (1 - 0.35 * s_i) + Vector((0, 0, hang))
for i in range(LN):
    lsp.points[i].co = (*LANYARD_REST[i], 1.0)
cb_l = new_channelbag(lc, "LanyardPoints")
for i in range(LN):
    for k in range(3):
        write_curve(cb_l, f"splines[0].points[{i}].co", k, lpts[:, i, k])
tr_l = track(lanyard)
for f in range(NF):
    tr_l.set(f, scale=1.0 if TIMES[f] >= BADGE_T0 else 0.0)

# =====================================================================================================================
# Camera: one continuous move. Each key names a box on the desk (x0, x1, y0, y1, z0, z1) to fit in the frame, from a
# pitch (degrees below horizontal) and yaw, with a margin; the solver turns it into a target and a view width.
# =====================================================================================================================

if WIDE:
    LENS, SENSOR = 65.0, 36.0
    TITLE_BOX = TITLE_BOUNDS
    SHOTS = [
        (0.0, TITLE_BOX, 47, -1.5, 0.04),
        (2.2, TITLE_BOX, 52, -0.5, 0.1),
        (3.0, (-18, 18, 12, 33, 0, 1), 55, 0.0, 0.05),
        (3.9, (-21.4, 20.6, 25.4, 45.0, 0, 2), 56, 0.0, 0.05),
        (8.1, (-21.4, 20.6, 25.4, 45.0, 0, 2), 58, 0.6, 0.02),
        (8.85, (0.5, 24.0, 27.0, 44.0, 0, 4), 58, 2.0, 0.05),
        (10.25, (0.8, 24.0, 27.2, 44.0, 0, 4), 59, 1.5, 0.03),
        (11.1, (-12.0, 15.0, 32.0, 73.0, 0, 5), 46, 0.0, 0.03),
        (12.7, (-12.0, 12.0, 45.0, 73.0, 0, 5), 44, 0.0, 0.04),
        (13.2, (-12.0, 12.0, 45.3, 73.0, 0, 5), 45, 0.3, 0.05),
        (13.55, (-12.0, 12.0, 45.3, 73.0, 0, 5), 45, 0.3, 0.05),
        (14.0, (3.5, 15.0, 60.0, 75.0, 0, 8), 52, 1.0, 0.06),
        (14.85, (-16.0, 0.0, 83.5, 96.5, 0, 5.5), 52, -1.0, 0.06),
        (16.25, (-12.0, 4.0, 83.0, 96.5, 0, 5.5), 52, 0.0, 0.06),
        (17.8, (9.0, 27.0, 83.0, 97.0, 0, 5.5), 52, 1.0, 0.06),
        (18.8, (9.0, 29.0, 83.0, 100.0, 0, 5.5), 53, 0.0, 0.04),
        (19.55, (10.0, 31.5, 108.8, 132.0, 0, 4), 47, 2.0, 0.04),
        (20.45, (0.0, 31.5, 109.0, 136.0, 0, 10), 45, 1.0, 0.03),
        (21.25, (-20.0, 20.0, 109.0, 136.0, 0, 10), 45, -1.0, 0.03),
        (22.05, (-31.5, -9.0, 108.6, 130.0, 0, 5), 48, -2.0, 0.05),
        (22.8, (-31.5, -9.0, 108.6, 130.0, 0, 5), 49, -2.5, 0.07),
        (23.55, (-40.3, -28.8, 108.2, 118.8, 0, 1.0), 53, -3.0, 0.04),
        (26.8, (-40.0, -29.4, 108.5, 118.4, 0, 1.0), 56, -3.5, 0.03),
    ]
else:
    LENS, SENSOR = 70.0, 36.0
    TITLE_BOX = TITLE_BOUNDS
    SHOTS = [
        (0.0, TITLE_BOX, 54, -1.0, 0.04),
        (2.2, TITLE_BOX, 56, 0.0, 0.1),
        (3.0, (-11.0, 11.0, 13.0, 33.0, 0, 1), 58, 0.0, 0.05),
        (3.9, (-9.9, 9.9, 23.6, 57.5, 0, 2), 60, 0.0, 0.04),
        (8.1, (-9.9, 9.9, 23.6, 57.5, 0, 2), 61, 0.0, 0.02),
        (8.85, (-9.5, 11.0, 42.0, 57.5, 0, 4), 68, 1.0, 0.06),
        (10.25, (-9.5, 11.0, 42.5, 57.5, 0, 4), 68, 0.5, 0.04),
        (11.1, (-12.0, 12.0, 42.0, 83.5, 0, 5), 52, 0.0, 0.03),
        (12.7, (-12.0, 12.0, 56.5, 83.5, 0, 5), 50, 0.0, 0.04),
        (13.2, (-12.0, 12.0, 56.8, 83.5, 0, 5), 51, 0.3, 0.05),
        (13.55, (-12.0, 12.0, 56.8, 83.5, 0, 5), 51, 0.3, 0.05),
        (14.0, (4.5, 15.0, 69.0, 85.0, 0, 8), 58, 1.0, 0.06),
        (14.85, (-16.0, -4.0, 94.0, 108.0, 0, 5.5), 58, -1.0, 0.05),
        (16.25, (-12.0, 1.0, 94.0, 108.0, 0, 5.5), 58, 0.0, 0.05),
        (17.8, (10.0, 26.0, 94.0, 108.0, 0, 5.5), 58, 1.0, 0.05),
        (18.8, (9.5, 28.5, 94.0, 111.0, 0, 5.5), 60, 0.0, 0.03),
        (19.55, (16.0, 30.5, 127.0, 147.0, 0, 4), 60, 2.0, 0.04),
        (20.45, (5.0, 31.5, 127.0, 152.0, 0, 10), 55, 1.0, 0.03),
        (21.25, (-14.0, 14.0, 127.0, 152.0, 0, 10), 55, -1.0, 0.03),
        (22.05, (-33.0, -10.5, 127.0, 146.0, 0, 5), 58, -3.0, 0.04),
        (22.8, (-33.0, -10.5, 127.0, 146.0, 0, 5), 59, -3.5, 0.06),
        (23.55, (-40.3, -32.4, 125.9, 137.6, 0, 0.6), 60, -3.0, 0.05),
        (26.8, (-40.0, -32.8, 126.1, 137.3, 0, 0.6), 62, -3.5, 0.03),
    ]

ASPECT = SCN.render.resolution_x / SCN.render.resolution_y


def basis(pitch, yaw):
    pr, yr = math.radians(pitch), math.radians(yaw)
    fwd = Vector((math.sin(yr) * math.cos(pr), math.cos(yr) * math.cos(pr), -math.sin(pr)))
    right = fwd.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(fwd).normalized()
    return fwd, right, up


def solve_frame(box, pitch, yaw, margin):
    """Target and view width that fit the box's corners inside the frame, centred, with a margin."""
    x0, x1, y0, y1, z0, z1 = box
    corners = [Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    fwd, right, up = basis(pitch, yaw)
    half_w = SENSOR / 2 / LENS
    half_h = half_w / ASPECT
    T = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    d = max(x1 - x0, y1 - y0) * LENS / SENSOR
    for _ in range(60):
        pos = T - fwd * d
        sx, sy = [], []
        for c in corners:
            v = c - pos
            zc = v.dot(fwd)
            sx.append(v.dot(right) / zc / half_w)
            sy.append(v.dot(up) / zc / half_h)
        cx, cy = (min(sx) + max(sx)) / 2, (min(sy) + max(sy)) / 2
        ext = max((max(sx) - min(sx)) / 2, (max(sy) - min(sy)) / 2)
        T = T + right * (cx * half_w * d) + up * (cy * half_h * d)
        d *= (ext / (1 - margin)) ** 0.7
    return T, 2 * d * half_w


KEYS = []
for t, box, pitch, yaw, margin in SHOTS:
    T, W = solve_frame(box, pitch, yaw, margin)
    KEYS.append((t, T.x, T.y, T.z, W, pitch, yaw))
    print(f"shot {t:5.2f}: target ({T.x:6.1f}, {T.y:6.1f}, {T.z:4.1f}) view {W:5.1f} cm")


def _monotone_tangents(keys):
    ts = np.array([k[0] for k in keys], dtype=np.float64)
    V = np.array([k[1:] for k in keys], dtype=np.float64)
    h = np.diff(ts)
    delta = np.diff(V, axis=0) / h[:, None]
    m = np.zeros_like(V)
    for i in range(1, len(ts) - 1):
        for j in range(V.shape[1]):
            d0, d1 = delta[i - 1, j], delta[i, j]
            if d0 * d1 <= 0:
                m[i, j] = 0.0
            else:
                w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
                m[i, j] = (w1 + w2) / (w1 / d0 + w2 / d1)
    return ts, V, m


_MT = None


def monotone_keys(t):
    """Fritsch-Carlson monotone cubic through the keys, per component, held flat at both ends."""
    global _MT
    if _MT is None:
        _MT = _monotone_tangents(KEYS)
    ts, V, m = _MT
    if t <= ts[0]:
        return V[0]
    if t >= ts[-1]:
        return V[-1]
    i = int(np.searchsorted(ts, t, side="right")) - 1
    hh = ts[i + 1] - ts[i]
    u = (t - ts[i]) / hh
    h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
    h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
    return h00 * V[i] + h10 * hh * m[i] + h01 * V[i + 1] + h11 * hh * m[i + 1]


def hermite_keys(keys, t):
    """Cubic Hermite through the keys (Catmull-Rom tangents for uneven spacing): smooth and continuous."""
    ts = [k[0] for k in keys]
    vals = [np.array(k[1:], dtype=np.float64) for k in keys]
    if t <= ts[0]:
        return vals[0]
    if t >= ts[-1]:
        return vals[-1]
    i = max(j for j in range(len(ts) - 1) if ts[j] <= t)
    t0, t1 = ts[i], ts[i + 1]
    p0, p1 = vals[i], vals[i + 1]

    def tangent(j):
        if j == 0 or j == len(ts) - 1:
            return np.zeros_like(vals[j])
        return (vals[j + 1] - vals[j - 1]) / (ts[j + 1] - ts[j - 1])

    m0, m1 = tangent(i) * (t1 - t0), tangent(i + 1) * (t1 - t0)
    u = (t - t0) / (t1 - t0)
    h00 = 2 * u ** 3 - 3 * u ** 2 + 1
    h10 = u ** 3 - 2 * u ** 2 + u
    h01 = -2 * u ** 3 + 3 * u ** 2
    h11 = u ** 3 - u ** 2
    return h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1


cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = LENS
cam_data.sensor_fit = "HORIZONTAL"
cam_data.sensor_width = SENSOR
cam_data.clip_start = 1.0
cam_data.clip_end = 2000.0
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 22.0
cam = link(bpy.data.objects.new("Camera", cam_data))
SCN.camera = cam
tr_c = track(cam)
focus = []
for f in range(NF):
    t = TIMES[f]
    x, y, zt, W, pitch, yaw = monotone_keys(t)
    d = W * LENS / SENSOR
    pr, yr = math.radians(pitch), math.radians(yaw)
    fwd = Vector((math.sin(yr) * math.cos(pr), math.cos(yr) * math.cos(pr), -math.sin(pr)))
    target = Vector((x, y, zt))
    pos = target - fwd * d
    tr_c.set(f, loc=pos, quat=fwd.to_track_quat("-Z", "Y"))
    focus.append((t, d))
key_prop(cam_data, "dof.focus_distance", focus)

# =====================================================================================================================
# Bake, schedule, save
# =====================================================================================================================

bake_tracks()
bake_props()
txt = bpy.data.texts.new("coop_text_schedule")
txt.write(json.dumps(TEXT_SCHEDULE))
meta = {"variant": VARIANT, "fps": FPS, "frames": NF, "duration": DURATION}
# When each piece of on-screen text appears, for the captions file (finish.py).
EVENTS = {
    "duration": DURATION, "title": TITLE_LINE_T[0], "land0": LAND0, "stats": stat_times[:len(F.STATS)],
    "invites": INV_T0, "presses": press_t, "sort": [SORT0, SORT1], "labels": SORT0 - 0.35, "note": SORT1 - 0.15,
    "yes_rise": YES_RISE, "steps": step_t, "days": DAYS_T, "athens_pin": ATH_PIN_T, "caption_from": ATH_PIN_T + 0.15,
    "fly": [FLY0, FLY1], "caption_to": FLY1 + 0.2, "badge": BADGE_T0,
}
with open(os.path.join(CACHE, f"events-{VARIANT}.json"), "w", encoding="utf-8") as fh:
    json.dump(EVENTS, fh, indent=1)
bpy.data.texts.new("coop_meta").write(json.dumps(meta))
out = os.path.join(CACHE, f"coop-{VARIANT}.blend")
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
print("SAVED", out, "frames", NF)

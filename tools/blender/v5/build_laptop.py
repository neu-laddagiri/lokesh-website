"""
His laptop: ASUS ROG Zephyrus G14 2025, GA403WW (RTX 5080 chassis), Platinum White. No logos or words anywhere.

Every size comes from handoff/v5/hardware-spec.md (ASUS's CAD line drawings in the GA403 user manual and upgrade
guide, ASUS's product renders, Notebookcheck's GA403WW teardown, Ultrabookreview's Platinum White unit). The keyboard
comes from src/components/v5/laptop/keyboard.json, shared with the site. Built in millimetres in a body frame (Zb 0 on
the flat of the bottom cover's front half), then tilted onto its feet and exported in centimetres.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_laptop.py -- [--preview] [--quick]

1 unit = 1 cm, Z up, resting on its rubber feet on Z = 0, the front edge toward -Y, the hinge at +Y.
Groups and names follow handoff/v5/MODEL-CONTRACT.md:
  BottomGroup > Part_BottomCover
  InsideGroup > Part_Battery, Part_Board, Part_Ssd, Part_Wifi, Part_Cooling, Part_FanL, Part_FanR,
                Part_Speakers (> Part_Tweeters)
  TopGroup    > Part_TopCase (> Part_KeyboardModule, KeyGlow), Part_Touchpad, Part_Keyboard (Key_<code>), Part_Hinge
  LidHinge    > Part_LidCover (Shell, SlashHousing, Slash, Plaque), Part_Panel (Screen), Part_Bezel (webcam)
"""

import json
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from desk_common import REPO, gpu_cycles, link, material, reset, srgb  # noqa: E402

ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
QUICK = "--quick" in ARGV
T0 = time.time()


def log(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


# ---------------------------------------------------------------------------------------------------------- frame
# Body frame, millimetres. X right, Y toward the hinge, Z up from the flat of the bottom cover's front half.
HW = 155.5            # half width (311.0)
Y_FRONT = -110.0
Y_BASE_REAR = 105.9   # rear face of the base (corner blocks)
Y_LID_REAR = 110.0    # the lid's rear wrap
R_PLAN = 7.6          # plan corner radius, base and lid
DECK = 11.9           # deck top
SEAM = 3.6            # top case / bottom cover seam
LID_UNDER = 12.3      # lid underside (bezel glass face) when closed
PLATEAU = -2.0        # GA403WW: the rear 2/3 of the bottom cover bulges 2 mm deeper (thicker fans)
STEP = (-35.5, -32.5) # the ramp between the front half and the plateau (ASUS 14.png side render, N1 bottom photo)
AXIS = (106.2, 7.2)   # lid hinge axis (Y, Z)
WELL = (-152.1, 152.1, -27.4, 77.1)   # recessed keyboard field incl. the speaker grilles
WELL_Z = 10.6         # its floor (the keys' field)
GRILLE_Z = 11.55      # the speaker grilles sit 0.35 mm below the deck, a bevelled step above the keys' field
CAP_TOP = 11.9        # key cap tops: level with the deck, 1.3 mm proud of their field, 0.4 mm under the shut lid
FOOT_F = 2.4          # front rubber bar height below the front flat
FOOT_R = 2.9          # rear rubber bar height below the plateau
TILT = math.atan2((PLATEAU - FOOT_R) * -1 - FOOT_F, 85.4 + 90.05)   # resting on both foot tips

KB = json.load(open(os.path.join(REPO, "src", "components", "v5", "laptop", "keyboard.json"), encoding="utf8"))
KP = KB["pitch"] * 10          # mm per key unit
KG = KB["gap"] * 10            # mm between caps
KB_W = KB["width"] * KP        # legend frame, mm
KB_D = KB["depth"] * KP
KB_X0 = -KB_W / 2
KB_Y0 = 89.2 + KG / 2          # frame's back edge: the hotkey caps' top edge plus half a gap


def z_flat(y):
    """Height of the bottom cover's outer flat at y (front half 0, plateau PLATEAU, a ramp between)."""
    a, b = STEP
    if y <= a:
        return 0.0
    if y >= b:
        return PLATEAU
    return PLATEAU * (y - a) / (b - a)


# ---------------------------------------------------------------------------------------------------------- materials
ROLE_LOOK = {
    # existing roles (the site replaces these by name)
    "Shell": ("#e6e6e3", 0.5, 0.4),
    "Keycap": ("#f4f4f1", 0.0, 0.5),
    "KeycapSide": ("#e4e4e0", 0.0, 0.55),
    "Well": ("#d6d6d1", 0.0, 0.7),
    "Trackpad": ("#efefec", 0.0, 0.22),
    "Bezel": ("#0b0b0d", 0.0, 0.1),
    "Screen": ("#101418", 0.0, 0.08),
    "Slash": ("#d8d8d8", 0.0, 0.4),
    "SlashHousing": ("#9a9a9a", 0.2, 0.15),
    "Grille": ("#d9d9d4", 0.4, 0.45),
    "Feet": ("#c9c9c6", 0.0, 0.85),
    "Port": ("#19191b", 0.0, 0.55),
    "Power": ("#e2e2df", 0.4, 0.35),
    "PowerRing": ("#b8b8b4", 0.5, 0.35),
    "Plaque": ("#d4d4d1", 0.8, 0.2),
    "Board": ("#23578f", 0.0, 0.45),
    "Silicon": ("#3b4048", 0.6, 0.15),
    "Chip": ("#151517", 0.0, 0.45),
    "Copper": ("#c47a4a", 1.0, 0.3),
    "Fan": ("#1e1f21", 0.0, 0.5),
    "Battery": ("#1f2023", 0.0, 0.6),
    "Label": ("#ecece7", 0.0, 0.7),
    "Pcb": ("#2e4a3a", 0.0, 0.5),
    # new roles (listed in the report so the site can add them)
    "KeyGlow": ("#000000", 0.0, 1.0),
    "HeatPipe": ("#1b1b1d", 0.35, 0.55),
    "Fin": ("#232325", 0.4, 0.5),
    "Foil": ("#c9a650", 1.0, 0.35),
    "Camera": ("#07080b", 0.0, 0.05),
    "Hinge": ("#202022", 0.5, 0.45),
    "Steel": ("#a9a9a5", 1.0, 0.35),
    "Flex": ("#b97a2a", 0.0, 0.45),
}
MAT = {}


def make_materials():
    for role, (hexc, met, rough) in ROLE_LOOK.items():
        MAT[role] = material(role, srgb(hexc), metallic=met, roughness=rough,
                             coat=1.0 if role in ("Bezel", "Screen", "Camera", "SlashHousing") else 0.0)


# ---------------------------------------------------------------------------------------------------------- registry
OBJ = {}          # name -> object
META = {}         # name -> dict(part=..., origin=Vector (body mm) or None)


def mesh_obj(name, bm, roles, part, origin=None, smooth=32, weighted=True):
    """Turn a bmesh (body-frame mm, faces carry material_index into roles) into a registered object."""
    me = bpy.data.meshes.new(name)
    if bm.edges and all(e.is_manifold for e in bm.edges):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for r in roles:
        me.materials.append(MAT[r])
    ob = link(bpy.data.objects.new(name, me))
    if origin is not None:
        me.transform(Matrix.Translation(-Vector(origin)))
        ob.location = origin
    OBJ[name] = ob
    META[name] = {"part": part, "smooth": smooth, "weighted": weighted}
    return ob


def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    me.validate(clean_customdata=False)
    ob.data = me
    name = old.name
    bpy.data.meshes.remove(old)
    me.name = name


def boolean(target, cutter, op="DIFFERENCE", solver="EXACT"):
    """Apply a boolean with a temporary cutter object (bmesh or object), then delete the cutter."""
    if isinstance(cutter, bmesh.types.BMesh):
        bmesh.ops.recalc_face_normals(cutter, faces=cutter.faces)
        me = bpy.data.meshes.new("cutter")
        cutter.to_mesh(me)
        cutter.free()
        cutter = link(bpy.data.objects.new("cutter", me))
    cutter.location = target.location
    m = target.modifiers.new("bool", "BOOLEAN")
    m.operation = op
    m.object = cutter
    m.solver = solver
    if hasattr(m, "material_mode"):
        m.material_mode = "INDEX"
    t = time.time()
    apply_mods(target)
    bpy.data.objects.remove(cutter, do_unlink=True)
    if time.time() - t > 3:
        log(f"  boolean {op} on {target.name}: {time.time() - t:.1f}s")


def finish(ob, angle=None, weighted=True):
    """Shade smooth, mark edges sharper than `angle` as sharp, then weighted normals (flat faces stay flat)."""
    me = ob.data
    for p in me.polygons:
        p.use_smooth = True
    if angle is not None:
        me.set_sharp_from_angle(angle=math.radians(angle))
    if weighted and len(me.polygons):
        m = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
        m.keep_sharp = True
        m.mode = "FACE_AREA"
        m.weight = 50
        apply_mods(ob)


# ---------------------------------------------------------------------------------------------------------- 2D helpers
def arc(cx, cy, r, a0, a1, n):
    """Points on a circle from angle a0 to a1 (radians), n segments, both ends included."""
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def rrect(cx, cy, w, d, r, n=4):
    """Rounded rectangle, CCW from the bottom edge's right end."""
    r = max(0.0, min(r, w / 2 - 1e-4, d / 2 - 1e-4))
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2
    if r < 1e-3:
        return [(x1, y0), (x1, y1), (x0, y1), (x0, y0)]
    pts = []
    pts += arc(x1 - r, y0 + r, r, -math.pi / 2, 0, n)
    pts += arc(x1 - r, y1 - r, r, 0, math.pi / 2, n)
    pts += arc(x0 + r, y1 - r, r, math.pi / 2, math.pi, n)
    pts += arc(x0 + r, y0 + r, r, math.pi, 1.5 * math.pi, n)
    return pts


def stadium(cx, cy, length, width, n=4, along_x=True):
    """A slot with round ends (CCW)."""
    r = width / 2
    h = max(length / 2 - r, 0)
    if along_x:
        return arc(cx + h, cy, r, -math.pi / 2, math.pi / 2, n) + arc(cx - h, cy, r, math.pi / 2, 1.5 * math.pi, n)
    return arc(cx, cy + h, r, 0, math.pi, n) + arc(cx, cy - h, r, math.pi, 2 * math.pi, n)


def poly_area(pts):
    return 0.5 * sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))


def ccw(pts):
    return pts if poly_area(pts) > 0 else list(reversed(pts))


def offset_poly(pts, d):
    """Miter offset of a CCW polygon; d > 0 grows it."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e0 = (p1 - p0).normalized()
        e1 = (p2 - p1).normalized()
        n0 = Vector((e0.y, -e0.x))
        n1 = Vector((e1.y, -e1.x))
        bis = (n0 + n1)
        if bis.length < 1e-6:
            bis = n0
        bis.normalize()
        c = max(bis.dot(n0), 0.3)
        q = p1 + bis * (d / c)
        out.append((q.x, q.y))
    return out


def cut_corners(pts, cut, passes=2):
    """Round a polygon's corners by cutting each corner `cut` mm along both edges (repeated)."""
    for _ in range(passes):
        n = len(pts)
        out = []
        for i in range(n):
            p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
            a = p1 + (p0 - p1).normalized() * min(cut, (p0 - p1).length * 0.45)
            b = p1 + (p2 - p1).normalized() * min(cut, (p2 - p1).length * 0.45)
            out += [(a.x, a.y), (b.x, b.y)]
        pts = out
        cut *= 0.5
    return pts


# ---------------------------------------------------------------------------------------------------------- 3D builders
def prism(bm, pts, z0, z1, mat=0, top=True, bottom=True, mat_side=None):
    """Extrude a CCW polygon from z0 to z1. Returns (bottom verts, top verts)."""
    pts = ccw(pts)
    vb = [bm.verts.new((x, y, z0)) for x, y in pts]
    vt = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    ms = mat if mat_side is None else mat_side
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((vb[i], vb[j], vt[j], vt[i]))
        f.material_index = ms
    if top:
        bm.faces.new(vt).material_index = mat
    if bottom:
        bm.faces.new(list(reversed(vb))).material_index = mat
    return vb, vt


def chamfered_prism(bm, pts, z0, z1, ct=0.0, cb=0.0, mat=0, mat_side=None, segs=1, top=True, bottom=True):
    """A prism with its top edge rounded/chamfered by ct and bottom edge by cb (mm, inward). segs > 1 rounds."""
    pts = ccw(pts)
    rings = []
    if cb > 0:
        for k in range(segs + 1):
            a = (math.pi / 2) * k / segs
            ins = cb * (1 - math.sin(a)) if segs > 1 else (cb if k == 0 else 0)
            dz = cb * (1 - math.cos(a)) if segs > 1 else (0 if k == 0 else cb)
            rings.append((offset_poly(pts, -ins), z0 + dz))
    else:
        rings.append((pts, z0))
    if ct > 0:
        for k in range(segs + 1):
            a = (math.pi / 2) * k / segs
            ins = ct * (1 - math.cos(a)) if segs > 1 else (0 if k == 0 else ct)
            dz = ct * (1 - math.sin(a)) if segs > 1 else (ct if k == 0 else 0)
            rings.append((offset_poly(pts, -ins), z1 - dz))
    else:
        rings.append((pts, z1))
    vr = [[bm.verts.new((x, y, z)) for x, y in ring] for ring, z in rings]
    n = len(pts)
    ms = mat if mat_side is None else mat_side
    for a, b in zip(vr, vr[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i])).material_index = ms
    if top:
        bm.faces.new(vr[-1]).material_index = mat
    if bottom:
        bm.faces.new(list(reversed(vr[0]))).material_index = mat
    return vr


def box(bm, x0, x1, y0, y1, z0, z1, mat=0, r=0.0, n=3, ct=0.0, cb=0.0, segs=1):
    pts = rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, r, n)
    if ct or cb:
        return chamfered_prism(bm, pts, z0, z1, ct=ct, cb=cb, mat=mat, segs=segs)
    return prism(bm, pts, z0, z1, mat)


def cylinder(bm, cx, cy, r, z0, z1, n=16, mat=0, ct=0.0, segs=1):
    pts = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    if ct:
        return chamfered_prism(bm, pts, z0, z1, ct=ct, mat=mat, segs=segs)
    return prism(bm, pts, z0, z1, mat)


def transform_verts(bm, verts, m):
    bmesh.ops.transform(bm, matrix=m, verts=verts)


def tube(bm, path, r, n=8, mat=0, caps=True):
    """A round tube along a 3D polyline."""
    pts = [Vector(p) for p in path]
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        a = t.cross(up).normalized()
        b = a.cross(t).normalized()
        rings.append([bm.verts.new(p + (a * math.cos(2 * math.pi * k / n) + b * math.sin(2 * math.pi * k / n)) * r) for k in range(n)])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((ra[k], rb[k], rb[j], ra[j])).material_index = mat
    if caps:
        bm.faces.new(rings[0]).material_index = mat
        bm.faces.new(list(reversed(rings[-1]))).material_index = mat


def catmull(points, step=1.5):
    """Sample a Catmull-Rom spline through 2D/3D points at about `step` mm."""
    P = [Vector(p) for p in points]
    P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        n = max(2, int((p2 - p1).length / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return out


def simplify_path(pts, min_turn=1.5, max_len=12.0):
    """Drop samples on straight runs (keeps curves dense, straights cheap)."""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a = (pts[i] - out[-1])
        b = (pts[i + 1] - pts[i])
        if a.length < 1e-6:
            continue
        ang = math.degrees(a.angle(b)) if b.length > 1e-6 else 0
        if ang > min_turn or a.length > max_len:
            out.append(pts[i])
    out.append(pts[-1])
    return out


def flat_pipe(bm, centre2d, width, thick, zc, mat=0, n_round=4):
    """A flattened heat pipe (stadium section, flat side up) swept along a smooth plan path."""
    path = simplify_path(catmull(centre2d, 1.0), 2.0, 10.0)
    sec = []
    r = thick / 2
    hw = width / 2 - r
    for k in range(n_round + 1):
        a = -math.pi / 2 + math.pi * k / n_round
        sec.append((hw + r * math.cos(a), r * math.sin(a)))
    for k in range(n_round + 1):
        a = math.pi / 2 + math.pi * k / n_round
        sec.append((-hw + r * math.cos(a), r * math.sin(a)))
    rings = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)])
        t = Vector((t.x, t.y, 0)).normalized()
        side = Vector((t.y, -t.x, 0))
        base = Vector((p.x, p.y, zc))
        rings.append([bm.verts.new(base + side * sx + Vector((0, 0, sz))) for sx, sz in sec])
    for ra, rb in zip(rings, rings[1:]):
        m = len(sec)
        for k in range(m):
            j = (k + 1) % m
            bm.faces.new((ra[k], rb[k], rb[j], ra[j])).material_index = mat
    bm.faces.new(rings[0]).material_index = mat
    bm.faces.new(list(reversed(rings[-1]))).material_index = mat


# ---------------------------------------------------------------------------------------------------------- outlines
def outline(y0, y1, ins, xs=(), ys=(), nc=10, hw=HW, R=R_PLAN):
    """
    Plan outline of the body (X +-hw, Y y0..y1, plan corner R), inset per side: ins = (front, side, rear).
    Corners are quarter ellipses so each side keeps its own inset. CCW seen from above, starting at the front edge's
    left end. Returns [(x, y, side, t)], side in 'f', 's', 'r'; t is the corner blend toward the front/rear (0..1).
    xs: extra stops (|x| < 140) on the front and rear edges; ys: extra stops (-99 < y < 98) on both side edges.
    """
    f, s, r = ins
    rx = max(R - s, 0.02)
    ryf = max(R - f, 0.02)
    ryr = max(R - r, 0.02)
    xr = hw - s
    yf = y0 + f
    yb = y1 - r
    cx = xr - rx
    cyf = yf + ryf
    cyr = yb - ryr
    out = []
    xs_f = sorted(x for x in xs if -cx < x < cx)
    ys_s = sorted(y for y in ys if cyf < y < cyr)
    for x in [-cx] + xs_f:
        out.append((x, yf, "f", 1.0))
    for k in range(nc):
        a = -math.pi / 2 + (math.pi / 2) * k / nc
        out.append((cx + rx * math.cos(a), cyf + ryf * math.sin(a), "f", math.sin(-a) ** 2))
    for y in [cyf] + ys_s:
        out.append((xr, y, "s", 0.0))
    for k in range(nc):
        a = (math.pi / 2) * k / nc
        out.append((cx + rx * math.cos(a), cyr + ryr * math.sin(a), "r", math.sin(a) ** 2))
    for x in [cx] + list(reversed(xs_f)):
        out.append((x, yb, "r", 1.0))
    for k in range(nc):
        a = math.pi / 2 + (math.pi / 2) * k / nc
        out.append((-cx + rx * math.cos(a), cyr + ryr * math.sin(a), "r", math.sin(a) ** 2))
    for y in [cyr] + list(reversed(ys_s)):
        out.append((-xr, y, "s", 0.0))
    for k in range(nc):
        a = math.pi + (math.pi / 2) * k / nc
        out.append((-cx + rx * math.cos(a), cyf + ryf * math.sin(a), "f", math.sin(a) ** 2))
    return out


def ring_pts(y0, y1, ins, zf, xs=(), ys=(), nc=10):
    """Outline with z: zf(x, y, side, t) -> z."""
    return [(x, y, zf(x, y, sd, t)) for x, y, sd, t in outline(y0, y1, ins, xs, ys, nc)]


def zsides(front, side, rear):
    """z callback that blends per-side heights through the corners."""
    def f(x, y, sd, t):
        if sd == "s":
            return side
        other = front if sd == "f" else rear
        return side + (other - side) * t
    return f


def loft(bm, rings, mat=0, closed=True):
    """Quads between consecutive rings (top to bottom, points CCW from above) with outward normals."""
    vr = [[bm.verts.new(p) for p in ring] for ring in rings]
    for a, b in zip(vr, vr[1:]):
        n = len(a)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            bm.faces.new((a[i], b[i], b[j], a[j])).material_index = mat
    return vr


# ================================================================================================ the top case (C-cover)
def key_rects():
    """Every key cap: (code, x0, x1, y0, y1, row) in body mm (y0 front edge, y1 back edge)."""
    out = []
    for ri, row in enumerate(KB["rows"]):
        for k in row["keys"]:
            h = k.get("h", row["h"])
            dy = k.get("dy", 0.0)
            x0 = KB_X0 + k["x"] * KP + KG / 2
            x1 = x0 + k["w"] * KP - KG
            y1 = KB_Y0 - (row["y"] + dy) * KP - KG / 2
            y0 = y1 - (h * KP - KG)
            out.append((k["code"], x0, x1, y0, y1, ri))
    return out


KEYS = key_rects()
HOTKEY_ROW = 0
POWER_C = (107.7, 87.4)
POWER_PTS = [(1.8, 6.4), (3.2, 5.7), (7.8, -0.1), (8.2, -1.3), (7.8, -2.5), (5.1, -5.9), (4.1, -6.4),
             (-4.1, -6.4), (-5.1, -5.9), (-7.8, -2.5), (-8.2, -1.3), (-7.8, -0.1), (-3.2, 5.7), (-1.8, 6.4)]
TOUCHPAD = (-65.8, 61.0, -107.2, -28.2)


def power_outline(grow=0.0):
    """The power key's irregular hexagon (CCW), grown by `grow` mm, corners rounded."""
    base = ccw([(POWER_C[0] + x, POWER_C[1] + y) for x, y in POWER_PTS])
    if grow:
        base = offset_poly(base, grow)
    return cut_corners(base, 0.5, 2)
GRILLE_X = (138.7, 152.1)
PORTS = {
    # side, name, centre Y, z0, z1, width (along Y), shape
    "L": [("DcIn", 72.2, 6.1, 10.7, 8.1, "rr"), ("Hdmi", 52.8, 5.5, 10.7, 14.0, "hdmi"), ("Usb4", 33.8, 6.7, 10.0, 9.0, "st"),
          ("UsbA", 16.3, 5.6, 10.9, 12.9, "rr"), ("Jack", 0.4, 6.0, 10.6, 4.7, "circle")],
    "R": [("UsbC", 71.7, 6.6, 9.9, 9.0, "st"), ("UsbA", 53.5, 5.6, 10.9, 12.9, "rr"), ("MicroSd", 33.7, 7.3, 9.5, 12.1, "sd")],
}


def port_shape(kind, w, h):
    """Opening outline in the port's own (u along Y, v up) plane, centred."""
    if kind == "rr":
        return rrect(0, 0, w, h, 0.8, 3)
    if kind == "st":
        return stadium(0, 0, w, h, 6)
    if kind == "sd":
        return rrect(0, 0, w, h, 0.6, 2)
    if kind == "circle":
        return [(w / 2 * math.cos(2 * math.pi * i / 20), w / 2 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
    if kind == "hdmi":
        hb = h / 2
        return cut_corners([(-w / 2, hb), (-w / 2, -hb + 1.3), (-w / 2 + 1.5, -hb), (w / 2 - 1.5, -hb), (w / 2, -hb + 1.3), (w / 2, hb)], 0.35, 1)
    raise ValueError(kind)


def side_prism(bm, side, yc, zc, shape, x_out, depth, mat=0, grow=0.0):
    """Extrude a port-plane outline (u = Y, v = Z) through the side wall at x_out, `depth` mm inward."""
    pts = ccw(offset_poly(ccw(shape), grow) if grow else shape)
    sx = 1 if side == "R" else -1
    vo = [bm.verts.new((x_out, yc + u, zc + v)) for u, v in pts]
    vi = [bm.verts.new((x_out - sx * depth, yc + u, zc + v)) for u, v in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        f = bm.faces.new((vo[i], vo[j], vi[j], vi[i]) if sx > 0 else (vo[j], vo[i], vi[i], vi[j]))
        f.material_index = mat
    bm.faces.new(vo if sx > 0 else list(reversed(vo))).material_index = mat
    bm.faces.new(list(reversed(vi)) if sx > 0 else vi).material_index = mat
    return vo, vi


def build_top_case():
    log("top case")
    ys = [-35.5, -32.5, 0.4, 16.3, 33.8, 52.8, 72.2]
    rings = [
        ring_pts(Y_FRONT, Y_BASE_REAR, (1.6, 0.6, 0.3), zsides(DECK, DECK, DECK), ys=ys),
        ring_pts(Y_FRONT, Y_BASE_REAR, (0.9, 0.0, 0.0), zsides(11.2, 11.3, 11.6), ys=ys),
        ring_pts(Y_FRONT, Y_BASE_REAR, (0.0, 0.0, 0.0), zsides(5.5, 3.95, 5.6), ys=ys),
        ring_pts(Y_FRONT, Y_BASE_REAR, (1.2, 0.3, 1.1), zsides(SEAM, SEAM, SEAM), ys=ys),
    ]
    bm = bmesh.new()
    vr = loft(bm, rings)
    bm.faces.new(vr[0])
    bm.faces.new(list(reversed(vr[-1])))
    case = mesh_obj("TopCase", bm, ["Shell", "Port"], "TopCase", smooth=None)

    # Hollow it: walls 1.3 mm (2.4 at the leaning front), deck 0.9 mm. Between the hinge corners the cavity stops at
    # Y 101.4, leaving the wall the deck's rear edge stands on; the corner blocks are hollowed separately.
    cav = bmesh.new()
    box(cav, -HW + 1.3, HW - 1.3, Y_FRONT + 2.4, 101.4, 1.0, DECK - 0.9, r=R_PLAN - 1.3, n=8)
    boolean(case, cav)
    for sx in (-1, 1):
        cp = bmesh.new()
        x0, x1 = sorted((sx * 144.7, sx * (HW - 1.3)))
        box(cp, x0, x1, 95.0, Y_BASE_REAR - 1.6, 1.0, DECK - 0.9, r=0.0)
        boolean(case, cp)
    # Thicken under the keyboard field so its recessed floor keeps 0.9 mm of plate.
    wp = bmesh.new()
    box(wp, WELL[0] - 0.6, WELL[1] + 0.6, WELL[2] - 0.45, WELL[3] + 0.6, WELL_Z - 0.9, DECK - 0.85, r=1.5)
    boolean(case, wp, "UNION")
    # The recessed field: 0.35 mm deep across its full width (the grilles' level), and the keys' part between the
    # grilles a further 0.7 mm down, each step with a small chamfer round its top edge.
    x0, x1, y0, y1 = WELL
    steps = (
        (x1 - x0, y1 - y0, [(0.0, GRILLE_Z), (0.0, DECK - 0.2), (0.2, DECK), (1.6, DECK + 1.4)]),
        (2 * GRILLE_X[0], y1 - y0 - 0.8, [(0.0, WELL_Z), (0.0, GRILLE_Z - 0.35), (0.35, GRILLE_Z), (0.35, DECK + 1.4)]),
    )
    for width, depth, lev in steps:
        well = bmesh.new()
        rr = [[(x, y, z) for x, y in rrect(0, (y0 + y1) / 2, width + 2 * g, depth + 2 * g, 1.0 + g, 4)] for g, z in lev]
        v = loft(well, list(reversed(rr)))
        well.faces.new(v[0])
        well.faces.new(list(reversed(v[-1])))
        boolean(case, well)
    # Hinge region: between the corner blocks the deck ends at Y 102.6 and the black barrel sits behind it; below,
    # the exhaust pocket with the rear louvres.
    hc = bmesh.new()
    box(hc, -143.5, 143.5, 102.6, 120, -5, 20)
    boolean(case, hc)
    lp = bmesh.new()
    box(lp, -136.5, 136.5, 100.6, 104.0, 1.0, 8.0)
    boolean(case, lp)

    # All the openings at once: key holes, hotkey and power holes, touchpad, grille windows, ports.
    cut = bmesh.new()
    pair = []
    for code, kx0, kx1, ky0, ky1, ri in KEYS:
        if code in ("ArrowUp", "ArrowDown"):
            pair.append((kx0, kx1, ky0, ky1))
            continue
        zt = DECK + 1 if ri == HOTKEY_ROW else WELL_Z + 1
        box(cut, kx0 - 0.3, kx1 + 0.3, ky0 - 0.3, ky1 + 0.3, WELL_Z - 3, zt, r=0.8, n=2)
    # PgUp and PgDn share one opening (their caps are only 0.5 mm apart).
    box(cut, min(p[0] for p in pair) - 0.3, max(p[1] for p in pair) + 0.3, min(p[2] for p in pair) - 0.3,
        max(p[3] for p in pair) + 0.3, WELL_Z - 3, WELL_Z + 1, r=0.8, n=2)
    prism(cut, power_outline(0.25), DECK - 3, DECK + 1)
    tx0, tx1, ty0, ty1 = TOUCHPAD
    box(cut, tx0 - 0.25, tx1 + 0.25, ty0 - 0.25, ty1 + 0.25, DECK - 4, DECK + 1, r=0.65, n=3)
    for sx in (-1, 1):
        gx0, gx1 = sorted((sx * (GRILLE_X[0] + 0.3), sx * (GRILLE_X[1] - 0.6)))
        box(cut, gx0, gx1, WELL[2] + 0.6, WELL[3] - 0.6, WELL_Z - 3, GRILLE_Z + 0.2, r=0.8, n=3)
    for side, ports in PORTS.items():
        xo = HW + 0.5 if side == "R" else -HW - 0.5
        for name, yc, z0, z1, w, kind in ports:
            side_prism(cut, side, yc, (z0 + z1) / 2, port_shape(kind, w, z1 - z0), xo, 4.0)
    boolean(case, cut)
    finish(case, 30)

    # Inside: bosses for the bottom cover's screws (the board's holes take the middle row).
    bosses = bmesh.new()
    for x, y, zb in ((-141.6, 96.3, -0.9), (141.6, 96.3, -0.9), (-47.9, 96.3, -0.9), (47.9, 96.3, -0.9),
                     (-141.6, -8.2, 7.5), (0.0, -8.2, 7.5), (141.6, -8.2, 7.5),
                     (141.9, -104.9, 2.9), (47.9, -104.9, 2.6), (-47.9, -104.9, 2.6), (-141.9, -104.9, 2.9)):
        in_well = WELL[2] - 0.5 < y < WELL[3] + 0.5 and abs(x) < WELL[1] + 0.5
        top = (WELL_Z - 0.9 if abs(x) < GRILLE_X[0] else GRILLE_Z - 0.6) if in_well else DECK - 0.9
        cylinder(bosses, x, y, 2.3, zb, top, 14)
        cylinder(bosses, x, y, 0.8, zb - 0.01, zb + 0.6, 8, mat=1)
    for x in (-120, -60, 0, 60, 120):   # ribs across the palm rest, either side of the touchpad and battery
        pass
    for x0, x1 in ((-152.0, -128.0), (128.0, 152.0)):
        box(bosses, x0, x1, -101.0, -100.2, 9.2, DECK - 0.85)
    ob = mesh_obj("TopCaseBosses", bosses, ["Shell", "Port"], "TopCase")
    finish(ob, 35)
    return case


def build_grilles():
    """The two speaker grilles: perforated plates set into windows in the keyboard field (square grid, 1.25 mm)."""
    log("grilles")
    bm = bmesh.new()
    pitch, hole = 1.25, 0.5
    z1, z0 = GRILLE_Z, GRILLE_Z - 0.6
    for sx in (-1, 1):
        gx0, gx1 = sorted((sx * (GRILLE_X[0] + 0.3), sx * (GRILLE_X[1] - 0.6)))
        y0, y1 = WELL[2] + 0.6, WELL[3] - 0.6
        cols = int((gx1 - gx0 - 1.2) / pitch)
        rows = int((y1 - y0 - 1.6) / pitch)
        ox = (gx0 + gx1) / 2 - (cols - 1) * pitch / 2
        oy = (y0 + y1) / 2 - (rows - 1) * pitch / 2
        # Cell grid on the top surface: each cell is a square with a square hole; the outer border is plain plate.
        xs = [ox - pitch / 2 + i * pitch for i in range(cols + 1)]
        ys = [oy - pitch / 2 + j * pitch for j in range(rows + 1)]
        grid = {}
        for i, x in enumerate(xs):
            for j, y in enumerate(ys):
                grid[i, j] = bm.verts.new((x, y, z1))
        hh = hole / 2
        if not QUICK:
            for i in range(cols):
                for j in range(rows):
                    cx, cy = ox + i * pitch, oy + j * pitch
                    q = [bm.verts.new((cx + dx, cy + dy, z1)) for dx, dy in ((hh, -hh), (hh, hh), (-hh, hh), (-hh, -hh))]
                    d = [bm.verts.new((cx + dx, cy + dy, z1 - 0.4)) for dx, dy in ((hh, -hh), (hh, hh), (-hh, hh), (-hh, -hh))]
                    c = [grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1], grid[i, j]]
                    for k in range(4):
                        bm.faces.new((c[k], c[(k + 1) % 4], q[(k + 1) % 4], q[k])).material_index = 0
                        bm.faces.new((q[k], q[(k + 1) % 4], d[(k + 1) % 4], d[k])).material_index = 1
                    bm.faces.new(list(reversed(d))).material_index = 1
        else:
            for i in range(cols):
                for j in range(rows):
                    bm.faces.new((grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
        # Border between the cell field and the window edge, and the plate's sides and underside.
        win = rrect((gx0 + gx1) / 2, (y0 + y1) / 2, gx1 - gx0, y1 - y0, 0.8, 3)
        ring_o = [bm.verts.new((x, y, z1)) for x, y in win]
        inner = [grid[i, 0] for i in range(cols + 1)] + [grid[cols, j] for j in range(1, rows + 1)] + \
                [grid[i, rows] for i in range(cols - 1, -1, -1)] + [grid[0, j] for j in range(rows - 1, 0, -1)]
        # Bridge the window ring to the cell field's border with a triangle fan per window point (nearest-match).
        _bridge_loops(bm, ring_o, inner)
        ring_b = [bm.verts.new((x, y, z0)) for x, y in win]
        n = len(win)
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((ring_o[k], ring_b[k], ring_b[j], ring_o[j]))
        bm.faces.new(list(reversed(ring_b)))
    ob = mesh_obj("Grilles", bm, ["Grille", "Port"], "TopCase", smooth=None, weighted=False)
    finish(ob, 30, weighted=False)


def _bridge_loops(bm, outer, inner):
    """Fill between two closed CCW loops (outer around inner) with triangles, walking both by angle."""
    def ang(v, c):
        return math.atan2(v.co.y - c.y, v.co.x - c.x)
    c = sum((v.co for v in inner), Vector()) / len(inner)
    o = sorted(range(len(outer)), key=lambda i: ang(outer[i], c))
    ii = sorted(range(len(inner)), key=lambda i: ang(inner[i], c))
    O = [outer[i] for i in o]
    I = [inner[i] for i in ii]
    a = b = 0
    no, ni = len(O), len(I)
    while a < no or b < ni:
        ao = ang(O[a % no], c) + (2 * math.pi if a >= no else 0)
        bi = ang(I[b % ni], c) + (2 * math.pi if b >= ni else 0)
        if (ao <= bi and a < no) or b >= ni:
            try:
                bm.faces.new((O[a % no], O[(a + 1) % no], I[b % ni]))
            except ValueError:
                pass
            a += 1
        else:
            try:
                bm.faces.new((I[b % ni], O[a % no], I[(b + 1) % ni]))
            except ValueError:
                pass
            b += 1


def build_ports():
    """Black port bodies just inside each opening (the board carries the metal connectors further in)."""
    bm = bmesh.new()
    for side, ports in PORTS.items():
        sx = 1 if side == "R" else -1
        x_out = sx * (HW - 0.45)
        for name, yc, z0, z1, w, kind in ports:
            zc = (z0 + z1) / 2
            pts = ccw(port_shape(kind, w, z1 - z0))
            depth = 2.2
            vo = [bm.verts.new((x_out, yc + u, zc + v)) for u, v in pts]
            vi = [bm.verts.new((x_out - sx * depth, yc + u, zc + v)) for u, v in pts]
            n = len(pts)
            for i in range(n):
                j = (i + 1) % n
                f = bm.faces.new((vo[i], vo[j], vi[j], vi[i]))
                f.normal_update()
                c = f.calc_center_median()
                if f.normal.dot(Vector((0, yc - c.y, zc - c.z))) < 0:
                    f.normal_flip()
            back = bm.faces.new(vi)
            back.normal_update()
            if back.normal.x * sx < 0:
                back.normal_flip()
            if kind in ("rr", "st", "hdmi"):
                h = z1 - z0
                tw = w * (0.62 if kind != "rr" else 0.8)
                th = 0.7 if kind == "st" else 1.1
                tz = zc + (h * 0.14 if kind == "rr" else 0.0)
                before = set(bm.faces)
                side_prism(bm, side, yc, tz, rrect(0, 0, tw, th, 0.2, 1), x_out - sx * 0.9, depth - 0.85)
                new = [f for f in bm.faces if f not in before]
                bmesh.ops.recalc_face_normals(bm, faces=new)
    ob = mesh_obj("Ports", bm, ["Port"], "TopCase")
    finish(ob, 35)


def build_power_key():
    log("power key")
    bm = bmesh.new()
    rings = [[(x, y, z) for x, y in power_outline(g)] for g, z in
             ((-0.25, DECK - 0.05), (-0.1, DECK - 0.09), (0.0, DECK - 0.3), (0.0, DECK - 1.2))]
    v = loft(bm, rings)
    bm.faces.new(v[0])
    bm.faces.new(list(reversed(v[-1])))
    # The key is the deck's own anodized aluminium (unlit, no fingerprint reader), so it takes the Shell role.
    mesh_obj("Power", bm, ["Shell"], "TopCase", smooth=None)
    finish(OBJ["Power"], 35)
    # The etched power icon: a broken ring and a bar (unlit; never glows).
    ic = bmesh.new()
    cx, cy, z = POWER_C[0], POWER_C[1] - 0.6, DECK - 0.05 + 0.005
    r0, r1 = 1.95, 2.35
    gap = math.radians(50)
    n = 24
    a0, a1 = math.pi / 2 + gap / 2, math.pi / 2 + 2 * math.pi - gap / 2
    outer = [bm_v for bm_v in []]
    vo = [ic.verts.new((cx + r1 * math.cos(a0 + (a1 - a0) * i / n), cy + r1 * math.sin(a0 + (a1 - a0) * i / n), z)) for i in range(n + 1)]
    vi = [ic.verts.new((cx + r0 * math.cos(a0 + (a1 - a0) * i / n), cy + r0 * math.sin(a0 + (a1 - a0) * i / n), z)) for i in range(n + 1)]
    for i in range(n):
        ic.faces.new((vi[i], vo[i], vo[i + 1], vi[i + 1]))
    bar = [ic.verts.new((cx + dx, cy + dy, z)) for dx, dy in ((-0.2, 0.6), (0.2, 0.6), (0.2, 2.9), (-0.2, 2.9))]
    ic.faces.new(bar)
    mesh_obj("PowerIcon", ic, ["PowerRing"], "TopCase", weighted=False)


# ================================================================================================ keys and their glow
def key_mesh(code, x0, x1, y0, y1, z_bot, z_top):
    """A chiclet cap: almost square corners (R 0.5), 0.5 mm top round-over, a slight draft and a shallow dish."""
    w, d = x1 - x0, y1 - y0
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    rr = 0.5
    draft = 0.12
    levels = [(0.0, z_bot), (0.0, z_bot + 0.25)]
    ro = 0.5
    for k in range(4):
        a = (math.pi / 2) * k / 3
        levels.append((draft + ro * (1 - math.cos(a)), z_top - ro * (1 - math.sin(a))))
    rings = []
    for ins, z in levels:
        pts = rrect(cx, cy, w - 2 * ins, d - 2 * ins, max(rr - ins * 0.5, 0.15), 3)
        rings.append([bm.verts.new((x, y, z)) for x, y in pts])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], b[j], b[i]))
            f.material_index = 1
    bm.faces.new(list(reversed(rings[0]))).material_index = 1
    # Top: the last ring's interior, with a shallow dish (0.12 mm) on a small grid.
    top = rings[-1]
    inner_w, inner_d = w - 2 * (draft + ro), d - 2 * (draft + ro)
    nx = max(2, int(inner_w / 4))
    ny = max(2, int(inner_d / 4))
    dish = 0.12 if d > 10 else 0.03
    gv = {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            u = -1 + 2 * i / nx
            v = -1 + 2 * j / ny
            x = cx + u * inner_w / 2 * 0.86
            y = cy + v * inner_d / 2 * 0.86
            zz = z_top - dish * (1 - u * u) * (1 - 0.35 * v * v)
            gv[i, j] = bm.verts.new((x, y, zz))
    for i in range(nx):
        for j in range(ny):
            bm.faces.new((gv[i, j], gv[i + 1, j], gv[i + 1, j + 1], gv[i, j + 1])).material_index = 0
    border = [gv[i, 0] for i in range(nx + 1)] + [gv[nx, j] for j in range(1, ny + 1)] + \
             [gv[i, ny] for i in range(nx - 1, -1, -1)] + [gv[0, j] for j in range(ny - 1, 0, -1)]
    _bridge_loops(bm, top, border)
    for f in bm.faces:
        if f.material_index == 0 or (f.calc_center_median().z > z_top - 0.3 and f.normal.z > 0.6):
            f.material_index = 0 if f.normal.z > 0.6 or f.material_index == 0 else 1
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z > 0.6:
            f.material_index = 0
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = (min(1.0, max(0.0, (co.x - KB_X0) / KB_W)), min(1.0, max(0.0, (co.y - (KB_Y0 - KB_D)) / KB_D)))
    return bm, (cx, cy, z_bot)


def build_keys():
    log("keys")
    for code, x0, x1, y0, y1, ri in KEYS:
        if ri == HOTKEY_ROW:
            zb, zt = DECK - 0.75, DECK + 0.2
        else:
            zb, zt = WELL_Z - 0.6, CAP_TOP
        bm, org = key_mesh(code, x0, x1, y0, y1, zb, zt)
        ob = mesh_obj(f"Key_{code}", bm, ["Keycap", "KeycapSide"], "Keyboard", origin=org, smooth=None)
        finish(ob, 40)
    # The backlight's edge leak: a quad under each cap, 0.8 mm bigger all round, UV 0..1 per quad.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    for code, x0, x1, y0, y1, ri in KEYS:
        z = (DECK if ri == HOTKEY_ROW else WELL_Z) + 0.05 + (0.01 if code == "ArrowDown" else 0.0)
        g = 0.8
        vs = [bm.verts.new((x, y, z)) for x, y in ((x0 - g, y0 - g), (x1 + g, y0 - g), (x1 + g, y1 + g), (x0 - g, y1 + g))]
        f = bm.faces.new(vs)
        for lp, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uv].uv = (u, v)
    mesh_obj("KeyGlow", bm, ["KeyGlow"], "TopCase", weighted=False)


def build_touchpad():
    log("touchpad")
    x0, x1, y0, y1 = TOUCHPAD
    bm = bmesh.new()
    pts = rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0.4, 2)
    chamfered_prism(bm, pts, DECK - 0.7, DECK - 0.02, ct=0.18, segs=2, mat=0, mat_side=0)
    box(bm, x0 + 1.5, x1 - 1.5, y0 + 1.5, y1 - 1.5, DECK - 3.0, DECK - 0.7, mat=1, r=1.0)
    box(bm, -30, 6, y1 - 6, y1 + 2.5, DECK - 3.2, DECK - 3.0, mat=2)
    mesh_obj("Touchpad", bm, ["Trackpad", "Chip", "Flex"], "Touchpad", smooth=None)
    finish(OBJ["Touchpad"], 35)


def build_keyboard_module():
    """The keyboard's own plate under the deck: steel back plate, backlight film, standoffs, FPC tails."""
    bm = bmesh.new()
    x0, x1, y0, y1 = -137.0, 137.0, -27.0, 76.6
    box(bm, x0, x1, y0, y1, 8.45, 8.75, mat=0, r=2.0)
    box(bm, x0 + 0.6, x1 - 0.6, y0 + 0.6, y1 - 0.6, 8.75, 9.05, mat=1, r=1.6)
    for x in (-128, -96, -64, -32, 0, 32, 64, 96, 128):
        for y in (-22.0, 10.0, 42.0, 72.0):
            cylinder(bm, x, y, 1.1, 9.0, WELL_Z - 0.88, 8, mat=0)
            cylinder(bm, x, y, 0.9, 8.3, 8.46, 10, mat=0)
    # hotkey and power switch strips on the deck above the field
    box(bm, -111, -33, 80.4, 90.2, DECK - 1.6, DECK - 0.9, mat=2, r=0.8)
    box(bm, 99, 117, 80.4, 94.6, DECK - 1.6, DECK - 0.9, mat=2, r=0.8)
    for x in (-24, 18):
        box(bm, x, x + 9, -31.5, -27.0, 7.8, 8.45, mat=3)
    mesh_obj("KeyboardPlate", bm, ["Steel", "Label", "Pcb", "Flex"], "KeyboardModule")
    finish(OBJ["KeyboardPlate"], 35)


# ================================================================================================ the bottom cover
def build_bottom_cover():
    log("bottom cover")
    ys = sorted({STEP[0], STEP[1], (STEP[0] + STEP[1]) / 2, -93.75, -59.25, 96.3, -8.2})
    xs = [-136.4, -47.9, 47.9, 136.9]

    def zfl(off):
        return lambda x, y, sd, t: z_flat(y) + off

    d0 = ring_pts(Y_FRONT, Y_BASE_REAR, (1.35, 0.4, 1.25), zsides(3.55, 3.55, 3.55), xs, ys)
    d1 = ring_pts(Y_FRONT, Y_BASE_REAR, (1.6, 0.55, 1.4), zsides(3.3, 3.3, 3.3), xs, ys)
    d2a = ring_pts(Y_FRONT, Y_BASE_REAR, (9.8, 4.27, 6.72), zfl(0.2), xs, ys)
    d2 = ring_pts(Y_FRONT, Y_BASE_REAR, (10.1, 4.5, 6.9), zfl(0.0), xs, ys)
    d2b = ring_pts(Y_FRONT, Y_BASE_REAR, (10.4, 4.8, 7.2), zfl(0.0), xs, ys)
    d2m = [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, (a[2] + 2 * b[2] + c[2]) / 4) for a, b, c in zip(d2a, d2, d2b)]
    bm = bmesh.new()
    vr = loft(bm, [d0, d1, d2a, d2m, d2b])
    bot = vr[-1]
    # Split the bottom at the plateau's ramp: front half, ramp, plateau.
    n = len(bot)

    def find(y, right):
        best = min(range(n), key=lambda i: abs(bot[i].co.y - y) + (0 if (bot[i].co.x > 0) == right else 1e3) + abs(abs(bot[i].co.x) - 150.7) * 0.1)
        return best
    ir0, ir1 = find(STEP[0], True), find(STEP[1], True)
    il1, il0 = find(STEP[1], False), find(STEP[0], False)
    irm, ilm = find((STEP[0] + STEP[1]) / 2, True), find((STEP[0] + STEP[1]) / 2, False)

    def run(a, b):
        out = []
        i = a
        while True:
            out.append(bot[i])
            if i == b:
                break
            i = (i + 1) % n
        return out
    for loop in (run(il0, ir0), run(ir0, ir1) + run(il1, il0), run(ir1, il1)):
        bm.faces.new(list(reversed(loop)))
    cover = mesh_obj("BottomCover", bm, ["Shell", "Port"], "BottomCover", smooth=None)
    m = cover.modifiers.new("solid", "SOLIDIFY")
    m.thickness = 0.9
    m.offset = -1
    m.use_even_offset = True
    m.use_rim = True
    apply_mods(cover)

    # Through-cuts: the 11 x 33 intake slots, the woofer slots, the rear exhaust window.
    cut = bmesh.new()
    if not QUICK:
        for i in range(11):
            x = (i - 5) * 25.25
            for k in range(27):
                y = 71.06 - 2.8 * k
                prism(cut, stadium(x, y, 20.5, 0.88, 3), PLATEAU - 3, PLATEAU + 2.0)
            for k in range(6):
                y = -14.64 - 2.8 * k
                prism(cut, stadium(x, y, 20.5, 0.88, 3), PLATEAU - 3, PLATEAU + 2.0)
        for sx in (-1, 1):
            for k in range(13):
                y = -76.5 + (k - 6) * 2.8
                prism(cut, stadium(sx * 140.25, y, 7.5, 0.9, 3), -3, 2.0)
    box(cut, -136.0, 136.5, 90.6, 97.5, PLATEAU - 3, PLATEAU + 2.0, r=1.2)
    boolean(cover, cut)
    # The label field: a 0.12 mm recess.
    lab = bmesh.new()
    box(lab, -68.0, 70.0, -84.2, -60.4, -1.0, 0.12, r=0.8)
    boolean(cover, lab)
    finish(cover, 30)

    # Rubber bars (trapezoid section, round ends), the black exhaust grille with its louvres, rubber plugs.
    feet = bmesh.new()
    for (x0, x1, y0, y1, ztop, h, tip) in ((-136.05, 136.05, 81.2, 89.6, PLATEAU, FOOT_R, 2.8),
                                           (-132.5, 132.5, -94.2, -85.9, 0.0, FOOT_F, 2.7)):
        w, d = x1 - x0, y1 - y0
        cy = (y0 + y1) / 2
        ins_tip = (d - tip) / 2
        levels = [(0.0, ztop + 0.3), (0.0, ztop - 0.05)]
        for k in range(1, 4):
            a = (math.pi / 2) * k / 3
            levels.append((ins_tip * (k / 3) ** 0.85, ztop - h * (k / 3)))
        rings = []
        for ins, z in levels:
            pts = rrect(0, cy, w - 2 * ins, d - 2 * ins, max(d / 2 - ins - 0.01, 0.2), 6)
            rings.append([(x, y, z) for x, y in pts])
        v = loft(feet, rings)
        feet.faces.new(v[0])
        feet.faces.new(list(reversed(v[-1])))
    for sx in (-1, 1):
        box(feet, sx * 47.9 - 2.8, sx * 47.9 + 2.8, 91.45, 96.65, PLATEAU - 1.25, PLATEAU + 0.6, r=0.7, cb=0.35, segs=2, mat=1)
    ob = mesh_obj("Feet", feet, ["Feet", "Port"], "BottomCover")
    finish(ob, 35)

    gr = bmesh.new()
    # frame: a rounded bar with a long opening, protruding 1.0 mm
    outer = rrect(0.25, 94.45, 273.3, 8.5, 2.0, 4)
    inner = rrect(0.25, 94.15, 270.2, 6.2, 1.0, 4)
    zt, zb = PLATEAU + 0.85, PLATEAU - 1.0
    vo_t = [gr.verts.new((x, y, zt)) for x, y in outer]
    vo_b = [gr.verts.new((x, y, zb + 0.35)) for x, y in outer]
    vo_bb = [gr.verts.new((x, y, zb)) for x, y in offset_poly(outer, -0.35)]
    vi_b = [gr.verts.new((x, y, zb)) for x, y in inner]
    vi_t = [gr.verts.new((x, y, zt)) for x, y in inner]
    no, ni = len(outer), len(inner)
    for k in range(no):
        j = (k + 1) % no
        gr.faces.new((vo_t[k], vo_b[k], vo_b[j], vo_t[j]))
        gr.faces.new((vo_b[k], vo_bb[k], vo_bb[j], vo_b[j]))
    before = set(gr.faces)
    _bridge_loops(gr, vo_bb, vi_b)
    for f in gr.faces:
        if f not in before:
            f.normal_flip()
    _bridge_loops(gr, vo_t, vi_t)
    for k in range(ni):
        j = (k + 1) % ni
        gr.faces.new((vi_b[k], vi_t[k], vi_t[j], vi_b[j]))
    # louvres: fins across the strip in groups of 7, a rib between groups
    x = -134.6
    k = 0
    while x < 134.8:
        t = 1.0 if k % 8 == 7 else 0.42
        if abs(abs(x) - 47.9) > 3.4:
            box(gr, x - t / 2, x + t / 2, 91.1, 97.2, zb + 0.15, zt - 0.1)
        x += 1.32
        k += 1
    box(gr, -54.0, 54.0, 89.8, 98.4, PLATEAU + 0.95, PLATEAU + 1.15)
    ob = mesh_obj("ExhaustGrille", gr, ["Port"], "BottomCover")
    finish(ob, 35)

    # Dust filters on the inside, over the intake field (three mesh panels).
    fl = bmesh.new()
    for x0, x1 in ((-139.5, -50.6), (-49.6, 49.6), (50.6, 139.5)):
        box(fl, x0, x1, -30.8, 73.4, PLATEAU + 0.9, PLATEAU + 1.1, r=1.5)
    ob = mesh_obj("Filters", fl, ["Port"], "BottomCover")
    finish(ob, 35)

    # Screws: 9 visible (two more hide under the rubber plugs). The front row sits on the long front bevel.
    sc = bmesh.new()
    pos = [(-141.6, 96.3), (141.6, 96.3), (-141.6, -8.2), (0.0, -8.2), (141.6, -8.2),
           (141.9, -104.9), (47.9, -104.9), (-47.9, -104.9), (-141.9, -104.9)]
    bev = math.atan2(3.3, 108.5 - 99.9)
    for x, y in pos:
        vs_before = set(sc.verts)
        cylinder(sc, 0, 0, 1.75, -0.4, 0.0, 16, ct=0.2, segs=2)
        for (a0, a1, b0, b1) in ((-0.95, 0.95, -0.17, 0.17), (-0.17, 0.17, -0.95, 0.95)):
            box(sc, a0, a1, b0, b1, -0.02, 0.012, mat=1)
        new = [v for v in sc.verts if v not in vs_before]
        # flip so the head faces down, then place
        m = Matrix.Rotation(math.pi, 4, "X")
        if y < -100:
            zz = 3.3 * (abs(y) - 99.9) / (108.5 - 99.9)
            m = Matrix.Translation((x, y, zz - 0.06)) @ Matrix.Rotation(-bev, 4, "X") @ m
        else:
            m = Matrix.Translation((x, y, z_flat(y) - 0.06)) @ m
        transform_verts(sc, new, m)
    bmesh.ops.recalc_face_normals(sc, faces=sc.faces)
    ob = mesh_obj("Screws", sc, ["Steel", "Port"], "BottomCover")
    finish(ob, 35)
    return cover


# ================================================================================================ the lid
def z_lid_int(y):
    return 16.4 + 0.3 * (y + 93.3) / 186.6


def roll_front(d):
    return -0.55 * math.exp(-d / 0.45) - 0.15 * math.exp(-d / 5.0)


def roll_rear(d):
    return -0.28 * math.exp(-d / 0.25) - 0.77 * math.exp(-d / 5.0)


SLASH_FRONT = ((111.5, -79.7), (120.6, -79.7))
SLASH_REAR = ((-115.9, 80.2), (-106.8, 80.2))


def slash_outline(grow=0.0):
    p = [SLASH_FRONT[0], SLASH_FRONT[1], SLASH_REAR[1], SLASH_REAR[0]]
    pts = ccw(p)
    if grow:
        pts = offset_poly(pts, grow)
    return cut_corners(pts, 0.6, 2)


def build_lid():
    log("lid")
    ds = [(16.7, 11.8), (10.0, 8.0), (6.0, 5.3), (3.3, 3.2), (1.8, 1.6), (0.9, 0.8), (0.4, 0.35), (0.15, 0.12), (0.0, 0.0)]
    xs = [-120, -60, 0, 60, 120]
    ys = [-90, -60, -30, 0, 30, 60, 90]
    rings = []
    for df, dr in ds:
        def zf(x, y, sd, t, df=df, dr=dr):
            if sd == "s":
                return z_lid_int(y) + roll_front(df)
            if sd == "f":
                return z_lid_int(y) + roll_front(df)
            return z_lid_int(y) + roll_front(df) + (roll_rear(dr) - roll_front(df)) * t
        rings.append(ring_pts(Y_FRONT, Y_LID_REAR, (df, df, dr), zf, xs, ys, nc=12))
    lip = [ring_pts(Y_FRONT, Y_LID_REAR, (0.3, 0.3, 0.0), zsides(14.6, 14.6, 14.6), xs, ys, nc=12),
           ring_pts(Y_FRONT, Y_LID_REAR, (0.6, 0.6, 0.0), zsides(13.5, 13.5, 13.5), xs, ys, nc=12)]
    bm = bmesh.new()
    vr = loft(bm, rings + lip)
    bm.faces.new(vr[0])
    bm.faces.new(list(reversed(vr[-1])))
    lid = mesh_obj("LidShell", bm, ["Shell", "Port", "Label"], "LidCover", smooth=None)

    # The rear wrap: hangs 3.4 mm thick down to Zb 6.0 behind the base, following the plan's corner arcs.
    wr = bmesh.new()
    secs = []
    xs_w = []
    xe = 154.0
    for k in range(0, 41):
        xs_w.append(-xe + (2 * xe) * k / 40)
    for k in range(1, 7):
        t = k / 7
        xs_w.append(-xe + (147.9 - xe + (xe - 147.9)) * 0)
    xs_w = sorted(set([round(x, 3) for x in xs_w] + [round(s * (147.9 + 6.1 * (1 - (1 - k / 8) ** 2)), 3) for s in (-1, 1) for k in range(9)]))
    xs_w = [x for x in xs_w if abs(x) <= xe]
    for x in xs_w:
        ax = abs(x)
        yo = Y_LID_REAR if ax <= 147.9 else 102.4 + math.sqrt(max(R_PLAN ** 2 - (ax - 147.9) ** 2, 0))
        yi = 106.6
        th = yo - yi
        cb = min(1.0, th * 0.3)
        secs.append([(x, yi, 13.6), (x, yi, 6.3), (x, yi + 0.4 * min(1, th / 3.4), 6.0), (x, max(yo - cb, yi + 0.45 * min(1, th / 3.4)), 6.0),
                     (x, yo, 6.0 + 2.6 * min(1, th / 3.4)), (x, yo, 13.6)])
    rws = [[wr.verts.new(p) for p in s] for s in secs]
    m = len(secs[0])
    for a, b in zip(rws, rws[1:]):
        for k in range(m):
            j = (k + 1) % m
            wr.faces.new((a[k], a[j], b[j], b[k]))
    wr.faces.new(list(reversed(rws[0])))
    wr.faces.new(rws[-1])
    bmesh.ops.recalc_face_normals(wr, faces=wr.faces)
    boolean(lid, wr, "UNION")

    # Hollow: a tray 1.4 mm in from the edge, open at the screen side; skin about 1 mm.
    cav = bmesh.new()
    box(cav, -HW + 1.4, HW - 1.4, Y_FRONT + 1.4, 106.0, 12.0, 15.45, r=R_PLAN - 1.4, n=8)
    boolean(lid, cav)
    # The barrel's channel inside the wrap (hidden when shut; lets the lid turn round the black barrel).
    ch = bmesh.new()
    n = 28
    pts = [(AXIS[0] + 2.75 * math.cos(2 * math.pi * i / n), AXIS[1] + 2.75 * math.sin(2 * math.pi * i / n)) for i in range(n)]
    vl = [ch.verts.new((-143.6, y, z)) for y, z in pts]
    vrr = [ch.verts.new((143.6, y, z)) for y, z in pts]
    for i in range(n):
        j = (i + 1) % n
        ch.faces.new((vl[i], vl[j], vrr[j], vrr[i]))
    ch.faces.new(list(reversed(vl)))
    ch.faces.new(vrr)
    bmesh.ops.recalc_face_normals(ch, faces=ch.faces)
    boolean(lid, ch)
    # The Slash band's pocket.
    sp = bmesh.new()
    pts = slash_outline(0.06)
    v_b = [sp.verts.new((x, y, z_lid_int(y) - 0.75)) for x, y in pts]
    v_t = [sp.verts.new((x, y, z_lid_int(y) + 1.0)) for x, y in pts]
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        sp.faces.new((v_b[i], v_b[j], v_t[j], v_t[i]))
    sp.faces.new(v_t)
    sp.faces.new(list(reversed(v_b)))
    boolean(lid, sp)
    # The wrap's face: a long shallow panel (debossed word field, left blank) and three status LED windows.
    wp = bmesh.new()
    box(wp, -145.0, 145.0, Y_LID_REAR - 0.15, Y_LID_REAR + 1.0, 10.4, 13.4)
    for x in (-4.0, 0.0, 4.0):
        box(wp, x - 0.8, x + 0.8, Y_LID_REAR - 0.25, Y_LID_REAR + 1.0, 8.95, 9.85, mat=1)
    boolean(lid, wp)
    finish(lid, 30)
    leds = bmesh.new()
    for x in (-4.0, 0.0, 4.0):
        box(leds, x - 0.75, x + 0.75, Y_LID_REAR - 0.3, Y_LID_REAR - 0.05, 9.0, 9.8)
    mesh_obj("StatusLeds", leds, ["Label"], "LidCover")

    # Slash band (flush smoked insert) and its 68 dashes, each parallel to the lid's front edge.
    band = bmesh.new()
    pts = slash_outline()
    vb_ = [band.verts.new((x, y, z_lid_int(y) - 0.7)) for x, y in pts]
    vt_ = [band.verts.new((x, y, z_lid_int(y) - 0.005)) for x, y in pts]
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        band.faces.new((vb_[i], vb_[j], vt_[j], vt_[i]))
    band.faces.new(vt_)
    band.faces.new(list(reversed(vb_)))
    mesh_obj("SlashHousing", band, ["SlashHousing"], "LidCover")
    finish(OBJ["SlashHousing"], 35)

    ds_ = bmesh.new()
    uv = ds_.loops.layers.uv.verify()
    (fx, fy) = ((SLASH_FRONT[0][0] + SLASH_FRONT[1][0]) / 2, SLASH_FRONT[0][1])
    (rx_, ry_) = ((SLASH_REAR[0][0] + SLASH_REAR[1][0]) / 2, SLASH_REAR[0][1])
    y_mid = (fy + ry_) / 2
    for k in range(68):
        y = y_mid + (k - 33.5) * 2.30
        x = fx + (rx_ - fx) * (y - fy) / (ry_ - fy)
        z = z_lid_int(y) + 0.02
        vs = [ds_.verts.new((x + dx, y + dy, z)) for dx, dy in ((-2.7, -0.225), (2.7, -0.225), (2.7, 0.225), (-2.7, 0.225))]
        f = ds_.faces.new(vs)
        for lp, vv in zip(f.loops, (0, 0, 1, 1)):
            lp[uv].uv = ((k + 0.5) / 68, vv)
    mesh_obj("Slash", ds_, ["Slash"], "LidCover", weighted=False)

    # The plaque: a thin bright frame near the hinge on the user's right, left blank.
    pq = bmesh.new()
    x0, x1, y0, y1 = 77.6, 140.9, 86.0, 97.5
    o = rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0.9, 3)
    i_ = rrect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0 - 0.7, y1 - y0 - 0.7, 0.55, 3)
    vo = [pq.verts.new((x, y, z_lid_int(y) + 0.01)) for x, y in o]
    vi = [pq.verts.new((x, y, z_lid_int(y) + 0.01)) for x, y in i_]
    for k in range(len(o)):
        j = (k + 1) % len(o)
        pq.faces.new((vo[k], vo[j], vi[j], vi[k]))
    mesh_obj("Plaque", pq, ["Plaque"], "LidCover", weighted=False)

    # Inside the lid: the Slash LED board and light guide under the band, and the two hinge leaves.
    ins = bmesh.new()
    pts = slash_outline(1.2)
    prism(ins, [(x, y) for x, y in pts], 15.0, 15.35, mat=0)
    for sx in (-1, 1):
        box(ins, sx * 146.5 - 6, sx * 146.5 + 6, 88.0, 105.5, 13.55, 14.6, mat=1, r=1.0)
    mesh_obj("LidInside", ins, ["Pcb", "Hinge"], "LidCover")
    finish(OBJ["LidInside"], 35)
    return lid


SCREEN = (-150.8, 150.8, -101.83, 86.67)   # active area, closed lid (x0, x1, y_free, y_hinge)


def build_display():
    log("display")
    # Bezel glass: black, covering the lid's face outside the active area, its outer edge chamfered.
    ins = [((1.9, 1.9, 5.4), (12.3, 12.3, 12.3)), ((1.0, 1.0, 3.7), (13.2, 13.2, 12.7)), ((1.0, 1.0, 3.7), (13.5, 13.5, 13.5))]
    rings = [ring_pts(Y_FRONT, Y_LID_REAR, i, zsides(*z), nc=10) for i, z in reversed(ins)]
    bm = bmesh.new()
    vr = loft(bm, rings)
    bm.faces.new(vr[0])
    bm.faces.new(list(reversed(vr[-1])))
    bezel = mesh_obj("Bezel", bm, ["Bezel", "Camera", "Port"], "Bezel", smooth=None)
    hole = bmesh.new()
    x0, x1, y0, y1 = SCREEN
    box(hole, x0, x1, y0, y1, 11.0, 14.0, r=1.0, n=4)
    boolean(bezel, hole)
    finish(bezel, 30)

    # Camera bar, 5.2 mm below the free edge: RGB camera at the centre, LED +7, IR LED -26.6, IR camera -34.3,
    # microphones at -58.0 and +31.4 (all as seen with the lid open, i.e. +X to the user's right).
    cam = bmesh.new()
    y = Y_FRONT + 5.2
    z = LID_UNDER - 0.01
    for x, r_out, r_in in ((0.0, 1.9, 1.2), (-34.3, 2.1, 1.4), (-26.6, 1.0, 0.6), (7.0, 0.7, 0.45)):
        for rr, mat, dz in ((r_out, 2, 0.0), (r_in, 1, -0.004)):
            vs = [cam.verts.new((x + rr * math.cos(2 * math.pi * i / 24), y + rr * math.sin(2 * math.pi * i / 24), z + dz)) for i in range(24)]
            cam.faces.new(list(reversed(vs))).material_index = mat
    for x in (-58.0, 31.4):
        vs = [cam.verts.new((x + 0.45 * math.cos(2 * math.pi * i / 12), y + 0.45 * math.sin(2 * math.pi * i / 12), z)) for i in range(12)]
        cam.faces.new(list(reversed(vs))).material_index = 2
    mesh_obj("Webcam", cam, ["Bezel", "Camera", "Port"], "Bezel", weighted=False)

    # The OLED panel: its body behind the bezel, the active area raised into the bezel's window, and the Screen.
    pb = bmesh.new()
    box(pb, x0 - 2.0, x1 + 2.0, y0 - 2.0, y1 + 2.0, 13.5, 14.7, r=2.0)
    box(pb, x0 + 0.05, x1 - 0.05, y0 + 0.05, y1 - 0.05, 12.45, 13.55, r=0.95)
    mesh_obj("PanelBody", pb, ["Chip"], "Panel")
    finish(OBJ["PanelBody"], 35)
    sc = bmesh.new()
    uv = sc.loops.layers.uv.verify()
    sw, sh = x1 - x0, y1 - y0
    vs = [sc.verts.new((x, yy, 12.4)) for x, yy in ((x0, y0), (x0, y1), (x1, y1), (x1, y0))]
    f = sc.faces.new(vs)   # faces down when shut (toward the keys), toward the user when open
    for lp in f.loops:
        co = lp.vert.co
        lp[uv].uv = (min(1.0, max(0.0, round((co.x - x0) / sw, 6))), min(1.0, max(0.0, round((y1 - co.y) / sh, 6))))
    mesh_obj("Screen", sc, ["Screen"], "Panel", weighted=False)


# ================================================================================================ hinge
def build_hinge():
    log("hinge")
    bm = bmesh.new()
    n = 28
    splits = [-143.0, -129.0, -26.5, -13.8, 13.8, 26.5, 129.0, 143.0]
    r = 2.6
    for a, b in zip(splits, splits[1:]):
        x0, x1 = a + 0.2, b - 0.2
        rings = []
        for x, rr in ((x0, r - 0.25), (x0 + 0.25, r), (x1 - 0.25, r), (x1, r - 0.25)):
            rings.append([bm.verts.new((x, AXIS[0] + rr * math.cos(2 * math.pi * i / n), AXIS[1] + rr * math.sin(2 * math.pi * i / n))) for i in range(n)])
        for ra, rb in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    # brackets in the corners, under the deck, with their arms to the barrel's end knuckles
    for sx in (-1, 1):
        box(bm, sx * 141.0 - 11, sx * 141.0 + 11, 88.5, 101.2, DECK - 2.0, DECK - 0.95, r=1.5)
        box(bm, sx * 136.0 - 6, sx * 136.0 + 6, 100.0, AXIS[0], AXIS[1] - 1.6, AXIS[1] + 1.6, r=0.6)
        for x, y in ((136.1, 100.0), (133.0, 94.5), (147.8, 90.8)):
            cylinder(bm, sx * x, y, 1.6, DECK - 2.35, DECK - 2.0, 12, mat=1)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh_obj("HingeBarrel", bm, ["Hinge", "Steel"], "Hinge", smooth=None)
    finish(OBJ["HingeBarrel"], 35)
    # rear louvres under the barrel: black slats in a frame (the fin stacks' outlet)
    lv = bmesh.new()
    box(lv, -136.0, 136.0, 101.9, 102.3, SEAM + 0.05, 8.05)
    x = -135.0
    while x < 135.2:
        box(lv, x - 0.3, x + 0.3, 101.2, 103.0, SEAM + 0.1, 8.0)
        x += 1.5
    mesh_obj("RearLouvres", lv, ["Port"], "TopCase")
    finish(OBJ["RearLouvres"], 35)


# ================================================================================================ inside
BOARD_OUTLINE = [(-98, 3), (-114, 6), (-118, 9), (-128, 26), (-128, 41), (-122, 55), (-129, 66), (-130, 86), (-137, 86), (-137, 84),
                 (-133, 84), (-133, 83), (-139, 82), (-140, 87), (-151, 87), (-151, 85), (-148, 84), (-151, 82), (-151, 77), (-144, 77),
                 (-144, 68), (-150, 68), (-152, 61), (-143, 61), (-143, 45), (-152, 45), (-152, 29), (-147, 28), (-147, 26), (-150, 26),
                 (-150, 24), (-143, 24), (-143, 10), (-151, 10), (-151, 4), (-140, 4), (-140, -3), (-152, -3), (-152, -37), (-147, -37),
                 (-145, -33), (-131, -33), (-131, -35), (-135, -35), (-135, -37), (35, -37), (35, -34), (45, -34), (45, -37), (96, -37),
                 (96, -34), (117, -33), (126, -33), (128, -35), (147, -33), (147, -36), (152, -37), (153, 11), (151, 11), (151, 20),
                 (153, 20), (154, 41), (152, 41), (152, 47), (143, 47), (143, 61), (151, 61), (153, 87), (130, 87), (131, 68), (122, 61),
                 (133, 48), (135, 41), (136, 28), (125, 8), (104, 2), (91, 6), (81, 13), (75, 22), (67, 40), (60, 73), (54, 73), (53, 98),
                 (45, 98), (42, 95), (31, 95), (29, 91), (11, 91), (8, 98), (-8, 98), (-10, 91), (-29, 91), (-30, 97), (-32, 98), (-53, 98),
                 (-54, 73), (-60, 73), (-64, 46), (-73, 20), (-79, 12), (-88, 6)]
B_BOT, B_TOP = 6.4, 7.4       # the board: component side down
CPU = (-32.1, 10.4)
GPU = (23.5, 31.4)
FAN_L = (-101.4, 36.7)
FAN_R = (104.6, 35.8)
SSD = (59.0, 139.0, -33.75, -11.45)
WIFI = (-115.8, -81.7, -21.7, 0.6)


def build_board():
    log("board")
    bm = bmesh.new()
    pts = [(float(x), float(y)) for x, y in BOARD_OUTLINE]
    pts = ccw(pts)
    vb = [bm.verts.new((x, y, B_BOT)) for x, y in pts]
    vt = [bm.verts.new((x, y, B_TOP)) for x, y in pts]
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((vb[i], vb[j], vt[j], vt[i]))
    bm.faces.new(vt)
    bm.faces.new(list(reversed(vb)))
    board = mesh_obj("Board", bm, ["Board", "Copper"], "Board", smooth=None)
    holes = bmesh.new()
    ring_at = [(-141.6, -8.2), (0.0, -8.2), (141.6, -8.2), (-126.0, -30.0), (126.0, -30.0), (-46.0, 93.5), (46.0, 93.5),
               (-146.5, 80.5), (146.5, 80.5), (-60.0, -28.0), (60.0, -28.0), (-140.0, 40.0), (140.0, 40.0), (0.0, 94.0)]
    for x, y in ring_at:
        cylinder(holes, x, y, 1.0, B_BOT - 1, B_TOP + 1, 12)
    boolean(board, holes)
    finish(board, 30)

    p = bmesh.new()      # parts on the board: 0 Pcb (substrates), 1 Silicon, 2 Chip, 3 Copper, 4 Steel, 5 Label, 6 Fan(black)
    # CPU (FP8 package, long axis along X) and GPU (GB203) on the underside, dies facing the bottom cover.
    box(p, CPU[0] - 20, CPU[0] + 20, CPU[1] - 12.5, CPU[1] + 12.5, B_BOT - 1.1, B_BOT, mat=0, r=0.8)
    box(p, CPU[0] - 9.5, CPU[0] + 9.5, CPU[1] - 6.0, CPU[1] + 6.0, B_BOT - 1.7, B_BOT - 1.1, mat=1, r=0.3)
    for dx in (-14.5, 14.5):
        for dy in (-8, -4, 0, 4, 8):
            box(p, CPU[0] + dx - 1.0, CPU[0] + dx + 1.0, CPU[1] + dy - 0.6, CPU[1] + dy + 0.6, B_BOT - 1.45, B_BOT - 1.1, mat=2)
    box(p, GPU[0] - 18.75, GPU[0] + 18.75, GPU[1] - 18.75, GPU[1] + 18.75, B_BOT - 1.2, B_BOT, mat=0, r=0.8)
    box(p, GPU[0] - 9.75, GPU[0] + 9.75, GPU[1] - 9.75, GPU[1] + 9.75, B_BOT - 1.8, B_BOT - 1.2, mat=1, r=0.3)
    for i in range(4):
        for j in range(4):
            if 0 < i < 3 and 0 < j < 3:
                continue
            x = GPU[0] - 13.5 + i * 9
            y = GPU[1] - 13.5 + j * 9
            box(p, x - 1.2, x + 1.2, y - 0.8, y + 0.8, B_BOT - 1.55, B_BOT - 1.2, mat=2)
    # 16 GB GDDR7: 2 in front of the GPU, 4 down its right side, 2 behind it.
    vram = [(15.5, 5.15, 14, 12), (31.5, 5.15, 14, 12), (15.5, 57.65, 14, 12), (31.5, 57.65, 14, 12)]
    vram += [(49.75, y, 12, 14) for y in (8.9, 23.9, 38.9, 53.9)]
    for x, y, w, d in vram:
        box(p, x - w / 2, x + w / 2, y - d / 2, y + d / 2, B_BOT - 1.1, B_BOT, mat=2, r=0.3)
    # Power stages either side of the CPU (under the pin-fin plates), and the chokes you can see from below.
    for x in range(-50, -12, 8):
        for y in (CPU[1] - 17.5, CPU[1] + 18.0):
            box(p, x - 2.5, x + 2.5, y - 2.0, y + 2.0, B_BOT - 0.9, B_BOT, mat=2, r=0.2)
    for x, y, s, h in ((118.8, -3.8, 9.0, 3.4), (92.7, -6.0, 6.0, 3.0), (47.8, -22.6, 6.0, 3.0), (35.9, -21.8, 6.0, 3.0),
                       (23.9, -21.8, 6.0, 3.0), (-97.0, -26.0, 6.0, 3.0), (-107.0, -26.0, 6.0, 3.0), (126.0, -20.0, 5.0, 2.6),
                       (-128.0, -18.0, 5.0, 2.6), (-20.0, -24.0, 5.0, 2.6)):
        box(p, x - s / 2, x + s / 2, y - s / 2, y + s / 2, B_BOT - h, B_BOT, mat=4, r=0.5, ct=0.3, segs=2)
    # small parts scattered on the underside outside the heat sink
    import random
    rnd = random.Random(14)
    for _ in range(70):
        x = rnd.uniform(-150, 150)
        y = rnd.uniform(-36, 4)
        if abs(x - 99) < 42 and -35 < y < -10:
            continue
        if -117 < x < -80 and -23 < y < 2:
            continue
        if -60 < x < 60 and y > -12:
            continue
        w = rnd.choice((1.0, 1.6, 2.4, 3.2, 4.5))
        box(p, x - w / 2, x + w / 2, y - w * 0.35, y + w * 0.35, B_BOT - rnd.uniform(0.3, 1.0), B_BOT, mat=2 if w > 1.5 else 4)
    # connectors: battery (white, front centre), M.2 sockets, fans, woofers, the display's eDP (black foam), tweeters
    box(p, -6.0, 6.0, -36.5, -32.0, B_BOT - 2.4, B_BOT, mat=5, r=0.3)
    box(p, 55.1, 63.6, -33.4, -12.1, B_BOT - 2.2, B_BOT, mat=6, r=0.3)
    box(p, -85.8, -81.7, -21.7, 0.6, B_BOT - 2.2, B_BOT, mat=6, r=0.3)
    for x, y in ((128.5, -10.0), (-128.5, -10.0), (126.0, -32.5), (-126.0, -32.5), (-110.0, -33.0), (110.0, -33.0)):
        box(p, x - 3.0, x + 3.0, y - 1.6, y + 1.6, B_BOT - 1.8, B_BOT, mat=5, r=0.2)
    for x in (-40.0, 5.0):
        box(p, x - 6.0, x + 6.0, 90.5, 97.5, B_BOT - 2.0, B_BOT, mat=6, r=0.8)
    # copper rings round the screw holes, both faces
    for x, y in ring_at:
        for z, down in ((B_BOT - 0.04, True), (B_TOP + 0.04, False)):
            vo = [p.verts.new((x + 2.3 * math.cos(2 * math.pi * i / 16), y + 2.3 * math.sin(2 * math.pi * i / 16), z)) for i in range(16)]
            vi = [p.verts.new((x + 1.05 * math.cos(2 * math.pi * i / 16), y + 1.05 * math.sin(2 * math.pi * i / 16), z)) for i in range(16)]
            for i in range(16):
                j = (i + 1) % 16
                f = p.faces.new((vo[i], vi[i], vi[j], vo[j]) if down else (vo[i], vo[j], vi[j], vi[i]))
                f.material_index = 3
    # The ports' metal connectors on the board's arms (mid-mount, straddling the board).
    for side, ports in PORTS.items():
        sx = 1 if side == "R" else -1
        for name, yc, z0, z1, w, kind in ports:
            depth = {"DcIn": 10, "Hdmi": 12, "Usb4": 8, "UsbA": 14, "Jack": 12, "UsbC": 8, "MicroSd": 15}[name]
            x_out = sx * (HW - 2.4)
            x_in = x_out - sx * depth
            mat = 6 if name == "Jack" else 4
            box(p, min(x_out, x_in), max(x_out, x_in), yc - w / 2 - 0.4, yc + w / 2 + 0.4, z0 - 0.4, min(z1 + 0.4, GRILLE_Z - 0.65), mat=mat, r=0.5)
    # Top side (toward the keyboard): the four LPDDR5X packages behind the CPU, keyboard and touchpad connectors, ICs.
    for x in (-51.5, -38.5, -25.5, -12.5):
        box(p, x - 6.2, x + 6.2, 27.0, 42.0, B_TOP, B_TOP + 0.8, mat=2, r=0.3)
    for x in (-24.0, 18.0):
        box(p, x, x + 9.0, -33.0, -29.0, B_TOP, B_TOP + 1.0, mat=5, r=0.2)
    box(p, -5.0, 5.0, -36.0, -33.5, B_TOP, B_TOP + 0.9, mat=5)
    for x, y, w in ((-85, -20, 6), (-70, -10, 5), (80, -20, 7), (95, -28, 5), (30, 60, 6), (-30, 70, 6), (0, 80, 8),
                    (70, -5, 4), (-70, -28, 4), (110, -10, 5), (130, 10, 4), (-130, 10, 4)):
        box(p, x - w / 2, x + w / 2, y - w / 2, y + w / 2, B_TOP, B_TOP + 0.6, mat=2, r=0.2)
    ob = mesh_obj("BoardParts", p, ["Pcb", "Silicon", "Chip", "Copper", "Steel", "Label", "Fan"], "Board")
    finish(ob, 35)


def build_ssd():
    log("ssd")
    x0, x1, y0, y1 = SSD
    bm = bmesh.new()
    box(bm, x0 + 3.5, x1 - 0.3, y0 + 0.05, y1 - 0.05, 2.75, 4.85, mat=0, r=0.6, ct=0.25, cb=0.25, segs=2)   # foil sleeve
    box(bm, x0, x0 + 3.6, y0 + 0.4, y1 - 0.4, 3.95, 4.75, mat=1)        # PCB end in the socket
    for k in range(18):
        y = y0 + 1.6 + k * 1.05
        box(bm, x0 + 0.2, x0 + 2.4, y - 0.3, y + 0.3, 3.9, 3.96, mat=0)  # gold fingers (foil colour)
    cylinder(bm, x1 - 0.4, (y0 + y1) / 2, 1.8, 4.85, 5.4, 14, mat=2, ct=0.15)
    ob = mesh_obj("Ssd", bm, ["Foil", "Pcb", "Steel"], "Ssd")
    finish(ob, 35)


def build_wifi():
    log("wifi")
    x0, x1, y0, y1 = WIFI
    bm = bmesh.new()
    box(bm, x0, x1 - 4.1, y0, y1, 4.4, 5.2, mat=0, r=0.4)
    box(bm, x0 + 1.5, x1 - 5.5, y0 + 1.0, y1 - 1.0, 3.75, 4.4, mat=1, r=0.5)   # shield with its white label
    box(bm, x0 + 2.0, x1 - 6.0, y0 + 1.5, y1 - 1.5, 3.70, 3.76, mat=2, r=0.4)
    cylinder(bm, x0 + 0.6, (y0 + y1) / 2, 1.7, 5.2, 5.7, 12, mat=3)
    for k, (yy, mat) in enumerate(((y1 - 4.5, 4), (y1 - 9.0, 2))):
        cylinder(bm, x1 - 9.0, yy, 1.0, 3.3, 3.75, 10, mat=3)
        path = [(x1 - 9.0, yy, 3.0), (x1 - 14.0, yy + 4, 2.8), (-118.0, 6.0 + k, 2.6), (-131.5 - k, 14.0, 3.2), (-132.0 - k, 50.0, 3.4),
                (-131.0 - k, 84.0, 4.0), (-135.0 - k, 98.0, 6.0)]
        tube(bm, catmull(path, 3.0), 0.55, 6, mat=mat)
    ob = mesh_obj("Wifi", bm, ["Pcb", "Label", "Label", "Steel", "Fan"], "Wifi")
    finish(ob, 35)


def build_battery():
    log("battery")
    bm = bmesh.new()
    x0, x1, y0, y1 = -126.7, 126.7, -99.5, -37.5
    z0, z1 = 1.1, 8.7
    for a, b in ((x0, -1.2), (1.2, x1)):
        box(bm, a, b, y0, y1, z0, z1, mat=0, r=1.2, ct=0.9, cb=0.9, segs=3)
    box(bm, -1.3, 1.3, y0 + 1.0, y1 - 1.0, z0 + 0.6, z1 - 0.6, mat=0)
    for x, y in ((-78.4, -34.0), (80.9, -34.0), (-87.0, -102.7), (95.8, -102.7)):
        yy0, yy1 = (y1 - 0.5, y + 2.6) if y > y1 else (y - 2.6, y0 + 0.5)
        box(bm, x - 4.0, x + 4.0, yy0, yy1, z1 - 1.2, z1 - 0.6, mat=0, r=1.0)
        cylinder(bm, x, y, 1.7, z1 - 0.6, z1 - 0.25, 12, mat=2, ct=0.12)
    # the lead to the board and a blank white label on the underside
    box(bm, -4.5, 4.5, y1 - 0.5, -33.0, 2.0, 3.0, mat=0)
    box(bm, -112.0, -87.0, -96.0, -87.0, z0 - 0.05, z0, mat=1)
    ob = mesh_obj("Battery", bm, ["Battery", "Label", "Steel"], "Battery")
    finish(ob, 35)


def build_speakers():
    log("speakers")
    bm = bmesh.new()
    for sx in (-1, 1):
        rings = []
        for outer, z in ((150.2, 1.1), (150.6, 1.35), (153.6, 4.6), (153.6, 8.5), (153.0, 9.1)):
            inner = 129.9 if z in (1.1, 9.1) else 129.7
            xa, xb = sorted((sx * inner, sx * outer))
            rings.append([(x, y, z) for x, y in rrect((xa + xb) / 2, -68.7, xb - xa, 61.8 - (0.4 if z in (1.1, 9.1) else 0), 2.0, 3)])
        v = loft(bm, list(reversed(rings)))
        bm.faces.new(v[0])
        bm.faces.new(list(reversed(v[-1])))
        cx = sx * 140.25
        st = stadium(cx, -76.5, 33.5, 10.2, 8, along_x=False)
        vs = [bm.verts.new((x, y, 1.05)) for x, y in st]
        bm.faces.new(list(reversed(vs))).material_index = 1
        st2 = stadium(cx, -76.5, 30.0, 7.0, 8, along_x=False)
        vs2 = [bm.verts.new((x, y, 1.02)) for x, y in st2]
        bm.faces.new(list(reversed(vs2))).material_index = 2
        box(bm, sx * 142.0 - 8.0, sx * 142.0 + 8.0, -52.0, -44.0, 1.03, 1.1, mat=3)
    ob = mesh_obj("Woofers", bm, ["Fan", "Fan", "Port", "Label"], "Speakers")
    finish(ob, 35)
    tw = bmesh.new()
    for sx in (-1, 1):
        cx = sx * 145.6
        box(tw, cx - 4.8, cx + 4.8, -22.0, 3.0, B_TOP + 0.15, GRILLE_Z - 0.75, mat=0, r=1.2, ct=0.3, segs=2)
        st = stadium(cx, -9.5, 19.0, 6.0, 6, along_x=False)
        vs = [tw.verts.new((x, y, GRILLE_Z - 0.745)) for x, y in st]
        tw.faces.new(vs).material_index = 1
    ob = mesh_obj("Tweeters", tw, ["Fan", "Port"], "Tweeters")
    finish(ob, 35)


# ------------------------------------------------------------------------------------------------ cooling
PIPE_A = [(-130, 89), (-87, 89), (-73, 86), (-61, 79), (-53, 68), (-50, 56), (-50, 30), (-42, 16), (-34, 15), (-20, 17), (-6, 30),
          (8, 36), (35, 37), (46, 41), (53, 52), (60, 74), (70, 86), (88, 89), (130, 89)]
PIPE_B = [(-130, 79), (-87, 79), (-74, 74), (-66, 63), (-64, 40), (-62, 23), (-54, 13), (-41, 6), (-25, 6), (-10, 16), (4, 26),
          (35, 27), (48, 31), (55, 41), (66, 71), (82, 77), (130, 79)]
PIPE_C = [(-58, -31), (-66, -18), (-70, 0), (-68, 18), (-58, 36), (-40, 44), (0, 45), (40, 46)]
PIPE_D = [(9, -1), (40, 4), (54, 12), (57, 24), (57, 60), (50, 72), (20, 74), (-20, 73), (-51, 68)]
FINS = (54.9, 129.3, 73.5, 97.8)


def build_cooling():
    log("cooling")
    bm = bmesh.new()
    flat_pipe(bm, PIPE_A, 8.0, 2.6, 2.2)
    flat_pipe(bm, PIPE_B, 10.0, 2.6, 2.2)
    flat_pipe(bm, PIPE_C, 6.0, 1.8, 0.0)
    flat_pipe(bm, PIPE_D, 6.0, 1.8, 0.0)
    # Cold plates on the CPU and GPU, and the pin-fin covers over the VRAM and power stages.
    box(bm, -54.0, -10.0, -14.0, 26.0, 3.5, 4.6, r=2.0, ct=0.3)
    box(bm, -6.0, 55.0, -6.0, 52.0, 3.5, 4.6, r=2.0, ct=0.3)
    pins = []
    for x0, x1, y0, y1 in ((-3.0, 49.0, 53.5, 72.3), (-49.0, -5.0, 47.0, 67.0), (-49.0, -6.0, 26.0, 43.0)):
        box(bm, x0, x1, y0, y1, 4.1, 5.1, r=1.6, ct=0.3)
        pins.append((x0, x1, y0, y1))
    for x0, x1, y0, y1 in pins:
        j = 0
        y = y0 + 1.8
        while y < y1 - 1.5:
            x = x0 + 1.8 + (1.5 if j % 2 else 0.0)
            while x < x1 - 1.5:
                cylinder(bm, x, y, 0.55, 2.6, 4.12, 6)
                x += 3.0
            y += 2.6
            j += 1
    # spring screws 1 to 8 on the plates
    for x, y in ((-46.1, 29.1), (-18.1, 29.1), (-46.1, -8.3), (-18.1, -8.3), (-0.4, 64.1), (47.4, 64.1), (-0.4, -1.3), (47.4, -1.3)):
        cylinder(bm, x, y, 2.2, 3.0, 3.6, 14)
        cylinder(bm, x, y, 1.75, 2.5, 3.0, 14, mat=1)
    # blank white label on the heat sink
    box(bm, 18.0, 38.0, 13.0, 23.0, 3.42, 3.5, mat=2)
    # Fin stacks at the rear: thin black fins with a top plate; pipes A and B run through them.
    for sx in (-1, 1):
        fx0, fx1 = sorted((sx * FINS[0], sx * FINS[1]))
        n = int((fx1 - fx0) / 1.1)
        for k in range(n + 1):
            x = fx0 + k * (fx1 - fx0) / n
            box(bm, x - 0.1, x + 0.1, FINS[2], FINS[3], -0.6, 7.6, mat=3)
        box(bm, fx0 - 0.2, fx1 + 0.2, FINS[2], FINS[3], 7.6, 8.0, mat=3, r=0.6)
        box(bm, fx0 - 0.2, fx1 + 0.2, FINS[2], FINS[2] + 1.0, -0.6, 7.6, mat=3)
    ob = mesh_obj("Cooling", bm, ["HeatPipe", "Steel", "Label", "Fin"], "Cooling")
    finish(ob, 40)


def build_fan(side):
    """Housing (black, dual inlet) plus the impeller: 84 thin blades with bent tips and an inner ring of 42."""
    sx = -1 if side == "L" else 1
    c = FAN_L if side == "L" else FAN_R
    name = f"Fan{side}"
    log(name)
    xa, xb = (60.0, 135.0) if sx > 0 else (-129.0, -61.0)
    ya, yb = (3.0, 73.0) if sx > 0 else (4.0, 73.0)
    corner_l = 26.0 if sx > 0 else 20.0
    corner_r = 20.0 if sx > 0 else 26.0
    pts = [(xa, yb)]
    pts += arc(xa + corner_l, ya + corner_l, corner_l, math.pi, 1.5 * math.pi, 12)
    pts += arc(xb - corner_r, ya + corner_r, corner_r, 1.5 * math.pi, 2 * math.pi, 12)
    pts += [(xb, yb)]
    P = ccw(pts)
    hz0, hz1 = -0.6, 7.2
    bm = bmesh.new()
    # plates (bottom and top) with their inlets
    for z0, z1, rin in ((hz0, hz0 + 0.4, 21.0), (hz1 - 0.4, hz1, 19.0)):
        ring_in = [(c[0] + rin * math.cos(2 * math.pi * i / 48), c[1] + rin * math.sin(2 * math.pi * i / 48)) for i in range(48)]
        for z, up in ((z0, False), (z1, True)):
            vo = [bm.verts.new((x, y, z)) for x, y in P]
            vi = [bm.verts.new((x, y, z)) for x, y in ring_in]
            before = set(bm.faces)
            _bridge_loops(bm, vo, vi)
            new = [f for f in bm.faces if f not in before]
            for f in new:
                f.normal_update()
                if (f.normal.z > 0) != up:
                    f.normal_flip()
        vi0 = [bm.verts.new((x, y, z0)) for x, y in ring_in]
        vi1 = [bm.verts.new((x, y, z1)) for x, y in ring_in]
        for i in range(48):
            j = (i + 1) % 48
            bm.faces.new((vi0[i], vi1[i], vi1[j], vi0[j]))
    # wall round the outline, open at the outlet (the rear edge, toward the fin stack)
    for k in range(len(P)):
        a, b = Vector(P[k]), Vector(P[(k + 1) % len(P)])
        if abs(a.y - yb) < 0.01 and abs(b.y - yb) < 0.01:
            continue
        d = (b - a)
        if d.length < 1e-6:
            continue
        nrm = Vector((-d.y, d.x)).normalized() * 0.6
        q = [a, b, b + nrm, a + nrm]
        vs = [bm.verts.new((v.x, v.y, hz0)) for v in q] + [bm.verts.new((v.x, v.y, hz1)) for v in q]
        for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)):
            bm.faces.new([vs[i] for i in f])
    ears = [(137.5, 61.5), (139.0, 13.5), (95.0, 1.0)] if sx > 0 else [(-136.0, 61.0), (-137.0, 14.0), (-97.0, 2.0)]
    for x, y in ears:
        cylinder(bm, x, y, 2.6, hz0, hz0 + 0.8, 14)
        cylinder(bm, x, y, 1.6, hz0 - 0.3, hz0, 12, mat=1)
    tube(bm, [(xb - 4 if sx > 0 else xa + 4, ya + 6, 2.0), (sx * 127.0, -2.0, 3.0), (sx * 128.5, -9.0, 4.5)], 0.7, 6)
    housing = mesh_obj(f"{name}_Housing", bm, ["Fan", "Steel"], name)
    finish(housing, 35)

    rot = bmesh.new()
    cylinder(rot, c[0], c[1], 13.2, 0.25, 6.3, 48, ct=0.5, segs=2)
    # blank white sticker on the hub's underside (the real one carries a code and text; left blank)
    qx = c[0] - 4.5 * sx
    box(rot, qx - 3.5, qx + 3.5, c[1] - 3.5, c[1] + 3.5, 0.19, 0.26, mat=1)
    vo = [rot.verts.new((c[0] + 20.45 * math.cos(2 * math.pi * i / 84), c[1] + 20.45 * math.sin(2 * math.pi * i / 84), 6.0)) for i in range(84)]
    vi = [rot.verts.new((c[0] + 13.0 * math.cos(2 * math.pi * i / 84), c[1] + 13.0 * math.sin(2 * math.pi * i / 84), 6.0)) for i in range(84)]
    vo2 = [rot.verts.new((v.co.x, v.co.y, 6.3)) for v in vo]
    vi2 = [rot.verts.new((v.co.x, v.co.y, 6.3)) for v in vi]
    for i in range(84):
        j = (i + 1) % 84
        rot.faces.new((vo[i], vi[i], vi[j], vo[j]))
        rot.faces.new((vo2[i], vo2[j], vi2[j], vi2[i]))
        rot.faces.new((vo[i], vo[j], vo2[j], vo2[i]))

    def blade(theta0, r0, r1, sweep, t0, t1, z0, z1, bend):
        cen = []
        m = 6
        for k in range(m + 1):
            s = k / m
            r = r0 + (r1 - r0) * s
            th = theta0 + sx * sweep * s ** 1.15 + (sx * bend * (s - 0.82) / 0.18 if s > 0.82 else 0.0)
            cen.append(Vector((c[0] + r * math.cos(th), c[1] + r * math.sin(th))))
        left, right = [], []
        for k, p in enumerate(cen):
            t = (cen[min(k + 1, m)] - cen[max(k - 1, 0)]).normalized()
            nrm = Vector((t.y, -t.x))
            w = (t0 + (t1 - t0) * k / m) / 2
            left.append(p + nrm * w)
            right.append(p - nrm * w)
        outline_ = [(v.x, v.y) for v in left] + [(v.x, v.y) for v in reversed(right)]
        prism(rot, outline_, z0, z1)
    for i in range(84):
        blade(2 * math.pi * i / 84, 15.4, 20.3, math.radians(24), 0.24, 0.12, 0.55, 6.0, math.radians(9))
    for i in range(42):
        blade(2 * math.pi * (i + 0.5) / 42, 12.9, 15.5, math.radians(14), 0.38, 0.3, 0.6, 6.0, 0.0)
    rotor = mesh_obj(f"{name}_Blades", rot, ["Fan", "Label"], name)
    finish(rotor, 40)
    return housing, rotor


# ================================================================================================ assembly
def bake_tilt():
    """Rest the body on its feet (rotate about X), scale mm to cm, bake into mesh data; returns the body->world matrix."""
    S = Matrix.Scale(0.1, 4)
    R = Matrix.Rotation(TILT, 4, "X")
    M = R @ S
    bpy.context.view_layer.update()
    zmin = 1e9
    for ob in OBJ.values():
        mw = M @ ob.matrix_world
        for v in ob.data.vertices:
            zmin = min(zmin, (mw @ v.co).z)
    T = Matrix.Translation((0, 0, -zmin))
    W = T @ M
    for ob in OBJ.values():
        loc = ob.matrix_world.translation.copy()
        new_loc = W @ loc
        ob.data.transform(R @ S)
        ob.matrix_world = Matrix.Translation(new_loc)
        ob.data.update()
    bpy.context.view_layer.update()
    return W


def build_all():
    reset()
    make_materials()
    build_top_case()
    build_grilles()
    build_ports()
    build_power_key()
    build_keys()
    build_touchpad()
    build_keyboard_module()
    build_hinge()
    build_bottom_cover()
    build_battery()
    build_board()
    build_ssd()
    build_wifi()
    build_cooling()
    build_fan("L")
    build_fan("R")
    build_speakers()
    build_lid()
    build_display()
    return bake_tilt()


def empty(name, loc):
    e = link(bpy.data.objects.new(name, None))
    e.empty_display_size = 1.0
    e.location = loc
    bpy.context.view_layer.update()
    return e


def parent_keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def bbox_centre(obs):
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in obs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    return (lo + hi) / 2


def assemble(W):
    log("assemble")
    bpy.context.view_layer.update()
    by_part = {}
    for name, ob in OBJ.items():
        by_part.setdefault(META[name]["part"], []).append(ob)
    groups = {g: empty(g, (0, 0, 0)) for g in ("BottomGroup", "InsideGroup", "TopGroup")}
    hinge = empty("LidHinge", W @ Vector((0.0, AXIS[0], AXIS[1])))
    parts = {}

    def part(pname, parent, origin_body=None):
        obs = by_part.get(pname, [])
        loc = W @ Vector(origin_body) if origin_body is not None else bbox_centre(obs)
        e = empty(f"Part_{pname}", loc)
        parent_keep(e, parent)
        for o in obs:
            parent_keep(o, e)
        parts[pname] = e
        return e

    part("BottomCover", groups["BottomGroup"])
    for p in ("Battery", "Board", "Ssd", "Wifi", "Cooling", "Speakers"):
        part(p, groups["InsideGroup"])
    for side, c in (("L", FAN_L), ("R", FAN_R)):
        e = part(f"Fan{side}", groups["InsideGroup"], (c[0], c[1], 3.3))
        rot = empty(f"Fan{side}_Rotor", W @ Vector((c[0], c[1], 3.3)))
        parent_keep(rot, e)
        parent_keep(OBJ[f"Fan{side}_Blades"], rot)
    part("Tweeters", parts["Speakers"])
    tc = part("TopCase", groups["TopGroup"])
    part("KeyboardModule", tc)
    part("Touchpad", groups["TopGroup"])
    kb = empty("Part_Keyboard", (0, 0, 0))
    parent_keep(kb, groups["TopGroup"])
    for o in by_part["Keyboard"]:
        parent_keep(o, kb)
    part("Hinge", groups["TopGroup"])
    for p in ("LidCover", "Panel", "Bezel"):
        part(p, hinge)

    # Anchors, on the visible face of what each names.
    anchors = {
        "Battery": ("Battery", (0.0, -68.5, 8.7)),
        "Board": ("Board", (100.0, -22.0, B_TOP)),
        "Cpu": ("Board", (CPU[0], CPU[1], B_BOT - 1.7)),
        "Gpu": ("Board", (GPU[0], GPU[1], B_BOT - 1.8)),
        "Ram": ("Board", (-32.0, 34.5, B_TOP + 0.8)),
        "Ssd": ("Ssd", ((SSD[0] + SSD[1]) / 2, (SSD[2] + SSD[3]) / 2, 2.75)),
        "Wifi": ("Wifi", ((WIFI[0] + WIFI[1]) / 2 - 2.0, (WIFI[2] + WIFI[3]) / 2, 3.7)),
        "Cooling": ("Cooling", (-(FINS[0] + FINS[1]) / 2, (FINS[2] + FINS[3]) / 2, 8.0)),
        "Fans": ("FanR", (FAN_R[0], FAN_R[1], 7.2)),
        "Speakers": ("Speakers", (-141.65, -68.7, 9.1)),
        "Tweeters": ("Tweeters", (-145.6, -9.5, GRILLE_Z - 0.75)),
    }
    for key, (pname, pos) in anchors.items():
        a = empty(f"Anchor_{key}", W @ Vector(pos))
        parent_keep(a, parts[pname])
    bpy.context.view_layer.update()
    return hinge


def export(path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.context.scene.objects:
        if o.type in ("MESH", "EMPTY") and not o.name.startswith("Preview"):
            o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(OBJ.values()))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_materials="EXPORT", export_texcoords=True, export_normals=True)
    log("EXPORTED", path, os.path.getsize(path))


# ================================================================================================ previews
def preview_rig():
    scn = gpu_cycles(48)
    scn.render.film_transparent = False
    scn.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.86, 0.87, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    scn.world = world
    floor = link(bpy.data.objects.new("PreviewFloor", bpy.data.meshes.new("PreviewFloor")))
    fb = bmesh.new()
    s = 300
    vs = [fb.verts.new(p) for p in ((-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0))]
    fb.faces.new(vs)
    fb.to_mesh(floor.data)
    fb.free()
    floor.data.materials.append(material("PreviewDesk", srgb("#8f8d88"), roughness=0.9))
    for name, loc, rot, energy, size in (("PreviewKey", (-60, -70, 90), (40, 0, -40), 9000, 60),
                                         ("PreviewFill", (70, 40, 60), (-35, 30, 0), 2500, 80),
                                         ("PreviewRim", (0, 80, 30), (-70, 0, 180), 2500, 60),
                                         ("PreviewUnder", (0, 0, -90), (180, 0, 0), 4000, 120)):
        L = bpy.data.lights.new(name, "AREA")
        L.energy = energy
        L.size = size
        o = link(bpy.data.objects.new(name, L))
        o.location = loc
        o.rotation_euler = tuple(math.radians(a) for a in rot)
    cam = link(bpy.data.objects.new("PreviewCam", bpy.data.cameras.new("PreviewCam")))
    scn.camera = cam
    return scn, cam, floor


def look_at(cam, pos, target, lens=60, ortho=None, up="Y"):
    cam.location = pos
    d = Vector(target) - Vector(pos)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = ortho
    else:
        cam.data.type = "PERSP"
        cam.data.lens = lens
    cam.data.clip_start = 0.5
    cam.data.clip_end = 2000


def render(path, size=(1600, 1000), samples=48):
    scn = bpy.context.scene
    scn.render.resolution_x, scn.render.resolution_y = size
    scn.cycles.samples = samples
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    log("RENDERED", path)


def set_hidden(names):
    for o in bpy.context.scene.objects:
        if not o.name.startswith("Preview"):
            o.hide_render = False
    for n in names:
        o = bpy.data.objects.get(n)
        if o is None:
            continue
        o.hide_render = True
        for c in o.children_recursive:
            c.hide_render = True


def previews(hinge, which):
    out = os.path.join(REPO, ".cache", "v5", "laptop")
    os.makedirs(out, exist_ok=True)
    scn, cam, floor = preview_rig()
    open_rx = math.radians(-112)
    views = {
        "closed34": dict(lid=0, cam=((-38, -46, 30), (0, 0, 0.9)), lens=55),
        "closed34r": dict(lid=0, cam=((40, -44, 18), (0, 0, 0.9)), lens=55),
        "nbcclosed": dict(lid=0, cam=((-30, -34, 44), (1.5, 1.0, 0.0)), lens=42),
        "frontasus": dict(lid=math.radians(-118), cam=((0, -95, 21), (0, 0, 9.5)), lens=60),
        "open": dict(lid=open_rx, cam=((-30, -62, 32), (0, 2, 7)), lens=50),
        "front": dict(lid=open_rx, cam=((0, -80, 18), (0, 0, 9)), lens=60),
        "lidtop": dict(lid=0, cam=((0, 0, 120), (0, 0, 0)), ortho=33),
        "deck": dict(lid=math.radians(-180), cam=((0, 0, 120), (0, 0, 0)), ortho=34, hide_floor=True),
        "left": dict(lid=0, cam=((-120, 0, 0.9), (0, 0, 0.9)), ortho=23.5, up="Z"),
        "right": dict(lid=0, cam=((120, 0, 0.9), (0, 0, 0.9)), ortho=23.5, up="Z"),
        "rear": dict(lid=0, cam=((0, 120, 0.9), (0, 0, 0.9)), ortho=33, up="Z"),
        "openside": dict(lid=open_rx, cam=((-120, 0, 8), (0, 0, 8)), ortho=34, up="Z"),
        "bottom": dict(lid=0, cam=((0, 0, -120), (0, 0, 0)), ortho=33, hide_floor=True),
        "inside": dict(lid=0, cam=((0, 0, -120), (0, 0, 0)), ortho=33, hide=["BottomGroup"], hide_floor=True),
        "insidetop": dict(lid=0, cam=((0, 0, 120), (0, 0, 0)), ortho=33, hide=["TopGroup", "LidHinge"], hide_floor=True),
        "topcaseinside": dict(lid=0, cam=((0, 0, -120), (0, 0, 0)), ortho=33, hide=["BottomGroup", "InsideGroup"], hide_floor=True),
        "exploded": dict(lid=math.radians(-100), cam=((-46, -64, 52), (0, 0, 7)), lens=45, explode=True),
        "keys": dict(lid=open_rx, cam=((-8, -22, 22), (-2, 3, 1)), lens=50),
        "hinge": dict(lid=open_rx, cam=((-25, 18, 6), (-14, 10.5, 1.0)), lens=70),
        "rearcorner": dict(lid=0, cam=((-30, 30, 4), (-12, 10, 0.8)), lens=70),
        "lidinside": dict(lid=math.radians(-95), cam=((-14, -60, 22), (0, 9, 11)), lens=50, hide=["Part_Panel", "Part_Bezel"]),
        "hingeopen": dict(lid=math.radians(-112), cam=((-34, 28, 9), (-13, 10.0, 1.2)), lens=80),
    }
    for name in which:
        v = views[name]
        hinge.rotation_euler.x = v["lid"]
        set_hidden(v.get("hide", []))
        floor.hide_render = bool(v.get("hide_floor"))
        groups = {g: bpy.data.objects[g] for g in ("BottomGroup", "InsideGroup", "TopGroup")}
        base = {g: o.location.copy() for g, o in groups.items()}
        hloc = hinge.location.copy()
        if v.get("explode"):
            groups["InsideGroup"].location.z += 5.5
            groups["TopGroup"].location.z += 12.0
            hinge.location.z += 13.0
            hinge.location.y -= 5.0
        bpy.context.view_layer.update()
        pos, tgt = v["cam"]
        look_at(cam, pos, tgt, v.get("lens", 50), v.get("ortho"), v.get("up", "Y"))
        size = (1600, 1000)
        if v.get("ortho"):
            size = (2000, 1420) if name in ("lidtop", "bottom", "inside", "insidetop", "deck", "topcaseinside") else size
        if name in ("left", "right", "rear"):
            size = (2600, 300)
        if name == "openside":
            size = (1600, 1300)
        render(os.path.join(out, f"{name}.png"), size, 40 if v.get("ortho") else 64)
        for g, o in groups.items():
            o.location = base[g]
        hinge.location = hloc
        hinge.rotation_euler.x = 0


def stats():
    tris = 0
    verts = 0
    for ob in OBJ.values():
        me = ob.data
        verts += len(me.vertices)
        tris += sum(len(p.vertices) - 2 for p in me.polygons)
    log("objects", len(OBJ), "verts", verts, "tris", tris, "keys", sum(1 for n in OBJ if n.startswith("Key_")))


if __name__ == "__main__":
    W = build_all()
    hinge = assemble(W)
    stats()
    out_raw = os.path.join(REPO, ".cache", "v5", "models", "laptop.glb")
    export(out_raw)
    if "--preview" in ARGV:
        sel = [a.split("=", 1)[1].split(",") for a in ARGV if a.startswith("--views=")]
        which = sel[0] if sel else ["closed34", "open", "lidtop", "bottom", "left", "right", "inside", "deck", "exploded"]
        previews(hinge, which)

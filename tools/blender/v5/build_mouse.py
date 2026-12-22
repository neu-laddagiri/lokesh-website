"""
His mouse: ASUS ROG Keris II Ace, Moonlight White. No logos.

Size from ASUS's spec page: 121 x 67 x 42 mm. Shape measured from ASUS's own product photos (the black colourway,
which shares the shell, segments cleanly against white): the top view gives the outline's half-width along the length
on each side, the left-side view gives the height along the length. Features from the white photos: two main buttons
split down the centre by a narrow strip that holds the wheel, the buttons' back edge across the mouse at 40% of its
length, a seam under each button along the flanks, a dark gap across the nose with USB-C below it, two long side
buttons high on the left flank, fine slanted grip lines low on both flanks, and a translucent treaded wheel that lights.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_mouse.py -- [--preview]

1 unit = 1 cm, Z up, resting on Z = 0, the front (buttons) toward +Y, the left flank at -X. Objects: Shell, Seams (role
Seam), Gap, Ribs, Wheel (origin on its axle, so the site can spin it; role Wheel, UV.x around it), SideButtons (role
Rubber), Port, Feet.
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from desk_common import REPO, link, material, reset, srgb, studio_preview  # noqa: E402

L = 12.1
HALF = L / 2
RIM = 1.2  # the flanks rise straight to here, then roll over into the dome
BASE = 0.07  # the shell's underside sits on the feet
WIDTH_SCALE = 6.7 / 6.63  # the photo's widest point to the spec's 67 mm

# Measured: t runs from the nose (0) to the tail (1); half-widths in cm from the top view, left and right of the
# centre; heights in cm from the side view (scaled so the hump is the spec's 4.2 cm).
T = np.linspace(0, 1, 25)
W_LEFT = np.array([0.54, 2.72, 3.09, 3.08, 3.09, 3.09, 3.05, 3.03, 3.08, 3.06, 3.07, 3.09, 3.09, 3.09, 3.12, 3.17, 3.23, 3.29, 3.32, 3.29, 3.15, 2.92, 2.55, 1.93, 0.31])
W_RIGHT = np.array([0.4, 2.18, 2.72, 2.89, 2.95, 2.95, 2.98, 2.98, 2.98, 3.0, 3.03, 3.06, 3.12, 3.17, 3.23, 3.29, 3.32, 3.26, 3.17, 3.03, 2.83, 2.55, 2.21, 1.62, 0.2])
HEIGHT = np.array([1.52, 2.01, 2.36, 2.68, 3.17, 3.39, 3.47, 3.69, 3.88, 4.01, 4.12, 4.17, 4.2, 4.15, 4.09, 3.96, 3.82, 3.63, 3.39, 3.12, 2.76, 2.38, 1.95, 1.46, 0.73])

SEAM_T = 0.40  # the buttons' back edge
WHEEL_T = 0.2  # the wheel's centre
STRIP = 0.42  # half-width of the centre strip between the buttons


def t_of(y):
    return np.clip((HALF - y) / L, 0, 1)


def denoise(v, passes=2):
    """The photo measurements wobble by a pixel or two: a light [1 2 1] smoothing, ends kept."""
    v = v.astype(float).copy()
    for _ in range(passes):
        v[1:-1] = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4
    return v


W_LEFT, W_RIGHT, HEIGHT = denoise(W_LEFT), denoise(W_RIGHT), denoise(HEIGHT)


def smooth(t, values):
    """A Catmull-Rom spline through the stations: continuous slope, so the dome has no ripples between stations."""
    t = np.clip(t, 0, 1)
    n = len(T) - 1
    f = t * n
    i = np.clip(np.floor(f).astype(int), 0, n - 1)
    u = f - i
    v = np.concatenate([[2 * values[0] - values[1]], values, [2 * values[-1] - values[-2]]])
    p0, p1, p2, p3 = v[i], v[i + 1], v[i + 2], v[i + 3]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u**2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u**3)


def half_width(y, side):
    t = t_of(y)
    w = smooth(t, W_LEFT if side < 0 else W_RIGHT) * WIDTH_SCALE
    # The measurements already round the nose and tail; only the last sliver closes to a point.
    e = np.clip(1 - np.abs((t - 0.5) * 2) ** 14.0, 0, 1) ** (1 / 14.0)
    return np.maximum(w * (0.6 + 0.4 * e), 0.05)


def spine(y):
    return smooth(t_of(y), HEIGHT)


def height(x, y):
    w = half_width(y, -1 if x < 0 else 1)
    u = np.clip(np.abs(x) / w, 0, 1)
    h = spine(y)
    return RIM + (h - RIM) * np.clip(1 - u**2.4, 0, 1) ** 0.55


def outline(n=200):
    """The footprint as a closed loop, counter-clockwise from the tail, denser near the ends."""
    s = np.linspace(0, 2 * np.pi, n, endpoint=False)
    y = -HALF * np.cos(s)
    side = np.where(np.sin(s) >= 0, 1, -1)
    x = side * np.array([half_width(yy, sd) for yy, sd in zip(y, side)])
    return np.stack([x, y], axis=1)


def ribbon(bm, points, width=0.05, lift=0.01, surface=True, normal=None):
    """
    A thin strip along points (x, y) on the shell's surface, or along given (x, y, z) points. The strip lies flat on
    the dome; given a wall's outward `normal` (a function of the point), it lies on that wall instead.
    """
    pts = []
    for p in points:
        if surface:
            x, y = p
            pts.append(Vector((x, y, float(height(x, y)) + lift)))
        else:
            pts.append(Vector(p))
    rows = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        d = b - a
        if d.length < 1e-6:
            continue
        d.normalize()
        side = normal(p).cross(d) if normal else d.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = Vector((1, 0, 0))
        side = side.normalized() * (width / 2)
        rows.append((bm.verts.new(p - side), bm.verts.new(p + side)))
    for (a0, a1), (b0, b1) in zip(rows[:-1], rows[1:]):
        bm.faces.new((a0, b0, b1, a1))


def mesh_object(name, bm, mat, smooth_shade=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if smooth_shade:
        for p in me.polygons:
            p.use_smooth = True
    ob.data.materials.append(mat)
    return ob


def build():
    reset()
    M = {
        "Shell": material("Shell", srgb("#f4f3f0"), roughness=0.6),
        "Seam": material("Seam", srgb("#9f9e99"), roughness=0.7),
        "Gap": material("Gap", srgb("#2a2a2c"), roughness=0.6),
        "Ribs": material("Ribs", srgb("#dcdbd6"), roughness=0.75),
        "Wheel": material("Wheel", srgb("#eaf2ff"), roughness=0.3),
        "Rubber": material("Rubber", srgb("#eeede9"), roughness=0.55),
        "Port": material("Port", srgb("#1b1b1c"), roughness=0.5),
        "Feet": material("Feet", srgb("#e9e8e4"), roughness=0.25),
    }
    objs = []

    # ---------- the shell: a dome over the measured footprint, straight flanks, a flat underside ----------
    ring = outline(320)
    rings = 56
    c = np.array([0.0, -0.4])
    bm = bmesh.new()
    grid = []
    for k in range(rings + 1):
        r = (k / rings) ** 0.8
        row = []
        for p in ring:
            q = c + r * (p - c)
            row.append(bm.verts.new((float(q[0]), float(q[1]), float(height(q[0], q[1])))))
        grid.append(row)
    n = len(ring)
    centre = bm.verts.new((float(c[0]), float(c[1]), float(height(c[0], c[1]))))
    for i in range(n):
        bm.faces.new((centre, grid[1][i], grid[1][(i + 1) % n]))
    for k in range(1, rings):
        for i in range(n):
            bm.faces.new((grid[k][i], grid[k + 1][i], grid[k + 1][(i + 1) % n], grid[k][(i + 1) % n]))
    top = grid[rings]
    low = []
    for p in ring:
        q = c + (p - c) * (1 - 0.03)
        low.append(bm.verts.new((float(q[0]), float(q[1]), BASE)))
    for i in range(n):
        bm.faces.new((top[i], low[i], low[(i + 1) % n], top[(i + 1) % n]))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    shell = mesh_object("Shell", bm, M["Shell"], smooth_shade=True)
    objs.append(shell)

    y_seam = HALF - SEAM_T * L
    y_wheel = HALF - WHEEL_T * L

    # ---------- seams: the centre strip, the buttons' back edge, and a seam under each button on the flanks ----------
    sb = bmesh.new()
    wheel_lo, wheel_hi = y_wheel - 1.25, y_wheel + 1.25
    for sx in (-STRIP, STRIP):
        ys = np.linspace(y_seam + 0.06, HALF - 0.15, 60)
        ribbon(sb, [(sx, y) for y in ys if not (wheel_lo < y < wheel_hi)], width=0.045)
        ribbon(sb, [(sx, y) for y in np.linspace(wheel_lo, wheel_hi, 30)], width=0.045)
    # The back edge: across the mouse, bowed a little toward the tail in the middle.
    for side in (-1, 1):
        w = float(half_width(y_seam, side))
        xs = np.linspace(0, side * (w - 0.08), 40)
        ribbon(sb, [(x, y_seam - 0.18 * (1 - (x / w) ** 2)) for x in xs], width=0.05)
    # Under each button along the flank, from the nose back to the back edge.
    for side in (-1, 1):
        pts = []
        for y in np.linspace(y_seam, HALF - 0.35, 40):
            w = float(half_width(y, side))
            pts.append((side * (w * 0.9), y))
        ribbon(sb, pts, width=0.045)
    seams = mesh_object("Seams", sb, M["Seam"])
    objs.append(seams)

    # ---------- the gap across the nose, between the buttons and the base: a dark band on the nose wall ----------
    gb = bmesh.new()
    front = sorted((p for p in ring if p[1] > HALF - 1.45), key=lambda p: p[0])
    nose = Vector((0, HALF - 2.2, 0))
    pts = [(float(p[0]) * 1.004, float(nose.y + (p[1] - nose.y) * 1.004), 1.0) for p in front]
    ribbon(gb, pts, width=0.13, surface=False, normal=lambda q: Vector((q.x, q.y - nose.y, 0)).normalized())
    gap = mesh_object("Gap", gb, M["Gap"])
    objs.append(gap)

    # ---------- grip lines: fine slanted ribs low on both flanks ----------
    rb = bmesh.new()
    for side in (-1, 1):
        for k in range(42):
            t = 0.3 + 0.55 * k / 41
            y = HALF - t * L
            w = float(half_width(y, side))
            a = (side * (w * 0.985 + 0.01), y + 0.25, 0.32)
            b = (side * (w * 0.985 + 0.01), y - 0.3, 1.0)
            ribbon(rb, [a, b], width=0.035, surface=False, normal=lambda p, sd=side: Vector((sd, 0, 0)))
    ribs = mesh_object("Ribs", rb, M["Ribs"])
    objs.append(ribs)

    # ---------- the wheel: translucent, treaded, on an axle across the mouse ----------
    radius, thick = 1.02, 0.62
    wz = float(spine(y_wheel)) - radius + 0.24
    wb = bmesh.new()
    seg = 64
    uv = wb.loops.layers.uv.verify()
    rims = []
    for xx in (-thick / 2, -thick / 2 + 0.08, thick / 2 - 0.08, thick / 2):
        rr = radius - (0.07 if abs(xx) > thick / 2 - 0.01 else 0.0)
        ring_v = []
        for i in range(seg):
            a = i / seg * math.tau
            # A soft tread: the rolling face swells slightly at every other segment.
            bump = 0.025 if (i % 2 == 0 and abs(xx) < thick / 2 - 0.01) else 0.0
            ring_v.append(wb.verts.new((xx, y_wheel + (rr + bump) * math.cos(a), wz + (rr + bump) * math.sin(a))))
        rims.append(ring_v)
    for j in range(len(rims) - 1):
        for i in range(seg):
            f = wb.faces.new((rims[j][i], rims[j][(i + 1) % seg], rims[j + 1][(i + 1) % seg], rims[j + 1][i]))
            for lp, uu in zip(f.loops, (i / seg, (i + 1) / seg, (i + 1) / seg, i / seg)):
                lp[uv].uv = (uu, j / (len(rims) - 1))
    for ring_v in (rims[0], rims[-1]):
        cvert = wb.verts.new((ring_v[0].co.x, y_wheel, wz))
        for i in range(seg):
            f = wb.faces.new((cvert, ring_v[i], ring_v[(i + 1) % seg]))
            for lp in f.loops:
                lp[uv].uv = (i / seg, 0.5)
    bmesh.ops.recalc_face_normals(wb, faces=wb.faces[:])
    wheel = mesh_object("Wheel", wb, M["Wheel"], smooth_shade=True)
    objs.append(wheel)

    # ---------- side buttons: two long rounded buttons high on the left flank ----------
    caps = []
    for t0, t1 in ((0.18, 0.31), (0.32, 0.45)):
        yc = HALF - (t0 + t1) / 2 * L
        length = (t1 - t0) * L - 0.12
        w = float(half_width(yc, -1))
        u = 0.9
        zc = RIM + (float(spine(yc)) - RIM) * (1 - u**2.4) ** 0.55
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-w * u - 0.06, yc, zc))
        cap = bpy.context.active_object
        cap.scale = (0.2, length, 0.52)
        # Scale only: transform_apply applies location and rotation too unless told not to.
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        b = cap.modifiers.new("b", "BEVEL")
        b.width = 0.18
        b.segments = 5
        bpy.ops.object.modifier_apply(modifier="b")
        # Tilt with the flank as it rolls into the dome (about the button's own centre, the object's origin).
        cap.rotation_euler = (0, math.radians(-28), 0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
        for p in cap.data.polygons:
            p.use_smooth = True
        cap.data.materials.append(M["Rubber"])
        caps.append(cap)
    bpy.ops.object.select_all(action="DESELECT")
    for cp in caps:
        cp.select_set(True)
    bpy.context.view_layer.objects.active = caps[0]
    bpy.ops.object.join()
    caps[0].name = "SideButtons"
    objs.append(caps[0])

    # ---------- USB-C under the gap, and the feet ----------
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, HALF - 0.08, 0.62))
    port = bpy.context.active_object
    port.name = "Port"
    port.scale = (0.86, 0.2, 0.28)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = port.modifiers.new("b", "BEVEL")
    b.width = 0.12
    b.segments = 4
    bpy.ops.object.modifier_apply(modifier="b")
    port.data.materials.append(M["Port"])
    objs.append(port)

    fb = bmesh.new()
    for x0, y0, w, d in ((0, 4.9, 3.2, 0.55), (0, -5.0, 2.6, 0.55)):
        bmesh.ops.create_cube(fb, size=1.0, matrix=Matrix.Translation((x0, y0, BASE / 2)) @ Matrix.Diagonal((w, d, BASE, 1)))
    feet = mesh_object("Feet", fb, M["Feet"])
    objs.append(feet)

    # The wheel's origin on its axle, so the site can spin it.
    bpy.context.view_layer.objects.active = wheel
    bpy.ops.object.select_all(action="DESELECT")
    wheel.select_set(True)
    bpy.context.scene.cursor.location = (0, y_wheel, wz)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return objs


objs = build()
bpy.context.view_layer.update()
out_raw = os.path.join(REPO, ".cache", "v5", "models", "mouse.glb")
os.makedirs(os.path.dirname(out_raw), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=out_raw, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_materials="EXPORT")
print("EXPORTED", out_raw, os.path.getsize(out_raw), "faces", sum(len(o.data.polygons) for o in objs))
if "--preview" in sys.argv:
    studio_preview(os.path.join(REPO, ".cache", "v5", "mouse-preview.png"), objs, size=(1200, 900), samples=48, zoom=1.0)
    studio_preview(os.path.join(REPO, ".cache", "v5", "mouse-top.png"), objs, size=(900, 900), samples=32, top=True, zoom=1.0)
    # A left-side view and a front three-quarter, as ASUS photographs it.
    scene = bpy.context.scene
    for name, loc, look in (("mouse-side", (-30, 0, 2.2), (0, 0, 2.0)), ("mouse-front", (-14, 20, 12), (0, 0.5, 1.6))):
        cam = scene.camera
        cam.location = loc
        d = Vector(look) - Vector(loc)
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = 85
        scene.render.filepath = os.path.join(REPO, ".cache", "v5", f"{name}.png")
        bpy.ops.render.render(write_still=True)

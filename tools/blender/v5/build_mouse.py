"""
His mouse: ASUS ROG Keris II Ace, white. No logos.

Size from ASUS's spec page: 121 x 67 x 42 mm. Shape from its product photos: an egg-shaped outline that is widest
behind the middle, a hump behind the middle, two main buttons split down the centre, a scroll wheel that lights up,
two side buttons on the left, USB-C at the front.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_mouse.py -- [--preview]

1 unit = 1 cm, Z up, resting on Z = 0, the front (buttons) toward +Y. Objects: Shell, Seams, Wheel (origin on its
axle, so the site can spin it), SideButtons, Port, Feet.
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
RIM = 1.25  # where the steep sides turn into the dome
BASE = 0.07  # the shell's underside sits on the feet


def smooth_interp(y, ys, vs):
    """Monotone-ish smooth interpolation (cosine between knots)."""
    y = np.clip(y, ys[0], ys[-1])
    i = np.searchsorted(ys, y, side="right") - 1
    i = np.clip(i, 0, len(ys) - 2)
    t = (y - ys[i]) / (ys[i + 1] - ys[i])
    t = (1 - np.cos(t * np.pi)) / 2
    return vs[i] * (1 - t) + vs[i + 1] * t


# Half-width across the mouse along its length (back -6.05 to front +6.05), from the top-view photo.
W_Y = np.array([-HALF, -5.2, -4.0, -2.4, -0.6, 1.2, 3.0, 4.6, HALF])
W_V = np.array([2.2, 2.95, 3.3, 3.35, 3.12, 2.88, 2.72, 2.6, 2.35])
# Height of the spine (the centre line), from the side photo: low at the back, a hump behind the middle, sloping
# to the buttons' front lip.
H_Y = np.array([-HALF, -5.0, -3.4, -1.8, -0.3, 1.5, 3.2, 4.8, HALF])
H_V = np.array([1.45, 2.6, 3.85, 4.2, 4.05, 3.55, 3.0, 2.55, 2.1])


def half_width(y):
    b = smooth_interp(y, W_Y, W_V)
    # Round the ends: a superellipse in y.
    e = np.clip(1 - np.abs(y / HALF) ** 2.6, 0, 1) ** (1 / 2.6)
    return b * e


def height(x, y):
    w = np.maximum(half_width(y), 1e-4)
    t = np.clip(np.abs(x) / w, 0, 1)
    spine = smooth_interp(y, H_Y, H_V)
    return RIM + (spine - RIM) * np.clip(1 - t ** 3.2, 0, 1) ** 0.5


def outline(n=160):
    """The footprint as a closed loop, counter-clockwise, denser near the ends."""
    s = np.linspace(0, 2 * np.pi, n, endpoint=False)
    y = -HALF * np.cos(s)
    side = np.where(np.sin(s) >= 0, 1, -1)
    x = side * half_width(y)
    return np.stack([x, y], axis=1)


def build():
    reset()
    M = {
        "Shell": material("Shell", srgb("#f3f2ef"), roughness=0.62),
        "Seam": material("Seam", srgb("#b9b8b3"), roughness=0.7),
        "Wheel": material("Wheel", srgb("#ffd21f"), roughness=0.35),
        "Rubber": material("Rubber", srgb("#d7d6d2"), roughness=0.85),
        "Port": material("Port", srgb("#1b1b1c"), roughness=0.5),
        "Feet": material("Feet", srgb("#e9e8e4"), roughness=0.25),
    }
    objs = []

    # ---------- the shell: a dome over the footprint, a steep skirt, a flat underside ----------
    ring = outline(160)
    rings = 30
    c = np.array([0.0, -0.6])
    bm = bmesh.new()
    grid = []
    for k in range(rings + 1):
        r = (k / rings) ** 0.85
        row = []
        for p in ring:
            q = c + r * (p - c)
            z = float(height(q[0], q[1]))
            row.append(bm.verts.new((float(q[0]), float(q[1]), z)))
        grid.append(row)
    n = len(ring)
    centre = bm.verts.new((float(c[0]), float(c[1]), float(height(c[0], c[1]))))
    for i in range(n):
        bm.faces.new((centre, grid[1][i], grid[1][(i + 1) % n]))
    for k in range(1, rings):
        for i in range(n):
            bm.faces.new((grid[k][i], grid[k + 1][i], grid[k + 1][(i + 1) % n], grid[k][(i + 1) % n]))
    # Skirt: straight down from the rim with a slight inward taper, then the underside.
    top = grid[rings]
    low = []
    for p in ring:
        d = p - c
        q = c + d * (1 - 0.035)
        low.append(bm.verts.new((float(q[0]), float(q[1]), BASE)))
    for i in range(n):
        bm.faces.new((top[i], low[i], low[(i + 1) % n], top[(i + 1) % n]))
    bm.faces.new(list(reversed(low)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new("Shell")
    bm.to_mesh(me)
    bm.free()
    shell = link(bpy.data.objects.new("Shell", me))
    for p in me.polygons:
        p.use_smooth = True
    shell.data.materials.append(M["Shell"])
    objs.append(shell)

    # ---------- seams: the centre split between the buttons and the buttons' back edge ----------
    sb = bmesh.new()

    def ribbon(points, width=0.055, lift=0.012):
        pts = [Vector((x, y, float(height(x, y)) + lift)) for x, y in points]
        verts = []
        for i, p in enumerate(pts):
            a = pts[max(0, i - 1)]
            b = pts[min(len(pts) - 1, i + 1)]
            d = (b - a).normalized()
            side = Vector((-d.y, d.x, 0)).normalized() * (width / 2)
            verts.append((sb.verts.new(p - side), sb.verts.new(p + side)))
        for (a0, a1), (b0, b1) in zip(verts[:-1], verts[1:]):
            sb.faces.new((a0, b0, b1, a1))

    seam_y = 1.25
    ribbon([(0.0, y) for y in np.linspace(seam_y + 0.05, HALF - 0.12, 40) if not (1.7 < y < 3.75)])
    # The buttons' back edge: a shallow arc across the mouse.
    xs = np.linspace(-2.75, 2.75, 50)
    ribbon([(x, seam_y - 0.55 * (x / 2.75) ** 2) for x in xs])
    # The wheel slot, an outline around the wheel.
    slot = [(0.45 * math.cos(a), 2.72 + 1.05 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48)]
    ribbon(slot, width=0.06)
    me = bpy.data.meshes.new("Seams")
    sb.to_mesh(me)
    sb.free()
    seams = link(bpy.data.objects.new("Seams", me))
    seams.data.materials.append(M["Seam"])
    objs.append(seams)

    # ---------- the wheel: lit, on an axle across the mouse ----------
    wy = 2.72
    wz = float(height(0, wy)) - 0.45
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.82, depth=0.62, location=(0, wy, wz), rotation=(0, math.pi / 2, 0))
    wheel = bpy.context.active_object
    wheel.name = "Wheel"
    bev = wheel.modifiers.new("b", "BEVEL")
    bev.width = 0.08
    bev.segments = 3
    bpy.ops.object.modifier_apply(modifier="b")
    for p in wheel.data.polygons:
        p.use_smooth = True
    wheel.data.materials.append(M["Wheel"])
    objs.append(wheel)

    # ---------- side buttons (left side): two rounded capsules on the flank ----------
    caps = []
    for i, y0 in enumerate((0.35, 2.2)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(-float(half_width(y0)) - 0.03, y0, 2.3))
        cap = bpy.context.active_object
        cap.scale = (0.22, 1.55, 0.5)
        bpy.ops.object.transform_apply(scale=True)
        b = cap.modifiers.new("b", "BEVEL")
        b.width = 0.2
        b.segments = 5
        bpy.ops.object.modifier_apply(modifier="b")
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

    # ---------- USB-C at the front, and the feet ----------
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, HALF - 0.12, 0.95))
    port = bpy.context.active_object
    port.name = "Port"
    port.scale = (0.9, 0.2, 0.3)
    bpy.ops.object.transform_apply(scale=True)
    b = port.modifiers.new("b", "BEVEL")
    b.width = 0.12
    b.segments = 4
    bpy.ops.object.modifier_apply(modifier="b")
    port.data.materials.append(M["Port"])
    objs.append(port)

    fb = bmesh.new()
    for x0, y0, w, d in ((0, 4.9, 3.2, 0.55), (0, -5.0, 2.6, 0.55)):
        bmesh.ops.create_cube(fb, size=1.0, matrix=Matrix.Translation((x0, y0, BASE / 2)) @ Matrix.Diagonal((w, d, BASE, 1)))
    me = bpy.data.meshes.new("Feet")
    fb.to_mesh(me)
    fb.free()
    feet = link(bpy.data.objects.new("Feet", me))
    feet.data.materials.append(M["Feet"])
    objs.append(feet)

    # The wheel's origin on its axle.
    bpy.context.view_layer.objects.active = wheel
    bpy.ops.object.select_all(action="DESELECT")
    wheel.select_set(True)
    bpy.context.scene.cursor.location = (0, wy, wz)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return objs


objs = build()
bpy.context.view_layer.update()
out_raw = os.path.join(REPO, ".cache", "v5", "models", "mouse.glb")
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=out_raw, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_materials="EXPORT")
print("EXPORTED", out_raw, os.path.getsize(out_raw), "faces", sum(len(o.data.polygons) for o in objs))
if "--preview" in sys.argv:
    studio_preview(os.path.join(REPO, ".cache", "v5", "mouse-preview.png"), objs, size=(1200, 900), samples=48, zoom=1.0)
    studio_preview(os.path.join(REPO, ".cache", "v5", "mouse-top.png"), objs, size=(900, 900), samples=32, top=True, zoom=1.0)

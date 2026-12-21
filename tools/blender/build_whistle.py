"""
A referee's pea whistle, lying on its side as it would on a desk, with a
short black cord. Centimetres; lowest point on Z = 0.

    blender --background --factory-startup --python tools/blender/build_whistle.py -- [preview.png]
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

D.reset()
R = 1.0  # barrel radius
T = 1.3  # barrel thickness (the whistle's width, lying down)

chrome = D.material("Chrome", (0.86, 0.87, 0.9), metallic=1.0, roughness=0.13)
dark = D.material("Bore", (0.02, 0.02, 0.02), roughness=0.6)
cord_mat = D.material("Cord", D.srgb("#151515"), roughness=0.72, sheen=0.4)

# Barrel: a short cylinder lying flat (axis = Z).
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=R, depth=T, location=(0, 0, T / 2))
barrel = bpy.context.active_object
barrel.name = "Whistle"
# Stamped halves: the faces roll over into the wall instead of a machined edge.
D.bevel(barrel, 0.34, segments=8, angle=30)
D.apply_all(barrel)

# Mouthpiece: a tapered rounded box running from the barrel's top edge.
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts:
    x = v.co.x  # -0.5 (mouth end) .. +0.5 (barrel end)
    v.co.x = -1.75 + x * 3.0  # spans -3.25 .. -0.25
    taper = 0.82 if x < 0 else 1.0
    v.co.y = 0.58 + v.co.y * 0.84 * taper
    v.co.z = T / 2 + v.co.z * 0.92 * taper
mouth = D.mesh_object("Mouthpiece", bm)
D.bevel(mouth, 0.16, segments=5)

# Air slot on the top edge where mouthpiece meets barrel.
bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.05, 1.0, T / 2))
slot = bpy.context.active_object
slot.scale = (0.75, 0.42, 0.62)
D.bevel(slot, 0.05, segments=2)

# Opening at the mouth end.
bpy.ops.mesh.primitive_cube_add(size=1, location=(-3.3, 0.58, T / 2))
bore = bpy.context.active_object
bore.scale = (0.5, 0.36, 0.3)

# Join barrel and mouthpiece, then cut the slot and the bore.
D.apply_all(mouth)
bpy.ops.object.select_all(action="DESELECT")
mouth.select_set(True)
barrel.select_set(True)
bpy.context.view_layer.objects.active = barrel
bpy.ops.object.join()
D.add_modifier(barrel, "REMESH", mode="VOXEL", voxel_size=0.035, use_smooth_shade=True)
D.apply_all(barrel)
D.boolean(barrel, slot)
D.boolean(barrel, bore)
D.apply_all(barrel)
D.add_modifier(barrel, "SMOOTH", factor=0.6, iterations=2)
D.apply_all(barrel)
D.add_modifier(barrel, "DECIMATE", ratio=0.07)
D.apply_all(barrel)
D.shade_smooth(barrel, angle=50)
D.assign(barrel, chrome)

# A flat tab on the back of the barrel; the ring passes through it.
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
for v in bm.verts:
    v.co.x *= 0.62
    v.co.y *= 0.5
    v.co.z *= 0.22
lug = D.mesh_object("Tab", bm)
lug.location = (1.02, -0.5, T / 2)
lug.rotation_euler = (0, 0, math.radians(-30))
D.bevel(lug, 0.08, segments=3)
D.apply_all(lug)
D.shade_smooth(lug, angle=40)
D.assign(lug, chrome)
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.46, minor_radius=0.085, major_segments=64, minor_segments=16, location=(1.32, -0.74, 0.085)
)
ring = bpy.context.active_object
ring.name = "Ring"
D.assign(ring, chrome)

# The cord: a tidy loop from the ring, lying on the desk.
curve = bpy.data.curves.new("CordCurve", "CURVE")
curve.dimensions = "3D"
curve.bevel_depth = 0.11
curve.bevel_resolution = 2
curve.resolution_u = 12
sp = curve.splines.new("BEZIER")
pts = [(1.75, -0.92), (2.9, -1.75), (4.25, -1.35), (4.7, 0.05), (4.0, 1.25), (2.75, 1.4), (1.95, 0.6), (1.55, -0.45)]
sp.bezier_points.add(len(pts) - 1)
for bp, (x, y) in zip(sp.bezier_points, pts):
    bp.co = (x, y, 0.11)
    bp.handle_left_type = bp.handle_right_type = "AUTO"
cord = D.link(bpy.data.objects.new("Cord", curve))
bpy.context.view_layer.objects.active = cord
cord.select_set(True)
bpy.ops.object.convert(target="MESH")
cord = bpy.context.active_object
D.shade_smooth(cord, angle=60)
D.assign(cord, cord_mat)

parts = [barrel, lug, ring, cord]
D.drop_to_desk(parts)

bpy.context.view_layer.update()
from mathutils import Vector as _V
_pts = [o.matrix_world @ _V(c) for o in parts for c in o.bound_box]
print("BBOX x", min(p.x for p in _pts), max(p.x for p in _pts), "y", min(p.y for p in _pts), max(p.y for p in _pts), "z", max(p.z for p in _pts))
print("BARREL", tuple(round(v, 3) for v in barrel.location), "RING", tuple(round(v, 3) for v in ring.location))
out = os.path.join(D.REPO, "public", "v4", "models", "whistle.glb")
D.export_glb(parts, out, webp=False)

a = D.args()
if a:
    D.studio_preview(a[0], parts, top=False)
    if len(a) > 1:
        D.studio_preview(a[1], parts, top=True)

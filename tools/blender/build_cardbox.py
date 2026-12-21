"""
The steel card-file box for chapter D (the index box), shell only: floor,
sloped side walls, front wall with a thumb notch, back wall, and a rolled
rim along every top edge. Powder-coated, with baked ambient occlusion
exported as the glTF occlusion map.

Dimensions must match BOX and BOX_OUTER in
src/components/v4/chapters/index-box/index-data.ts (centimetres):
innerW 13.5, wall 0.14, floor 0.16, frontH 3.4, backH 5.6, and the inside
length frontGap + (items - 1) * pitch + backGap = 2.5 + 23 * 0.62 + 2.4.

Blender Z up; +Y here is the front (glTF turns it into three's -Z).

    blender --background --factory-startup --python tools/blender/build_cardbox.py -- [preview.png]
"""

import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

INNER_W = 13.5
WALL = 0.14
FLOOR = 0.16
FRONT_H = 3.4
BACK_H = 5.6
ITEMS = 24  # 5 term guides + 19 course cards
INNER_L = 2.5 + (ITEMS - 1) * 0.62 + 2.4
W = INNER_W + 2 * WALL
L = INNER_L + 2 * WALL
NOTCH_HALF, NOTCH_DEPTH = 1.55, 0.78
RIM = 0.15

D.reset()


def prism(name, x0, x1, y0, y1, z_front, z_back, z0=0.0):
    """A solid whose top slopes from the front (+y) down... from z_back at y0 to z_front at y1."""
    bm = bmesh.new()
    pts = [(y1, z0), (y0, z0), (y0, z_back), (y1, z_front)]
    left = [bm.verts.new((x0, y, z)) for y, z in pts]
    right = [bm.verts.new((x1, y, z)) for y, z in pts]
    bm.faces.new(left[::-1])
    bm.faces.new(right)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((left[i], left[j], right[j], right[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return D.mesh_object(name, bm)


# Outer solid, then hollow it out (the cavity stops at the floor).
shell = prism("CardBox", -W / 2, W / 2, -L / 2, L / 2, FRONT_H, BACK_H)
cavity = prism("Cavity", -W / 2 + WALL, W / 2 - WALL, -L / 2 + WALL, L / 2 - WALL, 20, 20, z0=FLOOR)
D.boolean(shell, cavity)
D.apply_all(shell)

# Thumb notch: a cylinder across the front wall, as in the site's procedural box.
r = (NOTCH_HALF**2 + NOTCH_DEPTH**2) / (2 * NOTCH_DEPTH)
cz = FRONT_H - NOTCH_DEPTH + r
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r, depth=1.0, location=(0, L / 2, cz))
notch = bpy.context.active_object
notch.rotation_euler = (math.radians(90), 0, 0)
D.boolean(shell, notch)
D.apply_all(shell)

# Pressed-steel corners: round the vertical outside edges and soften the rest.
D.bevel(shell, 0.06, segments=3, angle=40)
D.apply_all(shell)

# Rolled rim: one bead swept along the whole top edge, dipping through the notch.
xr = W / 2 - WALL / 2
yf = L / 2 - WALL / 2
yb = -L / 2 + WALL / 2
zf = FRONT_H - 0.04
zb = BACK_H - 0.04
path = []
for i in range(7):
    path.append((xr - (xr - NOTCH_HALF) * i / 6, yf, zf))
a0 = math.atan2(FRONT_H - cz, NOTCH_HALF)
a1 = math.atan2(FRONT_H - cz, -NOTCH_HALF)
for i in range(1, 24):
    t = a0 + (a1 - a0) * i / 24
    path.append((math.cos(t) * r, yf, cz + math.sin(t) * r - 0.04))
for i in range(7):
    path.append((-NOTCH_HALF - (xr - NOTCH_HALF) * i / 6, yf, zf))
for i in range(1, 12):
    s = i / 12
    path.append((-xr, yf + (yb - yf) * s, zf + (zb - zf) * s))
for i in range(13):
    path.append((-xr + 2 * xr * i / 12, yb, zb))
for i in range(1, 12):
    s = i / 12
    path.append((xr, yb + (yf - yb) * s, zb + (zf - zb) * s))
curve = bpy.data.curves.new("RimCurve", "CURVE")
curve.dimensions = "3D"
curve.bevel_depth = RIM
curve.bevel_resolution = 3
sp = curve.splines.new("POLY")
sp.points.add(len(path) - 1)
for p, (x, y, z) in zip(sp.points, path):
    p.co = (x, y, z, 1)
sp.use_cyclic_u = True
rim = D.link(bpy.data.objects.new("Rim", curve))
bpy.context.view_layer.objects.active = rim
rim.select_set(True)
bpy.ops.object.convert(target="MESH")
rim = bpy.context.active_object

# One object, one powder-coat material.
bpy.ops.object.select_all(action="DESELECT")
rim.select_set(True)
shell.select_set(True)
bpy.context.view_layer.objects.active = shell
bpy.ops.object.join()
D.shade_smooth(shell, angle=35)

coat = D.material("PowderCoat", D.srgb("#2a2c31"), roughness=0.5, coat=0.45, coat_roughness=0.3)
D.assign(shell, coat)

# UVs for the AO bake.
bpy.ops.object.select_all(action="DESELECT")
shell.select_set(True)
bpy.context.view_layer.objects.active = shell
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.02)
bpy.ops.object.mode_set(mode="OBJECT")

# A floor under the box so the bake darkens where the box meets the desk too.
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
ground = bpy.context.active_object
ground.hide_render = False

D.gpu_cycles(128)
scn = bpy.context.scene
scn.render.bake.margin = 8
scn.world = bpy.data.worlds.new("W")
scn.world.light_settings.distance = 2.2
img = bpy.data.images.new("cardbox-ao", 1024, 1024, alpha=False)
img.colorspace_settings.name = "Non-Color"
nt = coat.node_tree
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = img
nt.nodes.active = tex
bpy.ops.object.select_all(action="DESELECT")
shell.select_set(True)
bpy.context.view_layer.objects.active = shell
bpy.ops.object.bake(type="AO")
img.file_format = "WEBP"
scn.render.image_settings.quality = 85
img.filepath_raw = os.path.join(D.REPO, "public", "v4", "textures", "cardbox-ao.webp")
img.save()
print("BAKED", img.filepath_raw, os.path.getsize(img.filepath_raw))

# Export the AO as glTF's occlusion map: a "glTF Material Output" group with an Occlusion input.
group = bpy.data.node_groups.get("glTF Material Output") or bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
if not any(getattr(i, "name", "") == "Occlusion" for i in group.interface.items_tree):
    group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
gnode = nt.nodes.new("ShaderNodeGroup")
gnode.node_tree = group
sep = nt.nodes.new("ShaderNodeSeparateColor")
nt.links.new(tex.outputs["Color"], sep.inputs["Color"])
nt.links.new(sep.outputs[0], gnode.inputs["Occlusion"])

bpy.data.objects.remove(ground)
D.export_glb([shell], os.path.join(D.REPO, "public", "v4", "models", "cardbox.glb"), webp=True)
print("DIMS", round(W, 3), round(L, 3))

a = D.args()
if a:
    D.studio_preview(a[0], [shell], size=(1200, 900), top=False, samples=96, zoom=1.15)

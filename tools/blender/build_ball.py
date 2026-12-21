"""
A tennis ball, 6.7 cm across: the seam is a real groove carved into a dense
sphere, the felt is fuzz on top, and both are baked onto a light sphere for
the web (colour and normal maps). The ball is centred on the origin so the
site can roll it; the site lifts it by its radius.

    blender --background --factory-startup --python tools/blender/build_ball.py -- [preview.png]
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

D.reset()
R = 3.35
TEX = os.path.join(D.REPO, "public", "v4", "textures")
os.makedirs(TEX, exist_ok=True)

# The seam: the classic closed curve on a sphere, z as the pole axis so it
# stays within 60 degrees of the equator (matches the site's old painter).
t = np.linspace(0, 2 * np.pi, 3000, endpoint=False)
a, b = 0.75, 0.25
seam = np.stack(
    [a * np.cos(t) + b * np.cos(3 * t), a * np.sin(t) - b * np.sin(3 * t), 2 * np.sqrt(a * b) * np.sin(2 * t)], 1
)
seam /= np.linalg.norm(seam, axis=1, keepdims=True)

# High-poly sphere carved along the seam.
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1.0)
co = np.array([v.co[:] for v in bm.verts], dtype=np.float32)
co /= np.linalg.norm(co, axis=1, keepdims=True)
best = np.full(len(co), -1.0, dtype=np.float32)
for i in range(0, len(co), 8192):
    best[i : i + 8192] = (co[i : i + 8192] @ seam.T.astype(np.float32)).max(1)
dist = np.arccos(np.clip(best, -1, 1)) * R  # cm along the surface to the seam
half = 0.13  # half-width of the groove
groove = np.where(dist < half, 0.055 * (0.5 + 0.5 * np.cos(np.pi * dist / half)), 0.0)
rad = R - groove
for v, c, r in zip(bm.verts, co, rad):
    v.co = (c[0] * r, c[1] * r, c[2] * r)

# Colour per vertex: the white rubber seam, felt everywhere else.
col_layer = bm.loops.layers.color.new("Col")
felt = np.array([0.62, 0.78, 0.05, 1.0])  # linear optic yellow
white = np.array([0.86, 0.86, 0.8, 1.0])
mix = np.clip((dist - 0.07) / 0.05, 0, 1)
vcols = white[None, :] * (1 - mix[:, None]) + felt[None, :] * mix[:, None]
for f in bm.faces:
    for loop in f.loops:
        loop[col_layer] = vcols[loop.vert.index].tolist()
high = D.mesh_object("BallHigh", bm)
for p in high.data.polygons:
    p.use_smooth = True

# Felt fuzz: fine displacement on top of the carved shape.
tex = bpy.data.textures.new("Fuzz", "CLOUDS")
tex.noise_scale = 0.045
tex.noise_depth = 2
disp = high.modifiers.new("Fuzz", "DISPLACE")
disp.texture = tex
disp.strength = 0.022
disp.mid_level = 0.5

hm = bpy.data.materials.new("BallHigh")
hm.use_nodes = True
vc = hm.node_tree.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"
hm.node_tree.links.new(vc.outputs["Color"], hm.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
D.assign(high, hm)

# Low-poly target with equirectangular UVs.
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=R)
low = bpy.context.active_object
low.name = "TennisBall"
for p in low.data.polygons:
    p.use_smooth = True

ball = bpy.data.materials.new("TennisFelt")
ball.use_nodes = True
nt = ball.node_tree
pr = nt.nodes["Principled BSDF"]
pr.inputs["Roughness"].default_value = 0.92
if "Sheen Weight" in pr.inputs:
    pr.inputs["Sheen Weight"].default_value = 1.0
    pr.inputs["Sheen Roughness"].default_value = 0.6
    pr.inputs["Sheen Tint"].default_value = (1.0, 1.0, 0.82, 1.0)
D.assign(low, ball)

color_img = bpy.data.images.new("tennis-color", 2048, 1024, alpha=False)
normal_img = bpy.data.images.new("tennis-normal", 2048, 1024, alpha=False)
normal_img.colorspace_settings.name = "Non-Color"
cnode = nt.nodes.new("ShaderNodeTexImage")
cnode.image = color_img
nnode = nt.nodes.new("ShaderNodeTexImage")
nnode.image = normal_img

D.gpu_cycles(8)
scn = bpy.context.scene
bake = scn.render.bake
bake.use_selected_to_active = True
bake.cage_extrusion = 0.12
bake.max_ray_distance = 0.3
bake.margin = 6
bpy.ops.object.select_all(action="DESELECT")
high.select_set(True)
low.select_set(True)
bpy.context.view_layer.objects.active = low

nt.nodes.active = cnode
bake.use_pass_direct = False
bake.use_pass_indirect = False
bake.use_pass_color = True
bpy.ops.object.bake(type="DIFFUSE")
nt.nodes.active = nnode
bake.normal_space = "TANGENT"
bpy.ops.object.bake(type="NORMAL")

for img, name in ((color_img, "tennis-color"), (normal_img, "tennis-normal")):
    img.file_format = "WEBP"
    img.filepath_raw = os.path.join(TEX, f"{name}.webp")
    scn.render.image_settings.quality = 84
    img.save()
    print("BAKED", img.filepath_raw, os.path.getsize(img.filepath_raw), "bytes")

# Wire the baked maps into the exported material.
nt.links.new(cnode.outputs["Color"], pr.inputs["Base Color"])
nm = nt.nodes.new("ShaderNodeNormalMap")
nm.inputs["Strength"].default_value = 1.0
nt.links.new(nnode.outputs["Color"], nm.inputs["Color"])
nt.links.new(nm.outputs["Normal"], pr.inputs["Normal"])

high.hide_set(True)
high.hide_render = True
D.export_glb([low], os.path.join(D.REPO, "public", "v4", "models", "ball.glb"), webp=True)

a = D.args()
if a:
    low.location.z = R
    D.studio_preview(a[0], [low], size=(900, 900), top=False, samples=96, zoom=2.4)

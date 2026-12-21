"""
The catch tray for chapter B (the funnel): a walnut frame with a felt floor.
Three walls and a low front lip the counters are pushed over. Wood grain and
ambient occlusion are baked to textures.

Dimensions must match DIMS.tray in
src/components/v4/chapters/funnel/funnel-layout.ts (centimetres):
w 47, d 25, wall 1.0, height 1.3, lipT 0.3, lipH 0.45, floor 0.2.
Origin: centre of the footprint, bottom face. Blender +Y is the front (the
lip side), which glTF turns into three's -Z.

    blender --background --factory-startup --python tools/blender/build_tray.py -- [preview.png]
"""

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

W, DEP, WALL, H, LIP_T, LIP_H, FLOOR = 47.0, 25.0, 1.0, 1.3, 0.3, 0.45, 0.2

D.reset()


def block(name, x0, x1, y0, y1, z0, z1, bev=0.1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.active_object
    o.name = name
    o.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(scale=True)
    if bev:
        D.bevel(o, bev, segments=3, angle=60)
        D.apply_all(o)
    return o


wood = D.material("Walnut", (1, 1, 1), roughness=0.55, coat=0.35, coat_roughness=0.25)
felt = D.material("Felt", (1, 1, 1), roughness=0.95, sheen=0.6)

floor = block("Floor", -W / 2 + 0.05, W / 2 - 0.05, -DEP / 2 + 0.05, DEP / 2 - 0.05, 0, FLOOR, bev=0.04)
D.assign(floor, felt)
back = block("Back", -W / 2, W / 2, -DEP / 2, -DEP / 2 + WALL, 0, H, bev=0.14)
left = block("Left", -W / 2, -W / 2 + WALL, -DEP / 2, DEP / 2, 0, H, bev=0.14)
right = block("Right", W / 2 - WALL, W / 2, -DEP / 2, DEP / 2, 0, H, bev=0.14)
lip = block("Lip", -W / 2 + WALL - 0.02, W / 2 - WALL + 0.02, DEP / 2 - LIP_T, DEP / 2, 0, LIP_H, bev=0.08)
for o in (back, left, right, lip):
    D.assign(o, wood)

# Procedural walnut and felt, in object space so the grain is the same on every face.
def walnut(nt):
    n, l = nt.nodes, nt.links
    tc = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.5, 9.0, 9.0)
    l.new(tc.outputs["Object"], mp.inputs["Vector"])
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 0.6
    noise.inputs["Detail"].default_value = 6
    wave = n.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Y"
    wave.inputs["Scale"].default_value = 1.4
    wave.inputs["Distortion"].default_value = 2.2
    wave.inputs["Detail"].default_value = 4
    l.new(mp.outputs["Vector"], wave.inputs["Vector"])
    l.new(mp.outputs["Vector"], noise.inputs["Vector"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.35
    l.new(wave.outputs["Fac"], mix.inputs["A"])
    l.new(noise.outputs["Fac"], mix.inputs["B"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (*D.srgb("#2e1b10"), 1)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (*D.srgb("#7a5032"), 1)
    l.new(mix.outputs["Result"], ramp.inputs["Fac"])
    return ramp.outputs["Color"]


def felt_color(nt):
    n, l = nt.nodes, nt.links
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 40.0
    noise.inputs["Detail"].default_value = 8
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*D.srgb("#2c2e31"), 1)
    ramp.color_ramp.elements[1].color = (*D.srgb("#3d4044"), 1)
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    return ramp.outputs["Color"]


for mat, src in ((wood, walnut), (felt, felt_color)):
    nt = mat.node_tree
    out = src(nt)
    nt.links.new(out, nt.nodes["Principled BSDF"].inputs["Base Color"])

# One object, two materials, one UV layout for the bakes.
bpy.ops.object.select_all(action="DESELECT")
for o in (floor, back, left, right, lip):
    o.select_set(True)
bpy.context.view_layer.objects.active = back
bpy.ops.object.join()
tray = bpy.context.active_object
tray.name = "Tray"
D.shade_smooth(tray, angle=40)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
bpy.ops.object.mode_set(mode="OBJECT")

TEX = os.path.join(D.REPO, "public", "v4", "textures")
color_img = bpy.data.images.new("tray-color", 1024, 1024, alpha=False)
ao_img = bpy.data.images.new("tray-ao", 1024, 1024, alpha=False)
ao_img.colorspace_settings.name = "Non-Color"

bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
ground = bpy.context.active_object

D.gpu_cycles(96)
scn = bpy.context.scene
scn.render.bake.margin = 6
scn.world = bpy.data.worlds.new("W")
scn.world.light_settings.distance = 1.6


def bake(kind, img, **flags):
    for mat in (wood, felt):
        nt = mat.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.nodes.active = node
    for k, v in flags.items():
        setattr(scn.render.bake, k, v)
    bpy.ops.object.select_all(action="DESELECT")
    tray.select_set(True)
    bpy.context.view_layer.objects.active = tray
    bpy.ops.object.bake(type=kind)


bake("DIFFUSE", color_img, use_pass_direct=False, use_pass_indirect=False, use_pass_color=True)
bake("AO", ao_img)
for img, name in ((color_img, "tray-color"), (ao_img, "tray-ao")):
    img.file_format = "WEBP"
    scn.render.image_settings.quality = 84
    img.filepath_raw = os.path.join(TEX, f"{name}.webp")
    img.save()
    print("BAKED", img.filepath_raw, os.path.getsize(img.filepath_raw))
bpy.data.objects.remove(ground)

# Rewire both materials to the baked maps (colour + glTF occlusion).
group = bpy.data.node_groups.get("glTF Material Output") or bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
if not any(getattr(i, "name", "") == "Occlusion" for i in group.interface.items_tree):
    group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
for mat in (wood, felt):
    nt = mat.node_tree
    p = nt.nodes["Principled BSDF"]
    c = nt.nodes.new("ShaderNodeTexImage")
    c.image = color_img
    nt.links.new(c.outputs["Color"], p.inputs["Base Color"])
    a = nt.nodes.new("ShaderNodeTexImage")
    a.image = ao_img
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(a.outputs["Color"], sep.inputs["Color"])
    g = nt.nodes.new("ShaderNodeGroup")
    g.node_tree = group
    nt.links.new(sep.outputs[0], g.inputs["Occlusion"])

D.export_glb([tray], os.path.join(D.REPO, "public", "v4", "models", "tray.glb"), webp=True)

a = D.args()
if a:
    D.studio_preview(a[0], [tray], size=(1400, 800), top=False, samples=96, zoom=0.75)

"""
Seamless surface detail for the desk, baked to small tileable textures:
  paper-normal.webp   paper fibres and tooth (tangent-space normal map)
  plastic-rough.webp  moulded plastic micro-roughness (greyscale)

Seamless trick: the plane's UV is wrapped onto a 4D torus,
(cos 2πu, sin 2πu, cos 2πv) as the vector and sin 2πv as W, so 4D noise
repeats exactly at the tile edges.

    blender --background --factory-startup --python tools/blender/bake_surfaces.py
"""

import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

OUT = os.path.join(D.REPO, "public", "v4", "textures")
os.makedirs(OUT, exist_ok=True)


def torus_coords(nt, scale):
    """Nodes that turn UV into seamless 4D coordinates. Returns (vector socket, w socket)."""
    n = nt.nodes
    l = nt.links
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["UV"], sep.inputs[0])

    def trig(src, fn):
        mul = n.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 2 * math.pi
        l.new(src, mul.inputs[0])
        t = n.new("ShaderNodeMath")
        t.operation = fn
        l.new(mul.outputs[0], t.inputs[0])
        s = n.new("ShaderNodeMath")
        s.operation = "MULTIPLY"
        s.inputs[1].default_value = scale
        l.new(t.outputs[0], s.inputs[0])
        return s.outputs[0]

    cu, su = trig(sep.outputs["X"], "COSINE"), trig(sep.outputs["X"], "SINE")
    cv, sv = trig(sep.outputs["Y"], "COSINE"), trig(sep.outputs["Y"], "SINE")
    comb = n.new("ShaderNodeCombineXYZ")
    l.new(cu, comb.inputs[0])
    l.new(su, comb.inputs[1])
    l.new(cv, comb.inputs[2])
    return comb.outputs[0], sv


def noise4(nt, vec, w, scale, detail, rough, stretch=None):
    n = nt.nodes
    tex = n.new("ShaderNodeTexNoise")
    tex.noise_dimensions = "4D"
    tex.inputs["Scale"].default_value = scale
    tex.inputs["Detail"].default_value = detail
    tex.inputs["Roughness"].default_value = rough
    v = vec
    if stretch:
        m = n.new("ShaderNodeVectorMath")
        m.operation = "MULTIPLY"
        m.inputs[1].default_value = stretch
        nt.links.new(vec, m.inputs[0])
        v = m.outputs[0]
    nt.links.new(v, tex.inputs["Vector"])
    nt.links.new(w, tex.inputs["W"])
    return tex.outputs["Fac"]


def bake_plane(name, size, build, kind):
    D.reset()
    D.gpu_cycles(16)
    bpy.ops.mesh.primitive_plane_add(size=2)
    plane = bpy.context.active_object
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    D.assign(plane, mat)
    build(nt)
    img = bpy.data.images.new(name, size, size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    nt.nodes.active = node
    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane
    scn = bpy.context.scene
    scn.render.bake.margin = 0
    if kind == "NORMAL":
        scn.render.bake.normal_space = "TANGENT"
        bpy.ops.object.bake(type="NORMAL")
    else:
        bpy.ops.object.bake(type="EMIT")
    img.file_format = "WEBP"
    path = os.path.join(OUT, f"{name}.webp")
    img.filepath_raw = path
    scn.render.image_settings.quality = 82
    img.save()
    print("BAKED", path, os.path.getsize(path), "bytes")


def paper(nt):
    vec, w = torus_coords(nt, 1.0)
    fibres = noise4(nt, vec, w, 9.0, 10.0, 0.62, stretch=(1.0, 3.2, 1.0))
    tooth = noise4(nt, vec, w, 38.0, 6.0, 0.5)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.45
    nt.links.new(fibres, mix.inputs["A"])
    nt.links.new(tooth, mix.inputs["B"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.42
    bump.inputs["Distance"].default_value = 0.02
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    p = nt.nodes["Principled BSDF"]
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])


def plastic(nt):
    vec, w = torus_coords(nt, 1.0)
    mottle = noise4(nt, vec, w, 6.0, 4.0, 0.55)
    fine = noise4(nt, vec, w, 60.0, 3.0, 0.5)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.35
    nt.links.new(mottle, mix.inputs["A"])
    nt.links.new(fine, mix.inputs["B"])
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.3
    ramp.inputs["From Max"].default_value = 0.7
    ramp.inputs["To Min"].default_value = 0.22
    ramp.inputs["To Max"].default_value = 0.42
    nt.links.new(mix.outputs["Result"], ramp.inputs["Value"])
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(ramp.outputs["Result"], emit.inputs["Color"])
    out = nt.nodes["Material Output"]
    nt.links.new(emit.outputs[0], out.inputs["Surface"])


bake_plane("paper-normal", 512, paper, "NORMAL")
bake_plane("plastic-rough", 512, plastic, "EMIT")

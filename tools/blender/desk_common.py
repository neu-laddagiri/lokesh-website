"""
Shared helpers for the desk's Blender asset scripts.

Run any build script headless, from the repo root:
    blender --background --factory-startup --python tools/blender/<script>.py -- [args]

Conventions (match src/components/v4/desk/kit):
- One Blender unit = one centimetre. glTF has no units, so the site reads
  these numbers directly as centimetres.
- Blender is Z-up; the exporter writes glTF Y-up, which is three.js's up.
- Objects rest on the desk at Z = 0 (their lowest point touches the table).
- Print surfaces that the site paints at runtime are separate meshes named
  "Print*" with 0..1 UVs, so canvas textures can be swapped in.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def args():
    """Arguments after `--` on the Blender command line."""
    return sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    scn.unit_settings.system = "NONE"
    return scn


def gpu_cycles(samples=96):
    scn = bpy.context.scene
    scn.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            break
        except Exception:
            continue
    scn.cycles.device = "GPU"
    scn.cycles.samples = samples
    scn.cycles.use_denoising = True
    return scn


def material(name, color=(1, 1, 1), metallic=0.0, roughness=0.5, coat=0.0, coat_roughness=0.05, sheen=0.0):
    """A Principled BSDF material with the few knobs the desk uses."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1.0)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in p.inputs:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = coat_roughness
    if "Sheen Weight" in p.inputs:
        p.inputs["Sheen Weight"].default_value = sheen
    return m


def srgb(hexstr):
    """'#ffcc00' to linear RGB, the space Blender's color inputs use."""
    h = hexstr.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def assign(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def link(obj):
    bpy.context.collection.objects.link(obj)
    return obj


def mesh_object(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def add_modifier(obj, kind, **props):
    m = obj.modifiers.new(kind.title(), kind)
    for k, v in props.items():
        setattr(m, k, v)
    return m


def bevel(obj, width, segments=4, limit="ANGLE", angle=30):
    return add_modifier(
        obj,
        "BEVEL",
        width=width,
        segments=segments,
        limit_method=limit,
        angle_limit=math.radians(angle),
        harden_normals=False,
    )


def boolean(obj, cutter, op="DIFFERENCE"):
    m = obj.modifiers.new("Bool", "BOOLEAN")
    m.operation = op
    m.object = cutter
    m.solver = "EXACT"
    cutter.hide_render = True
    cutter.hide_viewport = True
    return m


def apply_all(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def shade_smooth(obj, angle=35):
    for p in obj.data.polygons:
        p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        pass


def drop_to_desk(objs):
    """Move a group so its lowest point sits on Z = 0, centred on X/Y."""
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    minz = min(p.z for p in pts)
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
    for o in objs:
        o.location.x -= cx
        o.location.y -= cy
        o.location.z -= minz


def bake_ao(objs, size=1024, samples=64, distance=0.6, name="ao"):
    """Bake ambient occlusion into each object's own image (needs UVs), multiplied into base color later."""
    gpu_cycles(samples)
    scn = bpy.context.scene
    scn.render.bake.margin = 8
    scn.world = scn.world or bpy.data.worlds.new("W")
    scn.world.use_nodes = True
    imgs = {}
    for o in objs:
        img = bpy.data.images.new(f"{o.name}_{name}", size, size, alpha=False)
        img.colorspace_settings.name = "Non-Color"
        for slot in o.material_slots:
            nt = slot.material.node_tree
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = img
            nt.nodes.active = n
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        scn.world.light_settings.distance = distance
        bpy.ops.object.bake(type="AO")
        imgs[o.name] = img
    return imgs


def export_glb(objs, path, webp=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    kwargs = dict(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
    )
    if webp:
        kwargs["export_image_format"] = "WEBP"
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        kwargs.pop("export_image_format", None)
        bpy.ops.export_scene.gltf(**kwargs)
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def studio_preview(path, objs, size=(1200, 900), top=False, samples=64, zoom=1.0):
    """A quick Cycles look at an asset on a paper-grey desk, for checking the model."""
    scn = gpu_cycles(samples)
    scn.render.resolution_x, scn.render.resolution_y = size
    scn.render.film_transparent = False
    scn.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.82, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
    scn.world = world
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    floor = bpy.context.active_object
    assign(floor, material("Desk", srgb("#e8e6df"), roughness=0.85))
    key = bpy.data.lights.new("Key", "AREA")
    key.energy = 9000
    key.size = 60
    k = link(bpy.data.objects.new("Key", key))
    k.location = (-60, -70, 90)
    k.rotation_euler = (math.radians(40), 0, math.radians(-40))
    fill = bpy.data.lights.new("Fill", "AREA")
    fill.energy = 2500
    fill.size = 80
    f = link(bpy.data.objects.new("Fill", fill))
    f.location = (70, 40, 60)
    f.rotation_euler = (math.radians(-35), math.radians(30), 0)
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    span = max(max(p.x for p in pts) - min(p.x for p in pts), max(p.y for p in pts) - min(p.y for p in pts), 1)
    cam = link(bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")))
    cam.data.lens = 85
    if top:
        cam.location = (0, 0, span * 4.2 * zoom)
        cam.rotation_euler = (0, 0, 0)
    else:
        cam.location = (0, -span * 2.6 * zoom, span * 2.0 * zoom)
        cam.rotation_euler = (math.radians(52), 0, 0)
    scn.camera = cam
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path)

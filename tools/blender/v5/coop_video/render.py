"""
Render frames of a built co-op video scene (build.py) to PNG.

    blender --background .cache/v5/coop_video/coop-wide.blend --python tools/blender/v5/coop_video/render.py -- \
        --out .cache/v5/coop_video/frames/wide [--frames 1,90,200 | --step 4 | --range 1 735] \
        [--scale 25] [--samples 16] [--no-blur]

The counters (the rolling numbers) change their text per frame from the schedule build.py stored in the file.
"""

import json
import os
import sys

import bpy

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None, n=1):
    if name in ARGS:
        i = ARGS.index(name)
        return ARGS[i + 1] if n == 1 else ARGS[i + 1: i + 1 + n]
    return default


scene = bpy.context.scene
out = os.path.abspath(opt("--out", "frames"))
os.makedirs(out, exist_ok=True)
scene.render.resolution_percentage = int(opt("--scale", 100))
scene.eevee.taa_render_samples = int(opt("--samples", 64))
scene.render.use_motion_blur = "--no-blur" not in ARGS
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.color_depth = "8"
scene.render.image_settings.compression = 15

SCHEDULE = json.loads(bpy.data.texts["coop_text_schedule"].as_string())


def apply_text(sc, *_):
    f = sc.frame_current
    for name, entries in SCHEDULE.items():
        body = entries[0][1]
        for fr, b in entries:
            if fr <= f:
                body = b
            else:
                break
        ob = bpy.data.objects.get(name)
        if ob is not None and ob.data.body != body:
            ob.data.body = body


bpy.app.handlers.frame_change_pre.append(apply_text)

frames = opt("--frames")
if frames:
    for f in [int(x) for x in frames.split(",")]:
        scene.frame_set(f)
        scene.render.filepath = os.path.join(out, f"f_{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print("FRAME", f)
else:
    a, b = opt("--range", [str(scene.frame_start), str(scene.frame_end)], n=2)
    scene.frame_start, scene.frame_end = int(a), int(b)
    scene.frame_step = int(opt("--step", 1))
    scene.render.filepath = os.path.join(out, "f_####")
    bpy.ops.render.render(animation=True)
print("DONE", out)

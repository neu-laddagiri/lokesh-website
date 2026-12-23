"""
Encode rendered PNG frames to a silent H.264 MP4 with Blender's own FFmpeg (the machine has no ffmpeg).

    blender --background --factory-startup --python tools/blender/v5/coop_video/encode.py -- \
        --frames .cache/v5/coop_video/frames/final-wide --out public/v5/video/coop-search.mp4 [--crf 26] [--fps 30]

The frames are already display-referred sRGB, so the sequencer passes them through with the Standard view.
Run faststart.mjs on the result so browsers can start playing before the whole file arrives.
"""

import glob
import os
import shutil
import sys
import tempfile

import bpy

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


frames_dir = os.path.abspath(opt("--frames"))
out = os.path.abspath(opt("--out"))
crf = int(opt("--crf", 26))
fps = int(opt("--fps", 30))
files = sorted(glob.glob(os.path.join(frames_dir, "f_*.png")))
if "--count" in ARGS:  # test encodes: only the first N frames
    files = files[: int(opt("--count"))]
if not files:
    raise SystemExit(f"no frames in {frames_dir}")

scene = bpy.context.scene
img = bpy.data.images.load(files[0])
w, h = img.size
bpy.data.images.remove(img)

scene.render.resolution_x, scene.render.resolution_y = w, h
scene.render.resolution_percentage = 100
scene.render.fps = fps
scene.frame_start = 1
scene.frame_end = len(files)
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.sequencer_colorspace_settings.name = "sRGB"

se = scene.sequence_editor_create()
strip = se.strips.new_image(name="frames", filepath=files[0], channel=1, frame_start=1)
for f in files[1:]:
    strip.elements.append(os.path.basename(f))
strip.colorspace_settings.name = "sRGB"
strip.frame_final_duration = len(files)

im = scene.render.image_settings
im.media_type = "VIDEO"
im.file_format = "FFMPEG"
im.color_mode = "RGB"
ff = scene.render.ffmpeg
ff.format = "MPEG4"
ff.codec = "H264"
ff.constant_rate_factor = "CUSTOM"
ff.custom_constant_rate_factor = crf
ff.ffmpeg_preset = "BEST"
ff.gopsize = fps * 2
ff.use_max_b_frames = True
ff.max_b_frames = 2
ff.audio_codec = "NONE"

tmp = tempfile.mkdtemp(prefix="coopenc")
scene.render.filepath = os.path.join(tmp, "out_")
scene.render.use_file_extension = True
bpy.ops.render.render(animation=True)
made = sorted(glob.glob(os.path.join(tmp, "*.mp4")))
if not made:
    raise SystemExit("encoder wrote nothing")
os.makedirs(os.path.dirname(out), exist_ok=True)
shutil.move(made[0], out)
shutil.rmtree(tmp, ignore_errors=True)
print("ENCODED", out, os.path.getsize(out), "bytes", len(files), "frames", f"{w}x{h}", "crf", crf)

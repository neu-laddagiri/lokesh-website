"""
A game counter for the Rifflect funnel: 2.2 cm across, 0.34 cm thick, a
rolled rim and two concentric grooves on top that catch a low sun. Light
enough to instance 195 times. Lowest point on Z = 0, centred.

    blender --background --factory-startup --python tools/blender/build_token.py -- [preview.png]
"""

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import desk_common as D  # noqa: E402

D.reset()
R = 1.1
H = 0.34

# Half profile (radius, height) from the centre outwards, then down the edge.
profile = [
    (0.0, H - 0.035),
    (0.42, H - 0.035),
    (0.46, H - 0.075),  # inner groove
    (0.5, H - 0.035),
    (0.74, H - 0.03),
    (0.78, H - 0.08),  # outer groove
    (0.82, H - 0.03),
    (0.98, H - 0.012),
    (1.05, H - 0.03),  # rolled rim
    (R, H - 0.1),
    (R, 0.08),
    (1.07, 0.015),
    (1.0, 0.0),
    (0.0, 0.0),
]

verts = []
faces = []
segs = 56
for i in range(segs):
    a = 2 * math.pi * i / segs
    for r, z in profile:
        verts.append((r * math.cos(a), r * math.sin(a), z))
n = len(profile)
for i in range(segs):
    j = (i + 1) % segs
    for k in range(n - 1):
        a0, a1 = i * n + k, i * n + k + 1
        b0, b1 = j * n + k, j * n + k + 1
        faces.append((a0, b0, b1, a1))

me = bpy.data.meshes.new("Token")
me.from_pydata(verts, [], faces)
me.update()
tok = D.link(bpy.data.objects.new("Token", me))
bpy.context.view_layer.objects.active = tok
tok.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0005)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
D.shade_smooth(tok, angle=40)

cream = D.material("TokenCream", D.srgb("#efe6d2"), roughness=0.38, coat=0.6, coat_roughness=0.18)
D.assign(tok, cream)
D.drop_to_desk([tok])
D.export_glb([tok], os.path.join(D.REPO, "public", "v4", "models", "token.glb"), webp=False)
print("TRIS", sum(len(p.vertices) - 2 for p in me.polygons))

a = D.args()
if a:
    # A small field of them for the preview.
    copies = [tok]
    for i in range(1, 12):
        c = tok.copy()
        c.data = tok.data
        c.location = ((i % 4) * 2.6 - 3.9, (i // 4) * 2.6 - 2.6, 0)
        D.link(c)
        copies.append(c)
    D.studio_preview(a[0], copies, size=(1000, 760), top=False, samples=96, zoom=1.2)

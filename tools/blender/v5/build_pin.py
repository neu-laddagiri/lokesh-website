"""
A drafting map pin for the v5 map: Proto_Pin, at its own scale (1 unit = 1 cm, unlike the Costco kit's metres).

2.6 tall overall: a glossy 0.9 cm sphere head (Accent), a short flared collar moulded with the head, and a steel
needle (Metal) whose tip is at the origin, pointing down (-Z). Blender Z-up; the exporter writes Y-up.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_pin.py

Outputs: .cache/v5/models/map-pin.glb, public/v5/models/map-pin.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/map-pin.png (a check render, pushed a little way into a board).
"""

import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece  # noqa: E402

HEIGHT = 2.6
HEAD_R = 0.45
HEAD_Z = HEIGHT - HEAD_R
NEEDLE_R = 0.03  # a 0.6 mm steel pin
TIP_LEN = 0.16

ROLES = {
    "Accent": dict(color="#f2b31a", roughness=0.22, coat=1.0, coat_roughness=0.03),
    "Metal": dict(color="#c4c7cb", roughness=0.2, metallic=1.0),
}


def pin():
    head = P("Accent")
    head.uvsphere((0, 0, HEAD_Z), (HEAD_R, HEAD_R, HEAD_R), seg=40, rings=20)
    # Collar: a short flare from the needle up into the underside of the head (its top ring is inside the sphere).
    n = 32
    rings = [(1.56, 0.07), (1.6, 0.085), (1.66, 0.115), (1.72, 0.16), (1.79, 0.21)]
    head.loft([head.ring_pts(Vector((0, 0, z)), (0, 0, 1), r, n) for z, r in rings], caps=(True, False))
    steel = P("Metal")
    steel.cyl((0, 0, TIP_LEN), NEEDLE_R, 1.6 - TIP_LEN, n=16, caps=(False, False))
    # The point: a cone from the shank down to a vertex at the origin.
    bm = steel.bm
    ring = [bm.verts.new(v) for v in steel.ring_pts(Vector((0, 0, TIP_LEN)), (0, 0, 1), NEEDLE_R, 16, phase=math.pi / 16)]
    apex = bm.verts.new((0, 0, 0))
    faces = [bm.faces.new((ring[(i + 1) % 16], ring[i], apex)) for i in range(16)]
    steel._done(faces, None)
    return finish("Proto_Pin", [piece(head, smooth=60), piece(steel, smooth=60)])


def main():
    D.reset()
    K.make_materials(ROLES)
    ob = pin()
    lo, hi = K.bounds([ob])
    print(f"PART {ob.name} {K.tris(ob)} tris  {hi.x - lo.x:.3f} x {hi.y - lo.y:.3f} x {hi.z - lo.z:.3f}  z {lo.z:.4f}..{hi.z:.4f}")
    src = os.path.join(K.REPO, ".cache", "v5", "models", "map-pin.glb")
    K.export([ob], src)
    K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "map-pin.glb"))
    studio = K.Studio(samples=128, exposure=0.6)
    studio.shoot([ob], os.path.join(K.REPO, ".cache", "v5", "map-pin.png"), size=(1000, 1000), az=30, el=16,
                 label=f"Proto_Pin  {K.tris(ob)} tris  (1 unit = 1 cm)", floor_z=0.45, margin=0.8)


if __name__ == "__main__":
    main()

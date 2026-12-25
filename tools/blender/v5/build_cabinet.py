"""
The projects page's filing cabinet (1 unit = 1 cm; Z up here, Y up in the glTF): a small steel card cabinet with four
drawers, standing on the desk beside the laptop. The project cards file themselves into it.

The measurements live in src/components/v5/laptop/cabinet/cabinet.json, shared with the site. The front faces Blender's
-Y, which is the site's +z. The site paints the paper labels itself, on planes behind the label holders.

  Body         an enamelled shell with an open front, five rails across it; origin under its middle, on the desk
  Feet         four rubber feet, in the body's own space
  Drawer       one drawer, used four times: a front with a stamped panel and a tray behind it; origin at the middle of
               the front's bottom edge, on the plane of the cabinet's front
  DrawerSteel  the drawer's label holder with two rivets and its pull, in the drawer's own space

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_cabinet.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/project-cabinet.glb, public/v5/models/project-cabinet.glb (meshopt, via tools/v5/compress.mjs)
and .cache/v5/cabinet.png (the cabinet with one drawer open).
"""

import json
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
from kit_common import P, finish, piece, rrect  # noqa: E402

L = json.load(open(os.path.join(D.REPO, "src", "components", "v5", "laptop", "cabinet", "cabinet.json"), encoding="utf8"))
B, DR, F, TR, LB, PU, RA = L["body"], L["drawer"], L["front"], L["tray"], L["label"], L["pull"], L["rail"]

ROLES = {
    "Enamel": dict(color="#f5c21a", roughness=0.38, coat=0.4, coat_roughness=0.2),
    "Inside": dict(color="#7a5c10", roughness=0.7),
    "Steel": dict(color="#c3c7cb", roughness=0.28, metallic=1.0),
    "Rubber": dict(color="#252629", roughness=0.92),
}


def ring(pts, y, dz=0.0):
    """A 2D outline (x, z) as 3D points at depth y."""
    return [(x, y, z + dz) for x, z in pts]


def body():
    w, d, h, t, r, f = B["w"], B["d"], B["h"], B["wall"], B["r"], B["foot"]
    cz = f + h / 2
    front, back = -d / 2, d / 2
    seg = 5
    outer = rrect(w, h, r, seg=seg, cy=cz)
    inner = rrect(w - 2 * t, h - 2 * t, 0.12, seg=seg, cy=cz)
    shell = P("Enamel", "Inside")
    # From the inside of the back wall, out over the front edge, round the outside, to the back.
    shell.loft([ring(inner, back - t), ring(inner, front), ring(outer, front), ring(outer, back)], caps=(True, True), role="Enamel")
    for face in shell.bm.faces:
        c = face.calc_center_median()
        inside = abs(c.x) < w / 2 - t + 0.02 and abs(c.z - cz) < h / 2 - t + 0.02 and c.y > front + 0.05 and c.y < back - 0.01
        if inside:
            face.material_index = shell.mi("Inside")
    parts = [piece(shell, "shell", bevel=0.12, segs=2, angle=60, smooth=40)]
    lowest = DR["first"] - (DR["pitch"] - F["h"]) / 2
    for i in range(DR["count"] + 1):
        z = lowest + i * DR["pitch"]
        rail = P("Enamel")
        rail.box(-(w / 2 - t) - 0.02, w / 2 - t + 0.02, front + 0.03, front + RA["d"], z - RA["h"] / 2, z + RA["h"] / 2)
        parts.append(piece(rail, "rail", bevel=0.05, segs=1, angle=60, smooth=40))
    return finish("Body", parts)


def feet():
    p = P("Rubber")
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.cyl((sx * (B["w"] / 2 - 1.3), sy * (B["d"] / 2 - 1.3), 0), 0.62, B["foot"] + 0.05, n=14, r2=0.7, caps=(False, False))
    return finish("Feet", [piece(p, "feet", smooth=40)])


def drawer():
    w, h, t, proud, inset, deep = F["w"], F["h"], F["t"], F["proud"], F["inset"], F["deep"]
    front, back = -proud, t - proud
    seg = 4
    edge = rrect(w, h, 0.16, seg=seg, cy=h / 2)
    lip = rrect(w - 2 * inset, h - 2 * inset, 0.42, seg=seg, cy=h / 2)
    mid = rrect(w - 2 * inset - deep, h - 2 * inset - deep, 0.38, seg=seg, cy=h / 2)
    floor = rrect(w - 2 * inset - 2 * deep, h - 2 * inset - 2 * deep, 0.33, seg=seg, cy=h / 2)
    face = P("Enamel")
    face.loft([ring(edge, back), ring(edge, front), ring(lip, front), ring(mid, front + deep * 0.6), ring(floor, front + deep)], caps=(True, True))
    parts = [piece(face, "face", bevel=0.13, segs=3, angle=70, smooth=52)]

    tw, tl, th, tt, tz = TR["w"], TR["l"], TR["h"], TR["t"], TR["z"]
    x, y0, y1 = tw / 2, back - 0.02, back + tl
    tray = P("Inside")
    tray.box(-x, x, y0, y1, tz, tz + tt)
    tray.box(-x, -x + tt, y0, y1, tz, tz + th)
    tray.box(x - tt, x, y0, y1, tz, tz + th)
    tray.box(-x, x, y1 - tt, y1, tz, tz + th)
    parts.append(piece(tray, "tray", smooth=30))
    # The folded top edge of the sheet, in the cabinet's enamel, so the drawer reads as one pressed piece.
    rim = P("Enamel")
    for sx in (-1, 1):
        rim.boxc(sx * (x - tt / 2), (y0 + y1) / 2, tz + th, 0.34, y1 - y0, 0.24)
    rim.boxc(0, y1 - tt / 2, tz + th, tw + 0.1, 0.34, 0.24)
    parts.append(piece(rim, "rim", bevel=0.06, segs=1, angle=60, smooth=40))
    return finish("Drawer", parts)


def steel():
    # The holder sits on the floor of the stamped panel.
    base = -F["proud"] + F["deep"]
    lw, lh, ly, side, edge, t = LB["w"], LB["h"], LB["y"], LB["side"], LB["edge"], LB["t"]
    seg = 3
    outer = rrect(lw + 2 * side, lh + 2 * edge, 0.24, seg=seg, cy=ly)
    inner = rrect(lw, lh, 0.08, seg=seg, cy=ly)
    p = P("Steel")
    p.loft([ring(inner, base), ring(inner, base - t), ring(outer, base - t), ring(outer, base)], caps=(False, False))
    parts = [piece(p, "holder", bevel=0.04, segs=1, angle=60, smooth=40)]
    rivets = P("Steel")
    for sx in (-1, 1):
        rivets.uvsphere((sx * (lw / 2 + side / 2), base - t, ly), (0.15, 0.09, 0.15), seg=8, rings=4)
    parts.append(piece(rivets, "rivets", smooth=60))

    w, y, off, r = PU["w"] / 2, PU["y"], PU["off"], PU["r"]
    path = []
    for sx in (-1, 1):
        bend = [(sx * w, base, y), (sx * w, base - off * 0.5, y)]
        for k in range(1, 6):
            a = math.radians(90 * k / 5)
            c = off * 0.5
            bend.append((sx * (w - c + c * math.cos(a)), base - off * 0.5 - c * math.sin(a), y))
        path += bend if sx < 0 else bend[::-1]
    bar = P("Steel")
    bar.tube(path, r, n=10, caps=(False, False), ry=r * 1.35)
    parts.append(piece(bar, "pull", smooth=50))
    roses = P("Steel")
    for sx in (-1, 1):
        roses.cyl((sx * w, base + 0.01, y), 0.42, 0.1, n=16, axis=(0, -1, 0), r2=0.36, caps=(False, True))
    parts.append(piece(roses, "roses", smooth=40))
    return finish("DrawerSteel", parts)


def stage(parts):
    """The cabinet as it stands on the desk: four drawers, the second one open."""
    by = {o.name: o for o in parts}
    made = [by["Body"], by["Feet"]]
    for i in range(DR["count"]):
        out = 13.5 if i == 2 else 0
        for name in ("Drawer", "DrawerSteel"):
            o = by[name] if i == 0 else bpy.data.objects.new(f"{name}{i}", by[name].data)
            if i:
                D.link(o)
            o.location = Vector((0, -B["d"] / 2 - out, DR["first"] + i * DR["pitch"]))
            made.append(o)
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    parts = [body(), feet(), drawer(), steel()]
    for ob in parts:
        lo, hi = K.bounds([ob])
        size = hi - lo
        print(f"PART {ob.name:12s} {K.tris(ob):6d} tris  {size.x:6.2f} x {size.y:6.2f} x {size.z:6.2f}  z {lo.z:6.2f}..{hi.z:6.2f}")
    if "--no-export" not in argv:
        src = os.path.join(D.REPO, ".cache", "v5", "models", "project-cabinet.glb")
        K.export(parts, src)
        K.compress(src, os.path.join(D.REPO, "public", "v5", "models", "project-cabinet.glb"))
    if "--no-sheet" in argv:
        return
    made = stage(parts)
    studio = K.Studio(samples=64, exposure=0.4)
    studio.shoot(made, os.path.join(D.REPO, ".cache", "v5", "cabinet.png"), size=(900, 900), az=-24, el=24)


if __name__ == "__main__":
    main()

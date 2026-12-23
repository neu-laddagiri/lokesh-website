"""
The Seoul and New York City (GBST 1012) desk kit for the v5 scroll story (1 unit = 1 cm; Z up here, Y up in the glTF).
The buildings and figures are at 1:300.

Every part is one object named Proto_<Name>. Front (the lane or street side) is -Y here (three.js +Z). Origins sit on
the ground under the part (Z = 0), centred on its lot. Materials are named by role so the site swaps in its own.

  Plinth      the birch-ply base, 80 x 70 x 4 cm, its plies banded on the edges; its foot at Z = 0, its middle 3 cm
              behind the origin (three.js z from -38 to 32), so the sites and the instruments sit where the site expects
  Rail        the steel comparison axis between the two sites, 1.4 x 0.8 x 64.5 cm (three.js z from -37.5 to 27)
  HanokA      an L-shaped hanok on a 2.9 x 3.7 cm lot: the main wing across the back, a wing down the right, the
              courtyard toward the lane behind a low tiled wall, the gate at the front left
  HanokB      the same plan mirrored: the wing down the left, the gate at the front right
  HanokC      a U-shaped hanok: wings down both sides, the courtyard between them, the gate in the middle
  HanokInn    the hanok hotel at the lane's head: four wings round a closed courtyard, 6.2 x 5 cm, a gate wing in front
  Brownstone  a Brooklyn row house on a 2.03 x 4.57 cm lot: garden level, three floors, the stoop, the cornice, a tar
              roof inside a low parapet
  Tower       the hotel at the block's end: a 10 x 8 cm tower, 18.4 cm tall, a glazed podium and an entrance canopy
  Figure      a scale figure, 0.57 cm tall (1.7 m at 1:300)

The site (src/components/v5/scenes/seoulnyc) draws the terrain, the streets and the instruments itself, and places
these parts from its own layout (layout.ts); the numbers it reads from here are the lots' sizes, which both share.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_seoulnyc.py -- [--no-sheet] [--no-export]

Outputs: .cache/v5/models/seoulnyc-kit.glb, public/v5/models/seoulnyc-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/seoulnyc-sheet.png (every part) and .cache/v5/seoulnyc-assembled.png (a quick street of each).
"""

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

# Role materials. Each differs from the rest, or gltf-transform's dedup() would merge them.
ROLES = {
    "Ply": dict(color="#e3cc9f", roughness=0.78),
    "PlyDark": dict(color="#c9a977", roughness=0.8),
    "Steel": dict(color="#c3c7cb", roughness=0.3, metallic=1.0),
    "White": dict(color="#f2f0ea", roughness=0.7),
    "Roof": dict(color="#45484e", roughness=0.62),
    "Stone": dict(color="#cfcac0", roughness=0.9),
    "Court": dict(color="#e6dfcf", roughness=0.95),
    "Timber": dict(color="#a8835f", roughness=0.72),
    "Brown": dict(color="#a2806a", roughness=0.85),
    "Tar": dict(color="#8d8984", roughness=0.92),
    "Trim": dict(color="#ece6da", roughness=0.66),
    "Glass": dict(color="#33393f", roughness=0.18, metallic=0.2),
    "Iron": dict(color="#25272b", roughness=0.5, metallic=0.4),
    "Figure": dict(color="#f2b31a", roughness=0.5),
}

PLINTH = dict(w=80.0, d=70.0, t=4.0, r=1.2, plies=20, y=3.0)
RAIL = dict(w=1.4, h=0.8, y0=-27.0, y1=37.5)
LOT = dict(w=2.9, d=3.7)
INN = dict(w=6.2, d=5.0)
ROW = dict(w=2.03, d=4.57)
TOWER = dict(w=10.0, d=8.0, h=18.4)
FIG_H = 0.567

# Hanok sections (cm at 1:300): the stone platform, the walls above it, the roof's rise from eave to ridge.
BASE_H = 0.16
WALL_H = 0.62


# ---------- helpers ----------


def faces_role(ob, pred, role):
    me = ob.data
    names = [m.name for m in me.materials]
    if role not in names:
        me.materials.append(K.MATS[role])
        names.append(role)
    i = names.index(role)
    for p in me.polygons:
        if pred(p):
            p.material_index = i


def rrect_ring(w, d, r, seg, z, inset=0.0):
    return [Vector((x, y, z)) for x, y in rrect(w - 2 * inset, d - 2 * inset, max(0.01, r - inset), seg)]


def mx(v, m):
    """Mirror an x coordinate (m = -1) or keep it (m = 1)."""
    return v * m


# ---------- the plinth and the rail ----------


def plinth():
    """Birch ply, banded light and dark on the edge, the top and bottom edges softly rounded."""
    w, d, t, r, n = PLINTH["w"], PLINTH["d"], PLINTH["t"], PLINTH["r"], PLINTH["plies"]
    edge, seg, steps = 0.18, 6, 3
    ply = t / n
    p = P("Ply")
    rings = []
    for k in range(steps + 1):
        a = math.pi / 2 * k / steps
        rings.append((edge - edge * math.cos(a), edge - edge * math.sin(a)))
    for i in range(1, n):
        z = i * ply
        if edge < z < t - edge:
            rings.append((z, 0.0))
    for k in range(steps + 1):
        a = math.pi / 2 * k / steps
        rings.append((t - edge + edge * math.sin(a), edge - edge * math.cos(a)))
    p.loft([[v + Vector((0, PLINTH["y"], 0)) for v in rrect_ring(w, d, r, seg, z, inset)] for z, inset in rings], caps=(True, True))
    ob = piece(p, "plinth", smooth=40)
    faces_role(ob, lambda poly: abs(poly.normal.z) < 0.5 and int(poly.center.z / ply) % 2 == 1, "PlyDark")
    return finish("Proto_Plinth", [ob])


def rail():
    p = P("Steel")
    hw = RAIL["w"] / 2
    p.box(-hw, hw, RAIL["y0"], RAIL["y1"], 0, RAIL["h"])
    ob = piece(p, "rail", bevel=0.12, segs=3, angle=30, smooth=30)
    return finish("Proto_Rail", [ob])


# ---------- the hanok ----------


def hip_roof(p, cx, cy, lx, ly, z_wall, rise, over=0.26, lift=0.15, flare=0.09, ridge=0.7, fascia=0.06, m=1, role="Roof"):
    """A tiled roof over one wing of a hanok: the walls are lx by ly round (cx, cy) and stop at z_wall.

    The roof is lofted from rings: the soffit at the wall line, the underside of the eave, then the tiled surface from
    the eave up to the ridge. Its slope steepens toward the ridge (the surface sags), and toward each corner the eave
    lifts and swings outward. A ridge cap and four hip ridges sit on top. The ridge runs along the longer side; its
    half length is the eave's half length less `ridge` times the eave's half depth (a long ridge, as on a
    hip-and-gable roof)."""
    long_x = lx >= ly
    L, H = (lx, ly) if long_x else (ly, lx)
    A, B = L / 2 + over, H / 2 + over
    R = max(0.08, A - B * ridge)
    z_e = z_wall + 0.1
    nl, ns = 8, 4

    def place(u, v, z):
        x, y = (u, v) if long_x else (-v, u)
        return Vector((mx(cx + x, m), cy + y, z))

    def ring(a, b, z, w_up):
        pts = []
        sides = (((-a, -b), (a, -b), (0, -1), nl), ((a, -b), (a, b), (1, 0), ns), ((a, b), (-a, b), (0, 1), nl), ((-a, b), (-a, -b), (-1, 0), ns))
        for (u0, v0), (u1, v1), (nu, nv), n in sides:
            for i in range(n):
                t = i / n
                u = u0 + (u1 - u0) * t
                v = v0 + (v1 - v0) * t
                k = abs(2 * t - 1) ** 3 * w_up
                su = 1 if u > 0 else -1
                sv = 1 if v > 0 else -1
                if nv:  # a long side: the eave bows out toward the corners
                    u += su * flare * 0.5 * k
                    v += sv * flare * k
                else:
                    u += su * flare * k
                    v += sv * flare * 0.5 * k
                pts.append(place(u, v, z + lift * k))
        return pts

    def corner(a, b, z, w_up, su, sv):
        return place(su * (a + flare * w_up), sv * (b + flare * w_up), z + lift * w_up)

    fs = [0.0, 0.1, 0.24, 0.42, 0.62, 0.8, 0.94]
    rings = [ring(L / 2 + 0.02, H / 2 + 0.02, z_wall, 0.0), ring(A, B, z_e - fascia, 1.0)]
    zs = []
    for s in fs:
        a = A - (A - R) * s
        b = B * (1 - s / 0.97)
        z = z_e + rise * s**1.45
        w_up = (1 - s) ** 2
        rings.append(ring(a, b, z, w_up))
        zs.append((a, b, z, w_up))
    p.loft(rings, caps=(True, False), role=role)
    # The ridge cap over the open top, with its ends turned up.
    z_top = zs[-1][2]
    cap0 = place(-R - 0.06, 0, 0)
    cap1 = place(R + 0.06, 0, 0)
    mid = place(0, 0, 0)
    w = 0.13
    if long_x:
        p.box(min(cap0.x, cap1.x), max(cap0.x, cap1.x), mid.y - w / 2, mid.y + w / 2, z_top - 0.03, z_top + 0.07, role=role)
    else:
        p.box(mid.x - w / 2, mid.x + w / 2, min(cap0.y, cap1.y), max(cap0.y, cap1.y), z_top - 0.03, z_top + 0.07, role=role)
    for su in (-1, 1):
        e = place(su * (R + 0.06), 0, 0)
        p.boxc(e.x, e.y, z_top + 0.07, 0.11, 0.11, 0.1, role=role)
    # The four hip ridges, from each eave corner up to the ridge's ends.
    for su in (-1, 1):
        for sv in (-1, 1):
            path = [corner(a, b, z + 0.03, w_up, su, sv) for a, b, z, w_up in zs]
            path[-1] = place(su * R, 0, zs[-1][2] + 0.04)
            p.tube(path, 0.03, n=5, role=role)
    return z_top + 0.17


def wing(parts, cx, cy, lx, ly, m, court_faces, rise=0.62, ridge=0.7, over=0.26):
    """One wing: its stone platform, white walls, the timber doors on the faces toward the courtyard, and its roof."""
    base = P("Stone")
    base.boxc(mx(cx, m), cy, BASE_H / 2, lx + 0.16, ly + 0.16, BASE_H)
    parts.append(piece(base, "base", bevel=0.02, segs=1, angle=30, smooth=30))
    wall = P("White")
    wall.boxc(mx(cx, m), cy, BASE_H + WALL_H / 2, lx, ly, WALL_H)
    parts.append(piece(wall, "wall", bevel=0.015, segs=1, angle=30, smooth=30))
    doors = P("Timber")
    for face in court_faces:
        # face: "-y", "+y", "-x", "+x" of the wing (before mirroring), a row of door leaves with gaps between.
        horiz = face in ("-y", "+y")
        span_len = (lx if horiz else ly) - 0.16
        n = max(1, round(span_len / 0.36))
        leaf = span_len / n
        for i in range(n):
            c = -span_len / 2 + leaf * (i + 0.5)
            if horiz:
                y = cy + (ly / 2 + 0.012) * (1 if face == "+y" else -1)
                doors.boxc(mx(cx + c, m), y, BASE_H + 0.32, leaf - 0.05, 0.03, 0.5)
            else:
                x = cx + (lx / 2 + 0.012) * (1 if face == "+x" else -1)
                doors.boxc(mx(x, m), cy + c, BASE_H + 0.32, 0.03, leaf - 0.05, 0.5)
    if court_faces:
        parts.append(piece(doors, "doors", smooth=30))
    roof = P("Roof")
    hip_roof(roof, cx, cy, lx, ly, BASE_H + WALL_H, rise, over=over, ridge=ridge, m=m)
    parts.append(piece(roof, "roof", smooth=38))


def tiled_wall(parts, x0, y0, x1, y1, m, h=0.48, t=0.12):
    """A low white wall from (x0, y0) to (x1, y1) with a little tiled cap."""
    a = Vector((mx(x0, m), y0, 0))
    b = Vector((mx(x1, m), y1, 0))
    d = b - a
    if d.length < 1e-4:
        return
    w = P("White")
    w.bar(a + Vector((0, 0, h / 2)), b + Vector((0, 0, h / 2)), t, h, n=4, caps=True)
    parts.append(piece(w, "damjang", bevel=0.012, segs=1, angle=30, smooth=30))
    cap = P("Roof")
    ext = d.normalized() * 0.04
    cap_pts_lo = a - ext + Vector((0, 0, h))
    cap_pts_hi = b + ext + Vector((0, 0, h))
    # A gabled cap: a flat-bottomed triangle section swept along the wall.
    n = Vector((-d.y, d.x, 0)).normalized()
    sec = [n * 0.12, n * -0.12, Vector((0, 0, 0.09))]
    rings = [[cap_pts_lo + s for s in sec], [cap_pts_hi + s for s in sec]]
    cap.loft(rings, caps=(True, True))
    parts.append(piece(cap, "cap", smooth=20))


def gate(parts, cx, y_front, width, m):
    """A roofed gate: two posts, a lintel, a small tiled roof over the opening."""
    g = P("Timber")
    for s in (-1, 1):
        g.boxc(mx(cx + s * (width / 2 - 0.03), m), y_front + 0.06, 0.33, 0.06, 0.06, 0.66)
    g.boxc(mx(cx, m), y_front + 0.06, 0.64, width, 0.07, 0.06)
    parts.append(piece(g, "gate", smooth=30))
    roof = P("Roof")
    hip_roof(roof, cx, y_front + 0.06, width + 0.02, 0.22, 0.66, 0.24, over=0.14, lift=0.07, flare=0.04, ridge=0.6, fascia=0.04, m=m)
    parts.append(piece(roof, "gate roof", smooth=38))


def court(parts, x0, x1, y0, y1, m):
    c = P("Court")
    c.box(min(mx(x0, m), mx(x1, m)), max(mx(x0, m), mx(x1, m)), y0, y1, 0, 0.03)
    parts.append(piece(c, "court", smooth=30))


def hanok_l(name, m):
    """The L plan: the main wing across the back, a wing down the right (x > 0 before mirroring); the courtyard opens
    toward the lane (-Y) behind a low wall, with the gate at the front left."""
    parts = []
    hw, hd = LOT["w"] / 2, LOT["d"] / 2
    court(parts, -hw + 0.08, 0.15, -hd + 0.1, 0.45, m)
    wing(parts, 0.0, 1.0, 2.4, 1.1, m, ["-y"], rise=0.64)
    wing(parts, 0.67, -0.35, 1.06, 1.6, m, ["-x"], rise=0.56)
    fy = -hd + 0.13
    tiled_wall(parts, -hw + 0.08, fy, -1.0, fy, m)
    tiled_wall(parts, -0.42, fy, hw - 0.08, fy, m)
    tiled_wall(parts, -hw + 0.08, fy, -hw + 0.08, 0.45, m)
    tiled_wall(parts, hw - 0.08, fy, hw - 0.08, -1.15, m)
    gate(parts, -0.71, fy - 0.06, 0.58, m)
    return finish(name, parts)


def hanok_u(name):
    """The U plan: the main wing across the back and two narrower wings down the sides; the gate in the middle."""
    parts = []
    hw, hd = LOT["w"] / 2, LOT["d"] / 2
    court(parts, -0.6, 0.6, -hd + 0.1, 0.45, 1)
    wing(parts, 0.0, 1.0, 2.4, 1.1, 1, ["-y"], rise=0.64)
    wing(parts, -0.92, -0.35, 0.64, 1.6, 1, ["+x"], rise=0.46, over=0.22)
    wing(parts, 0.92, -0.35, 0.64, 1.6, 1, ["-x"], rise=0.46, over=0.22)
    fy = -hd + 0.13
    tiled_wall(parts, -hw + 0.08, fy, -0.3, fy, 1)
    tiled_wall(parts, 0.3, fy, hw - 0.08, fy, 1)
    for s in (-1, 1):
        tiled_wall(parts, s * (hw - 0.08), fy, s * (hw - 0.08), -1.15, 1)
    gate(parts, 0.0, fy - 0.06, 0.6, 1)
    return finish(name, parts)


def hanok_inn():
    """The hanok hotel: four wings round a closed courtyard, the front wing split by a taller gate wing."""
    parts = []
    court(parts, -1.6, 1.6, -1.2, 1.15, 1)
    wing(parts, 0.0, 1.75, 5.6, 1.2, 1, ["-y"], rise=0.7)
    wing(parts, -2.2, 0.0, 1.2, 2.3, 1, ["+x"], rise=0.62)
    wing(parts, 2.2, 0.0, 1.2, 2.3, 1, ["-x"], rise=0.62)
    wing(parts, -1.75, -1.75, 2.1, 1.1, 1, ["+y"], rise=0.6)
    wing(parts, 1.75, -1.75, 2.1, 1.1, 1, ["+y"], rise=0.6)
    # The gate wing: a raised roof over the entrance, open through to the courtyard.
    g = P("Timber")
    for s in (-1, 1):
        for y in (-2.25, -1.25):
            g.boxc(s * 0.36, y, BASE_H + 0.42, 0.08, 0.08, 0.84)
    g.boxc(0, -1.75, BASE_H + 0.86, 0.8, 1.1, 0.06)
    parts.append(piece(g, "gate frame", smooth=30))
    st = P("Stone")
    st.boxc(0, -1.75, BASE_H / 2, 0.86, 1.26, BASE_H)
    parts.append(piece(st, "gate step", bevel=0.02, segs=1, angle=30, smooth=30))
    roof = P("Roof")
    hip_roof(roof, 0.0, -1.75, 0.9, 1.1, BASE_H + 0.92, 0.5, over=0.22, ridge=0.55)
    parts.append(piece(roof, "gate roof", smooth=38))
    return finish("Proto_HanokInn", parts)


# ---------- the brownstone ----------

# Floor lines above the sidewalk: the parlor floor is up the stoop.
BS = dict(front=-1.25, back=2.285, half=1.015, parlor=0.95, top=4.3, wall_t=0.05, recess=0.045)
BS_FLOORS = [
    # (z of the window's sill, its height, the windows' x centres)
    (0.22, 0.44, (-0.58, 0.0)),
    (1.12, 0.8, (-0.58, 0.0)),
    (2.36, 0.7, (-0.58, 0.0, 0.58)),
    (3.42, 0.62, (-0.58, 0.0, 0.58)),
]
BS_WIN_W = 0.32
BS_DOOR = dict(x=0.58, z0=0.95, w=0.36, h=0.86)


def facade_cells(x0, x1, z0, z1, holes):
    """The rectangle [x0, x1] x [z0, z1] cut into cells along every hole's edges; the cells outside the holes."""
    xs = sorted({x0, x1, *[h[0] for h in holes], *[h[1] for h in holes]})
    zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    out = []
    for i in range(len(xs) - 1):
        for k in range(len(zs) - 1):
            cx = (xs[i] + xs[i + 1]) / 2
            cz = (zs[k] + zs[k + 1]) / 2
            if any(h[0] < cx < h[1] and h[2] < cz < h[3] for h in holes):
                continue
            out.append((xs[i], xs[i + 1], zs[k], zs[k + 1]))
    return out


def brownstone():
    parts = []
    f, hb, t = BS["front"], BS["half"], BS["wall_t"]
    # The body behind the facade; its flat roof in tar inside a low parapet, so a row reads house by house from above.
    body = P("Brown")
    body.box(-hb, hb, f + t, BS["back"], 0, BS["top"])
    rim = 0.07
    for x0, x1, y0, y1 in ((-hb, hb, f, f + rim), (-hb, hb, BS["back"] - rim, BS["back"]), (-hb, -hb + rim, f, BS["back"]), (hb - rim, hb, f, BS["back"])):
        body.box(x0, x1, y0, y1, BS["top"], BS["top"] + 0.09)
    parts.append(piece(body, "body", smooth=30))
    tar = P("Tar")
    tar.box(-hb + rim, hb - rim, f + rim, BS["back"] - rim, BS["top"], BS["top"] + 0.015)
    parts.append(piece(tar, "roof", smooth=30))
    holes = []
    for sill, h, xs in BS_FLOORS:
        for x in xs:
            holes.append((x - BS_WIN_W / 2, x + BS_WIN_W / 2, sill, sill + h))
    d = BS_DOOR
    holes.append((d["x"] - d["w"] / 2, d["x"] + d["w"] / 2, d["z0"], d["z0"] + d["h"]))
    fac = P("Brown")
    for a, b, c, e in facade_cells(-hb, hb, 0, BS["top"], holes):
        fac.box(a, b, f, f + t, c, e)
    parts.append(piece(fac, "facade", smooth=30))
    glass = P("Glass")
    trim = P("Trim")
    for sill, h, xs in BS_FLOORS:
        for x in xs:
            glass.box(x - BS_WIN_W / 2, x + BS_WIN_W / 2, f + BS["recess"], f + BS["recess"] + 0.02, sill, sill + h)
            # The lintel and the sill, a little proud of the stone.
            trim.box(x - BS_WIN_W / 2 - 0.04, x + BS_WIN_W / 2 + 0.04, f - 0.03, f + 0.01, sill + h, sill + h + 0.08)
            trim.box(x - BS_WIN_W / 2 - 0.02, x + BS_WIN_W / 2 + 0.02, f - 0.03, f + 0.01, sill - 0.04, sill)
            # A muntin: the sash's meeting rail.
            trim.box(x - BS_WIN_W / 2, x + BS_WIN_W / 2, f + BS["recess"] - 0.012, f + BS["recess"], sill + h * 0.55, sill + h * 0.55 + 0.025)
    parts.append(piece(glass, "glass", smooth=30))
    door = P("Timber")
    door.box(d["x"] - d["w"] / 2, d["x"] + d["w"] / 2, f + BS["recess"], f + BS["recess"] + 0.02, d["z0"], d["z0"] + d["h"])
    parts.append(piece(door, "door", smooth=30))
    # The door's hood on two little brackets.
    trim.box(d["x"] - d["w"] / 2 - 0.08, d["x"] + d["w"] / 2 + 0.08, f - 0.1, f + 0.01, d["z0"] + d["h"] + 0.02, d["z0"] + d["h"] + 0.12)
    # The cornice: a frieze band, then the projecting crown.
    trim.box(-hb, hb, f - 0.04, f + 0.01, BS["top"] - 0.3, BS["top"] - 0.06)
    trim.box(-hb, hb, f - 0.17, f + 0.01, BS["top"] - 0.06, BS["top"] + 0.18)
    parts.append(piece(trim, "trim", smooth=30))
    # The stoop: eight steps from the sidewalk to the parlor floor, its two cheek walls, and the iron rails.
    st = P("Brown")
    n = 8
    y_low, y_top = -2.2, f - 0.2
    run = (y_top - y_low) / n
    rise = BS["parlor"] / n
    sx0, sx1 = d["x"] - 0.23, d["x"] + 0.23
    for i in range(n):
        st.box(sx0, sx1, y_low + run * i, f, 0, rise * (i + 1))
    st.box(sx0, sx1, y_top, f, 0, BS["parlor"])
    parts.append(piece(st, "stoop", smooth=30))
    cheeks = P("Brown")
    for x0 in (sx0 - 0.07, sx1):
        pts = [(y_low - 0.03, 0.0), (f, 0.0), (f, BS["parlor"] + 0.16), (y_top, BS["parlor"] + 0.16), (y_low - 0.03, 0.24)]
        cheeks.prism([(y, z) for y, z in pts], x0, x0 + 0.07, axis="X")
    parts.append(piece(cheeks, "cheeks", smooth=30))
    iron = P("Iron")
    for x in (sx0 - 0.035, sx1 + 0.035):
        iron.bar((x, y_low + 0.02, 0.5), (x, y_top, BS["parlor"] + 0.48), 0.025, n=4, caps=True)
        iron.bar((x, y_top, BS["parlor"] + 0.48), (x, f, BS["parlor"] + 0.48), 0.025, n=4, caps=True)
        for yy, zz in ((y_low + 0.02, 0.24), (y_top, BS["parlor"] + 0.16)):
            top = 0.5 if yy == y_low + 0.02 else BS["parlor"] + 0.48
            iron.bar((x, yy, zz), (x, yy, top), 0.025, n=4, caps=True)
    # The areaway's low fence along the lot's front, left of the stoop.
    fy = -ROW["d"] / 2 + 0.03
    iron.bar((-hb + 0.02, fy, 0.3), (sx0 - 0.09, fy, 0.3), 0.025, n=4, caps=True)
    for k in range(5):
        x = -hb + 0.04 + (sx0 - 0.13 + hb) * k / 4
        iron.bar((x, fy, 0.0), (x, fy, 0.3), 0.022, n=4, caps=True)
    parts.append(piece(iron, "iron", smooth=30))
    return finish("Proto_Brownstone", parts)


# ---------- the hotel tower ----------


def tower():
    parts = []
    hw, hd, H = TOWER["w"] / 2, TOWER["d"] / 2, TOWER["h"]
    pod_h = 2.5
    floor_h = 1.1
    n = int((H - 0.8 - pod_h) // floor_h)
    top = pod_h + n * floor_h
    white = P("White")
    glass = P("Glass")
    # The podium: a white frame round a glazed ground floor.
    white.box(-hw - 0.2, hw + 0.2, -hd - 0.2, hd + 0.2, 1.9, pod_h)
    glass.box(-hw - 0.05, hw + 0.05, -hd - 0.05, hd + 0.05, 0, 1.9)
    for s in (-1, 1):
        white.box(s * hw - 0.2, s * hw + 0.2, -hd - 0.2, hd + 0.2, 0, 1.9)
    # Floors: a white slab edge, then a glass band set back between them.
    for i in range(n):
        z = pod_h + i * floor_h
        white.box(-hw, hw, -hd, hd, z, z + 0.26)
        glass.box(-hw + 0.08, hw - 0.08, -hd + 0.08, hd - 0.08, z + 0.26, z + floor_h)
    # Four white corner piers the full height of the tower.
    for sx in (-1, 1):
        for sy in (-1, 1):
            x0, x1 = (hw - 0.35, hw) if sx > 0 else (-hw, -hw + 0.35)
            y0, y1 = (hd - 0.35, hd) if sy > 0 else (-hd, -hd + 0.35)
            white.box(x0, x1, y0, y1, pod_h, top)
    # The crown: a parapet and the plant room.
    white.box(-hw, hw, -hd, hd, top, top + 0.35)
    white.box(-hw * 0.55, hw * 0.55, -hd * 0.5, hd * 0.5, top + 0.35, top + 1.0)
    parts.append(piece(white, "white", bevel=0.02, segs=1, angle=30, smooth=30))
    parts.append(piece(glass, "glass", smooth=30))
    steel = P("Steel")
    steel.box(-1.5, 1.5, -hd - 1.1, -hd - 0.2, 1.05, 1.15)
    for s in (-1, 1):
        steel.bar((s * 1.35, -hd - 1.0, 0), (s * 1.35, -hd - 1.0, 1.05), 0.06, n=8, caps=True)
    parts.append(piece(steel, "canopy", smooth=40))
    return finish("Proto_Tower", parts)


# ---------- the figure ----------


def figure():
    """A scale figure, standing, facing -Y: legs, a tapered body with the arms down its sides, a head."""
    h = FIG_H
    p = P("Figure")
    for s in (-1, 1):
        p.loft(
            [
                [Vector((s * 0.03 + x, y, 0.0)) for x, y in ((-0.026, -0.03), (0.026, -0.03), (0.026, 0.03), (-0.026, 0.03))],
                [Vector((s * 0.034 + x, y, h * 0.47)) for x, y in ((-0.033, -0.034), (0.033, -0.034), (0.033, 0.034), (-0.033, 0.034))],
            ],
            caps=(True, True),
        )
    body = []
    for z, w, d in ((h * 0.45, 0.07, 0.042), (h * 0.62, 0.078, 0.046), (h * 0.79, 0.084, 0.044), (h * 0.83, 0.05, 0.03)):
        body.append([Vector((x, y, z)) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))])
    p.loft(body, caps=(True, True))
    for s in (-1, 1):
        p.bar((s * 0.1, 0, h * 0.8), (s * 0.108, 0.004, h * 0.44), 0.034, 0.038, n=4, caps=True)
    p.uvsphere((0, 0, h * 0.905), (0.05, 0.054, 0.062), seg=10, rings=6)
    ob = piece(p, "figure", smooth=50)
    return finish("Proto_Figure", [ob])


PARTS = [plinth, rail, lambda: hanok_l("Proto_HanokA", 1), lambda: hanok_l("Proto_HanokB", -1), lambda: hanok_u("Proto_HanokC"), hanok_inn, brownstone, tower, figure]


# ---------- export ----------


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
    )
    print("EXPORTED", path, os.path.getsize(path), "bytes")


# ---------- a quick assembly for the preview ----------


def assemble(by):
    """Fifteen hanoks a side along a lane, fifteen brownstones a side along a street, the hotels, and a few figures."""
    made = []

    def put(name, loc, rz=0.0, scale=None):
        o = by[name].copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(rz))
        if scale:
            o.scale = scale
        o.hide_render = False
        made.append(o)
        return o

    lane_x, step = -22.0, LOT["w"]
    kinds = ["Proto_HanokA", "Proto_HanokC", "Proto_HanokB"]
    for k in range(15):
        y = -10 + step * (k + 0.5)
        # Left row faces +X (the lane), right row faces -X; a lot's front is its -Y.
        put(kinds[k % 3], (lane_x - 0.85 - LOT["d"] / 2, y, 0.08 * k), rz=90)
        put(kinds[(k + 1) % 3], (lane_x + 0.85 + LOT["d"] / 2, y, 0.08 * k), rz=-90)
    put("Proto_HanokInn", (lane_x, -10 + 15 * step + INN["d"] / 2, 1.2))
    street_x = 22.0
    for k in range(15):
        y = -10 + ROW["w"] * (k + 0.5)
        put("Proto_Brownstone", (street_x - 2.5 - ROW["d"] / 2, y, 0), rz=90)
        put("Proto_Brownstone", (street_x + 2.5 + ROW["d"] / 2, y, 0), rz=-90)
    put("Proto_Tower", (street_x, -10 + 15 * ROW["w"] + 4.5 + TOWER["d"] / 2, 0))
    for i in range(24):
        put("Proto_Figure", (lane_x + (i % 3 - 1) * 0.45, -9 + i * 1.3, 0.08 * (i * 1.3 / step)), rz=(i * 47) % 360)
    for i in range(6):
        put("Proto_Figure", (street_x + (i % 2 - 0.5) * 3.4, -9 + i * 3.1, 0), rz=(i * 61) % 360)
    p = P("White")
    p.box(-39, -2, -12, 40, -0.2, 0.0)
    p.box(2, 39, -12, 40, -0.2, 0.0)
    ground = piece(p, "ground", smooth=30)
    made.append(ground)
    return made


def main():
    argv = D.args()
    D.reset()
    K.make_materials(ROLES)
    built = []
    for fn in PARTS:
        ob = fn()
        lo, hi = K.bounds([ob])
        dims = hi - lo
        print(f"PART {ob.name:16s} {K.tris(ob):6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  z {lo.z:7.3f}..{hi.z:7.3f}  "
              f"mats {[m.name for m in ob.data.materials]}")
        built.append(ob)
    print(f"KIT {len(built)} parts, {sum(K.tris(o) for o in built)} tris")

    cache = os.path.join(K.REPO, ".cache", "v5")
    if "--no-export" not in argv:
        src = os.path.join(cache, "models", "seoulnyc-kit.glb")
        export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "seoulnyc-kit.glb"))
    if "--no-sheet" in argv:
        return

    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=48, exposure=0.6)
    tiles = os.path.join(cache, "seoulnyc-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    views = {"Proto_Plinth": (30, 30), "Proto_Rail": (60, 20), "Proto_Tower": (28, 16), "Proto_Figure": (20, 8), "Proto_Brownstone": (32, 18)}
    for i, o in enumerate(built):
        o.hide_render = False
        az, el = views.get(o.name, (28, 34))
        paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{o.name}.png"), size=(480, 380),
                                  label=f"{i + 1:02d}  {o.name}  {K.tris(o)} tris", az=az, el=el))
        o.hide_render = True
    by = {o.name: o for o in built}
    made = assemble(by)
    for o in made:
        o.hide_render = False
    lane = [o for o in made if o.data.name.startswith("Proto_Hanok")]
    paths.append(studio.shoot(lane, os.path.join(tiles, "20-lane.png"), size=(480, 380), label="the lane", az=-10, el=30, floor=False))
    paths.append(studio.shoot(made, os.path.join(tiles, "21-assembled.png"), size=(480, 380), label="assembled", az=6, el=34, floor=False))
    K.compose(paths, os.path.join(cache, "seoulnyc-sheet.png"), cols=4)
    studio.shoot(made, os.path.join(cache, "seoulnyc-assembled.png"), size=(1400, 1000), label="seoulnyc kit, assembled", az=8, el=32, floor=False)
    studio.shoot(lane, os.path.join(cache, "seoulnyc-lane.png"), size=(1400, 1000), label="the lane", az=-6, el=36, floor=False,
                 box=((-30, -10, 0), (-14, 34, 3)))


if __name__ == "__main__":
    main()

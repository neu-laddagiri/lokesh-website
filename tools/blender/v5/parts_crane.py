"""
Costco kit, tower crane in three parts so the site can slew the jib and run the hook:

- Proto_CraneMast: 1.6 x 1.6 lattice mast on a concrete footing, 30.0 tall overall. Its top is at Z = 30.0.
- Proto_CraneJib: everything that slews, origin at the slewing pivot (place it at the mast top, (0, 0, 30)).
  Jib 45 along +X, counter-jib 12 along -X with counterweights, cab, tower head, slewing ring.
- Proto_CraneHook: trolley, cable stub and hook block, origin at the top of the cable (the trolley's underside).
  In the jib's frame, put its origin at (x, 0, HOOK_Z) for any x in HOOK_TRAVEL: the trolley wheels then sit on
  the jib's bottom chords.

Crane steel is Accent yellow; slewing ring, pendants, winch, deck and hook are Graphite.
1 unit = 1 m.
"""

import math

from mathutils import Vector

from kit_common import P, finish, piece, rrect

MAST_TOP = 30.0
HOOK_Z = 0.5
HOOK_TRAVEL = (3.5, 44.0)

# Jib geometry (jib frame: z = 0 at the slewing ring's underside).
DECK_Z = 0.85  # turntable top; the jib's bottom chords sit on it
BC = 0.18  # bottom chord size
TC = 0.16  # top chord size
JIB_W = 0.8  # bottom chords at y = +-JIB_W
JIB_H = 1.75  # chord centre to chord centre
JIB_TIP = 45.0


def crane_mast():
    pad = P("Concrete")
    pad.box(-2.5, 2.5, -2.5, 2.5, 0.0, 0.6)
    anch = P("Graphite")
    c = 0.73
    Z0, Z1 = 0.9, MAST_TOP - 0.08
    for sx in (-1, 1):
        for sy in (-1, 1):
            anch.box(sx * c - 0.17, sx * c + 0.17, sy * c - 0.17, sy * c + 0.17, 0.6, Z0, bottom=False)
    anch.box(-0.86, 0.86, -0.86, 0.86, Z1, MAST_TOP)
    steel = P("Accent")
    for sx in (-1, 1):
        for sy in (-1, 1):
            steel.bar((sx * c, sy * c, Z0), (sx * c, sy * c, Z1), 0.14, up=(1, 0, 0), caps=True)
    n = 10
    hs = (Z1 - Z0) / n
    faces = [((-c, -c), (c, -c), (0, -1, 0)), ((c, -c), (c, c), (1, 0, 0)), ((c, c), (-c, c), (0, 1, 0)), ((-c, c), (-c, -c), (-1, 0, 0))]
    for a, b, nrm in faces:
        for k in range(n):
            z0, z1 = Z0 + k * hs, Z0 + (k + 1) * hs
            steel.bar((a[0], a[1], z0 + 0.05), (b[0], b[1], z0 + 0.05), 0.07, up=nrm)
            p0, p1 = (a, b) if k % 2 == 0 else (b, a)
            steel.bar((p0[0], p0[1], z0 + 0.05), (p1[0], p1[1], z1 - 0.02), 0.065, up=nrm)
        steel.bar((a[0], a[1], Z1 - 0.06), (b[0], b[1], Z1 - 0.06), 0.07, up=nrm)
    return finish("Proto_CraneMast", [piece(pad, bevel=0.04, segs=1), piece(anch, bevel=0.01, segs=1), piece(steel, smooth=20)])


def crane_jib():
    ring = P("Graphite")
    n = 24

    def circ(z, r):
        return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]

    ring.loft([circ(0.0, 0.95), circ(0.35, 0.95)], caps=(False, True))
    yel = P("Accent")
    yel.box(-1.6, 1.6, -1.0, 1.0, 0.35, DECK_Z)
    # Tower head: four legs leaning in to a cap, X-braced.
    lat = P("Accent")
    top = 7.0
    legs = [((sx * 0.8, sy * 0.8, DECK_Z), (sx * 0.35, sy * 0.35, top)) for sx in (-1, 1) for sy in (-1, 1)]
    for p0, p1 in legs:
        lat.bar(p0, p1, 0.18, up=(0, 0, 1), caps=True)
    for (a0, a1), (b0, b1) in (((legs[0]), (legs[1])), ((legs[2]), (legs[3])), ((legs[0]), (legs[2])), ((legs[1]), (legs[3]))):
        A0, A1, B0, B1 = Vector(a0), Vector(a1), Vector(b0), Vector(b1)
        lat.bar(A0 + (A1 - A0) * 0.1, B0 + (B1 - B0) * 0.75, 0.07)
        lat.bar(B0 + (B1 - B0) * 0.1, A0 + (A1 - A0) * 0.75, 0.07)
    yel.box(-0.45, 0.45, -0.45, 0.45, top, top + 0.3)
    # Jib: two bottom chords and a top chord, zig-zag lacing on the sides, struts across the bottom.
    zb = DECK_Z + BC / 2
    zt = zb + JIB_H
    for sy in (-1, 1):
        lat.bar((1.0, sy * JIB_W, zb), (JIB_TIP, sy * JIB_W, zb), BC, up=(0, 0, 1), caps=True)
    x_root = 0.8 - 0.45 * (zt - DECK_Z) / (top - DECK_Z)
    panels = 19
    p = (JIB_TIP - 1.6) / panels
    bot = [1.6 + i * p for i in range(panels + 1)]
    tops = [x + p / 2 for x in bot[:-1]]
    lat.bar((x_root, 0, zt), (tops[-1], 0, zt), TC, up=(0, 0, 1), caps=True)
    for sy in (-1, 1):
        nrm = Vector((0, sy * JIB_H, JIB_W)).normalized()
        for i in range(panels):
            lat.bar((bot[i], sy * JIB_W, zb), (tops[i], 0, zt), 0.08, up=nrm)
            lat.bar((tops[i], 0, zt), (bot[i + 1], sy * JIB_W, zb), 0.08, up=nrm)
    for x in bot:
        lat.bar((x, -JIB_W, zb), (x, JIB_W, zb), 0.08, up=(0, 0, 1))
    tip = P("Graphite")
    tip.box(JIB_TIP - 0.3, JIB_TIP + 0.0, -0.6, 0.6, zb - 0.12, zb + 0.25)
    # Counter-jib: two box girders, cross members, a grated deck, handrails, counterweights and the hoist winch.
    cj = P("Accent")
    for sy in (-1, 1):
        cj.box(-12.0, -1.0, sy * 0.9 - 0.06, sy * 0.9 + 0.06, DECK_Z, DECK_Z + 0.5)
        cj.bar((-12.0, sy * 0.96, DECK_Z + 1.5), (-1.6, sy * 0.96, DECK_Z + 1.5), 0.045, up=(0, 0, 1), caps=True)
        for x in (-11.9, -9.3, -6.7, -4.1, -1.7):
            cj.bar((x, sy * 0.96, DECK_Z + 0.5), (x, sy * 0.96, DECK_Z + 1.5), 0.045, up=(1, 0, 0))
    for x in (-11.94, -8.0, -4.5, -2.0):
        cj.bar((x, -0.84, DECK_Z + 0.1), (x, 0.84, DECK_Z + 0.1), 0.1, up=(0, 0, 1))
    gr = P("Graphite")
    gr.box(-11.9, -1.6, -0.84, 0.84, DECK_Z + 0.45, DECK_Z + 0.49)
    gr.cyl((-6.2, -0.6, DECK_Z + 0.95), 0.42, 1.2, n=16, axis=(0, 1, 0))
    gr.box(-6.55, -5.85, 0.62, 0.84, DECK_Z + 0.5, DECK_Z + 1.1)
    gr.box(-4.2, -3.2, -0.75, -0.15, DECK_Z + 0.49, DECK_Z + 1.65)
    cw = P("Concrete")
    for k in range(4):
        x0 = -11.9 + k * 0.62
        cw.box(x0, x0 + 0.58, -0.84, 0.84, DECK_Z - 1.6, DECK_Z + 1.2)
    # Pendants from the tower head to the jib's top chord and to the counter-jib's end.
    pen = P("Graphite")
    pen.bar((0.3, 0, top + 0.1), (24.0, 0, zt + TC / 2), 0.07)
    for sy in (-1, 1):
        pen.bar((-0.3, sy * 0.3, top + 0.1), (-11.7, sy * 0.9, DECK_Z + 0.5), 0.07)
    # Operator cab on the +Y side of the jib root, looking along the jib.
    cab = P("Accent")
    cab.box(0.5, 2.3, 1.05, 2.25, 0.6, 2.9)
    gl = P("Glass")
    gl.box(2.3, 2.306, 1.15, 2.15, 1.35, 2.78)
    gl.box(0.7, 2.12, 2.25, 2.256, 1.35, 2.78)
    gr.box(0.6, 2.2, 0.9, 1.1, 0.4, 0.75)
    return finish("Proto_CraneJib", [
        piece(ring, smooth=30),
        piece(yel, bevel=0.03, segs=1),
        piece(lat, smooth=20),
        piece(tip),
        piece(cj, smooth=20),
        piece(gr, smooth=30),
        piece(cw, bevel=0.03, segs=1),
        piece(pen, smooth=20),
        piece(cab, bevel=0.05, segs=2),
        piece(gl),
    ])


def crane_hook():
    CABLE = 3.0
    tr = P("Accent")
    tr.box(-0.7, 0.7, -1.0, 1.0, 0.0, 0.3)
    for sy in (-1, 1):
        tr.box(-0.6, 0.6, sy * 0.97 - 0.03, sy * 0.97 + 0.03, 0.3, 0.75)
    gr = P("Graphite")
    zc = DECK_Z + BC + 0.06 - HOOK_Z  # wheel centres ride on the bottom chords
    for sx in (-1, 1):
        for sy in (-1, 1):
            gr.cyl((sx * 0.45, sy * 0.71, zc), 0.06, 0.24, n=8, axis=(0, sy, 0))
    for sy in (-0.12, 0.12):
        gr.cyl((-0.05, sy, 0.0), 0.15, 0.1, n=12, axis=(1, 0, 0))
        gr.cyl((0, sy, -CABLE), 0.022, CABLE, n=6, caps=(False, False))
    blk = P("Accent")
    blk.prism(rrect(0.56, 0.78, 0.2, 3, cy=-CABLE - 0.39), -0.12, 0.12, axis="X")
    for sx in (-1, 1):
        gr.cyl((sx * 0.12, 0, -CABLE - 0.28), 0.19, 0.03, n=16, axis=(sx, 0, 0))
    gr.cyl((0, 0, -CABLE - 0.95), 0.075, 0.18, n=10, caps=(True, True))
    path = [Vector((0, 0, -CABLE - 0.95)), Vector((0, 0, -CABLE - 1.12))]
    cy, cz, r = 0.17, -CABLE - 1.16, 0.17
    for k in range(1, 10):
        t = math.radians(180 + 215 * k / 9)
        path.append(Vector((0, cy + r * math.cos(t), cz + r * math.sin(t))))
    radii = [1.0, 1.0] + [1.0 - 0.55 * (k / 9) ** 1.5 for k in range(1, 10)]
    gr.tube(path, 0.06, n=8, caps=(False, True), radii=radii)
    return finish("Proto_CraneHook", [piece(tr, bevel=0.02, segs=1), piece(gr, smooth=50), piece(blk, bevel=0.02, segs=2)])


PARTS = [(crane_mast, 3000), (crane_jib, 3000), (crane_hook, 3000)]

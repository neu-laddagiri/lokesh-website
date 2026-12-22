"""
Costco kit, vehicles and people: a white scale-model car, a cab-over tractor with a 40-foot box trailer, and a
standing scale figure. 1 unit = 1 m. Vehicles point +X; the figure faces -Y.
"""

import math

from kit_common import P, finish, piece


def car_ring(x, w, wb, zb, zs, top):
    """One cross-section of the car body, 12 points counter-clockwise seen from the front (+X): a tucked sill, the
    body's widest line, a rounded shoulder at the belt, then the greenhouse (or the hood/tail deck).
    top = ("glass", g, zt) for a greenhouse section, ("deck", lift) for hood and tail sections."""
    if top[0] == "glass":
        _, g, zt = top
        r = [(g, zt - 0.07), (g - 0.16, zt)]
    else:
        lift = top[1]
        r = [(w - 0.13, zs + lift * 0.55), (0.42, zs + lift)]
    right = [(wb, zb), (w - 0.025, zb + 0.1), (w, zs - 0.2), (w - 0.035, zs)] + r
    left = [(-y, z) for y, z in reversed(right)]
    yz = [(-wb, zb)] + right + left[:-1]
    return [(x, y, z) for y, z in yz]


def car():
    """White scale-model car (a compact crossover), 4.6 x 1.8 x 1.5: one lofted body, rounded in plan and section,
    with glass above the belt line, on two disc axles."""
    S = [
        car_ring(2.31, 0.64, 0.52, 0.38, 0.62, ("deck", 0.02)),
        car_ring(2.25, 0.81, 0.70, 0.27, 0.78, ("deck", 0.04)),
        car_ring(2.02, 0.89, 0.79, 0.22, 0.91, ("deck", 0.07)),
        car_ring(0.84, 0.90, 0.80, 0.20, 1.01, ("glass", 0.80, 1.10)),
        car_ring(0.06, 0.90, 0.80, 0.20, 1.02, ("glass", 0.71, 1.50)),
        car_ring(-1.55, 0.90, 0.80, 0.21, 1.04, ("glass", 0.71, 1.48)),
        car_ring(-2.12, 0.88, 0.78, 0.25, 1.03, ("glass", 0.76, 1.12)),
        car_ring(-2.26, 0.83, 0.72, 0.29, 0.98, ("deck", 0.03)),
        car_ring(-2.31, 0.70, 0.58, 0.36, 0.90, ("deck", 0.02)),
    ]
    body = P("White", "Glass")
    faces = body.loft(S)
    # loft() makes 12 quads per band in ring order (column c joins ring points c and c + 1), then the two caps.
    # Column 4 is the right side window (belt to roof corner), 8 the left, 6 the middle of the windscreen and rear
    # window; columns 5 and 7 stay body colour there, as the A and C pillars.
    nv = len(S[0])
    glass_i = body.mi("Glass")
    for band, cols in ((3, (4, 6, 8)), (4, (4, 8)), (5, (4, 6, 8))):
        for c in cols:
            faces[band * nv + c].material_index = glass_i
    wheels = P("Rubber")
    for x in (1.36, -1.36):
        wheels.cyl((x, -0.8, 0.33), 0.33, 1.6, n=10, axis=(0, 1, 0))
    # Plain smooth normals (no area weighting): the body should read as one rounded shell.
    return finish("Proto_Car", [piece(body, smooth=60, mat_sharp=True), piece(wheels, smooth=40)], normals=None)


def wheel(p, x, y0, y1, r, outer_sign, n=12):
    """A tyre (Rubber) with a recessed hub (Metal) on its outer face; y0 -> y1 is inner -> outer."""
    def ring(y, rr):  # phase 0: one vertex straight down, so the tyre rests on Z = 0
        return [(x + rr * math.cos(2 * math.pi * i / n), y, r + rr * math.sin(2 * math.pi * i / n)) for i in range(n)]

    rec = 0.03 * outer_sign
    faces = p.loft([ring(y0, r), ring(y1, r), ring(y1, r * 0.58), ring(y1 - rec, r * 0.58)], caps=(True, True), role="Rubber")
    faces[-1].material_index = p.mi("Metal")
    return faces


def truck():
    """Cab-over tractor with a 40-foot box trailer, 16.0 x 2.5 x 4.0, front at +X. Trailer floor at 1.25 (dock height),
    kingpin over the fifth wheel at x = 3.3."""
    tr = P("White")
    tr.box(-8.0, 4.2, -1.25, 1.25, 1.27, 4.0)
    rail = P("Graphite")
    rail.box(-8.0, 4.2, -1.26, 1.26, 1.15, 1.27)
    rail.box(-8.012, -8.0, -0.01, 0.01, 1.3, 3.95)  # rear door split
    rail.box(-7.95, -7.85, -1.15, 1.15, 0.5, 0.62)  # under-ride guard
    for y in (-0.8, 0.8):
        rail.bar((-7.9, y, 0.62), (-7.9, y, 1.15), 0.08, up=(1, 0, 0))
        rail.box(-7.6, -4.9, y * 0.625 - 0.06, y * 0.625 + 0.06, 0.95, 1.15)  # bogie slider rails
        rail.bar((2.4, y, 0.26), (2.4, y, 1.15), 0.1, up=(1, 0, 0))  # landing gear legs
        rail.box(2.28, 2.52, y - 0.12, y + 0.12, 0.22, 0.26)
    rail.bar((2.4, -0.8, 0.6), (2.4, 0.8, 0.6), 0.05, up=(1, 0, 0))
    met = P("Metal")
    for y in (-0.9, -0.35, 0.35, 0.9):
        met.cyl((-8.02, y, 1.35), 0.016, 2.55, n=8, caps=(False, False))
    # Tractor.
    cab = P("White")
    cab.prism([(5.6, 1.05), (7.95, 1.05), (7.95, 2.2), (7.83, 3.75), (5.6, 3.75)], -1.25, 1.25, axis="Y")
    defl = P("White")
    defl.prism([(5.62, 3.74), (7.45, 3.74), (7.2, 3.8), (5.78, 3.98), (5.62, 3.98)], -1.15, 1.15, axis="Y")
    gl = P("Glass")

    def fx(z):  # the raked cab front
        return 7.95 - 0.12 * (z - 2.2) / 1.55

    gl.prism([(fx(2.45), 2.45), (fx(2.45) + 0.008, 2.45), (fx(3.48) + 0.008, 3.48), (fx(3.48), 3.48)], -1.1, 1.1, axis="Y")
    for sy in (-1, 1):
        y0, y1 = sy * 1.25, sy * 1.257
        gl.prism([(6.75, 2.45), (fx(2.45) - 0.12, 2.45), (fx(3.32) - 0.12, 3.32), (6.75, 3.32)], min(y0, y1), max(y0, y1), axis="Y")
    dark = P("Graphite")
    dark.box(7.95, 7.962, -0.78, 0.78, 1.35, 2.05)  # grille
    dark.box(7.72, 8.0, -1.22, 1.22, 0.55, 1.0)  # bumper
    for y in (-0.45, 0.45):
        dark.box(1.4, 7.6, y - 0.05, y + 0.05, 0.75, 1.05)  # chassis rails
    dark.box(2.8, 3.8, -0.7, 0.7, 1.05, 1.2)  # fifth wheel
    for sy in (-1, 1):
        for z in (0.56, 0.84):
            dark.box(6.45, 7.25, sy * 1.16 - 0.08, sy * 1.16 + 0.08, z, z + 0.06)  # steps
        dark.bar((7.8, sy * 1.25, 3.0), (7.9, sy * 1.42, 3.0), 0.04, up=(0, 0, 1))  # mirror arm
        dark.box(7.86, 7.94, sy * 1.45 - 0.035, sy * 1.45 + 0.035, 2.66, 3.02)  # mirror
    lamps = P("Metal")
    for y in (-0.95, 0.95):
        lamps.box(7.995, 8.008, y - 0.17, y + 0.17, 0.76, 0.9)
    for y in (-0.85, 0.85):
        lamps.cyl((4.4, y, 0.75), 0.3, 1.0, n=12, axis=(1, 0, 0))  # fuel tanks
    wh = P("Rubber")
    R = 0.52
    for x in (6.9,):
        for sy in (-1, 1):
            wheel(wh, x, sy * 0.93, sy * 1.25, R, sy)
    for x in (2.35, 3.65, -5.9, -7.15):
        for sy in (-1, 1):
            wheel(wh, x, sy * 0.64, sy * 1.24, R if x > 0 else 0.5, sy)
    axles = P("Graphite")
    for x, ww in ((6.9, 0.93), (2.35, 0.64), (3.65, 0.64), (-5.9, 0.64), (-7.15, 0.64)):
        axles.cyl((x, -ww, R), 0.07, 2 * ww, n=8, axis=(0, 1, 0), caps=(False, False))
    return finish("Proto_Truck", [
        piece(tr, bevel=0.03, segs=2),
        piece(rail, smooth=20),
        piece(met, smooth=50),
        piece(cab, bevel=0.07, segs=3),
        piece(defl, bevel=0.03, segs=2),
        piece(gl),
        piece(dark, smooth=20),
        piece(lamps, smooth=40),
        piece(wh, smooth=40),
        piece(axles, smooth=50),
    ])


def ell(cx, cy, z, rx, ry, n, phase=0.0):
    return [(cx + rx * math.cos(phase + 2 * math.pi * i / n), cy + ry * math.sin(phase + 2 * math.pi * i / n), z) for i in range(n)]


def figure():
    """White scale figure of a standing adult, 1.75 tall, facing -Y: head, neck and shoulders, tapered torso,
    arms hanging free of the body, two legs with shoes. Open ends of the limbs and neck sit inside the torso or head."""
    body = P("White")
    body.uvsphere((0, 0.005, 1.635), (0.082, 0.098, 0.115), seg=8, rings=5)
    torso = [(0.86, 0.155, 0.095), (0.98, 0.17, 0.105), (1.12, 0.145, 0.092), (1.30, 0.175, 0.105), (1.43, 0.205, 0.097),
             (1.575, 0.045, 0.045)]
    body.loft([ell(0, 0, z, rx, ry, 8, math.pi / 8) for z, rx, ry in torso], caps=(True, False))
    for sx in (-1, 1):
        legs = [(0.088, 0.0, 0.97, 0.07, 0.08), (0.1, 0.005, 0.5, 0.056, 0.062), (0.105, 0.015, 0.1, 0.04, 0.045),
                (0.108, -0.045, 0.0, 0.048, 0.13)]
        body.loft([ell(sx * x, y, z, rx, ry, 6, math.pi / 6) for x, y, z, rx, ry in legs], caps=(False, True))
        arms = [(0.14, 0.0, 1.37, 0.036, 0.036), (0.232, 0.008, 1.12, 0.042, 0.042), (0.238, -0.01, 0.865, 0.032, 0.034),
                (0.235, -0.02, 0.745, 0.022, 0.042)]
        body.loft([ell(sx * x, y, z, rx, ry, 5, math.pi / 2) for x, y, z, rx, ry in arms], caps=(False, True))
    return finish("Proto_Figure", [piece(body, smooth=75)])


PARTS = [(car, 300), (truck, 3000), (figure, 300)]

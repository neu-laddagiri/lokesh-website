"""
Costco kit, rooftop, site and interior parts: HVAC unit, skylight, canopy, food-court table, locker bank, checkout,
pallet rack bay, loaded pallet, walk-in cooler, rainwater tank, EV charger, tree, survey stake, wheel stop.
1 unit = 1 m. Fronts face -Y unless a builder says otherwise.
"""

import math

from mathutils import Vector

from kit_common import P, along, catmull, finish, piece, rrect, soft_facets
from parts_structure import h_profile


def circle(cx, cy, z, r, n, phase=None):
    phase = math.pi / n if phase is None else phase
    return [(cx + r * math.cos(phase + 2 * math.pi * i / n), cy + r * math.sin(phase + 2 * math.pi * i / n), z) for i in range(n)]


def annulus(p, cx, cy, z, r0, r1, n, role=None):
    """A flat ring facing up (single-sided, for grilles seen from above)."""
    a, b = circle(cx, cy, z, r0, n), circle(cx, cy, z, r1, n)
    bm = p.bm
    va, vb = [bm.verts.new(v) for v in a], [bm.verts.new(v) for v in b]
    faces = [bm.faces.new((va[i], vb[i], vb[(i + 1) % n], va[(i + 1) % n])) for i in range(n)]
    for f in faces:
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    return p._done(faces, role, fix=False)


def hvac():
    """Packaged rooftop unit, 4.0 x 2.0 cabinet, 1.6 tall on its curb: access doors on the air-handler end,
    louvred condenser coil grilles, two condenser fans under wire grilles, and an economizer hood on the -X end."""
    Z0, Z1 = 0.32, 1.52
    curb = P("Graphite")
    curb.box(-1.9, 1.9, -0.9, 0.9, 0.0, 0.22)
    curb.box(-2.0, 2.0, -1.0, 1.0, 0.22, Z0)
    cab = P("White")
    cab.box(-2.0, 2.0, -1.0, 1.0, Z0, Z1)
    hood = P("White")
    hood.prism([(-2.0, 0.78), (-2.0, 1.46), (-2.4, 1.38), (-2.4, 0.9)], -0.85, 0.85, axis="Y")
    det = P("White")
    # Access doors (slightly proud panels) and their latches, both long sides.
    for sy in (-1, 1):
        yf = sy * 1.0
        for xa, xb in ((-1.9, -1.16), (-1.1, -0.36), (-0.3, 0.2)):
            y0, y1 = (yf, yf + sy * 0.008)
            det.prism([(xa, 0.42), (xb, 0.42), (xb, 1.42), (xa, 1.42)], min(y0, y1), max(y0, y1), axis="Y",
                      caps=(sy < 0, sy > 0))
            det.prism([(xb - 0.09, 0.86), (xb - 0.06, 0.86), (xb - 0.06, 0.98), (xb - 0.09, 0.98)],
                      min(yf + sy * 0.008, yf + sy * 0.03), max(yf + sy * 0.008, yf + sy * 0.03), axis="Y", role="Metal")
    # Condenser coil grilles: dark backing with angled louvre slats, on both sides and the +X end.
    grille = P("Graphite")
    slats = P("White")
    for sy in (-1, 1):
        yf = sy * 1.0
        grille.prism([(0.45, 0.46), (1.86, 0.46), (1.86, 1.42), (0.45, 1.42)], min(yf, yf + sy * 0.006), max(yf, yf + sy * 0.006), axis="Y")
        for k in range(8):
            zc = 0.52 + k * 0.12
            prof = [(yf, zc + 0.035), (yf, zc - 0.005), (yf + sy * 0.035, zc - 0.04), (yf + sy * 0.035, zc)]
            slats.prism(prof, 0.45, 1.86, axis="X")
    grille.box(2.0, 2.006, -0.86, 0.86, 0.46, 1.42)
    for k in range(8):
        zc = 0.52 + k * 0.12
        slats.prism([(2.0, zc + 0.035), (2.0, zc - 0.005), (2.035, zc - 0.04), (2.035, zc)], -0.86, 0.86, axis="Y")
    fans = P("White")
    fan_in = P("Graphite")
    blades = P("Metal")
    wire = P("Graphite")
    for fy in (-0.5, 0.5):
        cx, cy = 1.15, fy
        r_in, r_out, top, floor = 0.36, 0.42, Z1 + 0.08, Z1 - 0.06
        fans.loft([circle(cx, cy, Z1, r_out, 24), circle(cx, cy, top, r_out, 24), circle(cx, cy, top, r_in, 24),
                   circle(cx, cy, floor, r_in, 24)], caps=(False, False))
        bm = fan_in.bm
        vs = [bm.verts.new(v) for v in circle(cx, cy, floor + 0.001, r_in, 24)]
        fan_in._done([bm.faces.new(vs)], None, fix=False)
        blades.cyl((cx, cy, floor), 0.07, 0.07, n=10, caps=(False, True))
        for k in range(3):
            t = 2 * math.pi * k / 3
            d = Vector((math.cos(t), math.sin(t), 0))
            blades.bar((cx + d.x * 0.06, cy + d.y * 0.06, floor + 0.04), (cx + d.x * 0.33, cy + d.y * 0.33, floor + 0.04), 0.12, 0.012,
                       up=Vector((-d.y, d.x, 0.6)).normalized(), caps=True)
        for r0, r1 in ((0.12, 0.14), (0.24, 0.26), (0.345, 0.36)):
            annulus(wire, cx, cy, top - 0.012, r0, r1, 24)
        for k in range(4):
            t = math.pi / 4 + k * math.pi / 2
            d = Vector((math.cos(t), math.sin(t), 0))
            wire.bar((cx + d.x * 0.05, cy + d.y * 0.05, top - 0.014), (cx + d.x * 0.36, cy + d.y * 0.36, top - 0.014), 0.014, 0.008)
    return finish("Proto_HVAC", [
        piece(curb, bevel=0.008, segs=1),
        piece(cab, bevel=0.016, segs=2),
        piece(hood, bevel=0.01, segs=2),
        piece(det, smooth=20),
        piece(grille),
        piece(slats, smooth=20),
        piece(fans, smooth=40),
        piece(fan_in),
        piece(blades, smooth=40),
        piece(wire, smooth=40),
    ])


def skylight():
    """Commercial dome skylight, 2.0 x 1.2: insulated curb, metal flange, low acrylic dome."""
    curb = P("White")
    curb.box(-1.0, 1.0, -0.6, 0.6, 0.0, 0.28)
    flange = P("Metal")
    flange.box(-1.04, 1.04, -0.64, 0.64, 0.28, 0.33)
    dome = P("Glass")
    us = [-1, -0.97, -0.9, -0.76, -0.52, -0.2, 0.2, 0.52, 0.76, 0.9, 0.97, 1]
    A, B, Z, H = 1.0, 0.6, 0.33, 0.24
    bm = dome.bm
    grid = [[bm.verts.new((u * A, v * B, Z + H * math.sqrt(max(0, 1 - u ** 4)) * math.sqrt(max(0, 1 - v ** 4)))) for u in us] for v in us]
    faces = []
    for j in range(len(us) - 1):
        for i in range(len(us) - 1):
            faces.append(bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])))
    for f in faces:
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    dome._done(faces, None, fix=False)
    return finish("Proto_Skylight", [piece(curb, bevel=0.012, segs=2), piece(flange, bevel=0.006, segs=1), piece(dome, smooth=60)])


def canopy():
    """Entrance and food-court canopy, 24 x 8, 4.5 high: a thin flat roof on two steel beams and eight slim round posts."""
    roof = P("White")
    roof.box(-12.0, 12.0, -4.0, 4.0, 4.15, 4.5)
    steel = P("Graphite")
    for y in (-2.6, 2.6):
        steel.prism([(y + u, 3.8 + 0.175 + v) for u, v in h_profile(0.2, 0.35, 0.016, 0.01)], -11.6, 11.6, axis="X")
    posts = P("Graphite")
    plates = P("Graphite")
    for x in (-10.5, -3.5, 3.5, 10.5):
        for y in (-2.6, 2.6):
            posts.cyl((x, y, 0.03), 0.135, 3.8 - 0.03, n=16, caps=(False, False))
            plates.box(x - 0.25, x + 0.25, y - 0.25, y + 0.25, 0.0, 0.03)
    return finish("Proto_Canopy", [piece(roof, bevel=0.025, segs=2), piece(steel, smooth=20), piece(posts, smooth=30), piece(plates)])


def food_table():
    """Food-court table for four: a 0.9 m square top on a pedestal, four fixed round stools on a cross frame."""
    top = P("White")
    top.prism(rrect(0.9, 0.9, 0.07, 3), 0.72, 0.76)
    seats = P("White")
    frame = P("Graphite")
    frame.cyl((0, 0, 0.06), 0.045, 0.66, n=10, caps=(False, False))
    frame.box(-0.09, 0.09, -0.09, 0.09, 0.0, 0.03)
    for k in range(4):
        t = k * math.pi / 2
        x, y = 0.70 * math.cos(t), 0.70 * math.sin(t)
        frame.bar((0, 0, 0.06), (x, y, 0.06), 0.06, 0.04, caps=False)
        frame.box(x - 0.06, x + 0.06, y - 0.06, y + 0.06, 0.0, 0.04)
        frame.cyl((x, y, 0.04), 0.028, 0.38, n=8, caps=(False, False))
        seats.cyl((x, y, 0.42), 0.19, 0.05, n=16)
    return finish("Proto_FoodTable", [
        piece(top, bevel=0.01, segs=2, angle=45),
        piece(seats, bevel=0.012, segs=1, angle=45, smooth=30),
        piece(frame, smooth=50),
    ])


def locker_bank():
    """Click-and-collect locker bank, 6.0 x 0.8 x 2.2, doors facing -Y: ten columns of doors in three sizes,
    with a screen and scanner column."""
    body = P("White")
    body.box(-3.0, 3.0, -0.4, 0.4, 0.1, 2.2)
    plinth = P("Graphite")
    plinth.box(-2.96, 2.96, -0.36, 0.38, 0.0, 0.1)
    doors = P("White")
    hw = P("Metal")
    kiosk = P("Graphite")
    X0, pitch = -2.94, 0.588
    rows = [0.16, 0.66, 1.16, 1.52, 1.88, 2.12]
    yf = -0.4
    for c in range(10):
        xa, xb = X0 + c * pitch, X0 + (c + 1) * pitch
        for r in range(5):
            za, zb = rows[r], rows[r + 1]
            if c == 3 and r in (2, 3):
                continue
            doors.prism([(xa + 0.006, za + 0.006), (xb - 0.006, za + 0.006), (xb - 0.006, zb - 0.006), (xa + 0.006, zb - 0.006)],
                        yf - 0.014, yf, axis="Y", caps=(True, False))
            zc = (za + zb) / 2
            hw.prism([(xb - 0.05, zc - 0.04), (xb - 0.035, zc - 0.04), (xb - 0.035, zc + 0.04), (xb - 0.05, zc + 0.04)],
                     yf - 0.03, yf - 0.014, axis="Y", caps=(True, False))
    xa, xb = X0 + 3 * pitch, X0 + 4 * pitch
    kiosk.prism([(xa + 0.02, 1.2), (xb - 0.02, 1.2), (xb - 0.02, 1.84), (xa + 0.02, 1.84)], yf - 0.025, yf, axis="Y", caps=(True, False))
    kiosk.prism([(xa + 0.1, 1.04), (xb - 0.1, 1.04), (xb - 0.1, 1.12), (xa + 0.1, 1.12)], yf - 0.09, yf, axis="Y", caps=(True, False))
    screen = P("Glass")
    screen.prism([(xa + 0.06, 1.32), (xb - 0.06, 1.32), (xb - 0.06, 1.76), (xa + 0.06, 1.76)], yf - 0.029, yf - 0.025, axis="Y",
                 caps=(True, False))
    return finish("Proto_LockerBank", [
        piece(body, bevel=0.012, segs=2),
        piece(plinth),
        piece(doors, bevel=0.003, segs=1),
        piece(hw),
        piece(kiosk, bevel=0.004, segs=1),
        piece(screen),
    ])


def checkout():
    """Checkout lane, 6.0 x 1.2: belt counter, scanner, register screen for the cashier (+Y), a small customer screen
    post in the lane (-Y), a packing shelf, and the lane light on its pole."""
    body = P("White")
    body.box(-3.0, 1.2, -0.42, 0.42, 0.1, 0.86)
    body.box(1.3, 3.0, -0.42, 0.42, 0.1, 0.8)
    kick = P("Graphite")
    kick.box(-2.96, 1.16, -0.38, 0.38, 0.0, 0.1)
    kick.box(1.34, 2.96, -0.38, 0.38, 0.0, 0.1)
    belt = P("Rubber")
    belt.box(-2.9, 0.2, -0.29, 0.29, 0.86, 0.875)
    met = P("Metal")
    for x in (-2.9, 0.2):
        met.cyl((x, -0.3, 0.866), 0.022, 0.6, n=10, axis=(0, 1, 0))
    for sy in (-1, 1):
        met.box(-2.95, 0.25, min(sy * 0.3, sy * 0.35), max(sy * 0.3, sy * 0.35), 0.86, 0.9)
    gl = P("Glass")
    gl.box(0.36, 0.74, -0.2, 0.2, 0.86, 0.872)
    dev = P("Graphite")
    dev.box(0.4, 0.7, 0.22, 0.32, 0.86, 1.04)
    dev.cyl((0.95, 0.3, 0.86), 0.025, 0.36, n=8, caps=(False, True))
    dev.box(0.76, 1.14, 0.26, 0.31, 1.2, 1.46)
    gl.box(0.78, 1.12, 0.31, 0.314, 1.22, 1.44)
    dev.cyl((0.95, -0.56, 0.0), 0.03, 1.08, n=8, caps=(False, True))
    dev.box(0.84, 1.06, -0.6, -0.52, 1.08, 1.26)
    gl.box(0.86, 1.04, -0.604, -0.6, 1.1, 1.24)
    dev.cyl((-2.85, 0.52, 0.0), 0.03, 2.3, n=8, caps=(False, True))
    lamp = P("Accent")
    lamp.box(-2.96, -2.74, 0.46, 0.58, 2.3, 2.52)
    return finish("Proto_Checkout", [
        piece(body, bevel=0.012, segs=2),
        piece(kick),
        piece(belt),
        piece(met, smooth=40),
        piece(gl),
        piece(dev, smooth=50),
        piece(lamp, bevel=0.015, segs=2),
    ])


def rack_bay():
    """One selective pallet-rack bay, 2.8 wide (X) x 1.2 deep x 6.0 tall: two upright frames (C-section columns with
    zig-zag bracing) and three levels of step beams, tops at 1.75, 3.5 and 5.25. No pallets."""
    up = P("Graphite")
    for fx in (-1.36, 1.36):
        for sy in (-1, 1):
            cy = sy * 0.5625
            # C-section, open toward the frame's other column.
            c = [(-0.04, -0.0375), (0.04, -0.0375), (0.04, 0.0375), (0.028, 0.0375), (0.028, -0.025), (-0.028, -0.025),
                 (-0.028, 0.0375), (-0.04, 0.0375)]
            pts = [(fx + x, cy + (-y if sy > 0 else y)) for x, y in c]
            if sy > 0:
                pts.reverse()
            up.prism(pts, 0.01, 6.0)
            up.box(fx - 0.06, fx + 0.06, cy - 0.07, cy + 0.07, 0.0, 0.01)
        zs = [0.15, 1.29, 2.43, 3.57, 4.71, 5.85]
        for z in (zs[0], zs[-1]):
            up.bar((fx, -0.525, z), (fx, 0.525, z), 0.032, up=(1, 0, 0))
        for i in range(len(zs) - 1):
            ya, yb = (-0.525, 0.525) if i % 2 == 0 else (0.525, -0.525)
            up.bar((fx, ya, zs[i]), (fx, yb, zs[i + 1]), 0.03, up=(1, 0, 0))
    beams = P("Accent")
    for zt in (1.75, 3.5, 5.25):
        for sy in (-1, 1):
            yo, yi, ys = sy * 0.6, sy * 0.55, sy * 0.57
            prof = [(yo, zt - 0.13), (yi, zt - 0.13), (yi, zt - 0.04), (ys, zt - 0.04), (ys, zt), (yo, zt)]
            beams.prism(prof, -1.32, 1.32, axis="X")
    beams.weights(along("X"))
    return finish("Proto_RackBay", [piece(up, smooth=20), piece(beams, bevel=0.004, segs=1, limit="WEIGHT")])


def pallet():
    """A loaded 1.2 x 1.0 stringer pallet (fork notches in the outer stringers) under a stretch-wrapped load, 1.4 tall."""
    wood = P("Concrete")
    for x in (-0.53, 0.0, 0.53):
        wood.box(x - 0.07, x + 0.07, -0.5, 0.5, 0.0, 0.016)
    notched = [(-0.6, 0.016), (-0.42, 0.016), (-0.42, 0.056), (-0.16, 0.056), (-0.16, 0.016), (0.16, 0.016), (0.16, 0.056),
               (0.42, 0.056), (0.42, 0.016), (0.6, 0.016), (0.6, 0.121), (-0.6, 0.121)]
    for y in (-0.481, 0.481):
        wood.prism(notched, y - 0.019, y + 0.019, axis="Y")
    wood.box(-0.6, 0.6, -0.019, 0.019, 0.016, 0.121)
    for x in (-0.53, -0.265, 0.0, 0.265, 0.53):
        wood.box(x - 0.07, x + 0.07, -0.5, 0.5, 0.121, 0.137, bottom=False)
    load = P("White")

    def ring(z, inset):
        w, h, c = 1.15 / 2 - inset, 0.95 / 2 - inset, 0.05
        return [(w, -h + c, z), (w, h - c, z), (w - c, h, z), (-w + c, h, z), (-w, h - c, z), (-w, -h + c, z), (-w + c, -h, z), (w - c, -h, z)]

    load.loft([ring(0.137, 0.012), ring(0.16, 0.0), ring(0.56, 0.008), ring(0.98, 0.008), ring(1.38, 0.0), ring(1.4, 0.02)])
    return finish("Proto_Pallet", [piece(wood, smooth=20), piece(load, smooth=50)])


def cooler():
    """Walk-in cooler, 20 x 8 x 4: insulated panels with V-joints, trimmed corners, two insulated doors on the -Y face
    (kick plates, view ports, hinges, latches) and two condensing units on the roof."""
    LX, LY, H, Z0 = 10.0, 4.0, 4.0, 0.1
    pts = []

    def run(p0, p1, seams, inward):
        out = [p0]
        for s in seams:
            m = (p0[0] + (p1[0] - p0[0]) * s, p0[1] + (p1[1] - p0[1]) * s)
            d = ((p1[0] - p0[0]), (p1[1] - p0[1]))
            ln = math.hypot(*d)
            d = (d[0] / ln, d[1] / ln)
            out += [(m[0] - d[0] * 0.015, m[1] - d[1] * 0.015), (m[0] + inward[0] * 0.012, m[1] + inward[1] * 0.012),
                    (m[0] + d[0] * 0.015, m[1] + d[1] * 0.015)]
        return out

    sx = [k / 16 for k in range(1, 16)]
    sy = [k / 6 for k in range(1, 6)]
    pts += run((-LX, -LY), (LX, -LY), sx, (0, 1))
    pts += run((LX, -LY), (LX, LY), sy, (-1, 0))
    pts += run((LX, LY), (-LX, LY), sx, (0, -1))
    pts += run((-LX, LY), (-LX, -LY), sy, (1, 0))
    walls = P("White")
    walls.prism(pts, Z0, H - 0.04, caps=(True, False))
    trim = P("White")
    trim.box(-LX - 0.03, LX + 0.03, -LY - 0.03, LY + 0.03, H - 0.06, H)
    for cx in (-1, 1):
        for cy in (-1, 1):
            trim.box(cx * LX - 0.035, cx * LX + 0.035, cy * LY - 0.035, cy * LY + 0.035, Z0, H - 0.06)
    base = P("Concrete")
    base.box(-LX - 0.02, LX + 0.02, -LY - 0.02, LY + 0.02, 0.0, Z0)
    door = P("White")
    hw = P("Metal")
    gl = P("Glass")
    yf = -LY
    for c in (-4.5, 4.5):
        door.prism([(c - 0.7, Z0), (c + 0.7, Z0), (c + 0.7, 2.44), (c - 0.7, 2.44)], yf - 0.05, yf, axis="Y", caps=(True, False))
        door.prism([(c - 0.6, Z0 + 0.04), (c + 0.6, Z0 + 0.04), (c + 0.6, 2.34), (c - 0.6, 2.34)], yf - 0.12, yf - 0.05, axis="Y",
                   caps=(True, False))
        hw.prism([(c - 0.57, Z0 + 0.07), (c + 0.57, Z0 + 0.07), (c + 0.57, 0.5), (c - 0.57, 0.5)], yf - 0.125, yf - 0.12, axis="Y",
                 caps=(True, False))
        gl.prism([(c - 0.17, 1.45), (c + 0.17, 1.45), (c + 0.17, 1.88), (c - 0.17, 1.88)], yf - 0.124, yf - 0.12, axis="Y",
                 caps=(True, False))
        for z in (0.55, 1.3, 2.05):
            hw.box(c - 0.66, c - 0.6, yf - 0.15, yf - 0.05, z, z + 0.2)
        hw.box(c + 0.42, c + 0.56, yf - 0.18, yf - 0.12, 1.05, 1.27)
    units = P("White")
    fans = P("Graphite")
    for ux in (6.4, 8.4):
        units.box(ux - 0.8, ux + 0.8, 2.4, 3.4, H, H + 0.75)
        fans.loft([circle(ux, 2.9, H + 0.75, 0.34, 20), circle(ux, 2.9, H + 0.78, 0.34, 20)], caps=(False, True))
    return finish("Proto_Cooler", [
        piece(walls, smooth=20),
        piece(trim, bevel=0.01, segs=2),
        piece(base, bevel=0.008, segs=1),
        piece(door, bevel=0.012, segs=2),
        piece(hw, smooth=20),
        piece(gl),
        piece(units, bevel=0.015, segs=2),
        piece(fans, smooth=30),
    ])


def tank():
    """Rainwater tank, 4.5 diameter x 6.0 tall on a concrete pad: welded courses, a shallow cone roof with a graphite
    eave band and hatch ring, a ladder (no cage) with a goose-neck over the eave, and an overflow pipe."""
    R, N = 2.25, 36
    pad = P("Concrete")
    pad.loft([circle(0, 0, 0.0, R + 0.3, N), circle(0, 0, 0.15, R + 0.3, N)], caps=(False, True))
    shell = P("White")
    zs = [(0.15, 0), (1.95, 0), (2.0, 0.012), (2.05, 0), (3.85, 0), (3.9, 0.012), (3.95, 0), (5.6, 0)]
    shell.loft([circle(0, 0, z, R - d, N) for z, d in zs], caps=(False, False))
    roof = P("White")
    roof.loft([circle(0, 0, 5.61, R + 0.06, N), circle(0, 0, 5.93, 0.45, N)], caps=(False, False))
    band = P("Graphite")
    band.loft([circle(0, 0, 5.53, R - 0.01, N), circle(0, 0, 5.53, R + 0.06, N), circle(0, 0, 5.61, R + 0.06, N)], caps=(False, False))
    band.loft([circle(0, 0, 5.92, 0.45, 24), circle(0, 0, 6.0, 0.45, 24), circle(0, 0, 6.0, 0.3, 24), circle(0, 0, 5.98, 0.3, 24)],
              caps=(False, True))
    lad = P("Metal")
    yl = -(R + 0.2)
    for x in (-0.225, 0.225):
        lad.bar((x, yl, 0.15), (x, yl, 6.5), 0.06, 0.02, up=(0, 1, 0), caps=True)
        lad.bar((x, yl, 6.5), (x, -(R - 0.45), 6.5), 0.06, 0.02, up=(0, 0, 1), caps=True)
        lad.bar((x, -(R - 0.45), 6.5), (x, -(R - 0.45), 5.75), 0.06, 0.02, up=(0, 1, 0), caps=True)
        for z in (0.7, 2.6, 4.5, 5.45):
            lad.bar((x, yl + 0.01, z), (x, -R + 0.02, z), 0.04, 0.012, up=(0, 0, 1))
    for k in range(18):
        z = 0.45 + 0.3 * k
        lad.cyl((-0.225, yl, z), 0.016, 0.45, n=6, axis=(1, 0, 0), caps=(False, False))
    pipe = P("Graphite")
    a = math.radians(30)
    d = Vector((math.cos(a), math.sin(a), 0))
    p0 = d * (R - 0.05) + Vector((0, 0, 5.3))
    p1 = d * (R + 0.35) + Vector((0, 0, 5.3))
    p2 = d * (R + 0.35) + Vector((0, 0, 0.35))
    pipe.tube([p0, p1 - d * 0.12, p1 + Vector((0, 0, -0.12)), p2], 0.1, n=10, caps=(False, True))
    return finish("Proto_Tank", [
        piece(pad, smooth=30),
        piece(shell, smooth=30),
        piece(roof, smooth=30),
        piece(band, smooth=30),
        piece(lad, smooth=40),
        piece(pipe, smooth=50),
    ])


def ev_charger():
    """EV charging post, 0.4 x 0.3 x 1.6, screen and status light facing -Y, a holstered connector on its +X side,
    and the cable hanging in a loop."""
    body = P("White")
    body.prism(rrect(0.4, 0.3, 0.07, 4), 0.0, 1.6, caps=(False, True))
    body.weights(lambda e: all(v.co.z > 1.59 for v in e.verts))
    face = P("Graphite")
    face.prism([(-0.14, 1.0), (0.14, 1.0), (0.14, 1.42), (-0.14, 1.42)], -0.154, -0.15, axis="Y", caps=(True, False))
    gl = P("Glass")
    gl.prism([(-0.11, 1.18), (0.11, 1.18), (0.11, 1.38), (-0.11, 1.38)], -0.157, -0.154, axis="Y", caps=(True, False))
    led = P("Accent")
    led.prism([(-0.14, 1.48), (0.14, 1.48), (0.14, 1.5), (-0.14, 1.5)], -0.154, -0.15, axis="Y", caps=(True, False))
    hol = P("Graphite")
    hol.box(0.2, 0.29, -0.06, 0.06, 0.95, 1.2)
    plug = P("Graphite")
    plug.bar((0.25, 0.0, 1.02), (0.3, 0.0, 1.27), 0.05, 0.06, up=(0, 1, 0), caps=True)
    plug.cyl((0.3, 0.0, 1.25), 0.034, 0.12, n=10, axis=(0.45, 0, 0.89))
    cable = P("Rubber")
    path = catmull([(0.2, -0.04, 0.55), (0.27, -0.06, 0.42), (0.33, -0.08, 0.2), (0.38, -0.05, 0.1), (0.42, 0.0, 0.28),
                    (0.36, 0.02, 0.62), (0.28, 0.0, 0.98)], per=3)
    cable.tube(path, 0.014, n=6, caps=(False, False))
    return finish("Proto_EVCharger", [
        piece(body, bevel=0.03, segs=3, limit="WEIGHT"),
        piece(face),
        piece(gl),
        piece(led),
        piece(hol, bevel=0.01, segs=1),
        piece(plug, smooth=50),
        piece(cable, smooth=70),
    ])


def tree():
    """Presentation-model tree, 7.0 tall: a slim tapered trunk and an egg-shaped geodesic crown, each facet nudged a
    little so it reads as a made object, shaded with soft facets (part face normal, part smooth)."""
    import random

    trunk = P("White")
    trunk.cyl((0, 0, 0), 0.11, 2.9, n=8, r2=0.06, caps=(False, False))
    crown = P("White")
    crown.geodesic((0, 0, 0), (1, 1, 1), freq=3)
    rnd = random.Random(7)
    CZ, RXY, RUP, RDN = 4.4, 2.1, 2.6, 2.15
    for v in crown.bm.verts:
        d = v.co.normalized()
        j = 1.0 if d.z > 0.95 else 1.0 + rnd.uniform(-0.05, 0.05)
        v.co = Vector((d.x * RXY * j, d.y * RXY * j, CZ + d.z * (RUP if d.z > 0 else RDN) * j))
    crown.bm.normal_update()
    ob = finish("Proto_Tree", [piece(trunk, smooth=50), piece(crown, smooth=90)], normals=None)
    soft_facets(ob, lambda p: p.center.z > 2.0 and len(p.vertices) == 3, blend=0.65)
    return ob


def stake():
    """Survey stake, 0.05 x 0.05 x 0.9, its top painted and flagged in the accent colour."""
    wood = P("White")
    wood.box(-0.025, 0.025, -0.025, 0.025, 0.0, 0.78, bottom=False)
    tip = P("Accent")
    tip.box(-0.025, 0.025, -0.025, 0.025, 0.78, 0.9)
    tape = P("Accent")
    tape.bar((0.022, 0.0, 0.86), (0.085, -0.035, 0.64), 0.024, 0.003, up=(0, 1, 0), caps=True)
    tape.bar((0.018, 0.012, 0.86), (0.06, 0.05, 0.66), 0.024, 0.003, up=(0, 1, 0), caps=True)
    return finish("Proto_Stake", [piece(wood), piece(tip, bevel=0.004, segs=1), piece(tape)])


def stall_stop():
    """Precast parking wheel stop, 1.8 x 0.15 x 0.12, along X."""
    stop = P("Concrete")
    prof = [(-0.075, 0.0), (0.075, 0.0), (0.075, 0.03), (0.045, 0.112), (0.03, 0.12), (-0.03, 0.12), (-0.045, 0.112), (-0.075, 0.03)]
    stop.prism(prof, -0.9, 0.9, axis="X")
    return finish("Proto_StallStop", [piece(stop, bevel=0.008, segs=1, smooth=40)])


PARTS = [
    (hvac, 3000),
    (skylight, 3000),
    (canopy, 3000),
    (food_table, 3000),
    (locker_bank, 3000),
    (checkout, 3000),
    (rack_bay, 3000),
    (pallet, 300),
    (cooler, 3000),
    (tank, 3000),
    (ev_charger, 3000),
    (tree, 300),
    (stake, 3000),
    (stall_stop, 300),
]

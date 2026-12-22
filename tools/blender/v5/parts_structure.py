"""
Costco kit, structure parts: column, joist, girder, tilt-up wall panels, roof strip, solar panel.
1 unit = 1 m of the real building. Each builder returns one finished object at the world origin.
"""

import math

import bmesh
import bpy
from mathutils import Matrix

import desk_common as D
from kit_common import P, along, finish, piece


def h_profile(bf, d, tf, tw):
    """A W-shape cross-section (u across the flanges, v along the depth), counter-clockwise."""
    return [(-bf / 2, -d / 2), (bf / 2, -d / 2), (bf / 2, -d / 2 + tf), (tw / 2, -d / 2 + tf), (tw / 2, d / 2 - tf),
            (bf / 2, d / 2 - tf), (bf / 2, d / 2), (-bf / 2, d / 2), (-bf / 2, d / 2 - tf), (-tw / 2, d / 2 - tf),
            (-tw / 2, -d / 2 + tf), (-bf / 2, -d / 2 + tf)]


def column():
    """W14-style column, 0.35 x 0.35, 10.5 tall overall, on a 0.7 x 0.7 x 0.04 base plate with four anchor bolts."""
    H, BASE, CAP = 10.5, 0.04, 0.025
    plate = P("Graphite")
    plate.box(-0.35, 0.35, -0.35, 0.35, 0, BASE)
    cap = P("Graphite")
    cap.box(-0.2, 0.2, -0.2, 0.2, H - CAP, H)
    shaft = P("Graphite")
    shaft.prism(h_profile(0.35, 0.35, 0.026, 0.016), BASE, H - CAP, caps=(False, False))
    bolts = P("Graphite")
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 0.26, sy * 0.26
            bolts.cyl((x, y, BASE), 0.034, 0.03, n=6, caps=(False, True), phase=0)
            bolts.cyl((x, y, BASE + 0.03), 0.017, 0.045, n=8, caps=(False, True))
    return finish("Proto_Column", [
        piece(plate, bevel=0.006, segs=2),
        piece(cap, bevel=0.004, segs=2),
        piece(shaft, bevel=0.003, segs=2),
        piece(bolts, smooth=50),
    ])


def angle_pts(y0, z0, leg, t, sy, sz):
    """An L angle with its heel at (y0, z0); one leg runs toward sy (horizontal), the other toward sz (vertical)."""
    pts = [(0, 0), (leg, 0), (leg, t), (t, t), (t, leg), (0, leg)]
    return [(y0 + sy * u, z0 + sz * v) for u, v in pts]


# Joist geometry the site needs: the bearing seats rest this far above the joist's own Z = 0.
JOIST_SEAT_Z = 0.9 - 0.127


def joist():
    """Open-web steel joist: double-angle chords and a zig-zag round-bar web. 12.5 long on X, 0.9 deep,
    origin at the centre, bottom chord on Z = 0. Bearing seats at both ends sit 0.127 below the top chord."""
    L, Dp, LEG, T, GAP = 12.5, 0.9, 0.064, 0.008, 0.03
    BOT = 5.75  # the bottom chord stops 0.5 short of each bearing
    ch = P("Graphite")
    for sy in (-1, 1):
        ch.prism(angle_pts(sy * GAP / 2, Dp, LEG, T, sy, -1), -L / 2, L / 2, axis="X")
        ch.prism(angle_pts(sy * GAP / 2, 0.0, LEG, T, sy, 1), -BOT, BOT, axis="X")
    ch.box(L / 2 - 0.16, L / 2, -0.06, 0.06, JOIST_SEAT_Z, Dp - LEG)
    ch.box(-L / 2, -L / 2 + 0.16, -0.06, 0.06, JOIST_SEAT_Z, Dp - LEG)
    web = P("Graphite")
    zt, zb = Dp - 0.03, 0.03
    n = 20
    pts = [(-BOT + 2 * BOT * i / n, zb if i % 2 == 0 else zt) for i in range(n + 1)]
    for (x0, z0), (x1, z1) in zip(pts[:-1], pts[1:]):
        web.bar((x0, 0, z0), (x1, 0, z1), 0.026, n=6, up=(0, 1, 0))
    for sx in (-1, 1):
        web.bar((sx * (L / 2 - 0.12), 0, zt), (sx * BOT, 0, zb), 0.032, n=6, up=(0, 1, 0))
    return finish("Proto_Joist", [piece(ch, smooth=20), piece(web, smooth=65)])


def girder():
    """Plain I-beam, 14.5 long on X, 0.8 deep, bottom flange on Z = 0, with bearing stiffeners at the ends."""
    L, Dp, BF, TF, TW = 14.5, 0.8, 0.3, 0.028, 0.016
    beam = P("Graphite")
    beam.prism([(u, v + Dp / 2) for u, v in h_profile(BF, Dp, TF, TW)], -L / 2, L / 2, axis="X")
    beam.weights(along("X"))
    stiff = P("Graphite")
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.12)
        for ya, yb in ((TW / 2, BF / 2 - 0.012), (-(BF / 2 - 0.012), -TW / 2)):
            stiff.box(x - 0.008, x + 0.008, ya, yb, TF, Dp - TF)
    return finish("Proto_Girder", [piece(beam, bevel=0.004, segs=2, limit="WEIGHT"), piece(stiff)])


# ---------- tilt-up wall panels ----------

PW, PH, PT = 9.0, 10.8, 0.22
REVEALS = (3.6, 7.2)
REV_H, REV_D = 0.075, 0.025


def panel_profile():
    """Panel cross-section in (y, z): interior face at +y, exterior at -y with two reveal grooves."""
    y0, y1 = -PT / 2, PT / 2
    pts = [(y0, 0.0), (y1, 0.0), (y1, PH), (y0, PH)]
    for z in sorted(REVEALS, reverse=True):
        pts += [(y0, z + REV_H / 2), (y0 + REV_D, z + REV_H / 2), (y0 + REV_D, z - REV_H / 2), (y0, z - REV_H / 2)]
    return pts


def bevel_obj(ob, width, segs=2, angle=30, smooth=35):
    """Bevel an existing object in place (used after booleans), then mark hard edges."""
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width, m.segments, m.limit_method = width, segs, "ANGLE"
    m.angle_limit = math.radians(angle)
    m.miter_outer = "MITER_ARC"
    D.apply_all(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < math.radians(smooth)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def panel_body(name, opening=None):
    """The panel as a solid; opening = (x0, x1, z0, z1) cuts a rectangular hole (z0 = 0 reaches the bottom)."""
    body = P("Concrete")
    body.prism(panel_profile(), -PW / 2, PW / 2, axis="X")
    ob = piece(body, name=name + "_body")
    if opening:
        x0, x1, z0, z1 = opening
        cut = P("Concrete")
        cut.box(x0, x1, -1, 1, z0 if z0 > 0 else -1, z1)
        cutter = piece(cut, name=name + "_cut")
        D.boolean(ob, cutter)
        D.apply_all(ob)
        bpy.data.objects.remove(cutter)
    return bevel_obj(ob, 0.012)


def wall_panel():
    """Tilt-up panel 9.0 x 10.8 x 0.22, exterior face -Y, origin at the centre of the bottom edge."""
    return finish("Proto_WallPanel", [panel_body("Panel")])


def wall_panel_dock():
    """Panel with a 3.0 x 3.0 dock door (sill at dock height 1.2), a closed roll-up door set back in the opening,
    the coil hood on the inside face, and two rubber dock bumpers under the sill."""
    X0, X1, Z0, Z1 = -1.5, 1.5, 1.2, 4.2
    body = panel_body("Dock", (X0, X1, Z0, Z1))
    door = P("White")
    yf = -PT / 2 + 0.09  # the curtain's face, set back 0.09 from the exterior face
    yb, rib = yf + 0.03, 0.012
    n = 20
    pts = [(yb, Z0), (yb, Z1), (yf + rib, Z1)]
    for k in range(n):
        za = Z1 - k * (Z1 - Z0) / n
        zb = Z1 - (k + 1) * (Z1 - Z0) / n
        pts += [(yf, za - 0.014), (yf, zb + 0.014), (yf + rib, zb)]
    door.prism(pts, X0, X1, axis="X")
    door.box(X0, X1, yf - 0.012, yb, Z0, Z0 + 0.06, role="Graphite")
    hood = P("White")
    hood.box(X0 - 0.2, X1 + 0.2, PT / 2, PT / 2 + 0.55, Z1 + 0.05, Z1 + 0.65)
    bump = P("Rubber")
    for sx in (-1, 1):
        bump.box(sx * 1.15 - 0.13, sx * 1.15 + 0.13, -PT / 2 - 0.11, -PT / 2, 0.72, 1.17)
    return finish("Proto_WallPanelDock", [
        body,
        piece(door, smooth=20),
        piece(hood, bevel=0.015, segs=2),
        piece(bump, bevel=0.012, segs=2),
    ])


def wall_panel_entry():
    """Panel with a 6 x 4 glazed entrance at floor level: storefront mullions, a transom at door height,
    and a pair of sliding door leaves in the middle bays."""
    X0, X1, Z1, ZT = -3.0, 3.0, 4.0, 2.75
    body = panel_body("Entry", (X0, X1, 0.0, Z1))
    fr = P("Metal")
    W = 0.05
    y0, y1 = -0.06, 0.09
    fr.box(X0, X1, y0, y1, Z1 - W, Z1)
    fr.box(X0, X1, y0, y1, ZT - W / 2, ZT + W / 2)
    for x in (-3.0, -1.5, 0.0, 1.5, 3.0):
        xa = min(max(x - W / 2, X0), X1 - W)
        fr.box(xa, xa + W, y0, y1, 0.0, Z1 - W)
    for xa, xb in ((X0, -1.5), (1.5, X1)):
        fr.box(xa, xb, y0, y1, 0.0, 0.10)
    for xa, xb in ((-1.5, 0.0), (0.0, 1.5)):
        fr.box(xa + W / 2, xb - W / 2, -0.03, 0.03, 0.0, 0.16)
        fr.box(xa + W / 2, xb - W / 2, -0.03, 0.03, ZT - W / 2 - 0.08, ZT - W / 2)
    gl = P("Glass")
    for xa, xb in ((-3.0, -1.5), (-1.5, 0.0), (0.0, 1.5), (1.5, 3.0)):
        door = xa in (-1.5, 0.0)
        gl.box(xa + W / 2, xb - W / 2, 0.004, 0.016, 0.16 if door else 0.10, ZT - W / 2 - (0.08 if door else 0.0))
        gl.box(xa + W / 2, xb - W / 2, 0.004, 0.016, ZT + W / 2, Z1 - W)
    return finish("Proto_WallPanelEntry", [body, piece(fr, smooth=20), piece(gl)])


def roof_strip():
    """One bay of flat roof: 14.5 (X) x 12.5 (Y) x 0.3. Fluted steel deck underneath (flutes along X, spanning
    joist to joist), insulation and a white membrane on top. Origin at the centre bottom."""
    L, W, H = 14.5, 12.5, 0.3
    DECK = 0.076
    top_u = DECK - 0.004  # underside of the deck's top flanges
    n = 62
    pitch = W / n
    pts = [(-W / 2, DECK), (-W / 2, top_u)]
    for i in range(n):
        y = -W / 2 + i * pitch
        pts += [(y + 0.045, top_u), (y + 0.075, 0.0), (y + 0.12, 0.0), (y + 0.15, top_u)]
    pts += [(W / 2, top_u), (W / 2, DECK)]
    deck = P("Graphite")
    deck.prism(pts, -L / 2, L / 2, axis="X")
    top = P("White")
    top.box(-L / 2, L / 2, -W / 2, W / 2, DECK, H)
    return finish("Proto_RoofStrip", [piece(deck, smooth=20), piece(top, bevel=0.02, segs=2)])


def solar_panel():
    """A 2.0 x 1.0 module tilted 10 degrees toward +Y (north, for Chile) on a low ballasted frame.
    Origin at the footprint centre on Z = 0."""
    TILT = math.radians(10)
    LX, LY, T, LIP, SINK = 2.0, 1.0, 0.035, 0.028, 0.004
    LOW = 0.16  # height of the module's low (north) edge underside
    run, rise = LY * math.cos(TILT), LY * math.sin(TILT)
    mod = P("Metal")
    bm = mod.bm

    def ring(hx, hy, z):
        return [bm.verts.new(c) for c in ((-hx, -hy, z), (hx, -hy, z), (hx, hy, z), (-hx, hy, z))]

    ob_ = ring(LX / 2, LY / 2, -T)
    ot = ring(LX / 2, LY / 2, 0.0)
    it = ring(LX / 2 - LIP, LY / 2 - LIP, 0.0)
    il = ring(LX / 2 - LIP, LY / 2 - LIP, -SINK)
    faces = [bm.faces.new(ob_[::-1])]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(bm.faces.new((ob_[i], ob_[j], ot[j], ot[i])))
        faces.append(bm.faces.new((ot[i], ot[j], it[j], it[i])))
        faces.append(bm.faces.new((it[i], it[j], il[j], il[i])))
    glass = bm.faces.new(il)
    faces.append(glass)
    mod._done(faces, None)
    glass.material_index = mod.mi("Solar")
    M = Matrix.Translation((0, 0, LOW + rise / 2 + T * math.cos(TILT))) @ Matrix.Rotation(-TILT, 4, "X")
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts[:])
    fr = P("Metal")
    yN, yS = run / 2, -run / 2
    for sx in (-1, 1):
        x = sx * (LX / 2 - 0.12)
        prof = [(yS - 0.06, 0.0), (yN + 0.06, 0.0), (yN + 0.02, LOW + 0.02), (yS - 0.02, LOW + rise + 0.02)]
        fr.prism(prof, x - 0.015, x + 0.015, axis="X")
    for y in (yS - 0.03, yN + 0.03):
        fr.box(-LX / 2 + 0.05, LX / 2 - 0.05, y - 0.04, y + 0.04, 0.0, 0.035)
    defl = [(yS - 0.05, 0.035), (yS - 0.044, 0.035), (yS - 0.004, LOW + rise), (yS - 0.01, LOW + rise)]
    fr.prism(defl, -LX / 2 + 0.03, LX / 2 - 0.03, axis="X")
    ball = P("Concrete")
    for sx in (-1, 1):
        ball.box(sx * 0.45 - 0.2, sx * 0.45 + 0.2, yS - 0.07, yS + 0.13, 0.035, 0.09)
    return finish("Proto_SolarPanel", [piece(mod, smooth=20), piece(fr, smooth=20), piece(ball)])

"""
His mouse: ASUS ROG Keris II Ace (P714), Moonlight White, outside and inside. No logos, no print.

Sources: handoff/v5/hardware-spec.md Part 2; ASUS's white top and left views (near-orthographic renders with alpha
masks: the plan outline, the crest line, the button grooves, the side buttons and the rib field were measured on them);
TechPowerUp's photos and teardown of the black unit (front, rear, underside, the parts inside).

How it is built:
- The outer shape is one smooth surface, the "envelope": cross-sections stacked along the length, each four cubic
  Bezier quarters (crest to the widest point of each flank, then down and in to the flat bottom). Their sizes come from
  the measured plan outline, the crest line (the ASUS side view looks down about 7 degrees; corrected), the grooves of
  the main buttons (the thumb side is a broad, nearly flat panel with a tight shoulder), and the base outline (inset
  about 2 mm, 7.5 mm under the thumb flare at the front). The crest runs about 5 mm left of centre.
- Each visible piece of the shell is a separate panel cut from the envelope along the real split lines: the two main
  buttons, the centre strip, the body (palm, flanks, lower nose) and the side buttons. A panel is a closed boundary on
  the surface, a band along that boundary (a rounded edge that rolls down into the groove, then a dark wall), and a
  Coons patch filling the inside, projected onto the envelope. So the split lines are true grooves, and the buttons'
  outer edges carry the raised ledge seen in the photos.
- Inside: the main board with its optical switches, sensor, MCU and USB-C; the wheel with its encoder and bracket; the
  upright 602030 battery; the side-button board; the internal frame; the flex cable. Each part is its own group so the
  site can lift the mouse apart.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_mouse.py -- [--preview]

1 unit = 1 cm, Z up, resting on Z = 0 (on its PTFE skates), the nose (button tips) toward +Y, the thumb flank at -X,
centred on the 121.1 mm length and the plan outline's width. One root ("Mouse"); under it one empty per part, named
Part_<Name>, at the part's centre, each with an Anchor_<Name> empty on the part's top for a label. Material names are
roles (MODEL-CONTRACT.md): Shell, Seam, Wheel, Rubber, Gap, Ribs, Port, Feet, plus Hub, Pcb, Chip, Metal, Encoder,
Battery, Frame, Switch, Plunger, Indicator, Fpc, Lens, WireRed, WireBlack, WireYellow.
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from desk_common import REPO, link, material, reset, srgb  # noqa: E402

MM = 0.1  # Blender units (cm) per millimetre

# ===================================================================================================== the envelope (mm)
# M-frame: origin on the table at the middle of the 121.1 mm length, +Y toward the nose, +X to the mouse's right.

PLAN = [  # Y, X left, X right: the widest extent at each station (ASUS top view, side buttons bridged)
    (-60.0, -8.65, 5.37), (-59.5, -10.82, 7.70), (-59.0, -12.50, 9.60),
    (-58, -15.00, 12.26), (-56, -18.90, 16.11), (-54, -21.76, 18.77), (-52, -24.03, 20.88),
    (-50, -25.92, 22.67), (-48, -27.48, 24.25), (-46, -28.79, 25.65), (-44, -29.89, 26.87),
    (-42, -30.83, 27.92), (-40, -31.60, 28.85), (-38, -32.23, 29.66), (-36, -32.67, 30.38),
    (-34, -32.97, 31.00), (-32, -33.14, 31.55), (-30, -33.18, 32.03), (-28, -33.15, 32.43),
    (-26, -33.00, 32.75), (-24, -32.78, 32.99), (-22, -32.51, 33.14), (-20, -32.19, 33.18),
    (-18, -31.87, 33.17), (-16, -31.59, 33.12), (-14, -31.35, 32.99), (-12, -31.15, 32.86),
    (-10, -30.95, 32.68), (-8, -30.76, 32.47), (-6, -30.61, 32.25), (-4, -30.51, 32.00),
    (-2, -30.42, 31.74), (0, -30.34, 31.47), (2, -30.29, 31.22), (4, -30.26, 31.01),
    (6, -30.26, 30.84), (8, -30.31, 30.69), (10, -30.39, 30.60), (12, -30.50, 30.47),
    (14, -30.60, 30.39), (16, -30.71, 30.31), (18, -30.85, 30.20), (20, -30.99, 30.15),
    (22, -31.15, 30.11), (24, -31.30, 30.04), (26, -31.51, 30.01), (28, -31.70, 30.00),
    (30, -31.86, 30.00), (32, -32.01, 30.00), (34, -32.11, 30.00), (36, -32.20, 30.00),
    (38, -32.22, 29.99), (40, -32.19, 29.96), (42, -32.09, 29.85), (44, -31.98, 29.56),
    (46, -31.75, 29.01), (48, -31.41, 28.23), (50, -30.75, 27.32), (52, -29.53, 25.66),
    (54, -27.82, 23.37), (56, -24.77, 20.24), (58, -19.96, 15.29),
    (59.0, -16.60, 11.70), (59.5, -13.96, 9.14), (60.0, -10.53, 5.90),
]
CREST = [  # Y, crest height (ASUS left view, wheel bridged, corrected for its 7.3 degree downward camera; 41.4 at the hump)
    (-60.0, 5.19), (-59.5, 6.11), (-59.0, 6.92),
    (-58, 8.35), (-56, 10.98), (-54, 13.40), (-52, 15.65), (-50, 17.70), (-48, 19.56),
    (-46, 21.34), (-44, 23.10), (-42, 24.75), (-40, 26.32), (-38, 27.80), (-36, 29.18),
    (-34, 30.47), (-32, 31.68), (-30, 32.81), (-28, 33.86), (-26, 34.84), (-24, 35.74),
    (-22, 36.58), (-20, 37.34), (-18, 38.03), (-16, 38.66), (-14, 39.21), (-12, 39.71),
    (-10, 40.14), (-8, 40.51), (-6, 40.82), (-4, 41.07), (-2, 41.27), (0, 41.36),
    (2, 41.40), (4, 41.37), (6, 41.27), (8, 41.02), (10, 40.51), (12, 40.11),
    (14, 39.62), (16, 39.08), (18, 38.48), (20, 37.81), (22, 37.08), (24, 36.31),
    (26, 35.49), (28, 34.64), (30, 33.73), (32, 32.80), (34, 31.82), (36, 30.78),
    (38, 29.67), (40, 28.49), (42, 27.23), (44, 25.86), (46, 24.45), (48, 23.07),
    (50, 21.75), (52, 20.35), (54, 18.95), (56, 17.75), (58, 16.30),
    (59.0, 15.45), (59.5, 14.95), (60.0, 14.25),
]
NOSE = (60.55, -3.0, 12.6)   # the tips: Y, X, Z
TAIL = (-60.55, -1.5, 3.2)
BASE_Z = 0.4                  # the base plate's bottom face; the PTFE skates stand 0.4 proud of it, down to Z = 0
PART_Z = 2.6                  # the parting line between the top shell and the base, all the way round


def spline(xs, ys):
    """Natural cubic spline (C2) through (xs, ys); a vectorised function, clamped outside the range."""
    xs = np.asarray(xs, float)
    ys = np.asarray(ys, float)
    n = len(xs)
    h = np.diff(xs)
    A = np.zeros((n, n))
    r = np.zeros(n)
    A[0, 0] = A[-1, -1] = 1.0
    for i in range(1, n - 1):
        A[i, i - 1] = h[i - 1]
        A[i, i] = 2 * (h[i - 1] + h[i])
        A[i, i + 1] = h[i]
        r[i] = 3 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1])
    c = np.linalg.solve(A, r)
    b = (ys[1:] - ys[:-1]) / h - h * (2 * c[:-1] + c[1:]) / 3
    d = (c[1:] - c[:-1]) / (3 * h)

    def f(x):
        x = np.clip(np.asarray(x, float), xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x) - 1, 0, n - 2)
        t = x - xs[i]
        return ys[i] + b[i] * t + c[i] * t * t + d[i] * t ** 3

    return f


def tipped(stations, values, tip_lo, tip_hi, y_lo=None, y_hi=None):
    """
    A quantity that closes to a value at both ends (the tips) with square-root behaviour, so a width or a height
    shrinks like a circle's chord near the tip and the tips close as round caps: the signed squared offset is splined.
    """
    y_lo = TAIL[0] if y_lo is None else y_lo
    y_hi = NOSE[0] if y_hi is None else y_hi
    ys = np.concatenate([[y_lo], stations, [y_hi]])
    tv = lambda y: tip_lo + (tip_hi - tip_lo) * (np.asarray(y) - y_lo) / (y_hi - y_lo)
    off = np.concatenate([[0.0], np.asarray(values) - tv(np.asarray(stations)), [0.0]])
    q = spline(ys, np.sign(off) * off * off)

    def f(y):
        v = q(y)
        return tv(y) + np.sign(v) * np.sqrt(np.abs(v))

    return f


_py = np.array([p[0] for p in PLAN])
X_LEFT = tipped(_py, [p[1] for p in PLAN], TAIL[1], NOSE[1])
X_RIGHT = tipped(_py, [p[2] for p in PLAN], TAIL[1], NOSE[1])
CREST_Z = tipped(np.array([c[0] for c in CREST]), [c[1] for c in CREST], TAIL[2], NOSE[2])
# Where the crest runs: about 5 mm left of centre over the hump (front and rear silhouettes).
CREST_X = spline([-60.55, -45, -25, -5, 15, 35, 50, 60.55], [-1.5, -3.6, -4.8, -5.0, -4.6, -3.6, -3.0, -3.0])
# Height of each flank's widest point. The thumb side is widest high up from the hump forward (its shoulder holds out to
# the main button's groove, then the flank flares out over a narrow base); the rear dome is widest low down.
EQ_LEFT = spline([-60.55, -50, -40, -30, -20, -10, 0, 6, 12, 20, 30, 40, 45, 50, 55, 60.55],
                 [3.2, 6.6, 9.0, 11.5, 14.5, 18.0, 21.5, 23.2, 24.2, 24.5, 24.2, 23.2, 21.6, 19.2, 16.2, 12.6])
EQ_RIGHT = spline([-60.55, -50, -40, -30, -20, -10, 0, 15, 30, 45, 52, 57, 60.55],
                  [3.2, 6.2, 8.4, 10.0, 11.2, 12.0, 12.6, 13.0, 13.2, 13.3, 13.2, 12.9, 12.6])
# Bezier fullness of each quarter (0.55 is a quarter ellipse; more is boxier). Upper quarters: (at the crest, at the
# equator); lower quarters: (at the equator, at the bottom edge). The thumb side's fullness was fitted so the surface
# passes through the measured groove of the left button (within 0.15 mm at nine stations).
UL_CREST = spline([-60.55, -40, -15, 0, 8, 14, 22, 30, 40, 47, 53, 57, 60.55], [0.55, 0.57, 0.6, 0.66, 0.78, 0.84, 0.88, 0.9, 0.89, 0.9, 0.86, 0.72, 0.6])
UL_EQ = spline([-60.55, -40, -15, 0, 8, 14, 22, 30, 40, 47, 53, 57, 60.55], [0.55, 0.57, 0.62, 0.68, 0.78, 0.84, 0.88, 0.9, 0.89, 0.9, 0.86, 0.72, 0.6])
UR_CREST = spline([-60.55, -40, -15, 0, 15, 30, 45, 55, 60.55], [0.55, 0.52, 0.5, 0.49, 0.5, 0.52, 0.54, 0.55, 0.56])
UR_EQ = spline([-60.55, -40, -15, 0, 15, 30, 45, 55, 60.55], [0.55, 0.53, 0.52, 0.52, 0.53, 0.55, 0.57, 0.57, 0.57])
LL_EQ = spline([-60.55, -30, 0, 15, 30, 45, 52, 56, 60.55], [0.62, 0.70, 0.72, 0.58, 0.42, 0.36, 0.28, 0.2, 0.2])
LL_BOT = spline([-60.55, -30, 0, 15, 30, 45, 55, 60.55], [0.62, 0.66, 0.66, 0.60, 0.52, 0.52, 0.55, 0.55])
LR_EQ = spline([-60.55, 0, 30, 45, 52, 56, 60.55], [0.62, 0.72, 0.62, 0.5, 0.34, 0.22, 0.2])
LR_BOT = spline([-60.55, 0, 60.55], [0.62, 0.66, 0.6])

# The flat bottom's outline: inset about 2 mm from the plan outline, 7.5 mm under the thumb flare at the front.
INSET_LEFT = spline([-60.55, -40, -10, 0, 8, 16, 24, 32, 40, 48, 54, 60.55], [1.9, 2.0, 2.1, 2.3, 2.9, 4.0, 5.6, 6.9, 7.5, 7.5, 7.2, 7.0])
INSET_RIGHT = spline([-60.55, 0, 40, 50, 60.55], [1.9, 2.1, 2.0, 1.9, 2.0])
PLATE_FRONT, PLATE_REAR = 55.6, -58.6
_pb = np.arange(-58.0, 56.01, 2.0)
_pb = _pb[(_pb > PLATE_REAR + 0.9) & (_pb < PLATE_FRONT - 0.9)]
PLATE_LEFT = tipped(_pb, X_LEFT(_pb) + INSET_LEFT(_pb), -1.2, -0.6, PLATE_REAR, PLATE_FRONT)
PLATE_RIGHT = tipped(_pb, X_RIGHT(_pb) - INSET_RIGHT(_pb), -1.2, -0.6, PLATE_REAR, PLATE_FRONT)


def plate_x(y):
    """X of the flat bottom's left and right edges at Y (NaN beyond the plate)."""
    y = np.asarray(y, float)
    inside = (y > PLATE_REAR) & (y < PLATE_FRONT)
    yc = np.clip(y, PLATE_REAR, PLATE_FRONT)
    return np.where(inside, PLATE_LEFT(yc), np.nan), np.where(inside, PLATE_RIGHT(yc), np.nan)


# Beyond the plate each section's lowest point rises: the lower nose recedes from under the button tips down to the
# plate's front edge; the tail rounds under to the plate's rear edge.
_lower_nose = spline([PLATE_FRONT, 56.6, 57.6, 58.6, 59.5, 60.1, NOSE[0]], [BASE_Z, 2.3, 4.7, 7.3, 9.7, 11.1, NOSE[2]])
_lower_tail = spline([TAIL[0], -60.2, -59.8, -59.3, PLATE_REAR], [TAIL[2], 2.0, 1.35, 0.85, BASE_Z])


def bottom_z(y):
    y = np.asarray(y, float)
    return np.where(y >= PLATE_FRONT, _lower_nose(y), np.where(y <= PLATE_REAR, _lower_tail(y), BASE_Z))


def params(y):
    y = float(y)
    p = dict(
        xl=float(X_LEFT(y)), xr=float(X_RIGHT(y)), h=float(CREST_Z(y)), xc=float(CREST_X(y)),
        zel=float(EQ_LEFT(y)), zer=float(EQ_RIGHT(y)), zb=float(bottom_z(y)),
        ul=(float(UL_CREST(y)), float(UL_EQ(y))), ur=(float(UR_CREST(y)), float(UR_EQ(y))),
        ll=(float(LL_EQ(y)), float(LL_BOT(y))), lr=(float(LR_EQ(y)), float(LR_BOT(y))),
    )
    bl, br = plate_x(y)
    if np.isnan(bl):
        bl = br = NOSE[1] if y > 0 else TAIL[1]
    p["xc"] = float(np.clip(p["xc"], p["xl"] + 0.02, p["xr"] - 0.02))
    p["bl"] = float(np.clip(bl, p["xl"] + 0.01, p["xc"]))
    p["br"] = float(np.clip(br, p["xc"], p["xr"] - 0.01))
    lo, hi = p["zb"] + 0.01, p["h"] - 0.01
    p["zel"] = float(np.clip(p["zel"], lo, hi))
    p["zer"] = float(np.clip(p["zer"], lo, hi))
    return p


def bezier(p0, p1, p2, p3, num):
    t = np.linspace(0.0, 1.0, num)[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3


def resample_open(pts, n):
    """n points evenly spaced by arc length along an open polyline (2D or 3D), both ends included."""
    pts = np.asarray(pts, float)
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    if s[-1] < 1e-9:
        return np.repeat(pts[:1], n, axis=0)
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, pts[:, k]) for k in range(pts.shape[1])], axis=1)


SHARE = (0.31, 0.13, 0.12, 0.13, 0.31)  # columns per quarter, so each column stays on the same feature along the mouse


def section(y, n=480, q=300):
    """The closed cross-section at Y as n points (X, Z): from the crest over the left shoulder, round to the crest."""
    p = params(y)
    A = np.array
    xc, h, xl, xr, zel, zer, zb, bl, br = (p[k] for k in ("xc", "h", "xl", "xr", "zel", "zer", "zb", "bl", "br"))
    parts = [
        bezier(A([xc, h]), A([xc - p["ul"][0] * (xc - xl), h]), A([xl, zel + p["ul"][1] * (h - zel)]), A([xl, zel]), q),
        bezier(A([xl, zel]), A([xl, zel - p["ll"][0] * (zel - zb)]), A([bl - p["ll"][1] * (bl - xl), zb]), A([bl, zb]), q),
        np.stack([np.linspace(bl, br, q), np.full(q, zb)], axis=1),
        bezier(A([br, zb]), A([br + p["lr"][1] * (xr - br), zb]), A([xr, zer - p["lr"][0] * (zer - zb)]), A([xr, zer]), q),
        bezier(A([xr, zer]), A([xr, zer + p["ur"][1] * (h - zer)]), A([xc + p["ur"][0] * (xr - xc), h]), A([xc, h]), q),
    ]
    counts = [max(2, int(round(n * f))) for f in SHARE]
    counts[0] += n - sum(counts)
    return np.vstack([resample_open(part, c + 1)[:-1] for part, c in zip(parts, counts)])


class Surface:
    """The envelope as a dense triangle mesh in mm, for ray casts, nearest points and smooth normals."""

    def __init__(self, n_sections=560, n_around=640):
        u = np.linspace(-1, 1, n_sections)
        ys = np.sin(u * np.pi / 2) * (NOSE[0] - 1e-4)  # denser toward both tips, where the sections shrink fast
        P = np.zeros((n_sections, n_around, 3))
        for i, y in enumerate(ys):
            r = section(y, n_around)
            P[i, :, 0], P[i, :, 1], P[i, :, 2] = r[:, 0], y, r[:, 1]
        V = np.vstack([P.reshape(-1, 3), [[TAIL[1], TAIL[0], TAIL[2]], [NOSE[1], NOSE[0], NOSE[2]]]])
        ns, na = n_sections, n_around
        ii, jj = np.meshgrid(np.arange(ns - 1), np.arange(na), indexing="ij")
        a = ii * na + jj
        b = ii * na + (jj + 1) % na
        c = (ii + 1) * na + (jj + 1) % na
        d = (ii + 1) * na + jj
        T = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])
        tail, nose = ns * na, ns * na + 1
        j = np.arange(na)
        T = np.concatenate([T, np.stack([np.full(na, tail), (j + 1) % na, j], -1),
                            np.stack([np.full(na, nose), (ns - 1) * na + j, (ns - 1) * na + (j + 1) % na], -1)])
        # outward normals: the crest's must point up
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        top = np.argmax(V[T[:, 0], 2])
        if fn[top, 2] < 0:
            T = T[:, [0, 2, 1]]
            fn = -fn
        vn = np.zeros_like(V)
        for k in range(3):
            np.add.at(vn, T[:, k], fn)
        vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
        self.V, self.T, self.VN, self.grid = V, T, vn, P
        self.bvh = BVHTree.FromPolygons(V.tolist(), T.tolist())

    def _smooth_normal(self, p, idx):
        a, b, c = (self.V[self.T[idx, k]] for k in range(3))
        v0, v1, v2 = b - a, c - a, np.asarray(p) - a
        d00, d01, d11 = v0 @ v0, v0 @ v1, v1 @ v1
        d20, d21 = v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01
        if abs(den) < 1e-14:
            w = np.array([1 / 3, 1 / 3, 1 / 3])
        else:
            v = (d11 * d20 - d01 * d21) / den
            w_ = (d00 * d21 - d01 * d20) / den
            w = np.clip(np.array([1 - v - w_, v, w_]), 0, 1)
        n = sum(w[k] * self.VN[self.T[idx, k]] for k in range(3))
        return n / (np.linalg.norm(n) + 1e-12)

    def ray(self, origin, direction):
        hit = self.bvh.ray_cast(Vector(origin), Vector(direction).normalized())
        if hit[0] is None:
            return None, None
        p = np.array(hit[0])
        return p, self._smooth_normal(p, hit[2])

    def nearest(self, point):
        hit = self.bvh.find_nearest(Vector(point))
        p = np.array(hit[0])
        return p, self._smooth_normal(p, hit[2])

    def radial(self, points, centre):
        """Each point pushed along the ray from an interior centre onto the surface; returns points and normals."""
        out, nrm = [], []
        for q in np.asarray(points):
            d = q - centre
            p, n = self.ray(centre, d)
            if p is None:
                p, n = self.nearest(q)
            out.append(p)
            nrm.append(n)
        return np.array(out), np.array(nrm)

    def project(self, points):
        out, nrm = [], []
        for q in np.asarray(points):
            p, n = self.nearest(q)
            out.append(p)
            nrm.append(n)
        return np.array(out), np.array(nrm)

    def normals(self, points):
        return np.array([self.nearest(q)[1] for q in np.asarray(points)])

    # curves given in a 2D view, lifted onto the surface
    def on_flank(self, y, z, side):
        """The flank point at (Y, Z) on the left (side = -1) or right (+1): a horizontal ray from inside."""
        return self.ray((float(CREST_X(y)), y, z), (side, 0, 0))

    def on_top(self, x, y):
        return self.ray((x, y, 80.0), (0, 0, -1))

    def on_front(self, x, z):
        return self.ray((x, 95.0, z), (0, -1, 0))


# ============================================================================================ curves, loops and meshes

def catmull(points, n, closed=False):
    """A centripetal Catmull-Rom curve through control points (2D or 3D), n points evenly spaced by arc length."""
    P = np.asarray(points, float)
    if closed:
        P = np.vstack([P[-1:], P, P[:2]])
    else:
        P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        t0 = 0.0
        t1 = t0 + max(np.linalg.norm(p1 - p0), 1e-6) ** 0.5
        t2 = t1 + max(np.linalg.norm(p2 - p1), 1e-6) ** 0.5
        t3 = t2 + max(np.linalg.norm(p3 - p2), 1e-6) ** 0.5
        for t in np.linspace(t1, t2, 24, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    out.append(P[-2])
    out = np.array(out)
    if closed:
        seg = np.linalg.norm(np.diff(np.vstack([out, out[:1]]), axis=0), axis=1)
        s = np.concatenate([[0], np.cumsum(seg)])
        t = np.linspace(0, s[-1], n, endpoint=False)
        loop = np.vstack([out, out[:1]])
        return np.stack([np.interp(t, s, loop[:, k]) for k in range(loop.shape[1])], axis=1)
    return resample_open(out, n)


def join(*curves):
    """Concatenate polylines, dropping each joint's duplicate point."""
    out = [np.asarray(curves[0], float)]
    for c in curves[1:]:
        c = np.asarray(c, float)
        out.append(c[1:] if np.linalg.norm(c[0] - out[-1][-1]) < 1e-6 else c)
    return np.vstack(out)


def round_corner(a, b, surf, centre, r=2.0, n=10):
    """Join curve a's end to curve b's start with a rounded corner of about radius r, lying on the surface."""
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    la, lb = np.cumsum(np.r_[0, np.linalg.norm(np.diff(a[::-1], axis=0), axis=1)]), np.cumsum(np.r_[0, np.linalg.norm(np.diff(b, axis=0), axis=1)])
    ia = len(a) - 1 - int(np.searchsorted(la, r))
    ib = int(np.searchsorted(lb, r))
    p0, p3 = a[ia], b[ib]
    ta = a[ia] - a[max(ia - 1, 0)]
    tb = b[min(ib + 1, len(b) - 1)] - b[ib]
    ta /= np.linalg.norm(ta) + 1e-12
    tb /= np.linalg.norm(tb) + 1e-12
    k = np.linalg.norm(p3 - p0) * 0.42
    mid = bezier(p0, p0 + ta * k, p3 - tb * k, p3, n + 2)
    mid, _ = surf.radial(mid, centre)
    return join(a[: ia + 1], mid, b[ib:])


def lift(surf, kind, pts, side=0):
    """Points given in a view, lifted onto the surface: 'flank' (Y, Z), 'top' (X, Y) or 'front' (X, Z)."""
    out = []
    for q in pts:
        if kind == "flank":
            p, _ = surf.on_flank(q[0], q[1], side)
        elif kind == "top":
            p, _ = surf.on_top(q[0], q[1])
        else:
            p, _ = surf.on_front(q[0], q[1])
        if p is not None:
            out.append(p)
    return np.array(out)


def tangents(L, closed=True):
    if closed:
        t = np.roll(L, -1, axis=0) - np.roll(L, 1, axis=0)
    else:
        t = np.gradient(L, axis=0)
    return t / (np.linalg.norm(t, axis=1, keepdims=True) + 1e-12)


def plan_area(L):
    """Signed area of a loop seen from above: positive when it runs counter-clockwise."""
    x, y = L[:, 0], L[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def offset(L, surf, d, closed=True):
    """Move each point of a curve by d (mm, scalar or per point) to its left along the surface (into the panel)."""
    d = np.broadcast_to(np.asarray(d, float), (len(L),))
    if np.all(np.abs(d) < 1e-9):
        return surf.project(L)
    N = surf.normals(L)
    side = np.cross(N, tangents(L, closed))
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-12
    return surf.project(L + d[:, None] * side)


class MeshData:
    """Vertices in mm, faces with a material slot each; becomes one Blender object (in cm) with smooth shading."""

    def __init__(self):
        self.v = []
        self.f = []
        self.m = []

    def add(self, pts):
        i = len(self.v)
        self.v.extend([tuple(map(float, p)) for p in np.asarray(pts).reshape(-1, 3)])
        return i

    def strip(self, rows, mat, closed=True):
        """Quads between consecutive rows (lists of vertex indices of equal length)."""
        for r0, r1 in zip(rows[:-1], rows[1:]):
            n = len(r0)
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                self.f.append((r0[i], r0[j], r1[j], r1[i]))
                self.m.append(mat)

    def to_object(self, name, mats, smooth=True, scale=MM, auto_smooth=None):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        vs = [bm.verts.new((x * scale, y * scale, z * scale)) for x, y, z in self.v]
        bm.verts.ensure_lookup_table()
        for f, m in zip(self.f, self.m):
            try:
                face = bm.faces.new([vs[i] for i in f])
                face.material_index = m
            except ValueError:
                pass  # a degenerate or duplicate face (only ever at a pole)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bm.to_mesh(me)
        bm.free()
        for mt in mats:
            me.materials.append(mt)
        for p in me.polygons:
            p.use_smooth = smooth
        ob = link(bpy.data.objects.new(name, me))
        if auto_smooth:
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            try:
                bpy.ops.object.shade_auto_smooth(angle=math.radians(auto_smooth))
            except Exception:
                pass
            ob.select_set(False)
        return ob


def coons(S0, S1, S2, S3):
    """
    Transfinite (Coons) patch from four sides of a CCW boundary: S0 bottom (s 0->1), S1 right (t 0->1), S2 top
    (s 1->0), S3 left (t 1->0). Returns the grid (nt, ns, 3) including the boundary.
    """
    B, R, T, L = np.asarray(S0), np.asarray(S1), np.asarray(S2)[::-1], np.asarray(S3)[::-1]
    ns, nt = len(B), len(R)
    s = np.linspace(0, 1, ns)[None, :, None]
    t = np.linspace(0, 1, nt)[:, None, None]
    P = (1 - t) * B[None] + t * T[None] + (1 - s) * L[:, None] + s * R[:, None]
    P -= (1 - s) * (1 - t) * B[0] + s * (1 - t) * B[-1] + (1 - s) * t * T[0] + s * t * T[-1]
    return P


def ruled(inner, outer, nt):
    """Straight lines from inner[i] to outer[i] (to be projected onto the surface): (nt, n, 3)."""
    t = np.linspace(0, 1, nt)[:, None, None]
    return (1 - t) * np.asarray(inner)[None] + t * np.asarray(outer)[None]


def fillet_depth(d, r):
    d = np.minimum(d, r)
    return r - np.sqrt(np.maximum(r * r - (r - d) ** 2, 0))


def ring_rows(surf, mesh, B, offsets, r, mat_face, mat_wall, wall, lip=None, lip_h=0.0, lip_at=(0.5, 1.4), wall_rows=2,
              sink=0.0):
    """
    The rolled edge along a closed loop B (oriented with the panel to its left, on the surface): rows at the given
    offsets into the panel, lowered by a quarter-round fillet of radius r at the edge, plus an optional raised lip
    (per-point weights), and a dark wall (`wall` mm deep, scalar or per point) under the edge, into the groove. `sink`
    lowers the whole panel. Returns the rows' vertex indices (row 0 at the edge) and the innermost row's points.
    """
    rows, pts = [], None
    for d in offsets:
        R, N = offset(B, surf, d)
        z = -fillet_depth(np.full(len(R), d), r) if d < r else np.zeros(len(R))
        if lip is not None and lip_h > 0:
            a, b = lip_at
            u = np.clip((d - a) / (b - a), 0, 1)
            z = z + lip_h * np.asarray(lip) * np.sin(np.pi * u) ** 2
        P = R + N * (z - sink)[:, None]
        i0 = mesh.add(P)
        rows.append(list(range(i0, i0 + len(P))))
        pts = R - N * sink
    mesh.strip(rows, mat_face)
    wall = np.broadcast_to(np.asarray(wall, float), (len(B),))
    if np.any(wall > 0):
        B0, N0 = surf.project(B)
        walls = [rows[0]]
        for k in range(1, wall_rows + 1):
            P = B0 - N0 * (r + sink + wall * k / wall_rows)[:, None]
            i0 = mesh.add(P)
            walls.append(list(range(i0, i0 + len(P))))
        mesh.strip(walls[::-1], mat_wall)
    return rows, pts


def closed_loop(pieces, radii, surf, centre):
    """
    Join pieces (each running into the next) with rounded corners of the given radii; the last joins the first.
    Returns the dense loop and the index of each corner's middle (corner k joins piece k to piece k+1).
    """
    first = pieces[0]
    h = len(first) // 2
    seq = [first[h:]] + list(pieces[1:]) + [first[: h + 1]]
    cur, corners = seq[0], []
    for k, nxt in enumerate(seq[1:]):
        cur, m = corner_join(cur, nxt, surf, centre, radii[k])
        corners.append(m)
    return cur[:-1], corners


def resample_sides(loop, corners, counts):
    """Resample a closed loop side by side, from corner to corner (in cyclic order), to the given point counts."""
    n = len(loop)
    L = np.roll(loop, -corners[0], axis=0)
    cs = [(c - corners[0]) % n for c in corners] + [n]
    assert all(a < b for a, b in zip(cs[:-1], cs[1:])), ("corners out of order", cs)
    out, cidx = [], []
    for k in range(len(corners)):
        seg = np.vstack([L[cs[k] : cs[k + 1]], L[cs[k + 1] % n][None]])
        cidx.append(len(out))
        out.extend(resample_open(seg, counts[k] + 1)[:-1])
    return np.array(out), cidx


def fill_patch(surf, mesh, ring, corners, centre, mat, relax=24):
    """
    Fill a closed ring of vertices (indices + points, oriented CCW) with a grid. corners: the four ring positions that
    split it into the sides S0..S3 (S0 and S2 must have equal lengths, as must S1 and S3).
    """
    idx, pts = ring
    c0, c1, c2, c3 = corners
    n = len(idx)
    seg = lambda a, b: [k % n for k in range(a, b + 1)] if b >= a else [k % n for k in range(a, b + n + 1)]
    s0, s1, s2, s3 = seg(c0, c1), seg(c1, c2), seg(c2, c3), seg(c3, c0 + n if c0 < c3 else c0)
    S = [pts[s0], pts[s1], pts[s2], pts[s3]]
    assert len(s0) == len(s2) and len(s1) == len(s3), (len(s0), len(s1), len(s2), len(s3))
    G = coons(*S)
    nt, ns = G.shape[:2]
    inner = G[1:-1, 1:-1].reshape(-1, 3)
    P, _ = surf.radial(inner, np.asarray(centre, float))
    i0 = mesh.add(P)
    grid = [[None] * ns for _ in range(nt)]
    for i in range(ns):
        grid[0][i] = idx[s0[i]]
        grid[nt - 1][i] = idx[s2[ns - 1 - i]]
    for j in range(nt):
        grid[j][ns - 1] = idx[s1[j]]
        grid[j][0] = idx[s3[nt - 1 - j]]
    k = i0
    for j in range(1, nt - 1):
        for i in range(1, ns - 1):
            grid[j][i] = k
            k += 1
    # Relax the inside (Laplacian steps, each projected back onto the surface): undoes the folds a Coons grid makes
    # where a side bends sharply, so the shading stays smooth.
    if relax:
        Gi = np.array([[mesh.v[grid[j][i]] for i in range(ns)] for j in range(nt)])
        for _ in range(relax):
            avg = 0.25 * (Gi[:-2, 1:-1] + Gi[2:, 1:-1] + Gi[1:-1, :-2] + Gi[1:-1, 2:])
            Gi[1:-1, 1:-1] = surf.project(avg.reshape(-1, 3))[0].reshape(nt - 2, ns - 2, 3)
        for j in range(1, nt - 1):
            for i in range(1, ns - 1):
                mesh.v[grid[j][i]] = tuple(Gi[j, i])
    for j in range(nt - 1):
        for i in range(ns - 1):
            mesh.f.append((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            mesh.m.append(mat)
    return grid


# ===================================================================================================== the top shell

GROOVE = 0.25       # half-width of the main buttons' split lines (mm): the grooves are 0.5 wide
SEAM = 0.2          # half-width of the centre strip's seams
CENTRE = 0.4        # half-width of the gap between the buttons behind the wheel
FRONT = 0.5         # half-height of the slot across the nose under the button tips
EDGE_R = 0.42       # radius of a rolled panel edge
ROWS = [0, 0.03, 0.09, 0.17, 0.27, 0.42, 0.62, 0.9, 1.25, 1.7]  # a rolled edge's rows, mm in from the edge
WINDOW = dict(left=-5.3, right=4.1, front=48.7, cy=32.6, r=4.7, cx=-0.6)  # the wheel's opening in the top
STRIP = (-4.7, 3.8)  # the centre strip's seams (X)
GAP_X = -0.7         # the split between the two buttons behind the wheel


def arc_y(x):
    """The buttons' rear split line, measured in the ASUS top view: a shallow arc bowing toward the nose."""
    return 10.93 - 0.0173 * x - 0.00664 * x * x


def plane_curve(surf, x, centre_yz, a0, a1, n=40):
    """A curve on the surface in the plane X = x: rays from an interior point at angles a0..a1 (degrees, in YZ)."""
    pts = []
    for a in np.linspace(math.radians(a0), math.radians(a1), n):
        p, _ = surf.ray((x, centre_yz[0], centre_yz[1]), (0, math.cos(a), math.sin(a)))
        if p is not None:
            pts.append(p)
    return np.array(pts)


def clip_z(c, z, keep_above=True):
    """Trim a curve where it crosses height z (keeps the part above or below), interpolating the cut point."""
    out = [c[0]]
    for a, b in zip(c[:-1], c[1:]):
        ina, inb = (a[2] >= z) == keep_above, (b[2] >= z) == keep_above
        if ina and inb:
            out.append(b)
        elif ina and not inb:
            t = (z - a[2]) / (b[2] - a[2])
            out.append(a + t * (b - a))
            break
    return np.array(out)


def inset_curve(c, surf, d, toward):
    """Move an open curve d mm along the surface toward the side where the point `toward` lies."""
    N = surf.normals(c)
    T = tangents(c, closed=False)
    side = np.cross(N, T)
    s = 1.0 if np.mean(np.sum(side * (np.asarray(toward) - c), axis=1)) > 0 else -1.0
    P, _ = surf.project(c + s * d * side / (np.linalg.norm(side, axis=1, keepdims=True) + 1e-12))
    return P


def corner_join(a, b, surf, centre, r):
    """Join curve a's end to curve b's start with a rounded corner; returns the curve and the corner's middle index."""
    j = round_corner(a, b, surf, centre, r)
    # the corner's middle: the joined point nearest the midpoint of a's end and b's start
    m = 0.5 * (a[-1] + b[0])
    k = int(np.argmin(np.linalg.norm(j - m, axis=1)))
    return j, k


def split_lines(surf):
    """The groove centrelines on the surface (mm), from the ASUS top and side views. Each runs in a fixed direction."""
    c = {}
    # The left button's outer edge (X from the top view, Z from the side view), rear to nose.
    loe = np.array([(-25.7, 12, 37.1), (-26.2, 15, 36.6), (-27.03, 20, 35.25), (-27.8, 25, 33.6), (-28.57, 30, 31.8),
                    (-29.2, 35, 29.4), (-29.6, 40, 27.0), (-30.0, 45, 24.1), (-29.9, 49, 21.3), (-29.6, 51, 19.7)])
    c["loe"], _ = surf.project(catmull(loe, 90))
    # The right button's outer edge (top view), rear to nose; its front part on the steep flank by height.
    roe = lift(surf, "top", catmull(np.array([(23.06, 10), (23.76, 14), (24.5, 18), (25.18, 22), (25.88, 26), (26.52, 30),
                                              (27.13, 34), (27.64, 38), (27.98, 42), (28.0, 44), (27.85, 46), (27.4, 48),
                                              (26.6, 50), (25.6, 51.6)]), 90))
    c["roe"], _ = surf.project(catmull(roe[::2], 80))
    # The slot across the nose under the button tips (front view), left corner to right corner.
    gap = [(-26.5, 16.8), (-24, 15.4), (-20, 13.9), (-16, 12.9), (-12, 12.1), (-8, 11.5), (-4.7, 11.15), (-0.5, 10.9),
           (3.8, 11.05), (8, 11.35), (12, 11.8), (16, 12.5), (19.5, 13.4), (22.5, 14.6)]
    c["gap"] = lift(surf, "front", catmull(np.array(gap), 90))
    xs = np.linspace(-22.6, 21.6, 70)
    c["arc"] = lift(surf, "top", [(x, arc_y(x)) for x in xs])
    return c


def gap_z(x):
    g = np.array([(-26.5, 16.8), (-24, 15.4), (-20, 13.9), (-16, 12.9), (-12, 12.1), (-8, 11.5), (-4.7, 11.15),
                  (-0.5, 10.9), (3.8, 11.05), (8, 11.35), (12, 11.8), (16, 12.5), (19.5, 13.4), (22.5, 14.6)])
    return np.interp(x, g[:, 0], g[:, 1])


def seam_curve(surf, x, z_bottom, y_from):
    """A strip seam (or a button's edge along it) in the plane X = x: from y_from on top, over the nose, down to z_bottom."""
    c = plane_curve(surf, x, (40.0, 8.0), 62, 4, 90)
    c = c[c[:, 1] >= y_from - 1e-6]
    return clip_z(c, z_bottom)


def window_edge(surf, side):
    """A button's edge around the wheel opening, from the centre gap forward to the strip (side -1 left, +1 right)."""
    w = WINDOW
    xg = GAP_X + side * CENTRE
    th0 = math.degrees(math.atan2(-math.sqrt(max(w["r"] ** 2 - (xg - w["cx"]) ** 2, 0)), xg - w["cx"]))
    th1 = -180.0 if side < 0 else 0.0
    pts = [(xg, y) for y in np.linspace(arc_y(xg) + GROOVE, w["cy"] - w["r"] * math.sin(math.radians(-th0)) - 0.05, 22)]
    pts += [(w["cx"] + w["r"] * math.cos(math.radians(t)), w["cy"] + w["r"] * math.sin(math.radians(t))) for t in np.linspace(th0, th1, 18)]
    xw = w["left"] if side < 0 else w["right"]
    xs = STRIP[0] - SEAM if side < 0 else STRIP[1] + SEAM
    pts += [(xw, y) for y in np.linspace(w["cy"] + 0.3, w["front"] - 0.4, 22)]
    pts += [(xw + (xs - xw) * t, w["front"] - 0.4 + 0.9 * t) for t in (0.35, 0.7, 1.0)]
    plan = lift(surf, "top", catmull(np.array(pts), 120))
    front = seam_curve(surf, xs, float(gap_z(xs)) + FRONT, w["front"] + 0.6)
    return join(plan, front[1:])


def build_top_shell(surf, M):
    c = split_lines(surf)
    loe, roe, gap, arc = c["loe"], c["roe"], c["gap"], c["arc"]
    front_c = np.array([-2.0, 22.0, 13.0])
    objs = []

    # ------------------------------------------------------------------------------------------- the two main buttons
    def button(side):
        on = np.array([15.0 if side > 0 else -15.0, 32.0, 31.0])
        xg = GAP_X + side * CENTRE
        if side < 0:
            xs = np.linspace(-22.6, xg, 40)
        else:
            xs = np.linspace(xg, 21.6, 40)
        rear = inset_curve(lift(surf, "top", [(x, arc_y(x)) for x in xs]), surf, GROOVE, on)
        inner = window_edge(surf, side)
        xs_f = np.linspace(STRIP[0] - SEAM, -26.5, 40) if side < 0 else np.linspace(22.5, STRIP[1] + SEAM, 40)
        front = lift(surf, "front", [(x, float(gap_z(x)) + FRONT) for x in xs_f])
        if side < 0:
            outer = inset_curve(loe[::-1], surf, GROOVE, on)
            pieces = [rear, inner, front, outer]           # CCW from above: +X, +Y, -X, -Y
            radii = [0.5, 0.6, 2.6, 2.6]                    # rear>inner, inner>front, front>outer, outer>rear
        else:
            outer = inset_curve(roe, surf, GROOVE, on)
            pieces = [rear, outer, front, inner[::-1]]      # CCW from above: +X, +Y, -X, -Y
            radii = [2.6, 2.6, 0.6, 0.5]
        loop, corners = closed_loop(pieces, radii, surf, front_c)
        assert plan_area(loop) > 0, "a button's loop should run counter-clockwise from above"
        # Coons sides: S0 the rear edge, then round the loop
        cs = [corners[3], corners[0], corners[1], corners[2]]
        if side < 0:
            counts = [28, 72, 28, 72]   # rear, inner, front, outer
        else:
            counts = [26, 66, 26, 66]   # rear, outer, front, inner
        B, cidx = resample_sides(loop, cs, counts)
        B, _ = surf.project(B)
        n = len(B)
        # the raised ledge along the outer edge, and a deep wall into the wheel's opening
        lip = np.zeros(n)
        walls = np.full(n, 0.9)
        out_side = 3 if side < 0 else 1
        a, b = cidx[out_side], (cidx[(out_side + 1) % 4] or n)
        k = np.arange(a, b)
        ramp = np.clip(np.minimum(k - a, b - 1 - k) / 6.0, 0, 1)
        lip[a:b] = ramp
        in_side = 1 if side < 0 else 3
        a2, b2 = cidx[in_side], (cidx[(in_side + 1) % 4] or n)
        walls[a2:b2] = 2.8
        mesh = MeshData()
        rows, inner_pts = ring_rows(surf, mesh, B, ROWS, EDGE_R, 0, 1, walls, lip=lip, lip_h=0.22, lip_at=(0.45, 1.6))
        centre = np.array([-14.0 if side < 0 else 12.0, 30.0, 14.0])
        fill_patch(surf, mesh, (rows[-1], inner_pts), cidx, centre, 0)
        # The V-channel behind the wheel: each button's inner part slopes down toward the centre gap.
        V = np.array(mesh.v)
        crease = -5.65 if side < 0 else 3.96
        x0 = GAP_X + side * CENTRE
        sel = (V[:, 1] > 9.0) & (V[:, 1] < 33.0) & ((V[:, 0] - crease) * side < 0) & ((V[:, 0] - x0) * side > -0.01)
        if np.any(sel):
            t = np.clip((V[sel, 0] - crease) / (x0 - crease), 0, 1)
            fy = np.clip((33.0 - V[sel, 1]) / 4.0, 0, 1) * np.clip((V[sel, 1] - arc_y(V[sel, 0])) / 3.0 + 0.35, 0.35, 1)
            depth = 1.3 * (t * t * (3 - 2 * t)) * fy
            _, Nn = surf.project(V[sel])
            V[sel] -= Nn * depth[:, None]
            mesh.v = [tuple(v) for v in V]
        ob = mesh.to_object("ButtonLeft" if side < 0 else "ButtonRight", [M["Shell"], M["Gap"]])
        return ob

    objs.append(button(-1))
    objs.append(button(1))

    # ----------------------------------------------------------------------------------------------- the centre strip
    xl, xr = STRIP[0] + SEAM, STRIP[1] - SEAM
    yb = WINDOW["front"]
    rear = lift(surf, "top", [(x, yb) for x in np.linspace(xl, xr, 12)])
    sr = seam_curve(surf, xr, float(gap_z(xr)) + FRONT, yb)
    fr = lift(surf, "front", [(x, float(gap_z(x)) + FRONT) for x in np.linspace(xr, xl, 12)])
    sl = seam_curve(surf, xl, float(gap_z(xl)) + FRONT, yb)[::-1]
    loop, corners = closed_loop([rear, sr, fr, sl], [0.35, 0.5, 0.5, 0.35], surf, front_c)
    assert plan_area(loop) > 0, "the strip's loop should run counter-clockwise from above"
    cs = [corners[3], corners[0], corners[1], corners[2]]
    B, cidx = resample_sides(loop, cs, [12, 34, 12, 34])
    B, _ = surf.project(B)
    walls = np.full(len(B), 0.9)
    walls[cidx[0]:cidx[1]] = 2.8  # the strip's back face drops into the wheel's opening
    mesh = MeshData()
    rows, inner_pts = ring_rows(surf, mesh, B, [0, 0.03, 0.09, 0.17, 0.27, 0.42, 0.62, 0.9], 0.36, 0, 1, walls, sink=0.25)
    fill_patch(surf, mesh, (rows[-1], inner_pts), cidx, np.array([-0.5, 50.0, 10.0]), 0)
    # fill_patch projects onto the envelope; sink the strip's middle to match its edges
    V = np.array(mesh.v)
    inner_idx = set(range(len(V))) - set(i for r in rows for i in r)
    ii = np.array(sorted(inner_idx))
    wall_idx = set()
    # keep the walls as built: only move the patch interior (indices after the band rows and walls)
    last_band = max(max(r) for r in rows)
    ii = ii[ii > last_band + 2 * len(B)]
    if len(ii):
        _, Nn = surf.project(V[ii])
        V[ii] -= Nn * 0.25
        mesh.v = [tuple(v) for v in V]
    objs.append(mesh.to_object("Strip", [M["Shell"], M["Gap"]]))
    return objs, c


def nose_recess(x, z):
    """How far (mm) the lower nose sits back from the envelope: most just under the slot, nothing at the base, fading
    out round the nose corners. The button tips overhang it, as in the photos."""
    gz = float(gap_z(np.clip(x, -26.5, 22.5)))
    t = np.clip((z - (PART_Z + 0.4)) / (gz - FRONT - 0.3 - (PART_Z + 0.4)), 0, 1)
    wz = t * t * (3 - 2 * t)
    wx = np.clip((24.0 - abs(x + 1.5)) / 5.0, 0, 1)
    return 1.35 * wz * wx


def parting_line(surf, n=1200, z=PART_Z):
    """The waterline at height z (the top shell's lower edge), counter-clockwise from above."""
    pts = []
    for a in np.linspace(0, 2 * np.pi, 1440, endpoint=False):
        p, _ = surf.ray((-1.0, 0.0, z), (math.cos(a), math.sin(a), 0.0))
        if p is not None:
            pts.append(p)
    pts = np.array(pts)
    loop = catmull(pts[::3], n, closed=True)
    loop[:, 2] = z
    return surf.project(loop)[0]


def build_body(surf, M, c, counts=(64, 72, 60, 150), nt=56):
    """
    The rest of the top shell (palm, both flanks, the lower nose): an annulus between the buttons' outline and the
    parting line. Rolled edges on both loops; two ruled patches in between (front: flanks and nose; rear: the palm),
    sharing the columns where they meet behind the buttons' rear corners.
    """
    loe, roe, gap, arc = c["loe"], c["roe"], c["gap"], c["arc"]
    left_flank, right_flank = np.array([-31.5, 30.0, 14.0]), np.array([31.0, 30.0, 8.0])
    nose, palm = np.array([0.0, 58.0, 6.0]), np.array([0.0, -10.0, 39.0])
    pieces = [inset_curve(loe, surf, GROOVE, left_flank), inset_curve(gap, surf, FRONT, nose),
              inset_curve(roe[::-1], surf, GROOVE, right_flank), inset_curve(arc[::-1], surf, GROOVE, palm)]
    loop, corners = closed_loop(pieces, [3.1, 3.1, 3.1, 3.1], surf, np.array([-2.0, 22.0, 13.0]))
    # corners: 0 LOE>gap (NL), 1 gap>ROE (NR), 2 ROE>arc (AR), 3 arc>LOE (AL); sides start at AL
    B_in, ci = resample_sides(loop, [corners[3], corners[0], corners[1], corners[2]], counts)
    B_in, _ = surf.project(B_in)
    assert plan_area(B_in) < 0, "the body's inner loop should run clockwise from above"
    # the parting line, clockwise from above like the inner loop, split at the points nearest each corner (in plan)
    P = parting_line(surf)[::-1]
    assert plan_area(P) < 0
    def nearest_plan(q):
        return int(np.argmin(np.linalg.norm(P[:, :2] - q[:2], axis=1)))
    pc = [nearest_plan(B_in[k]) for k in ci]
    B_out, co = resample_sides(P, pc, counts)
    B_out, _ = surf.project(B_out)
    n = len(B_in)

    mesh = MeshData()
    rows_in, pin = ring_rows(surf, mesh, B_in, ROWS, EDGE_R, 0, 1, 0.9)
    rows_o_r, pout_r = ring_rows(surf, mesh, B_out[::-1].copy(), [0, 0.05, 0.14, 0.27, 0.45, 0.7, 1.05], 0.5, 0, 1, 0.0)
    rows_out = [r[::-1] for r in rows_o_r]
    pout = pout_r[::-1]
    I, O = rows_in[-1], rows_out[-1]

    def centre_for(k):
        """An interior point below the column's top that moves smoothly along the loop, so neighbouring columns follow
        neighbouring paths over the surface."""
        y = float(np.clip(pin[k][1] - 12.0, -6.0, 26.0))
        return np.array([-1.5, y, 13.0])

    def column(k):
        pts = ruled(pin[k : k + 1], pout[k : k + 1], nt * 3)[:, 0]
        q, _ = surf.radial(pts[1:-1], centre_for(k))
        q = resample_open(np.vstack([pin[k], q, pout[k]]), nt)   # rows at even arc length down every column
        i0 = mesh.add(q[1:-1])
        return [I[k]] + list(range(i0, i0 + nt - 2)) + [O[k]]

    cols = {k: column(k) for k in range(n)}
    for k in range(n):
        a_, b_ = cols[k], cols[(k + 1) % n]
        for j in range(nt - 1):
            mesh.f.append((a_[j], b_[j], b_[j + 1], a_[j + 1]))
            mesh.m.append(0)
    # the lower nose sits back under the button tips
    V = np.array(mesh.v)
    sel = np.where((V[:, 1] > 48.0) & (V[:, 2] < 17.0))[0]
    if len(sel):
        Nn = surf.normals(V[sel])
        d = np.array([nose_recess(v[0], v[2]) if v[2] < gap_z(np.clip(v[0], -26.5, 22.5)) - FRONT + 0.05 else 0.0 for v in V[sel]])
        V[sel] -= Nn * d[:, None]
        mesh.v = [tuple(v) for v in V]
    body = mesh.to_object("Body", [M["Shell"], M["Gap"]])
    return body, dict(B_in=B_in, B_out=B_out, ci=ci)


# ============================================================================================== flank details (mm)

def fillet2d(poly, r, n=6):
    """Round every corner of a closed 2D polygon with an arc of radius r (clamped to half the shorter edge)."""
    P = np.asarray(poly, float)
    out = []
    m = len(P)
    for i in range(m):
        a, b, c = P[i - 1], P[i], P[(i + 1) % m]
        u, v = a - b, c - b
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        u, v = u / lu, v / lv
        ang = math.acos(float(np.clip(u @ v, -1, 1)))
        if ang > math.radians(175):
            out.append(b)
            continue
        rr = min(r, 0.45 * lu * math.tan(ang / 2), 0.45 * lv * math.tan(ang / 2))
        t = rr / math.tan(ang / 2)
        p0, p1 = b + u * t, b + v * t
        out.extend(bezier(p0, p0 + (b - p0) * 0.55, p1 + (b - p1) * 0.55, p1, n))
    return np.array(out)


def offset2d(poly, d):
    """Offset a closed CCW 2D polygon by d (positive = outward), vertex normals from neighbouring edges."""
    P = np.asarray(poly, float)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    nrm = np.stack([t[:, 1], -t[:, 0]], 1)
    return P + d * nrm


def area2d(P):
    return 0.5 * float(np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]))


def ccw(P):
    P = np.asarray(P, float)
    return P if area2d(P) > 0 else P[::-1].copy()


def inside2d(pt, poly):
    x, y = pt
    P = np.asarray(poly)
    j = len(P) - 1
    c = False
    for i in range(len(P)):
        xi, yi = P[i]
        xj, yj = P[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            c = not c
        j = i
    return c


# The side buttons, measured in the ASUS left view as (Y, Z) outlines on the thumb flank.
SIDE_FRONT = [(7.75, 31.75), (20.1, 29.3), (20.95, 28.4), (21.1, 27.4), (20.55, 25.9), (18.7, 24.35), (8.4, 23.7), (5.25, 23.9)]
SIDE_REAR = [(6.15, 31.95), (3.55, 24.15), (-9.0, 24.55), (-10.95, 25.7), (-12.3, 28.6), (-11.8, 31.2), (-10.4, 32.1)]
SIDE_HEIGHT = 1.45   # how far the caps stand off the flank


def side_cap_outline(pts):
    """A cap's outline in (Y, Z), rounded, counter-clockwise seen from outside the thumb flank (from -X)."""
    P = fillet2d(np.array(pts, float), 1.1, 7)
    # seen from -X the image's right is -Y: use (u, v) = (-Y, Z) for orientation
    uv = np.stack([-P[:, 0], P[:, 1]], 1)
    if area2d(uv) < 0:
        P = P[::-1].copy()
    return P


def flank_lift(surf, yz, side=-1):
    out, nrm = [], []
    for y, z in yz:
        p, n = surf.on_flank(y, z, side)
        out.append(p)
        nrm.append(n)
    return np.array(out), np.array(nrm)


def build_side_buttons(surf, M):
    """The two side buttons: rounded caps standing 1.45 mm off the thumb flank, a dark gap ring round each."""
    caps = MeshData()
    ring = MeshData()
    for pts in (SIDE_FRONT, SIDE_REAR):
        O = side_cap_outline(pts)
        O = resample_closed2d(O, 96)
        # rows of the cap: the rolled edge in 2D offsets, then the face as a fan of shrinking rings
        offs = [0.0, 0.05, 0.14, 0.27, 0.42, 0.62, 0.9]
        r = 0.55
        rows = []
        for d in offs:
            R2 = offset2d(ccw_uv(O), -d)
            R2 = uv_to_yz(R2)
            P, N = flank_lift(surf, R2)
            crown = 0.18 * min(d / 0.9, 1.0)
            h = SIDE_HEIGHT - (fillet_depth(np.full(len(P), d), r) if d < r else 0) + crown
            i0 = caps.add(P + N * np.asarray(h).reshape(-1, 1))
            rows.append(list(range(i0, i0 + len(P))))
        caps.strip(rows, 0)
        # the face: a 2D Coons grid over the innermost row, lifted onto the flank and raised
        inner2d = uv_to_yz(offset2d(ccw_uv(O), -offs[-1]))
        m = len(inner2d)
        q4 = m // 4
        sides = [inner2d[0 : q4 + 1], inner2d[q4 : 2 * q4 + 1], inner2d[2 * q4 : 3 * q4 + 1], np.vstack([inner2d[3 * q4 :], inner2d[:1]])]
        G = coons(*sides)
        nt_, ns_ = G.shape[:2]
        gidx = [[None] * ns_ for _ in range(nt_)]
        last = rows[-1]
        for i in range(ns_):
            gidx[0][i] = last[i]
            gidx[nt_ - 1][i] = last[(3 * q4 - i) % m]
        for j in range(nt_):
            gidx[j][ns_ - 1] = last[q4 + j]
            gidx[j][0] = last[(m - j) % m]
        inner_pts = G[1:-1, 1:-1].reshape(-1, 2)
        P, N = flank_lift(surf, inner_pts)
        # a gentle crown, highest in the middle
        cy, cz = inner2d.mean(axis=0)
        rr = np.linalg.norm((inner_pts - [cy, cz]) / [8.0, 3.5], axis=1)
        crown = 0.18 + 0.12 * np.clip(1 - rr ** 2, 0, 1)
        i0 = caps.add(P + N * (SIDE_HEIGHT + crown)[:, None])
        kk = i0
        for j in range(1, nt_ - 1):
            for i in range(1, ns_ - 1):
                gidx[j][i] = kk
                kk += 1
        for j in range(nt_ - 1):
            for i in range(ns_ - 1):
                caps.f.append((gidx[j][i], gidx[j][i + 1], gidx[j + 1][i + 1], gidx[j + 1][i]))
                caps.m.append(0)
        # the cap's side wall, down past the flank into its hole
        P0, N0 = flank_lift(surf, uv_to_yz(ccw_uv(O)))
        wall = [rows[0]]
        for h in (SIDE_HEIGHT - r - 0.6, -0.9):
            i0 = caps.add(P0 + N0 * h)
            wall.append(list(range(i0, i0 + len(P0))))
        caps.strip(wall[::-1], 0)
        # the dark gap round the cap, on the flank
        g_in = uv_to_yz(offset2d(ccw_uv(O), 0.02))
        g_out = uv_to_yz(offset2d(ccw_uv(O), 0.42))
        Pi, Ni = flank_lift(surf, g_in)
        Po, No = flank_lift(surf, g_out)
        a = ring.add(Pi + Ni * 0.035)
        b = ring.add(Po + No * 0.035)
        ring.strip([list(range(b, b + len(Po))), list(range(a, a + len(Pi)))], 0)
    return caps.to_object("SideButtons", [M["Rubber"]]), ring.to_object("SideButtonGaps", [M["Gap"]])


def resample_closed2d(P, n):
    loop = np.vstack([P, P[:1]])
    seg = np.linalg.norm(np.diff(loop, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, s[-1], n, endpoint=False)
    return np.stack([np.interp(t, s, loop[:, 0]), np.interp(t, s, loop[:, 1])], 1)


def ccw_uv(P):
    """(Y, Z) points to (u, v) = (-Y, Z), the left flank seen from outside, counter-clockwise."""
    uv = np.stack([-P[:, 0], P[:, 1]], 1)
    return uv if area2d(uv) > 0 else uv[::-1].copy()


def uv_to_yz(uv):
    return np.stack([-uv[:, 0], uv[:, 1]], 1)


RIB_SLOPE = 0.374    # the ribs lean with their tops toward the nose: dY/dZ in the side view
RIB_PITCH = 1.4      # mm between ribs, along Y
RIB_W, RIB_H = 0.5, 0.2


def build_ribs(surf, M, c):
    """The slanted grip ribs on both flanks: thin raised ridges from just above the parting line up to the buttons."""
    mesh = MeshData()
    loe, roe = c["loe"], c["roe"]
    loe_z = lambda y: np.interp(y, loe[:, 1], loe[:, 2])
    roe_z = lambda y: np.interp(y, roe[:, 1], roe[:, 2])
    caps_yz = [uv_to_yz(offset2d(ccw_uv(side_cap_outline(p)), 0.75)) for p in (SIDE_FRONT, SIDE_REAR)]
    for side, (y10_front, y10_rear), top in (
        (-1, (29.0, -14.1), lambda y: np.where(y >= 12.5, loe_z(y) - 1.25, loe_z(12.5) - 1.25)),
        (1, (35.0, -13.2), lambda y: np.where(y >= 10.5, roe_z(y) - 1.25, roe_z(10.5) - 1.25)),
    ):
        z0 = PART_Z + 0.95
        for y10 in np.arange(y10_front, y10_rear - 1e-6, -RIB_PITCH):
            zs = np.linspace(z0, 40.0, 160)
            ys = y10 + RIB_SLOPE * (zs - 10.0)
            ok = zs <= top(ys)
            if side < 0:
                for poly in caps_yz:
                    ok &= ~np.array([inside2d((y, z), poly) for y, z in zip(ys, zs)])
            # split into runs
            runs, cur = [], []
            for k in range(len(zs)):
                if ok[k]:
                    cur.append((ys[k], zs[k]))
                elif cur:
                    runs.append(cur)
                    cur = []
                if not ok[k] and zs[k] > top(ys[k]):
                    break
            if cur:
                runs.append(cur)
            for run in runs:
                run = np.array(run)
                if len(run) < 3 or np.ptp(run[:, 1]) < 1.0:
                    continue
                L = max(3, int(np.ptp(run[:, 1]) / 1.15) + 2)
                pts = resample_open(run, L)
                P, N = flank_lift(surf, pts, side)
                T = np.gradient(P, axis=0)
                T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
                S = np.cross(N, T)
                S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-12
                # taper the ends so each rib dies into the surface
                e = np.minimum(np.arange(L), np.arange(L)[::-1]) / 1.6
                hh = RIB_H * np.clip(e, 0.15, 1.0)
                prof = [(-RIB_W / 2, -0.05), (-RIB_W / 5, 1.0), (RIB_W / 5, 1.0), (RIB_W / 2, -0.05)]
                rows = []
                for off, k in prof:
                    lift_n = hh * k if k > 0 else np.full(L, k)
                    i0 = mesh.add(P + S * off + N * lift_n[:, None])
                    rows.append(list(range(i0, i0 + L)))
                # faces between the profile rows (an open strip along the rib; S = N x T keeps them facing out)
                for r0, r1 in zip(rows[:-1], rows[1:]):
                    for q in range(L - 1):
                        mesh.f.append((r0[q], r0[q + 1], r1[q + 1], r1[q]))
                        mesh.m.append(0)
    return mesh.to_object("Ribs", [M["Ribs"]])


def build_groove_backing(surf, M, c):
    """Dark strips under the centre gap and the rear groove, so the parts inside don't show through them."""
    mesh = MeshData()
    xs = np.linspace(-22.0, 21.0, 70)
    rear = lift(surf, "top", [(x, arc_y(x)) for x in xs])
    centre = lift(surf, "top", [(GAP_X, y) for y in np.linspace(arc_y(GAP_X) + 0.3, WINDOW["cy"] - WINDOW["r"] + 0.3, 30)])
    for curve, half in ((rear, 1.1), (centre, 1.3)):
        N = surf.normals(curve)
        T = tangents(curve, closed=False)
        S = np.cross(N, T)
        S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-12
        rows = []
        for k in (-half, 0.0, half):
            i0 = mesh.add(curve + S * k - N * 1.45)
            rows.append(list(range(i0, i0 + len(curve))))
        mesh.strip(rows[::-1], 0, closed=False)
    return mesh.to_object("GrooveBacking", [M["Gap"]])


def build_nose_slot_back(surf, M, c):
    """A dark wall behind the slot across the nose, so the slot reads dark rather than showing the inside."""
    g = c["gap"]
    g = resample_open(g, 80)
    N = surf.normals(g)
    T = tangents(g, closed=False)
    S = np.cross(N, T)
    S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-12
    mesh = MeshData()
    rows = []
    for k in (-1.3, 0.0, 1.3):
        i0 = mesh.add(g + S * k - N * 1.15)
        rows.append(list(range(i0, i0 + len(g))))
    mesh.strip(rows[::-1], 0, closed=False)
    return mesh.to_object("NoseSlot", [M["Gap"]])


# ====================================================================================================== simple solids

def cap_loops(mesh, loops, z, up, mat):
    """Triangulate a flat face at height z bounded by loops [(vertex indices, 2D points)], the first outer, the rest holes."""
    pts = [[Vector((float(x), float(y), z)) for x, y in Q] for _, Q in loops]
    tris = tessellate_polygon(pts)
    flat = [i for idx, _ in loops for i in idx]
    for t in tris:
        a, b, c = flat[t[0]], flat[t[1]], flat[t[2]]
        va, vb, vc = (np.array(mesh.v[k][:2]) for k in (a, b, c))
        w = (vb[0] - va[0]) * (vc[1] - va[1]) - (vb[1] - va[1]) * (vc[0] - va[0])
        mesh.f.append((a, b, c) if (w > 0) == up else (a, c, b))
        mesh.m.append(mat)


def solid_from_outline(mesh, poly2d, z0, z1, mat_top, mat_side, mat_bottom=None, bevel=0.0, holes=(), top=True, bottom=True):
    """A vertical prism over a 2D outline from z0 to z1 (mm), optional holes through it, a small rounded top edge."""
    outer = ccw(np.asarray(poly2d, float))
    hole_list = [ccw(np.asarray(h, float))[::-1].copy() for h in holes]   # holes run clockwise

    def walls(P, levels):
        rows = []
        for z, ins in levels:
            Q = offset2d(P, -ins) if ins else P
            i0 = mesh.add(np.column_stack([Q, np.full(len(Q), z)]))
            rows.append((list(range(i0, i0 + len(Q))), Q))
        mesh.strip([r[0] for r in rows], mat_side)
        return rows

    lv = [(z0, 0.0), (z1, 0.0)] if bevel <= 0 else [(z0, 0.0), (z1 - bevel, 0.0), (z1 - 0.3 * bevel, 0.12 * bevel), (z1, bevel)]
    orows = walls(outer, lv)
    hrows = [walls(h, [(z0, 0.0), (z1, 0.0)]) for h in hole_list]
    if top:
        cap_loops(mesh, [orows[-1]] + [hr[-1] for hr in hrows], z1, True, mat_top)
    if bottom:
        cap_loops(mesh, [orows[0]] + [hr[0] for hr in hrows], z0, False, mat_side if mat_bottom is None else mat_bottom)


def rbox(mesh, centre, size, mat, r=0.3, mat_top=None):
    """A box with rounded vertical edges and a small top bevel (mm)."""
    cx, cy, cz = centre
    sx, sy, sz = size
    rect = np.array([(cx - sx / 2, cy - sy / 2), (cx + sx / 2, cy - sy / 2), (cx + sx / 2, cy + sy / 2), (cx - sx / 2, cy + sy / 2)])
    poly = fillet2d(rect, min(r, sx / 2.2, sy / 2.2), 4) if r > 0 else rect
    solid_from_outline(mesh, poly, cz - sz / 2, cz + sz / 2, mat if mat_top is None else mat_top, mat, bevel=min(r * 0.6, sz * 0.3))


def cylinder(mesh, centre, radius, length, axis, mat, n=24, cap_mats=None):
    """A closed cylinder along an axis ('x', 'y' or 'z')."""
    ax = {"x": 0, "y": 1, "z": 2}[axis]
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    rings = []
    for h in (-length / 2, length / 2):
        P = np.zeros((n, 3))
        o = [k for k in range(3) if k != ax]
        P[:, o[0]] = np.cos(t) * radius
        P[:, o[1]] = np.sin(t) * radius
        P[:, ax] = h
        P += np.asarray(centre)
        i0 = mesh.add(P)
        rings.append(list(range(i0, i0 + n)))
    # orientation: make side faces point outward
    a, b = rings
    probe = np.cross(np.array(mesh.v[a[1]]) - np.array(mesh.v[a[0]]), np.array(mesh.v[b[0]]) - np.array(mesh.v[a[0]]))
    out = np.array(mesh.v[a[0]]) - np.asarray(centre)
    out[ax] = 0
    if probe @ out < 0:
        a, b = b, a
    mesh.strip([a, b], mat)
    cm = cap_mats or (mat, mat)
    for ring_, m, flip in ((a, cm[0], True), (b, cm[1], False)):
        c = mesh.add([np.mean([mesh.v[k] for k in ring_], axis=0)])
        for k in range(n):
            f = (ring_[k], ring_[(k + 1) % n], c)
            mesh.f.append(f[::-1] if flip else f)
            mesh.m.append(m)


def tube(mesh, path, radius, mat, n=8):
    """A round tube along a 3D polyline (for wires)."""
    path = np.asarray(path, float)
    T = tangents(path, closed=False)
    ref = np.array([0.0, 0.0, 1.0])
    rows = []
    for p, t in zip(path, T):
        a = np.cross(t, ref)
        if np.linalg.norm(a) < 1e-3:
            a = np.cross(t, [1.0, 0, 0])
        a /= np.linalg.norm(a)
        b = np.cross(t, a)
        ang = np.linspace(0, 2 * np.pi, n, endpoint=False)
        P = p + radius * (np.outer(np.cos(ang), a) + np.outer(np.sin(ang), b))
        i0 = mesh.add(P)
        rows.append(list(range(i0, i0 + n)))
    mesh.strip(rows, mat)


def ribbon(mesh, path, width, thick, mat, up=(0, 0, 1)):
    """A flat flexible cable along a 3D path: a thin strip of the given width, its face turned toward `up`."""
    path = np.asarray(path, float)
    T = tangents(path, closed=False)
    U = np.asarray(up, float)
    S = np.cross(T, U)
    S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-12
    N = np.cross(S, T)
    rows = []
    for (a, b) in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
        P = path + S * (a * width / 2) + N * (b * thick / 2)
        i0 = mesh.add(P)
        rows.append(list(range(i0, i0 + len(P))))
    rows.append(rows[0])
    for r0, r1 in zip(rows[:-1], rows[1:]):
        for q in range(len(path) - 1):
            mesh.f.append((r0[q], r1[q], r1[q + 1], r0[q + 1]))
            mesh.m.append(mat)


# ========================================================================================================== the wheel

WHEEL = dict(x=-0.6, y=33.5, z=20.8, r=11.5, w=6.2, ribs=52)


def build_wheel(M):
    """The scroll wheel: a frosted tyre with fine diagonal ribs (it glows), white hub discs, the axle."""
    W = WHEEL
    cx, cy, cz, R, hw = W["x"], W["y"], W["z"], W["r"], W["w"] / 2
    n = W["ribs"] * 5
    # the tyre's cross-section (axial offset, radius): side wall up, shoulder, crowned tread, shoulder, side wall
    prof = [(-hw, R - 1.45), (-hw, R - 0.9), (-hw + 0.06, R - 0.5), (-hw + 0.3, R - 0.22), (-hw + 0.75, R - 0.08)]
    tread = np.linspace(-hw + 1.1, hw - 1.1, 9)
    prof += [(x, R - 0.28 * (x / hw) ** 2) for x in tread]
    prof += [(hw - 0.75, R - 0.08), (hw - 0.3, R - 0.22), (hw - 0.06, R - 0.5), (hw, R - 0.9), (hw, R - 1.45)]
    mesh = MeshData()
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    skew = 0.42  # rib periods per mm across the tread: the ribs cross it at about 30 degrees to the axle
    rows = []
    for x, rho in prof:
        on_tread = abs(x) < hw - 0.5
        phase = W["ribs"] * th / (2 * np.pi) + x * skew
        g = 0.5 + 0.5 * np.cos(2 * np.pi * phase)
        depth = 0.26 * (1 - g ** 0.7) if on_tread else np.zeros(n)
        rr = rho - depth
        P = np.stack([np.full(n, cx + x), cy + rr * np.cos(th), cz + rr * np.sin(th)], 1)
        i0 = mesh.add(P)
        rows.append(list(range(i0, i0 + n)))
    # faces outward: along the circumference then across toward +X
    mesh.strip(rows, 0)
    tyre = mesh.to_object("Wheel", [M["Wheel"]])
    # UV: u around the wheel, v across (the site reads UV.x around it)
    me = tyre.data
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            ang = math.atan2(v.z - cz * MM, v.y - cy * MM) % (2 * math.pi)
            uvl.data[li].uv = (ang / (2 * math.pi), (v.x - (cx - hw) * MM) / (2 * hw * MM))
    # the hub: a white disc each side, set a little into the tyre, and the axle through it
    hub = MeshData()
    for side in (-1, 1):
        cylinder(hub, (cx + side * (hw - 0.25), cy, cz), R - 1.35, 0.5, "x", 0, n=72)
    cylinder(hub, (cx - 2.6, cy, cz), 1.25, 10.8, "x", 0, n=20)
    hub_ob = hub.to_object("WheelHub", [M["Hub"]], auto_smooth=40)
    return tyre, hub_ob


def build_wheel_mechanics(M):
    """The TTC encoder on the left of the wheel (yellow rotor, steel bracket), the black cradle, the middle-click switch
    and the small board with the RGB LED on the right."""
    W = WHEEL
    cx, cy, cz = W["x"], W["y"], W["z"]
    m = MeshData()
    ex = cx - W["w"] / 2 - 1.9                                   # encoder rotor, on the axle
    cylinder(m, (ex, cy, cz), 4.6, 2.6, "x", 1, n=40)            # 1: Encoder (yellow rotor)
    cylinder(m, (ex - 0.2, cy, cz), 2.0, 3.2, "x", 3, n=20)      # its white bore
    # steel bracket: a plate behind the rotor and two straps down to the board
    rbox(m, (ex - 1.9, cy, cz - 2.5), (0.5, 12.0, 15.0), 2, r=0.6)           # 2: Metal
    rbox(m, (ex + 0.4, cy - 5.6, (cz - 8.0 + 3.3) / 2 + 1.0), (3.8, 0.5, cz - 8.0 - 3.3 + 2.0), 2, r=0.1)
    rbox(m, (ex + 0.4, cy + 5.6, (cz - 8.0 + 3.3) / 2 + 1.0), (3.8, 0.5, cz - 8.0 - 3.3 + 2.0), 2, r=0.1)
    rbox(m, (ex - 0.4, cy, 5.3), (4.6, 10.5, 4.0), 0, r=0.4)                  # 0: the encoder's black base
    # the black cradle under the wheel's front, with a side cheek on the right
    rbox(m, (cx + W["w"] / 2 + 1.0, cy, cz - 4.5), (1.2, 17.0, 12.0), 0, r=0.6)        # cheek on the right
    rbox(m, (cx, cy + 1.0, 7.0), (W["w"] + 3.0, 16.0, 1.6), 0, r=0.6)                   # tray under the tyre
    rbox(m, (cx, cy + 8.6, 10.5), (W["w"] + 3.0, 1.6, 7.0), 0, r=0.4)                  # front lip of the cradle
    rbox(m, (cx, cy - 6.6, 10.0), (W["w"] + 3.0, 1.6, 6.0), 0, r=0.4)                  # back lip
    # middle-click switch under the cradle
    rbox(m, (cx + 0.2, cy + 3.0, 4.8), (5.8, 5.8, 3.0), 0, r=0.3)
    cylinder(m, (cx + 0.2, cy + 3.0, 6.3), 1.1, 0.4, "z", 0, n=16)
    # the LED board on the right of the wheel, with its LED facing the tyre
    rbox(m, (cx + W["w"] / 2 + 2.3, cy - 1.0, 13.5), (0.8, 9.5, 8.0), 4, r=0.3)  # 4: Pcb
    rbox(m, (cx + W["w"] / 2 + 1.65, cy - 1.0, 15.5), (0.6, 1.6, 1.6), 5, r=0.1)  # 5: LED (white)
    return m.to_object("WheelMechanics", [M["Frame"], M["Encoder"], M["Metal"], M["Hub"], M["Pcb"], M["Hub"]], auto_smooth=40)


# =========================================================================================== the base and its feet

def plate_outline(n=320, z=BASE_Z):
    """The flat bottom's outline (where the envelope's lower roll meets the bottom), counter-clockwise, as 2D points."""
    ys = PLATE_REAR + (PLATE_FRONT - PLATE_REAR) * (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n // 2)))
    xl, xr = plate_x(ys)
    xl[0], xl[-1], xr[0], xr[-1] = -1.2, -0.6, -1.2, -0.6
    right = np.stack([xr, ys], 1)
    left = np.stack([xl, ys], 1)[::-1]
    P = np.vstack([right[:-1], left[:-1]])
    return resample_closed2d(ccw(catmull(P[::2], 400, closed=True)), n)


def skate_outlines():
    """The four PTFE skates (curved triangles whose outer edges follow the base), measured on TechPowerUp's photo."""
    base = plate_outline(600)

    def along(p0, p1, inset):
        """The base outline between the points nearest p0 and p1 (the short way), pulled in by inset."""
        B = offset2d(base, -inset)
        i0 = int(np.argmin(np.linalg.norm(B - p0, axis=1)))
        i1 = int(np.argmin(np.linalg.norm(B - p1, axis=1)))
        n = len(B)
        fwd = (i1 - i0) % n
        if fwd <= n // 2:
            idx = [(i0 + k) % n for k in range(fwd + 1)]
        else:
            idx = [(i0 - k) % n for k in range((n - fwd) + 1)]
        return B[idx]

    sk = []
    for top, outer, inner in (((14.8, 53.5), (26.0, 42.6), (11.3, 37.6)), ((-12.3, 53.4), (-23.4, 42.8), (-11.3, 37.3))):
        edge = along(np.array(top), np.array(outer), 1.25)
        P = np.vstack([edge[::3] if len(edge) > 30 else edge, [inner]])
        sk.append(fillet2d(ccw(P), 2.6, 7))
    for ti, to, bot in (((12.7, -32.6), (27.6, -32.6), (18.0, -47.0)), ((-14.6, -32.4), (-30.3, -32.4), (-18.0, -47.2))):
        edge = along(np.array(to), np.array(bot), 1.25)
        P = np.vstack([[ti], edge[::3] if len(edge) > 30 else edge])
        sk.append(fillet2d(ccw(P), 3.0, 7))
    return sk


def circle2d(c, r, n=48):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([c[0] + r * np.cos(t), c[1] + r * np.sin(t)], 1)


def stadium2d(c, w, h, n=48):
    """A rounded slot w wide (X) and h long (Y)."""
    r = w / 2
    t1 = np.linspace(0, np.pi, n // 2)
    top = np.stack([c[0] + r * np.cos(t1), c[1] + (h / 2 - r) + r * np.sin(t1)], 1)
    bot = np.stack([c[0] - r * np.cos(t1), c[1] - (h / 2 - r) - r * np.sin(t1)], 1)
    return np.vstack([top, bot])


def rrect2d(c, w, h, r, n=6):
    x, y = c
    R = np.array([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)])
    return fillet2d(R, r, n)


SENSOR = (-0.8, 3.7)
DPI, PAIR = (17.6, 10.0), (17.6, -2.8)
SLIDER = (-16.4, 3.9)
POCKET_OUT = [(-7.4, -20.0), (5.3, -20.0), (9.8, -31.0), (-12.2, -31.0)]   # the receiver pocket's opening (trapezoid)
POCKET_IN = (-0.95, -25.1, 11.9, 9.4)                                       # the deep slot: centre x, y, width, length
FLOOR_Z = BASE_Z + 1.3                                                      # the base's inside floor


def recess(mesh, outline, depth, mat_wall, mat_floor, floor_holes=(), z0=BASE_Z):
    """A pocket up into the bottom face: walls facing into it, a floor facing down (with optional holes)."""
    P = ccw(np.asarray(outline, float))[::-1].copy()
    rows = []
    for z in (z0, z0 + depth):
        i0 = mesh.add(np.column_stack([P, np.full(len(P), z)]))
        rows.append(list(range(i0, i0 + len(P))))
    mesh.strip(rows, mat_wall)
    loops = [(rows[1], P)]
    for h in floor_holes:
        H = ccw(np.asarray(h, float))[::-1].copy()
        i0 = mesh.add(np.column_stack([H, np.full(len(H), z0 + depth)]))
        loops.append((list(range(i0, i0 + len(H))), H))
    cap_loops(mesh, loops, z0 + depth, False, mat_floor)
    return loops[1:]


def build_bottom_shell(surf, M):
    """
    The base: its outside rolls up from the flat bottom to the parting line (2.6 mm), where it meets the top shell; a
    tongue rises inside the top shell's edge; the inside floor carries the board. Underneath: recesses for the four
    skates and the sensor ring, the lens window, the DPI and PAIR buttons, the mode slider and the open receiver pocket.
    """
    m = MeshData()   # 0 Shell, 1 Gap (dark openings), 2 Seam (the small grey controls)
    ang = np.linspace(0, 2 * np.pi, 360, endpoint=False)
    levels = [PART_Z - 0.12, PART_Z - 0.3, 2.1, 1.75, 1.42, 1.12, 0.86, 0.66, 0.52, BASE_Z + 0.035]
    rows, pts = [], []
    for z in levels:
        P = []
        for a in ang:
            p, _ = surf.ray((-1.0, 0.0, z), (math.cos(a), math.sin(a), 0.0))
            P.append(p)
        P = np.array(P)
        pts.append(P)
    # roll the top edge inward a little, so the parting line reads as a groove
    cen = np.array([-1.0, 0.0])
    def pull(P, d):
        v = P[:, :2] - cen
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        Q = P.copy()
        Q[:, :2] -= v * d
        return Q
    pts[0] = pull(pts[0], 0.32)
    pts[1] = pull(pts[1], 0.06)
    for P in pts:
        i0 = m.add(P)
        rows.append(list(range(i0, i0 + len(P))))
    # the bottom face's outer loop, flat at BASE_Z
    edge = pts[-1].copy()
    edge[:, 2] = BASE_Z
    i0 = m.add(edge)
    rows.append(list(range(i0, i0 + len(edge))))
    # outward faces: rows run counter-clockwise from above and go downward
    m.strip(rows[::-1], 0)
    # rim, tongue, inner wall, floor
    rim_in = pull(pts[0], 1.2)
    tongue_top = rim_in.copy()
    tongue_top[:, 2] = 4.2
    tongue_out = pull(pts[0], 0.75)
    tongue_out[:, 2] = 4.2
    tongue_out_low = pull(pts[0], 0.75)
    floor_edge = pull(pts[0], 1.2)
    floor_edge[:, 2] = FLOOR_Z
    ring_rows_ = []
    for P in (pts[0], tongue_out_low, tongue_out, tongue_top, floor_edge):
        i0 = m.add(P)
        ring_rows_.append(list(range(i0, i0 + len(P))))
    m.strip([rows[0]] + ring_rows_, 0)
    # the inside floor (faces up), with the lens window and the receiver box's footprint left open
    fl2d = floor_edge[:, :2]
    lens_hole = circle2d(SENSOR, 4.8, 40)
    box2d = rrect2d((POCKET_IN[0], POCKET_IN[1]), POCKET_IN[2] + 1.6, POCKET_IN[3] + 1.6, 0.8)
    loops = [(ring_rows_[-1], fl2d)]
    for h in (lens_hole, box2d):
        H = ccw(h)[::-1].copy()
        k0 = m.add(np.column_stack([H, np.full(len(H), FLOOR_Z)]))
        loops.append((list(range(k0, k0 + len(H))), H))
    cap_loops(m, loops, FLOOR_Z, True, 0)
    lens_floor_idx, box_floor_idx = loops[1][0], loops[2][0]
    # the bottom face (faces down) with every opening
    skates = skate_outlines()
    holes = [offset2d(sk, 0.35) for sk in skates]
    sensor_recess = circle2d(SENSOR, 8.8, 64)
    dpi_r, pair_r = circle2d(DPI, 4.35, 40), circle2d(PAIR, 4.35, 40)
    slider_r = stadium2d(SLIDER, 9.0, 15.0, 40)
    pocket = fillet2d(np.array(POCKET_OUT), 1.2, 5)
    holes += [sensor_recess, dpi_r, pair_r, slider_r, pocket]
    loops = [(rows[-1], edge[:, :2])]
    for h in holes:
        H = ccw(h)[::-1].copy()
        k0 = m.add(np.column_stack([H, np.full(len(H), BASE_Z)]))
        loops.append((list(range(k0, k0 + len(H))), H))
    cap_loops(m, loops, BASE_Z, False, 0)
    # pockets: skates (0.25 deep), the sensor ring's seat with the lens window through it, the controls' wells
    for sk in skates:
        recess(m, offset2d(sk, 0.35), 0.25, 0, 0)
    lens = recess(m, sensor_recess, 0.25, 0, 0, floor_holes=[lens_hole])
    # the lens window's wall, up to the inside floor
    L0 = ccw(lens_hole)[::-1].copy()
    a0 = m.add(np.column_stack([L0, np.full(len(L0), BASE_Z + 0.25)]))
    m.strip([list(range(a0, a0 + len(L0))), lens_floor_idx], 1)
    for c in (DPI, PAIR):
        recess(m, circle2d(c, 4.35, 40), 1.0, 0, 0, floor_holes=[circle2d(c, 2.95, 32)])
    slot = stadium2d(SLIDER, 6.1, 11.7, 36)
    recess(m, slider_r, 1.0, 0, 0, floor_holes=[slot])
    recess(m, slot, 0.0001, 1, 1, z0=BASE_Z + 1.0)
    # the receiver pocket: a funnel from the trapezoid to the slot, then the slot up into the mouse
    cxp, cyp, wp, lp = POCKET_IN
    inner = rrect2d((cxp, cyp), wp, lp, 0.8, 5)
    Po = ccw(pocket)[::-1].copy()
    Pi = resample_closed2d(ccw(inner)[::-1].copy(), len(Po))
    # align the inner loop's start with the outer's
    k = int(np.argmin(np.linalg.norm(Pi - Po[0], axis=1)))
    Pi = np.roll(Pi, -k, axis=0)
    a0 = m.add(np.column_stack([Po, np.full(len(Po), BASE_Z)]))
    a1 = m.add(np.column_stack([Pi, np.full(len(Pi), BASE_Z + 1.3)]))
    a2 = m.add(np.column_stack([Pi, np.full(len(Pi), 8.6)]))
    m.strip([list(range(a0, a0 + len(Po))), list(range(a1, a1 + len(Pi))), list(range(a2, a2 + len(Pi)))], 1)
    cap_loops(m, [(list(range(a2, a2 + len(Pi))), Pi)], 8.6, False, 1)
    # the pocket's box seen from inside: walls from the floor up and a lid
    B2 = ccw(box2d)
    b0 = m.add(np.column_stack([B2, np.full(len(B2), FLOOR_Z)]))
    b1 = m.add(np.column_stack([B2, np.full(len(B2), 9.4)]))
    m.strip([list(range(b0, b0 + len(B2))), list(range(b1, b1 + len(B2)))], 0)
    cap_loops(m, [(list(range(b1, b1 + len(B2))), B2)], 9.4, True, 0)
    base = m.to_object("BottomShell", [M["Shell"], M["Gap"], M["Seam"]], auto_smooth=50)

    # the controls underneath: DPI and PAIR caps, the mode slider's knob (grey)
    c = MeshData()
    for cc in (DPI, PAIR):
        solid_from_outline(c, circle2d(cc, 2.75, 32), BASE_Z + 0.55, BASE_Z + 1.2, 0, 0, top=False)
    knob = rrect2d((SLIDER[0], SLIDER[1] - 1.2), 5.4, 8.2, 1.2, 4)
    solid_from_outline(c, knob, BASE_Z + 0.5, BASE_Z + 1.1, 0, 0, top=False)
    for dy in (-1.4, 1.4):
        rbox(c, (SLIDER[0], SLIDER[1] - 1.2 + dy, BASE_Z + 0.42), (4.4, 0.6, 0.18), 0, r=0.1)
    controls = c.to_object("BaseControls", [M["Seam"]], auto_smooth=40)
    return base, controls


def build_feet(M):
    """Four PTFE skates (0.65 mm, rounded edges) and the PTFE ring round the sensor window; the mouse stands on them."""
    m = MeshData()
    shapes = skate_outlines() + [None]
    for sk in shapes[:-1]:
        P = resample_closed2d(ccw(sk), 96)
        rows = []
        for z, ins in ((0.0, 0.32), (0.035, 0.14), (0.13, 0.04), (0.3, 0.0), (0.65, 0.0)):
            Q = offset2d(P, -ins)
            i0 = m.add(np.column_stack([Q, np.full(len(Q), z)]))
            rows.append((list(range(i0, i0 + len(Q))), Q))
        m.strip([r[0] for r in rows], 0)
        cap_loops(m, [rows[0]], 0.0, False, 0)
        cap_loops(m, [rows[-1]], 0.65, True, 0)
    # the sensor ring
    for r_out, r_in in ((8.2, 4.65),):
        O = circle2d(SENSOR, r_out, 72)
        I = circle2d(SENSOR, r_in, 56)
        rows = []
        for z, ins in ((0.0, 0.3), (0.035, 0.13), (0.13, 0.04), (0.3, 0.0), (0.65, 0.0)):
            Q = offset2d(O, -ins)
            i0 = m.add(np.column_stack([Q, np.full(len(Q), z)]))
            rows.append((list(range(i0, i0 + len(Q))), Q))
        m.strip([r[0] for r in rows], 0)
        irows = []
        for z, ins in ((0.0, 0.3), (0.035, 0.13), (0.13, 0.04), (0.3, 0.0), (0.65, 0.0)):
            Q = offset2d(ccw(I), ins)
            Qc = Q[::-1].copy()
            i0 = m.add(np.column_stack([Qc, np.full(len(Qc), z)]))
            irows.append((list(range(i0, i0 + len(Qc))), Qc))
        m.strip([r[0] for r in irows], 0)
        cap_loops(m, [rows[0], irows[0]], 0.0, False, 0)
        cap_loops(m, [rows[-1], irows[-1]], 0.65, True, 0)
    return m.to_object("Skates", [M["Feet"]], auto_smooth=40)


# ========================================================================================================== the inside

def solid_axes(mesh, poly, t0, t1, frame, mat_face, mat_side, holes=()):
    """A prism over a 2D outline in a plane: frame = (origin, U, V, W); the outline is in (U, V), extruded along W."""
    o, U, V, W = (np.asarray(a, float) for a in frame)
    to3 = lambda P, t: o + np.outer(P[:, 0], U) + np.outer(P[:, 1], V) + t * W
    outer = ccw(np.asarray(poly, float))
    hole_list = [ccw(np.asarray(h, float))[::-1].copy() for h in holes]
    rows_all = []
    for P in [outer] + hole_list:
        a = mesh.add(to3(P, t0))
        b = mesh.add(to3(P, t1))
        r0, r1 = list(range(a, a + len(P))), list(range(b, b + len(P)))
        mesh.strip([r0, r1], mat_side)
        rows_all.append((r0, r1, P))
    # caps: triangulate in 2D, orient with W
    for end, up in ((1, True), (0, False)):
        pts = [[Vector((float(x), float(y), 0.0)) for x, y in P] for _, _, P in rows_all]
        tris = tessellate_polygon(pts)
        flat = [i for r in rows_all for i in (r[1] if end else r[0])]
        flat2d = np.vstack([r[2] for r in rows_all])
        for t in tris:
            a, b, c = t
            w = (flat2d[b][0] - flat2d[a][0]) * (flat2d[c][1] - flat2d[a][1]) - (flat2d[b][1] - flat2d[a][1]) * (flat2d[c][0] - flat2d[a][0])
            f = (flat[a], flat[b], flat[c]) if (w > 0) == up else (flat[a], flat[c], flat[b])
            mesh.f.append(f)
            mesh.m.append(mat_face)


BOARD_TOP = 3.3


def board_outline():
    P = np.array([(-20.5, 50.5), (-22.8, 46.0), (-23.0, 37.0), (-21.2, 31.0), (-18.5, 26.0), (-18.0, -8.0), (-15.5, -15.0),
                  (-8.0, -18.8), (5.5, -18.8), (7.2, -20.0), (7.2, -29.5), (10.0, -31.3), (17.0, -31.3), (19.2, -28.5),
                  (19.6, -10.0), (21.2, 18.0), (24.0, 28.0), (25.3, 38.0), (25.0, 46.5), (22.0, 50.8), (12.0, 53.4),
                  (0.0, 54.2), (-11.0, 53.4)])
    return fillet2d(P, 1.6, 4)


def build_board(M):
    """The main board (black FR4, 0.8 mm) with the optical switches, sensor, MCU, USB-C, connectors and parts."""
    b = MeshData()   # 0 Pcb
    cut = rrect2d((WHEEL["x"], WHEEL["y"]), 9.2, 19.0, 1.5, 4)
    solid_from_outline(b, board_outline(), BOARD_TOP - 0.8, BOARD_TOP, 0, 0, holes=[cut])
    board = b.to_object("MainBoard", [M["Pcb"]], auto_smooth=30)
    p = MeshData()   # 0 Switch, 1 Indicator, 2 Chip, 3 Metal, 4 Lens, 5 Shell (white connector)
    for x in (-18.0, 17.8):
        rbox(p, (x, 41.0, BOARD_TOP + 3.2), (6.2, 12.6, 6.4), 0, r=0.5)
        rbox(p, (x, 45.6, BOARD_TOP + 6.45), (2.6, 1.7, 0.3), 1, r=0.2)
        cylinder(p, (x, 39.6, BOARD_TOP + 7.1), 1.15, 1.6, "z", 2, n=16)
    # the sensor: its package on top, the lens through the board and the base
    rbox(p, (SENSOR[0], SENSOR[1], BOARD_TOP + 1.3), (9.6, 11.0, 2.6), 2, r=0.3)
    for k in range(4):
        for sx in (-1, 1):
            rbox(p, (SENSOR[0] + sx * 5.05, SENSOR[1] - 3.6 + k * 2.4, BOARD_TOP + 0.25), (0.6, 0.9, 0.5), 3, r=0.0)
    cylinder(p, (SENSOR[0], SENSOR[1], FLOOR_Z + 0.3), 4.2, 1.0, "z", 4, n=40)
    rbox(p, (-13.6, 11.4, BOARD_TOP + 0.45), (7.0, 7.0, 0.9), 2, r=0.2)                 # the MCU (nRF52840)
    rbox(p, (13.2, -24.5, BOARD_TOP + 2.8), (7.8, 4.5, 5.6), 5, r=0.4)                 # battery connector (JST)
    rbox(p, (12.0, -6.0, BOARD_TOP + 0.8), (9.0, 3.6, 1.6), 2, r=0.2)                  # flex connector
    rbox(p, (15.5, 2.0, BOARD_TOP + 1.0), (4.0, 4.0, 2.0), 2, r=0.3)                   # inductor
    rbox(p, (9.5, 9.0, BOARD_TOP + 0.6), (2.2, 3.4, 1.2), 3, r=0.2)                    # crystal
    for (x, y) in ((-14.5, 28.0), (9.5, -14.0), (-11.0, -14.0)):                        # the board's screws
        cylinder(p, (x, y, BOARD_TOP + 0.55), 1.6, 1.1, "z", 3, n=20)
    rng = np.random.default_rng(7)
    for _ in range(26):                                                                  # small passives
        x, y = rng.uniform(-16, 18), rng.uniform(-16, 30)
        if abs(x - SENSOR[0]) < 7 and abs(y - SENSOR[1]) < 8:
            continue
        if abs(x - WHEEL["x"]) < 6 and 22 < y < 45:
            continue
        rbox(p, (x, y, BOARD_TOP + 0.2), (1.0, 0.5, 0.4) if rng.random() < 0.5 else (0.5, 1.0, 0.4), 2 if rng.random() < 0.6 else 3, r=0.0)
    parts = p.to_object("BoardParts", [M["Switch"], M["Indicator"], M["Chip"], M["Metal"], M["Lens"], M["Shell"]], auto_smooth=35)
    # USB-C receptacle at the nose: its opening lines up with the port in the shell
    u = MeshData()   # 0 Metal, 1 Port
    yc, zc = 52.85, 6.1
    solid_axes(u, stadium2d((0.0, 0.0), 3.2, 8.94, 32)[:, ::-1], -3.65, 3.65,
               ((-0.5, yc, zc), (1, 0, 0), (0, 0, 1), (0, 1, 0)), 0, 0)
    solid_axes(u, stadium2d((0.0, 0.0), 2.5, 8.2, 28)[:, ::-1], 3.66, 3.7,
               ((-0.5, yc, zc), (1, 0, 0), (0, 0, 1), (0, 1, 0)), 1, 1)
    usb = u.to_object("UsbC", [M["Metal"], M["Port"]], auto_smooth=40)
    return board, parts, usb


def build_battery(M):
    """The 602030 cell (300 mAh): 6 x 20 x 30 mm standing upright beside the hump, wrapped in yellow Kapton; its lead."""
    m = MeshData()
    rbox(m, (-2.6, 4.0, 21.5), (6.0, 20.0, 30.0), 0, r=0.9)
    cell = m.to_object("Battery", [M["Battery"]], auto_smooth=40)
    w = MeshData()
    path = np.array([(-2.0, -5.0, 36.3), (-1.6, -7.6, 34.6), (0.4, -9.0, 28.0), (4.0, -12.0, 18.0), (9.0, -18.0, 11.0),
                     (12.0, -22.0, 9.4), (13.0, -24.0, 8.9)])
    path = catmull(path, 40)
    for k, dx in enumerate((-0.95, 0.0, 0.95)):
        tube(w, path + np.array([dx, 0, 0]), 0.42, k, n=8)
    lead = w.to_object("BatteryLead", [M["WireRed"], M["WireBlack"], M["WireYellow"]])
    return cell, lead


def build_side_board(M):
    """The side-button board along the inside of the thumb flank, two Kailh switches with green plungers, and the
    amber flex cable that runs over the battery to the main board."""
    m = MeshData()   # 0 Pcb, 1 Chip (switch housings), 2 Plunger
    out = rrect2d((2.75, 26.85), 37.0, 8.6, 1.4, 4)          # (Y, Z) outline
    solid_axes(m, out, -26.0, -25.2, ((0, 0, 0), (0, 1, 0), (0, 0, 1), (1, 0, 0)), 0, 0)
    for (y, z) in ((13.6, 27.6), (-3.0, 28.2)):
        rbox(m, (-27.2, y, z), (2.4, 4.8, 3.6), 1, r=0.3)
        cylinder(m, (-28.8, y, z), 0.75, 0.9, "x", 2, n=14)
    board = m.to_object("SideBoard", [M["Pcb"], M["Chip"], M["Plunger"]], auto_smooth=35)
    f = MeshData()
    path = np.array([(-25.6, 4.0, 31.0), (-23.4, 4.0, 33.6), (-18.0, 4.0, 35.9), (-11.0, 4.0, 37.0), (-6.0, 4.0, 37.1),
                     (-0.6, 4.0, 37.0), (1.1, 4.0, 35.4), (1.7, 4.0, 28.0), (2.1, 4.0, 16.0), (2.4, 2.5, 8.0),
                     (4.6, -1.5, 4.5), (11.0, -5.6, 4.1)])
    path = catmull(path, 70)
    ribbon(f, path, 5.5, 0.16, 0, up=(0.3, 0.0, 1.0))
    flex = f.to_object("Flex", [M["Fpc"]])
    return board, flex


def build_frame(M):
    """The black internal frame: a cradle round the battery over the sensor, an arm along the thumb flank that holds the
    side-button board, a cross-member behind the wheel, posts and screw bosses."""
    m = MeshData()
    rbox(m, (-2.6, 4.0, BOARD_TOP + 1.6), (10.0, 24.0, 3.2), 0, r=0.8)                 # cradle floor over the sensor
    for x in (-6.2, 1.45):                                                              # cradle side walls, with windows
        out = rrect2d((4.0, 17.8), 22.0, 22.6, 1.2, 4)
        holes = [rrect2d((-0.5, 15.0), 7.0, 9.0, 1.4, 3), rrect2d((8.5, 15.0), 7.0, 9.0, 1.4, 3)]
        solid_axes(m, out, x - 0.45, x + 0.45, ((0, 0, 0), (0, 1, 0), (0, 0, 1), (1, 0, 0)), 0, 0, holes=holes)
    rbox(m, (-2.4, -7.2, 13.0), (8.6, 0.9, 13.0), 0, r=0.3)                            # cradle back wall
    out = rrect2d((3.0, 26.5), 36.0, 11.0, 1.6, 4)                                      # the arm along the thumb flank
    holes = [rrect2d((-6.0, 26.5), 9.0, 5.0, 1.2, 3), rrect2d((12.0, 26.5), 9.0, 5.0, 1.2, 3)]
    solid_axes(m, out, -24.7, -23.9, ((0, 0, 0), (0, 1, 0), (0, 0, 1), (1, 0, 0)), 0, 0, holes=holes)
    for y in (-2.0, 10.0):                                                              # bridges to the cradle
        rbox(m, (-15.3, y, 27.2), (17.2, 2.4, 1.8), 0, r=0.4)
    rbox(m, (-22.4, 3.0, (FLOOR_Z + 21.5) / 2), (2.6, 3.0, 21.5 - FLOOR_Z), 0, r=0.5)  # post under the arm
    rbox(m, (-0.6, 19.6, BOARD_TOP + 3.0), (14.0, 2.4, 6.0), 0, r=0.5)                 # cross-member behind the wheel
    for (x, y) in ((-6.2, -7.2), (1.45, -7.2), (-6.2, 15.4), (1.45, 15.4), (-0.6, 19.6)):
        cylinder(m, (x, y, BOARD_TOP + 2.0), 1.5, 4.0, "z", 0, n=16)
    return m.to_object("Frame", [M["Frame"]], auto_smooth=35)


def build_port_recess(surf, M, body):
    """The USB-C port in the lower nose: a shallow rounded recess cut into the shell, the port's slot in its floor."""
    xc, zc, w, h = -0.5, 6.1, 11.4, 4.9
    floor_y = 56.6
    cutter = MeshData()
    solid_axes(cutter, rrect2d((0, 0), w, h, 2.0, 6), floor_y + 0.02, 64.0, ((xc, 0, zc), (1, 0, 0), (0, 0, 1), (0, 1, 0)), 0, 0)
    cob = cutter.to_object("PortCutter", [M["Gap"]], smooth=False)
    mod = body.modifiers.new("Port", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cob
    mod.solver = "EXACT"
    mod.use_hole_tolerant = True
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier="Port")
    bpy.data.objects.remove(cob, do_unlink=True)
    # The shell is an open surface, so the boolean only splits its faces along the opening: remove the ones inside.
    outline = rrect2d((xc, zc), w, h, 2.0, 6)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    doomed = []
    for f in bm.faces:
        c = f.calc_center_median() / MM
        if c.y > 52.0 and c.z < 12.0 and inside2d((c.x, c.z), outline):
            doomed.append(f)
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    # the recess: walls from the nose face back to the floor, then the floor with the port's slot
    m = MeshData()   # 0 Shell, 1 Port
    O = rrect2d((0, 0), w, h, 2.0, 6)
    O = resample_closed2d(ccw(O), 64)
    face = []
    for x, z in O:
        p, _ = surf.on_front(xc + x, zc + z)
        y = p[1] if p is not None else floor_y + 1.5
        face.append(y - nose_recess(xc + x, zc + z))
    face = np.array(face) + 0.05
    to3 = lambda P, ys: np.column_stack([xc + P[:, 0], ys, zc + P[:, 1]])
    Oc = O[::-1].copy()   # walls face into the recess
    fy = face[::-1]
    a = m.add(to3(Oc, fy))
    b = m.add(to3(Oc, np.full(len(Oc), floor_y)))
    m.strip([list(range(a, a + len(Oc))), list(range(b, b + len(Oc)))], 0)
    slot = stadium2d((0, 0), 2.9, 8.6, 28)[:, ::-1]
    loops = [(list(range(b, b + len(Oc))), Oc[:, [0, 1]])]
    Sl = ccw(slot)
    k0 = m.add(to3(Sl, np.full(len(Sl), floor_y)))
    loops.append((list(range(k0, k0 + len(Sl))), Sl))
    # floor faces +Y: triangulate in (x, z) and orient toward +Y
    pts = [[Vector((float(x), float(z), 0.0)) for x, z in P] for _, P in loops]
    flat = [i for idx, _ in loops for i in idx]
    for t in tessellate_polygon(pts):
        A, B, C = (np.array(m.v[flat[k]]) for k in t)
        nrm = np.cross(B - A, C - A)
        f = (flat[t[0]], flat[t[1]], flat[t[2]]) if nrm[1] > 0 else (flat[t[0]], flat[t[2]], flat[t[1]])
        m.f.append(f)
        m.m.append(0)
    return m.to_object("PortRecess", [M["Shell"], M["Port"]], auto_smooth=50)


# ============================================================================================================= previews

def preview_scene(dark=False):
    """A soft product-photo studio: a pale backdrop, a big key from the front left, a fill and a top light."""
    scn = bpy.context.scene
    scn.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            break
        except Exception:
            continue
    scn.cycles.device = "GPU"
    scn.cycles.samples = 64
    scn.cycles.use_denoising = True
    scn.view_settings.view_transform = "AgX"
    scn.view_settings.look = "AgX - Medium High Contrast"
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.42, 0.43, 0.45, 1) if dark else (0.86, 0.86, 0.87, 1)
    bg.inputs[1].default_value = 0.5
    scn.world = world
    for name, loc, en, size in (("Key", (-22, 14, 26), 2600, 18), ("Fill", (24, -10, 14), 900, 30), ("Top", (0, 0, 32), 1300, 22),
                                ("Rim", (6, -30, 10), 700, 20)):
        L = bpy.data.lights.new(name, "AREA")
        L.energy = en
        L.size = size
        o = link(bpy.data.objects.new(name, L))
        o.location = loc
        d = Vector((0, 0, 1.5)) - Vector(loc)
        o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam = link(bpy.data.objects.new("PreviewCam", bpy.data.cameras.new("PreviewCam")))
    scn.camera = cam
    cam.data.clip_start = 0.1
    cam.data.clip_end = 1000
    return scn, cam


def aim(cam, loc, look, up=(0, 0, 1)):
    f = (Vector(look) - Vector(loc)).normalized()
    u = Vector(up)
    if abs(f.dot(u)) > 0.999:
        u = Vector((0, 1, 0))
    r = f.cross(u).normalized()
    u = r.cross(f).normalized()
    cam.matrix_world = Matrix((
        (r.x, u.x, -f.x, loc[0]),
        (r.y, u.y, -f.y, loc[1]),
        (r.z, u.z, -f.z, loc[2]),
        (0, 0, 0, 1),
    ))


VIEWS = {
    # name: (location, look at, up, ortho scale or None, lens, resolution); cm. The perspective views roughly match
    # TechPowerUp's photos; "site" looks from where the /projects camera sees the mouse (behind left, above).
    "top": ((-0.05, 0, 60), (-0.05, 0, 0), (0, 1, 0), 14.0, None, (900, 1100)),
    "left": ((-60 * math.cos(math.radians(7.3)), 0, 60 * math.sin(math.radians(7.3)) + 2.0), (0, 0, 2.0), (0, 0, 1), 14.0, None, (1200, 700)),
    "right": ((60, 0, 2.2), (0, 0, 2.2), (0, 0, 1), 14.0, None, (1200, 700)),
    "front": ((-0.05, 39.0, 10.5), (-0.1, 0.0, 1.8), (0, 0, 1), None, 90, (1140, 760)),
    "rear": ((-0.05, -39.0, 11.0), (-0.1, 0.0, 1.8), (0, 0, 1), None, 90, (1140, 760)),
    "bottom": ((-0.05, 0, -60), (-0.05, 0, 0), (0, 1, 0), 14.0, None, (900, 1100)),
    "threequarter": ((-11.2, 16.0, 12.2), (-0.2, 0.8, 1.5), (0, 0, 1), None, 40, (1140, 760)),
    "frontright": ((11.2, 16.0, 12.2), (-0.2, 0.8, 1.5), (0, 0, 1), None, 40, (1140, 760)),
    "rearleft": ((-11.2, -16.5, 12.2), (-0.2, -0.5, 1.5), (0, 0, 1), None, 40, (1140, 760)),
    "site": ((-15.0, -60.0, 32.0), (0.0, 0.0, 1.6), (0, 0, 1), None, 135, (1140, 760)),
}


def render_views(names, prefix, samples=64, dark=False):
    scn, cam = preview_scene(dark)
    scn.cycles.samples = samples
    out = []
    for name in names:
        loc, look, up, ortho, lens, res = VIEWS[name]
        scn.render.resolution_x, scn.render.resolution_y = res
        if ortho:
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = ortho
        else:
            cam.data.type = "PERSP"
            cam.data.lens = lens
        aim(cam, loc, look, up)
        path = os.path.join(REPO, ".cache", "v5", f"{prefix}-{name}.png")
        scn.render.filepath = path
        bpy.ops.render.render(write_still=True)
        out.append(path)
    return out


# ============================================================================================================ assembly

ROLES = {
    # role: (placeholder colour, roughness, metallic) -- the site swaps every material for its own by this name
    "Shell": ("#f2f1ee", 0.62, 0.0), "Seam": ("#b9b8b3", 0.6, 0.0), "Wheel": ("#e9effc", 0.3, 0.0),
    "Rubber": ("#ecebe7", 0.5, 0.0), "Gap": ("#2a2a2c", 0.6, 0.0), "Ribs": ("#eeede9", 0.62, 0.0),
    "Port": ("#19191b", 0.5, 0.0), "Feet": ("#e6e5e1", 0.35, 0.0), "Hub": ("#f5f5f3", 0.45, 0.0),
    "Pcb": ("#151617", 0.55, 0.0), "Chip": ("#0e0e10", 0.4, 0.0), "Metal": ("#c9cbcd", 0.32, 1.0),
    "Encoder": ("#e3a43a", 0.45, 0.0), "Battery": ("#dfb03a", 0.35, 0.0), "Frame": ("#1c1c1e", 0.65, 0.0),
    "Switch": ("#2b2d33", 0.25, 0.0), "Plunger": ("#2f9a59", 0.5, 0.0), "Indicator": ("#d23a2a", 0.4, 0.0),
    "Fpc": ("#c8862a", 0.35, 0.0), "Lens": ("#1d2530", 0.15, 0.0),
    "WireRed": ("#c22a24", 0.5, 0.0), "WireBlack": ("#151515", 0.5, 0.0), "WireYellow": ("#e2c22b", 0.5, 0.0),
}


def materials(glow=False):
    M = {}
    for name, (col, rough, metal) in ROLES.items():
        M[name] = material(name, srgb(col), metallic=metal, roughness=rough)
    if glow:
        # previews only: the tyre lit from inside (the site does its own colour-cycling glow)
        p = M["Wheel"].node_tree.nodes.get("Principled BSDF")
        p.inputs["Emission Color"].default_value = (*srgb("#8fb4ff"), 1.0)
        p.inputs["Emission Strength"].default_value = 2.2
    return M


def empty(name, loc=(0, 0, 0), parent=None):
    e = link(bpy.data.objects.new(name, None))
    e.empty_display_size = 0.5
    e.location = loc
    if parent is not None:
        e.parent = parent
    return e


def bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def parent_keep(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def finish(ob, weighted=True):
    """Smooth shading with weighted normals (big faces keep their normals; small fillet faces take the turn)."""
    for p in ob.data.polygons:
        p.use_smooth = True
    if weighted:
        mod = ob.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        mod.mode = "FACE_AREA"
        mod.weight = 50
        mod.keep_sharp = True
        bpy.context.view_layer.objects.active = ob
        try:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        except Exception:
            pass


def build(glow=False):
    reset()
    M = materials(glow)
    surf = Surface()
    top_objs, curves = build_top_shell(surf, M)
    body, _ = build_body(surf, M, curves)
    port = build_port_recess(surf, M, body)
    caps, gaps = build_side_buttons(surf, M)
    ribs = build_ribs(surf, M, curves)
    slot = build_nose_slot_back(surf, M, curves)
    backing = build_groove_backing(surf, M, curves)
    base, controls = build_bottom_shell(surf, M)
    feet = build_feet(M)
    tyre, hub = build_wheel(M)
    mech = build_wheel_mechanics(M)
    board, parts, usb = build_board(M)
    cell, lead = build_battery(M)
    sboard, flex = build_side_board(M)
    frame = build_frame(M)
    meshes = [*top_objs, body, port, caps, gaps, ribs, slot, backing, base, controls, feet, tyre, hub, mech, board, parts,
              usb, cell, lead, sboard, flex, frame]
    for ob in meshes:
        finish(ob, weighted=ob not in (ribs, gaps, slot, backing, lead, flex))
    # The wheel spins about its own axle: its origin goes there, and the hub rides on it.
    bpy.context.view_layer.update()
    axle = Vector((WHEEL["x"] * MM, WHEEL["y"] * MM, WHEEL["z"] * MM))
    tyre.data.transform(Matrix.Translation(-axle))
    tyre.location = axle
    bpy.context.view_layer.update()
    parent_keep(hub, tyre)

    groups = {
        # name: (members, what the label says)
        "TopShell": ([*top_objs, body, port, gaps, ribs, slot, backing], "Top shell"),
        "SideButtons": ([caps], "Side buttons"),
        "Wheel": ([tyre, mech], "Scroll wheel and encoder"),
        "Battery": ([cell, lead], "300 mAh battery"),
        "SideBoard": ([sboard, flex], "Side-button board"),
        "Frame": ([frame], "Internal frame"),
        "Board": ([board, parts, usb], "Main board: sensor, MCU, optical switches"),
        "BottomShell": ([base, controls], "Base"),
        "Feet": ([feet], "PTFE feet"),
    }
    root = empty("Mouse")
    made = {}
    for name, (members, label) in groups.items():
        lo, hi = bounds(members + ([hub] if name == "Wheel" else []))
        g = empty(f"Part_{name}", ((lo + hi) / 2), root)
        g["label"] = label
        bpy.context.view_layer.update()
        for ob in members:
            parent_keep(ob, g)
        a = empty(f"Anchor_{name}", ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 0.05))
        bpy.context.view_layer.update()
        parent_keep(a, g)
        made[name] = g
    return root, made, meshes


def export(root, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [root] + list(root.children_recursive):
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT", export_normals=True,
                              export_texcoords=True, export_extras=True)
    print("EXPORTED", path, os.path.getsize(path))


EXPLODE = {  # cm: how far each part flies out for the exploded preview (a stack, as it is assembled)
    "TopShell": (0, 0, 10.5), "SideButtons": (-6.0, 0, 7.2), "Wheel": (0, 3.2, 5.6), "Battery": (4.8, -3.0, 4.6),
    "SideBoard": (-4.6, 0, 4.0), "Frame": (0, 0, 3.0), "Board": (0, 0, 1.3), "BottomShell": (0, 0, 0), "Feet": (0, 0, -1.8),
}


if __name__ == "__main__":
    import time
    t0 = time.time()
    preview = "--preview" in sys.argv
    root, parts, meshes = build(glow=False)
    nv = sum(len(o.data.vertices) for o in meshes)
    print("BUILT", round(time.time() - t0, 1), "s, vertices", nv, "faces", sum(len(o.data.polygons) for o in meshes))
    out = os.path.join(REPO, ".cache", "v5", "models", "mouse.glb")
    export(root, out)
    if preview:
        # previews light the wheel as the photos show it
        p = bpy.data.materials["Wheel"].node_tree.nodes.get("Principled BSDF")
        p.inputs["Emission Color"].default_value = (*srgb("#2f6dff"), 1.0)
        p.inputs["Emission Strength"].default_value = 1.1
        names = [n for n in sys.argv[sys.argv.index("--") + 1:] if not n.startswith("--")] or list(VIEWS)
        render_views([n for n in names if n in VIEWS], "mouse", samples=64)
        if "exploded" in names or len(names) == len(VIEWS):
            for name, d in EXPLODE.items():
                parts[name].location += Vector(d)
            VIEWS["exploded"] = ((-30, 34, 24), (-0.8, 0.4, 6.0), (0, 0, 1), None, 78, (1140, 1300))
            render_views(["exploded"], "mouse", samples=64)

"""The evening sun on the Greece page: light through a window, and an olive branch in front of it, as shadows.

    python tools/light/window.py public/v5/greece/light

Writes three small pictures that share one frame (5:4):
    patch.webp   where the sun falls (a light colour, for the desk)
    shade.webp   where it doesn't (a dark colour, over the calendar)
    branch.webp  the branch's shadow inside the light (it sways, so it is on its own)
Everything is soft: the window stands far from the wall, the branch a little nearer.
"""

import math
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

W, H = 2000, 1600
SUN = (255, 236, 192)
SHADE = (58, 44, 74)
rng = np.random.default_rng(618)


def window():
    """Two casements of four panes, leaning with the low sun. 1 where the light gets through."""
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    # Back from the wall to the window: undo the lean, then the slope.
    v = (y - 150 - (x - 1000) * 0.20) / 1240
    u = (x - 330 - (y - 100) * 0.30) / 1120
    lit = np.zeros((H, W), np.float32)
    for c in range(2):
        for r in range(4):
            u0, u1 = c * 0.5 + 0.022, (c + 1) * 0.5 - 0.022
            v0, v1 = r * 0.25 + 0.012, (r + 1) * 0.25 - 0.012
            if c == 0:
                u1 -= 0.012
            else:
                u0 += 0.012
            lit[(u > u0) & (u < u1) & (v > v0) & (v < v1)] = 1
    # The further down the wall, the longer the way from the glass, the softer the edge.
    near, far = gaussian_filter(lit, 9), gaussian_filter(lit, 26)
    k = np.clip(v, 0, 1)
    return near * (1 - k) + far * k


def leaf(draw, x, y, angle, length, width, bend):
    left, right = [], []
    for i in range(15):
        t = i / 14
        a = angle + bend * (t - 0.5)
        px, py = x + math.cos(a) * length * t, y + math.sin(a) * length * t
        w = width * (math.sin(math.pi * min(1, t * 1.02) ** 0.82)) * 0.5
        left.append((px - math.sin(a) * w, py + math.cos(a) * w))
        right.append((px + math.sin(a) * w, py - math.cos(a) * w))
    draw.polygon(left + right[::-1], fill=255)


def twig(draw, x, y, angle, length, curl, size, bare=0.08, thick=9):
    """A stem with leaves in pairs; every so often a side shoot or an olive."""
    step, n = 12, int(length / 12)
    since, side = 0, 1
    for i in range(n):
        t = i / n
        angle += curl / n + rng.normal(0, 0.012)
        nx, ny = x + math.cos(angle) * step, y + math.sin(angle) * step
        draw.line([(x, y), (nx, ny)], fill=255, width=max(2, round(thick * (1 - t * 0.75))))
        x, y = nx, ny
        since += step
        if t > bare and since > size * 0.3:
            since = 0
            for s in (-1, 1):
                if rng.random() < 0.16:
                    continue
                # Some point at the window and look short; no two leave the stem alike.
                k = size * (1.15 - 0.75 * rng.random() ** 2.2) * (1 - 0.3 * t)
                leaf(draw, x + rng.normal(0, 7), y + rng.normal(0, 7), angle + s * (0.3 + rng.random() * 0.75), k, size * (0.12 + rng.random() * 0.055), s * rng.normal(0.1, 0.32))
            if rng.random() < 0.22:
                r = size * 0.11
                cx, cy = x + math.cos(angle + side * 1.3) * r * 2.2, y + math.sin(angle + side * 1.3) * r * 2.2
                draw.ellipse([cx - r, cy - r * 1.25, cx + r, cy + r * 1.25], fill=255)
                side = -side
    leaf(draw, x, y, angle, size * 0.8, size * 0.16, 0)


def branch():
    near = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(near)
    twig(d, 230, 40, 0.36, 1420, 0.78, 158, bare=0.08, thick=15)
    twig(d, 640, 220, 1.0, 640, 0.62, 146, thick=9)
    twig(d, 960, 380, -0.12, 700, 0.95, 140, thick=8)
    far = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(far)
    twig(d, 330, -20, 1.15, 1000, -0.55, 170, thick=13)
    twig(d, 1010, -10, 0.62, 860, 0.7, 160, thick=11)
    a = gaussian_filter(np.asarray(near, np.float32) / 255, 7.5)
    b = gaussian_filter(np.asarray(far, np.float32) / 255, 21)
    return 1 - (1 - 0.95 * a) * (1 - 0.8 * b)


def save(path, color, alpha, width):
    size = (width, round(width * H / W))
    a = Image.fromarray((np.clip(alpha, 0, 1) * 255).round().astype(np.uint8)).resize(size, Image.LANCZOS)
    im = Image.new("RGBA", size, color + (0,))
    im.putalpha(a)
    im.save(path, quality=60, alpha_quality=100, method=6, exact=True)


if __name__ == "__main__":
    out = sys.argv[1]
    lit = window()
    save(f"{out}/patch.webp", SUN, lit, 600)
    save(f"{out}/shade.webp", SHADE, 1 - lit, 600)
    save(f"{out}/branch.webp", SHADE, branch() * lit, 960)

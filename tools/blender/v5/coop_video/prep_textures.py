"""
Printed surfaces for the co-op video, painted the way the home page's co-op chapter paints them
(src/components/v4/chapters/badge/badge-paint.ts and src/components/v4/desk/paint.ts): the application ticket,
the INTERVIEW stamp's ink and its wooden top, the flocked tray lining, the yellow strap with one tick a day, the
co-op badge, and a tile of the cutting mat. Words come from coop_facts.py; the rest (frames, perforations,
barcodes, weave) is plainly decorative, as on the site.

Run with any Python that has numpy and Pillow (Anaconda), from the repo root, after prep_fonts.py:
    python tools/blender/v5/coop_video/prep_textures.py
"""

import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
import coop_facts as F  # noqa: E402

REPO = F.REPO
CACHE = os.path.join(REPO, ".cache", "v5", "coop_video")
FONTS = os.path.join(CACHE, "fonts")
OUT = os.path.join(CACHE, "tex")

INK = (22, 22, 22)
PAPER = (244, 240, 229)
YELLOW = (255, 210, 31)  # the site's accent, #ffd21f
STAMP_YELLOW = (255, 204, 0)
STRAP_YELLOW = (255, 201, 5)

# Strap geometry, shared with the scene: one tick a day.
STRAP_CM_PER_DAY = 1.5
STRAP_LEAD = 1.6
STRAP_TAIL = 1.2
STRAP_W = 2.0


def strap_length():
    return STRAP_LEAD + F.SPAN_DAYS * STRAP_CM_PER_DAY + STRAP_TAIL


def font(name, px):
    return ImageFont.truetype(os.path.join(FONTS, name + ".ttf"), int(round(px)))


def grain(img, amount, seed):
    """Paper grain: every pixel lifted or lowered by up to amount / 2, alike on all channels."""
    a = np.asarray(img).astype(np.int16)
    rng = np.random.default_rng(seed)
    n = (rng.random(a.shape[:2]) - 0.5) * amount
    a[..., :3] = np.clip(a[..., :3] + n[..., None], 0, 255)
    return Image.fromarray(a.astype(np.uint8), img.mode)


def barcode(d, x, y, w, h, seed, unit=3, fill=INK):
    r = random.Random(seed)
    cx = x
    while cx < x + w:
        bar = unit * (1 + int(r.random() * 3))
        gap = unit * (1 + int(r.random() * 2))
        if cx + bar > x + w:
            break
        d.rectangle([cx, y, cx + bar - 1, y + h - 1], fill=fill)
        cx += bar + gap


def spaced_width(d, text, f, tracking):
    return sum(d.textlength(ch, font=f) + tracking for ch in text) - tracking


def spaced(d, text, x, y, f, tracking, fill):
    """Letter-spaced text on a baseline at y."""
    cx = x
    for ch in text:
        d.text((cx, y), ch, font=f, fill=fill, anchor="ls")
        cx += d.textlength(ch, font=f) + tracking
    return cx


# ---------- application ticket: 2.5 x 5 cm, 200 px per cm (the site paints 120) ----------

TICKET_PX = 200


def ticket():
    k = TICKET_PX / 120
    W, H = int(2.5 * TICKET_PX), int(5 * TICKET_PX)
    img = Image.new("RGB", (W, H), PAPER)
    img = grain(img, 10, 7)
    d = ImageDraw.Draw(img, "RGBA")
    # Printed frame, header band, CO-OP and the season.
    d.rectangle([9 * k, 9 * k, W - 9 * k, H - 9 * k], outline=(22, 22, 22, 209), width=int(4 * k))
    d.rectangle([9 * k, 9 * k, W - 9 * k, (9 + 112) * k], fill=INK)
    f = font("GeistMono-SemiBold", 44 * k)
    t = "CO-OP"
    spaced(d, t, (W - spaced_width(d, t, f, 9 * k)) / 2, 82 * k, f, 9 * k, PAPER)
    f = font("GeistMono-SemiBold", 27 * k)
    t = f"FALL {F.SEARCH_YEAR}"
    spaced(d, t, (W - spaced_width(d, t, f, 5 * k)) / 2, 170 * k, f, 5 * k, (77, 74, 66))
    # Perforation across the stub.
    x = 22 * k
    while x < W - 16 * k:
        r = 4.2 * k
        d.ellipse([x - r, 206 * k - r, x + r, 206 * k + r], fill=(60, 55, 45, 82))
        x += 19 * k
    # Blank form lines: the site keeps no company or role per application.
    for i in range(4):
        y = (290 + i * 56) * k
        d.line([30 * k, y, W - 30 * k, y], fill=(40, 36, 30, 87), width=int(3 * k))
    barcode(d, 30 * k, 508 * k, W - 60 * k, 56 * k, 10, unit=int(round(4 * k)))
    img.save(os.path.join(OUT, "ticket.png"))


def stamp_ink():
    """The INTERVIEW stamp as the site inks it: a yellow block, ink skipping at the edges (RGBA decal)."""
    k = TICKET_PX / 120
    W, H = int(250 * k), int(470 * k)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([6 * k, 6 * k, 244 * k, 464 * k], radius=18 * k, fill=STAMP_YELLOW + (255,))
    d.rounded_rectangle([20 * k, 20 * k, 230 * k, 450 * k], radius=12 * k, outline=INK + (255,), width=int(5 * k))
    # INTERVIEW, rotated a quarter turn, as large as fits.
    word = "INTERVIEW"
    size = 150 * k
    while size > 20:
        f = font("Archivo-BlackCond", size)
        if f.getlength(word) <= 380 * k:
            break
        size -= 2
    tw = int(f.getlength(word)) + 8
    th = int(size * 1.2)
    txt = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    ImageDraw.Draw(txt).text((tw / 2, th * 0.5), word, font=f, fill=INK + (255,), anchor="mm")
    txt = txt.rotate(90, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(txt, (int((W - txt.width) / 2), int((H - txt.height) / 2)))
    # Rubber never inks evenly.
    a = np.asarray(img).copy()
    rng = random.Random(977 * 3 + 5)
    alpha = a[..., 3].astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    for _ in range(900):
        cx, cy = rng.random() * W, rng.random() * H
        rad = (0.6 + rng.random() * 2.4) * k
        keep = 1 - (0.2 + rng.random() * 0.7)
        x0, x1 = int(max(cx - rad - 1, 0)), int(min(cx + rad + 2, W))
        y0, y1 = int(max(cy - rad - 1, 0)), int(min(cy + rad + 2, H))
        m = (xx[y0:y1, x0:x1] - cx) ** 2 + (yy[y0:y1, x0:x1] - cy) ** 2 <= rad * rad
        alpha[y0:y1, x0:x1][m] *= keep
    a[..., 3] = (alpha * 0.93).astype(np.uint8)
    ink = Image.fromarray(a, "RGBA")
    ink.save(os.path.join(OUT, "stamp_ink.png"))
    # Three stamped tickets, each inked a little crooked, as the site paints them (badge-paint paintSlipStamped).
    base = Image.open(os.path.join(OUT, "ticket.png")).convert("RGBA")
    for seed in (1, 2, 3):
        r = random.Random(seed * 977 + 5)
        dx, dy, rot = (r.random() - 0.5) * 12 * k, (r.random() - 0.5) * 16 * k, (r.random() - 0.5) * 0.16
        turned = ink.rotate(-rot * 180 / 3.14159, expand=True, resample=Image.BICUBIC)
        out = base.copy()
        cx, cy = 150 * k + dx, 368 * k + dy
        out.alpha_composite(turned, (int(cx - turned.width / 2), int(cy - turned.height / 2)))
        out.convert("RGB").save(os.path.join(OUT, f"ticket_stamped_{seed}.png"))


def stamp_top():
    """The stamp's wooden top, 2.4 x 4.4 cm at 200 px per cm, labelled with what it prints."""
    k = 2.0
    W, H = int(240 * k), int(440 * k)
    img = Image.new("RGB", (W, H), (199, 158, 105))
    d = ImageDraw.Draw(img, "RGBA")
    r = random.Random(77)
    for _ in range(70):
        col = (120, 80, 40, 51) if r.random() > 0.5 else (255, 230, 190, 33)
        x = r.random() * W
        pts = [(x + (r.random() - 0.5) * 18 * k * (i / 8), i * H / 8) for i in range(9)]
        d.line(pts, fill=col, width=max(1, int((1 + r.random() * 3) * k)))
    d.rectangle([36 * k, 24 * k, 204 * k, 94 * k], fill=(251, 247, 238))
    f = font("GeistMono-Bold", 25 * k)
    d.text((W / 2, 68 * k), "INTERVIEW", font=f, fill=INK, anchor="ms")
    img = grain(img, 8, 78)
    img.save(os.path.join(OUT, "stamp_top.png"))


def flock():
    """Tray lining: short fibres in every direction, a seamless 4 cm tile."""
    N = 512
    img = Image.new("RGB", (N, N), (207, 208, 212))
    d = ImageDraw.Draw(img, "RGBA")
    r = random.Random(404)
    import math
    for _ in range(10400):
        x, y = r.random() * N, r.random() * N
        a = r.random() * math.pi
        ln = (2 + r.random() * 5) * 2
        col = (255, 255, 255, 26) if r.random() > 0.5 else (0, 0, 0, 36)
        w = max(1, int((0.8 + r.random() * 0.8) * 2))
        for ox, oy in ((0, 0), (-N, 0), (0, -N), (-N, -N)):
            d.line([x + ox, y + oy, x + ox + math.cos(a) * ln, y + oy + math.sin(a) * ln], fill=col, width=w)
    img = grain(img, 16, 405)
    img.save(os.path.join(OUT, "flock.png"))


def weave(W, H, seed):
    img = Image.new("RGB", (W, H), STRAP_YELLOW)
    d = ImageDraw.Draw(img, "RGBA")
    x = -H
    i = 0
    while x < W:
        col = (255, 248, 200, 56) if i % 2 == 0 else (150, 100, 0, 33)
        d.line([x, H, x + H * 0.55, 0], fill=col, width=3)
        x += 7
        i += 1
    img = grain(img, 14, seed)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 0, W, 7], fill=(160, 110, 0, 82))
    d.rectangle([0, H - 8, W, H], fill=(160, 110, 0, 82))
    return img


def lanyard():
    """Plain lanyard weave, a 20 cm repeat at 100 px per cm, for the badge's strap."""
    weave(2000, 200, 62).save(os.path.join(OUT, "lanyard.png"))


def strap():
    """The yellow woven strap: a true day scale from the first step to the last, the step days marked long."""
    px = 100
    L = strap_length()
    W, H = int(round(L * px)), int(round(STRAP_W * px))
    img = weave(W, H, 61)
    d = ImageDraw.Draw(img, "RGBA")
    # Stitched hem at the loose end.
    d.rectangle([0, 0, 52, H], fill=(150, 100, 0, 71))
    for yy in range(12, H - 12, 18):
        d.line([62, yy, 62, yy + 10], fill=(90, 60, 0, 140), width=4)
    # Day scale: a baseline, a tick a day, step days long and heavy.
    x0 = STRAP_LEAD * px
    per = STRAP_CM_PER_DAY * px
    base = H - 46
    d.rectangle([x0, base, x0 + F.SPAN_DAYS * per, base + 4], fill=(20, 18, 12, 220))
    step_days = {s["day"] for s in F.STEPS}
    for day in range(F.SPAN_DAYS + 1):
        x = x0 + day * per
        if day in step_days:
            d.rectangle([x - 4, base - 70, x + 4, base + 4], fill=(20, 18, 12, 235))
        else:
            d.rectangle([x - 2, base - 22, x + 2, base + 4], fill=(20, 18, 12, 220))
    img.save(os.path.join(OUT, "strap.png"))


def badge():
    """The co-op badge, 5.4 x 8.6 cm at 240 px per cm: the site's badge with the role, city and dates."""
    k = 2.4  # the site paints at 100 px per cm
    W, H = int(540 * k), int(860 * k)
    img = Image.new("RGB", (W, H), (251, 251, 248))
    img = grain(img, 5, 91)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 0, W, 200 * k], fill=YELLOW)
    d.rounded_rectangle([W / 2 - 80 * k, 36 * k, W / 2 + 80 * k, 66 * k], radius=15 * k, fill=(217, 213, 201))
    f = font("GeistMono-Bold", 52 * k)
    spaced(d, "CO-OP", (W - spaced_width(d, "CO-OP", f, 10 * k)) / 2, 160 * k, f, 10 * k, INK)
    # Monogram block, as on the site's badge.
    d.rounded_rectangle([46 * k, 238 * k, 206 * k, 418 * k], radius=14 * k, fill=INK)
    f = font("Archivo-BlackNarrow", 104 * k)
    d.text((126 * k, 360 * k), "LA", font=f, fill=YELLOW, anchor="ms")
    # Company in plain type, the role on two lines, then city and dates.
    f = font("Archivo-BlackNarrow", 92 * k)
    d.text((44 * k, 528 * k), F.COMPANY, font=f, fill=INK, anchor="ls")
    f = font("Archivo-Bold", 34 * k)
    words = F.ROLE.split(" ")
    lines, line = [], ""
    for w in words:
        test = f"{line} {w}".strip()
        if f.getlength(test) > W - 96 * k and line:
            lines.append(line)
            line = w
        else:
            line = test
    lines.append(line)
    y = 584 * k
    for ln in lines:
        d.text((48 * k, y), ln, font=f, fill=INK, anchor="ls")
        y += 41 * k
    f = font("GeistMono-SemiBold", 27 * k)
    d.text((50 * k, y + 22 * k), F.CITY, font=f, fill=(79, 77, 71), anchor="ls")
    f2 = font("GeistMono-SemiBold", 24.5 * k)
    d.text((50 * k, y + 58 * k), F.DATES, font=f2, fill=(79, 77, 71), anchor="ls")
    barcode(d, 50 * k, 776 * k, W - 100 * k, 50 * k, 23, unit=int(round(5 * k)))
    img.save(os.path.join(OUT, "badge.png"))


def mat_tile():
    """10 x 10 cm of the cutting mat at 80 px per cm: the site's mat (#e8e6df), a line each cm, stronger each 5."""
    px = 80
    N = 10 * px
    base = np.full((N, N, 3), (232, 230, 223), dtype=np.float32)
    rng = np.random.default_rng(5)
    base += (rng.random((N, N, 1)) - 0.5) * 3.0
    ink = np.array([19, 19, 19], dtype=np.float32)
    w = 4  # 0.05 cm

    def line(alpha, step):
        for c in range(0, N, step):
            for j in range(w):
                idx = (c + j - w // 2) % N
                base[:, idx] = base[:, idx] * (1 - alpha) + ink * alpha
                base[idx, :] = base[idx, :] * (1 - alpha) + ink * alpha

    line(0.05, px)
    line(0.06, 5 * px)
    Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB").save(os.path.join(OUT, "mat.png"))


def main():
    os.makedirs(OUT, exist_ok=True)
    ticket()
    stamp_ink()
    stamp_top()
    flock()
    lanyard()
    strap()
    badge()
    mat_tile()
    print("textures in", OUT)


if __name__ == "__main__":
    main()

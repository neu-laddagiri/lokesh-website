"""
The mark of the Verisk logo as distances to its edges, for the hologram on the ID badge (src/components/v4/desk/kit/foil.ts).

    python tools/v5/verisk-mark.py

Reads the official logo as the site already has it, split by colour (public/coop/verisk), and writes
public/v4/textures/verisk-mark.webp: red = how far a point is inside the dark stripes, green = inside the light stroke,
0.5 on the edge, one full step over SPREAD logo pixels either way. From distances the shader draws the edges sharp at any
size, and nothing about the logo's shape is redrawn by hand.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, zoom

LOGO = Path("public/coop/verisk")
OUT = Path("public/v4/textures/verisk-mark.webp")
BOX = 340  # logo pixels across, the mark in the middle
SIZE = 128  # texels across
SPREAD = 17.0
FINE = 4  # the file is measured at this many times its size


def inside(name: str) -> np.ndarray:
    im = Image.open(LOGO / f"{name}.png").convert("RGBA").getchannel("A").crop((0, 0, 312, 301))
    a = np.asarray(im, float) / 255
    ys, xs = np.nonzero(np.asarray(Image.open(LOGO / "logo.png").convert("RGBA").getchannel("A").crop((0, 0, 312, 301))) > 127)
    cx, cy = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
    full = np.zeros((BOX, BOX))
    x0, y0 = round(BOX / 2 - cx), round(BOX / 2 - cy)
    full[y0 : y0 + a.shape[0], x0 : x0 + a.shape[1]] = a
    big = zoom(full, FINE, order=1) > 0.5
    return (edt(big) - edt(~big)) / FINE


def main() -> None:
    chans = []
    for name in ("logo-bands", "logo-radical"):
        d = inside(name)
        # A texel holds the mean distance over its own square.
        d = np.asarray(Image.fromarray(d.astype(np.float32)).resize((SIZE, SIZE), Image.Resampling.BOX))
        chans.append(np.clip(0.5 + d / (2 * SPREAD), 0, 1))
    rgb = np.dstack([*chans, np.zeros((SIZE, SIZE))])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8)).save(OUT, lossless=True, quality=100, method=6)
    print(OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()

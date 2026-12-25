"""The unevenness of a rubber stamp's ink, as one alpha picture used as a mask (greece-weeks.css, .gws).

    python tools/light/ink.py public/v5/greece/ink.webp
"""

import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SIZE = 224
rng = np.random.default_rng(12)


def noise(sigma):
    n = gaussian_filter(rng.standard_normal((SIZE, SIZE)), sigma, mode="wrap")
    return (n - n.mean()) / n.std()


# Where the pad was dry (broad), where the paper's tooth took no ink (fine), and a few bare specks.
broad = noise(26) * 0.6 + noise(9) * 0.4
tooth = noise(1.1)
alpha = 0.86 + 0.13 * broad + 0.1 * tooth
alpha[(tooth > 1.75) & (broad < 0.5)] = 0.12
alpha[(noise(1.6) > 2.5)] = 0.0
alpha = np.clip(gaussian_filter(alpha, 0.5, mode="wrap"), 0.0, 1.0)

out = np.zeros((SIZE, SIZE, 4), np.uint8)
out[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(out, "RGBA").save(sys.argv[1], "WEBP", quality=20, alpha_quality=35, method=6)

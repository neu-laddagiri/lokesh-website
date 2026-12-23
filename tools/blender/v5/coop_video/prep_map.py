"""
The map under scene 5 of the co-op video: the North Atlantic from Boston to Athens as a stepped card model.

Data: Natural Earth (public domain, naturalearthdata.com), through the natural-earth-vector GeoJSON mirror:
ne_50m_land for the land and the ne_10m_bathymetry depth polygons for the sea floor steps. The two places come from
src/lib/coop-data.json (map.origin and map.office); nothing else here is a fact.

Writes, into .cache/v5/coop_video/map/:
  levels.npy   uint8 grid, north row first: 0 = deeper than 5000 m ... 6 = shallower than 200 m, 7 = land
  print.png    the printed top: a tint per step, a 10 degree graticule
  meta.json    projection, extent, model size in cm, grid size, the two places and the great circle in model cm

Run with any Python that has numpy and Pillow (Anaconda), from the repo root:
    python tools/blender/v5/coop_video/prep_map.py
"""

import json
import math
import os
import urllib.request

import numpy as np
from PIL import Image, ImageDraw

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
CACHE = os.path.join(REPO, ".cache", "v5", "coop_video")
NE = os.path.join(CACHE, "ne")
OUT = os.path.join(CACHE, "map")
BASE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"

# Depth steps, deepest first: each file holds the sea deeper than that many metres.
DEPTHS = [(5000, "ne_10m_bathymetry_F_5000"), (4000, "ne_10m_bathymetry_G_4000"), (3000, "ne_10m_bathymetry_H_3000"),
          (2000, "ne_10m_bathymetry_I_2000"), (1000, "ne_10m_bathymetry_J_1000"), (200, "ne_10m_bathymetry_K_200")]
LAND = "ne_50m_land"

# Lambert conformal conic on a unit sphere, standard parallels 35 and 55 N, centred on the Atlantic.
LON0, LAT0, PAR1, PAR2 = -24.0, 45.0, 35.0, 55.0
# Extent in projected units (earth radii) and the model's width on the desk.
X0, X1, Y0, Y1 = -0.70, 0.74, -0.16, 0.40
MODEL_W_CM = 62.0
PX_PER_CM = 40  # level grid
PRINT_PX_PER_CM = 50  # printed top

TINTS = ["#8f9ba7", "#99a5b0", "#a4afb9", "#afb9c2", "#bac3cb", "#c6ced5", "#d3d9de", "#f1efe9"]


def lcc():
    r = math.radians
    p1, p2, p0 = r(PAR1), r(PAR2), r(LAT0)
    n = math.log(math.cos(p1) / math.cos(p2)) / math.log(math.tan(math.pi / 4 + p2 / 2) / math.tan(math.pi / 4 + p1 / 2))
    F = math.cos(p1) * math.tan(math.pi / 4 + p1 / 2) ** n / n
    rho0 = F / math.tan(math.pi / 4 + p0 / 2) ** n

    def project(lon, lat):
        lat = np.clip(np.asarray(lat, dtype=np.float64), -89.9, 89.9)
        lon = np.asarray(lon, dtype=np.float64)
        rho = F / np.tan(np.pi / 4 + np.radians(lat) / 2) ** n
        th = n * np.radians(lon - LON0)
        return rho * np.sin(th), rho0 - rho * np.cos(th)

    return project


PROJECT = lcc()
CM_PER_UNIT = MODEL_W_CM / (X1 - X0)
MODEL_H_CM = (Y1 - Y0) * CM_PER_UNIT


def to_model(lon, lat):
    """lon/lat to model cm, centred on the map, north = +Y."""
    x, y = PROJECT(lon, lat)
    return (x - (X0 + X1) / 2) * CM_PER_UNIT, (y - (Y0 + Y1) / 2) * CM_PER_UNIT


def fetch(name):
    os.makedirs(NE, exist_ok=True)
    path = os.path.join(NE, name + ".geojson")
    if not os.path.exists(path):
        print("downloading", name)
        urllib.request.urlretrieve(BASE_URL + name + ".geojson", path)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def clip_ring(ring, west=-100.0, east=50.0, south=5.0, north=80.0):
    """Sutherland-Hodgman clip of a lon/lat ring to a box on the near side of the projection."""
    edges = [lambda p: p[0] >= west, lambda p: p[0] <= east, lambda p: p[1] >= south, lambda p: p[1] <= north]
    cuts = [
        lambda a, b: (west, a[1] + (b[1] - a[1]) * (west - a[0]) / (b[0] - a[0])),
        lambda a, b: (east, a[1] + (b[1] - a[1]) * (east - a[0]) / (b[0] - a[0])),
        lambda a, b: (a[0] + (b[0] - a[0]) * (south - a[1]) / (b[1] - a[1]), south),
        lambda a, b: (a[0] + (b[0] - a[0]) * (north - a[1]) / (b[1] - a[1]), north),
    ]
    out = [tuple(p[:2]) for p in ring]
    for inside, cut in zip(edges, cuts):
        src, out = out, []
        for i, cur in enumerate(src):
            prev = src[i - 1]
            if inside(cur):
                if not inside(prev):
                    out.append(cut(prev, cur))
                out.append(cur)
            elif inside(prev):
                out.append(cut(prev, cur))
        if not out:
            return []
    return out


def polygons(geo):
    for feat in geo["features"]:
        g = feat["geometry"]
        if g is None:
            continue
        if g["type"] == "Polygon":
            yield g["coordinates"]
        elif g["type"] == "MultiPolygon":
            yield from g["coordinates"]


def rasterize(geo, W, H):
    """A boolean mask of every polygon (holes cut), each drawn on its own so nesting never erases a neighbour."""
    mask = np.zeros((H, W), dtype=bool)
    for poly in polygons(geo):
        rings = []
        for ring in poly:
            c = clip_ring(ring)
            if len(c) < 3:
                rings.append(None)
                continue
            a = np.array(c)
            x, y = PROJECT(a[:, 0], a[:, 1])
            px = (x - X0) / (X1 - X0) * W
            py = (Y1 - y) / (Y1 - Y0) * H
            rings.append(np.stack([px, py], axis=1))
        if not rings or rings[0] is None:
            continue
        outer = rings[0]
        bx0, by0 = np.floor(outer.min(axis=0)).astype(int) - 2
        bx1, by1 = np.ceil(outer.max(axis=0)).astype(int) + 2
        if bx1 < 0 or by1 < 0 or bx0 >= W or by0 >= H:
            continue
        bx0, by0 = max(bx0, 0), max(by0, 0)
        bx1, by1 = min(bx1, W), min(by1, H)
        if bx1 - bx0 < 1 or by1 - by0 < 1:
            continue
        img = Image.new("1", (bx1 - bx0, by1 - by0), 0)
        d = ImageDraw.Draw(img)
        d.polygon([(float(p[0] - bx0), float(p[1] - by0)) for p in outer], fill=1)
        for hole in rings[1:]:
            if hole is not None:
                d.polygon([(float(p[0] - bx0), float(p[1] - by0)) for p in hole], fill=0)
        mask[by0:by1, bx0:bx1] |= np.array(img, dtype=bool)
    return mask


def great_circle(a, b, f):
    la1, lo1, la2, lo2 = map(math.radians, (a[1], a[0], b[1], b[0]))
    d = 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))
    A, B = math.sin((1 - f) * d) / math.sin(d), math.sin(f * d) / math.sin(d)
    x = A * math.cos(la1) * math.cos(lo1) + B * math.cos(la2) * math.cos(lo2)
    y = A * math.cos(la1) * math.sin(lo1) + B * math.cos(la2) * math.sin(lo2)
    z = A * math.sin(la1) + B * math.sin(la2)
    return math.degrees(math.atan2(y, x)), math.degrees(math.atan2(z, math.hypot(x, y)))


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def main():
    os.makedirs(OUT, exist_ok=True)
    W = int(round(MODEL_W_CM * PX_PER_CM))
    H = int(round(MODEL_H_CM * PX_PER_CM))
    print(f"model {MODEL_W_CM:.1f} x {MODEL_H_CM:.1f} cm, grid {W} x {H}")

    level = np.full((H, W), len(DEPTHS), dtype=np.int16)
    for depth, name in DEPTHS:
        deeper = rasterize(fetch(name), W, H)
        level -= deeper
        print(f"deeper than {depth} m: {deeper.mean() * 100:.1f}% of the map")
    land = rasterize(fetch(LAND), W, H)
    level[land] = len(DEPTHS) + 1
    level = np.clip(level, 0, len(DEPTHS) + 1).astype(np.uint8)
    np.save(os.path.join(OUT, "levels.npy"), level)
    print("land", f"{land.mean() * 100:.1f}%")

    # The printed top: tint per step, then the graticule.
    PW = int(round(MODEL_W_CM * PRINT_PX_PER_CM))
    PH = int(round(MODEL_H_CM * PRINT_PX_PER_CM))
    lv = np.array(Image.fromarray(level).resize((PW, PH), Image.NEAREST))
    lut = np.array([hex_rgb(t) for t in TINTS], dtype=np.uint8)
    rgb = lut[lv]
    img = Image.fromarray(rgb, "RGB")
    over = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
    d = ImageDraw.Draw(over)

    def px(lon, lat):
        x, y = PROJECT(lon, lat)
        return (x - X0) / (X1 - X0) * PW, (Y1 - y) / (Y1 - Y0) * PH

    for lon in range(-100, 51, 10):
        pts = [px(lon, lat) for lat in np.linspace(10, 80, 200)]
        d.line(pts, fill=(19, 19, 19, 34), width=3)
    for lat in range(10, 81, 10):
        pts = [px(lon, lat) for lon in np.linspace(-100, 50, 400)]
        d.line(pts, fill=(19, 19, 19, 34), width=3)
    img = Image.alpha_composite(img.convert("RGBA"), over).convert("RGB")
    img.save(os.path.join(OUT, "print.png"))

    with open(os.path.join(REPO, "src", "lib", "coop-data.json"), encoding="utf-8") as f:
        data = json.load(f)
    office = data["map"]["office"]
    origin = data["map"]["origin"]
    o_ll = origin.get("lngLat") or origin["approxLngLat"]
    b_ll = office.get("lngLat") or office["approxLngLat"]
    route = []
    for i in range(241):
        lon, lat = great_circle(o_ll, b_ll, i / 240)
        x, y = to_model(lon, lat)
        route.append([round(float(x), 4), round(float(y), 4)])
    ox, oy = to_model(*o_ll)
    bx, by = to_model(*b_ll)
    meta = {
        "source": "Natural Earth (public domain): ne_50m_land, ne_10m_bathymetry F_5000 to K_200",
        "projection": {"type": "lcc", "lon0": LON0, "lat0": LAT0, "par1": PAR1, "par2": PAR2},
        "extent": [X0, X1, Y0, Y1],
        "cmPerUnit": CM_PER_UNIT,
        "modelW": MODEL_W_CM,
        "modelH": MODEL_H_CM,
        "grid": [W, H],
        "depths": [d for d, _ in DEPTHS],
        "tints": TINTS,
        "origin": {"label": origin["label"], "lngLat": o_ll, "xy": [float(ox), float(oy)]},
        "office": {"label": office["label"], "lngLat": b_ll, "xy": [float(bx), float(by)]},
        "route": route,
    }
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1)
    print("origin", meta["origin"]["xy"], "office", meta["office"]["xy"])


if __name__ == "__main__":
    main()

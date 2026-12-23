"""
ENGW 1111's "More Than a Game" StoryMap as a city model: central Boston at 1:5,000, every building in white card on a
ground card with the streets and parks printed on it and the river let into it. The six sites' flags, the thread that
joins them and the birch base are added on the site (src/components/v5/scenes/engw/).

Data:
- OpenStreetMap through the Overpass API (ODbL), fetched here into .cache/v5/engw/: buildings and building parts,
  water and the coastline, parks and pitches, roads and railways (printed), bridges (modelled where they cross water).
  Heights: a building's `height` (or `min_height`), else its storeys at 3.3 m each, else a typical height for its kind.
  Following OSM's 3D convention, an outline drawn as parts is built from its parts.
- Sites: src/lib/v5/engw.ts (this script reads every lon and lat from it).

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_engw.py [-- --preview]

Model: 1 cm = 50 m (1:5,000), true heights. Blender Z-up, 1 unit = 1 cm; the exporter writes glTF Y-up (north is -Z on
the site). Objects: "Water" (an acrylic sheet under the card), "Ground" (the card: Ground on top, printed; GroundEdge
on its cut sides), "Bridges" (Bridge), "City" (Card; UV.x is each building's place in the build, 0 to 1). No normals
are exported: the site shades the model flat. Writes the sizes and the sites' anchors to
src/components/v5/scenes/engw/map.json.
"""

import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request

import bmesh
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402

CACHE = os.path.join(D.REPO, ".cache", "v5", "engw")
os.makedirs(CACHE, exist_ok=True)

# The map: the six sites with about half a kilometre all round.
SOUTH, WEST, NORTH, EAST = 42.3350, -71.1044, 42.3710, -71.0557
LAT0, LON0 = (SOUTH + NORTH) / 2, (WEST + EAST) / 2
_phi = math.radians(LAT0)
M_LAT = 111132.92 - 559.82 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)
SCALE = 5000
M_PER_CM = SCALE / 100.0
W_M, H_M = (EAST - WEST) * M_LON, (NORTH - SOUTH) * M_LAT
W_CM, H_CM = W_M / M_PER_CM, H_M / M_PER_CM

WATER_Z = 0.0  # the acrylic sheet's underside: the site's birch base board ends here
WATER_CM = 0.12  # the sheet, under the whole map; it shows where the card is cut away
CARD_CM = 0.3  # the ground card, on the sheet
GROUND = WATER_Z + WATER_CM + CARD_CM  # the card's top: buildings stand here
CELL_M = 2.0  # the water grid
SPACING = 0.05  # cm between vertices along the card's cut edge
LEVEL_M = 3.3
MIN_AREA_M2 = 20.0
SIMPLIFY_M = 0.45
TEX = 4096  # the print, drawn at this size and exported at half

PREVIEW = "--preview" in sys.argv


def model_xy(lon, lat):
    """Lon and lat to model cm, centred on the map, north = +Y."""
    return ((lon - LON0) * M_LON / M_PER_CM, (lat - LAT0) * M_LAT / M_PER_CM)


def read_sites():
    src = open(os.path.join(D.REPO, "src", "lib", "v5", "engw.ts"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r'id: "([\w-]+)", slide: (\d+),[^}]*?lon: (-?[\d.]+), lat: (-?[\d.]+)', src):
        out[m.group(1)] = (int(m.group(2)), float(m.group(3)), float(m.group(4)))
    if len(out) != 6:
        raise SystemExit(f"expected six sites in src/lib/v5/engw.ts, found {len(out)}")
    return out


# ---------- OpenStreetMap ----------

ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
             "https://overpass.private.coffee/api/interpreter"]
BOX = f"({SOUTH},{WEST},{NORTH},{EAST})"
QUERIES = {
    "osm-buildings.json": f'[out:json][timeout:240];(way["building"]{BOX};relation["building"]{BOX};'
                          f'way["building:part"]{BOX};relation["building:part"]{BOX};);out geom;',
    "osm-water.json": f'[out:json][timeout:170];(way["natural"="water"]{BOX};relation["natural"="water"]{BOX};'
                      f'way["natural"="coastline"]{BOX};);out geom;',
    "osm-parks.json": f'[out:json][timeout:170];(way["leisure"~"^(park|garden|pitch|common|stadium)$"]{BOX};'
                      f'relation["leisure"~"^(park|garden|stadium)$"]{BOX};'
                      f'way["landuse"~"^(grass|recreation_ground|cemetery|construction)$"]{BOX};);out geom;',
    "osm-roads.json": f'[out:json][timeout:240];(way["highway"~"motorway|trunk|primary|secondary|tertiary|residential|'
                      f'unclassified|living_street|pedestrian|service|motorway_link|trunk_link|primary_link|'
                      f'secondary_link"]{BOX};way["railway"~"rail|subway|light_rail"]{BOX};way["bridge"]{BOX};);out geom;',
}


def overpass(name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        body = urllib.parse.urlencode({"data": QUERIES[name]}).encode()
        wait = 5
        for attempt in range(12):
            ep = ENDPOINTS[attempt % len(ENDPOINTS)]
            try:
                req = urllib.request.Request(ep, data=body, headers={"User-Agent": "site-model-builder/1.0"})
                raw = urllib.request.urlopen(req, timeout=240).read()
                if raw.lstrip()[:1] == b"{":
                    open(path, "wb").write(raw)
                    break
                print("overpass", ep, "answered", raw[:80])
            except Exception as e:  # busy servers answer 429/502/504: back off and try the next
                print("overpass", ep, e)
            time.sleep(wait)
            wait = min(wait * 2, 40)
        else:
            raise SystemExit(f"Overpass failed for {name}")
    return json.load(open(path, encoding="utf-8"))["elements"]


def chain_rings(segs):
    """Join ways that share end nodes into closed rings (points as (lon, lat) tuples)."""
    rings, open_ = [], []
    for s in segs:
        if len(s) >= 4 and s[0] == s[-1]:
            rings.append(s)
        elif len(s) >= 2:
            open_.append(list(s))
    while open_:
        cur = open_.pop()
        grown = True
        while cur[0] != cur[-1] and grown:
            grown = False
            for i, s in enumerate(open_):
                if s[0] == cur[-1]:
                    cur = cur + s[1:]
                elif s[-1] == cur[-1]:
                    cur = cur + s[::-1][1:]
                elif s[-1] == cur[0]:
                    cur = s[:-1] + cur
                elif s[0] == cur[0]:
                    cur = s[::-1][:-1] + cur
                else:
                    continue
                open_.pop(i)
                grown = True
                break
        if len(cur) >= 4 and cur[0] == cur[-1]:
            rings.append(cur)
    return rings


def pts_of(g):
    return [(p["lon"], p["lat"]) for p in g if p]


def rings_of(e, roles=("outer",)):
    """An element's closed rings: a way's own, or a relation's members of the given roles joined up."""
    if e["type"] == "way":
        g = pts_of(e.get("geometry") or [])
        return [g] if len(g) >= 4 and g[0] == g[-1] else []
    segs = [pts_of(m.get("geometry") or []) for m in e.get("members", []) if m.get("type") == "way" and m.get("role", "outer") in roles]
    return chain_rings([s for s in segs if s])


t_start = time.time()
BUILDINGS = overpass("osm-buildings.json")
WATER = overpass("osm-water.json")
PARKS = overpass("osm-parks.json")
ROADS = overpass("osm-roads.json")
print(f"OSM: {len(BUILDINGS)} building elements, {len(WATER)} water, {len(PARKS)} parks, {len(ROADS)} roads")

# ---------- water: a grid of 2 m cells ----------

COLS = int(math.ceil(W_M / CELL_M))
ROWS = int(math.ceil(H_M / CELL_M))


def grid_xy(lon, lat):
    """Lon and lat to grid coordinates (integers are cell centres; row 0 is the north edge)."""
    return ((lon - WEST) * M_LON / CELL_M - 0.5, (NORTH - lat) * M_LAT / CELL_M - 0.5)


def fill_rings(mask, rings_xy):
    """Even-odd scanline fill of rings given in a mask's own pixel coordinates (integers are pixel centres)."""
    E = np.vstack([np.hstack([r, np.roll(r, -1, axis=0)]) for r in rings_xy])
    x0, y0, x1, y1 = E.T
    keep = y0 != y1
    x0, y0, x1, y1 = x0[keep], y0[keep], x1[keep], y1[keep]
    if len(x0) == 0:
        return
    lo, hi = np.minimum(y0, y1), np.maximum(y0, y1)
    R, C = mask.shape
    r0, r1 = max(0, int(math.ceil(lo.min()))), min(R - 1, int(math.floor(hi.max())))
    for r in range(r0, r1 + 1):
        s = (lo <= r) & (hi > r)
        if not s.any():
            continue
        xc = np.sort(x0[s] + (r - y0[s]) * (x1[s] - x0[s]) / (y1[s] - y0[s]))
        for a, b in zip(xc[0::2], xc[1::2]):
            c0, c1 = max(0, int(math.ceil(a))), min(C - 1, int(math.floor(b)))
            if c1 >= c0:
                mask[r, c0 : c1 + 1] = True


def as_grid(ring):
    return np.array([grid_xy(lon, lat) for lon, lat in ring])


def sea_from_coast(ways):
    """The sea side of the coastline (OSM keeps land on the left): along each row, a crossing heading north has the
    sea to its east, one heading south has land to its east. Rows the coastline never crosses are land."""
    segs = []
    for w in ways:
        g = as_grid(pts_of(w["geometry"]))
        for p, q in zip(g[:-1], g[1:]):
            if p[1] != q[1]:
                segs.append((p[0], p[1], q[0], q[1]))
    sea = np.zeros((ROWS, COLS), dtype=bool)
    if not segs:
        return sea
    a = np.array(segs)
    x0, y0, x1, y1 = a.T
    lo, hi = np.minimum(y0, y1), np.maximum(y0, y1)
    cols = np.arange(COLS)
    for r in range(ROWS):
        s = (lo <= r) & (hi > r)
        if not s.any():
            continue
        xc = x0[s] + (r - y0[s]) * (x1[s] - x0[s]) / (y1[s] - y0[s])
        north = (y1[s] - y0[s]) < 0  # rows count down from the north edge
        inside = (xc >= -1) & (xc <= COLS)
        xc, north = xc[inside], north[inside]
        if len(xc) == 0:
            continue
        o = np.argsort(xc)
        xc, north = xc[o], north[o]
        k = np.searchsorted(xc, cols)
        left = np.clip(k - 1, 0, len(xc) - 1)
        after = north[left]  # east of a north-heading crossing is sea
        before = ~north[0]  # west of a south-heading first crossing is sea
        sea[r] = np.where(k > 0, after, before)
    return sea


t0 = time.time()
WATER_MASK = np.zeros((ROWS, COLS), dtype=bool)
for e in WATER:
    t = e.get("tags", {})
    if t.get("natural") != "water":
        continue
    rings = rings_of(e, ("outer", "inner", ""))
    if rings:
        # Even-odd over the element's outer and inner rings together: an island stays land.
        one = np.zeros_like(WATER_MASK)
        fill_rings(one, [as_grid(r) for r in rings])
        WATER_MASK |= one
SEA = sea_from_coast([e for e in WATER if e.get("tags", {}).get("natural") == "coastline"])
WATER_MASK |= SEA
print(f"water: {WATER_MASK.mean():.3f} of the map ({time.time() - t0:.1f} s), sea {SEA.mean():.4f}")


def blur(a, sigma):
    r = max(1, int(math.ceil(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    out = a.astype(np.float64)
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[axis] = (r, r)
        p = np.pad(out, pad, mode="edge")
        acc = np.zeros_like(out)
        n = out.shape[axis]
        for j, w in enumerate(k):
            acc += w * (p[j : j + n, :] if axis == 0 else p[:, j : j + n])
        out = acc
    return out


# ---------- the card's outline: marching squares on the land (as build_honors.py) ----------


def contours(field, level):
    g = np.pad(field, 1, mode="constant", constant_values=-1e9)
    R, C = g.shape
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
    bits = (a >= level) * 8 + (b >= level) * 4 + (c >= level) * 2 + (d >= level) * 1
    centre = (a + b + c + d) / 4 >= level

    def T(i, j): return i * C + j
    def B(i, j): return (i + 1) * C + j
    def L(i, j): return R * C + i * C + j
    def Rr(i, j): return R * C + i * C + j + 1
    table = {1: [("L", "B")], 2: [("B", "R")], 3: [("L", "R")], 4: [("T", "R")], 6: [("T", "B")], 7: [("T", "L")],
             8: [("T", "L")], 9: [("T", "B")], 11: [("T", "R")], 12: [("L", "R")], 13: [("B", "R")], 14: [("L", "B")]}
    fn = {"T": T, "B": B, "L": L, "R": Rr}
    segs = []
    for case, pairs in table.items():
        ii, jj = np.nonzero(bits == case)
        for p, q in pairs:
            segs.append(np.stack([fn[p](ii, jj), fn[q](ii, jj)], axis=1))
    for case in (5, 10):
        ii, jj = np.nonzero(bits == case)
        hi = centre[ii, jj]
        for mask, pairs in ((hi, [("T", "L"), ("B", "R")] if case == 5 else [("T", "R"), ("L", "B")]),
                            (~hi, [("T", "R"), ("L", "B")] if case == 5 else [("T", "L"), ("B", "R")])):
            for p, q in pairs:
                segs.append(np.stack([fn[p](ii[mask], jj[mask]), fn[q](ii[mask], jj[mask])], axis=1))
    segs = np.concatenate([s for s in segs if len(s)]) if segs else np.zeros((0, 2), dtype=np.int64)

    def point(eid):
        if eid < R * C:
            i, j = divmod(int(eid), C)
            v0, v1 = g[i, j], g[i, j + 1]
            t = (level - v0) / (v1 - v0)
            return (j + t - 1, i - 1)
        i, j = divmod(int(eid) - R * C, C)
        v0, v1 = g[i, j], g[i + 1, j]
        t = (level - v0) / (v1 - v0)
        return (j - 1, i + t - 1)

    adj = {}
    for k, (e0, e1) in enumerate(segs.tolist()):
        adj.setdefault(e0, []).append(k)
        adj.setdefault(e1, []).append(k)
    used = np.zeros(len(segs), dtype=bool)
    loops = []
    for s0 in range(len(segs)):
        if used[s0]:
            continue
        used[s0] = True
        start, cur = segs[s0][0], segs[s0][1]
        ch = [start, cur]
        while cur != start:
            nxt = [k for k in adj.get(int(cur), []) if not used[k]]
            if not nxt:
                break
            k = nxt[0]
            used[k] = True
            e0, e1 = segs[k]
            cur = e1 if e0 == cur else e0
            ch.append(cur)
        if len(ch) > 3:
            loops.append([point(e) for e in ch[:-1]])
    return loops


def grid_to_model(col, row):
    """Grid coordinates (cell centres at integers) to model cm."""
    return ((col + 0.5) * CELL_M / M_PER_CM - W_CM / 2, H_CM / 2 - (row + 0.5) * CELL_M / M_PER_CM)


def resample(loop, spacing):
    pts = np.array([grid_to_model(c, r) for c, r in loop])
    # The map's own edges stay straight: clamp onto them before resampling.
    pts[:, 0] = np.clip(pts[:, 0], -W_CM / 2, W_CM / 2)
    pts[:, 1] = np.clip(pts[:, 1], -H_CM / 2, H_CM / 2)
    seg = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)
    total = seg.sum()
    n = max(8, int(total / spacing))
    cum = np.concatenate([[0], np.cumsum(seg)])
    closed = np.vstack([pts, pts[:1]])
    t = np.linspace(0, total, n, endpoint=False)
    out = np.stack([np.interp(t, cum, closed[:, 0]), np.interp(t, cum, closed[:, 1])], axis=1)
    on_edge = (np.abs(np.abs(out[:, 0]) - W_CM / 2) < 1e-4) | (np.abs(np.abs(out[:, 1]) - H_CM / 2) < 1e-4)
    smooth = (np.roll(out, 1, 0) + 2 * out + np.roll(out, -1, 0)) / 4
    out = np.where(on_edge[:, None], out, smooth)
    return out


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


# ---------- the print: streets, parks and pitches on the card ----------


def tex_xy(lon, lat):
    return ((lon - WEST) * M_LON / W_M * TEX - 0.5, (NORTH - lat) * M_LAT / H_M * TEX - 0.5)


PX_PER_M = TEX / W_M


def stroke(cov, pts, width_px):
    """Round-capped lines of the given width along a polyline, anti-aliased, max-composited into cov (0 to 1)."""
    hw = width_px / 2
    R, C = cov.shape
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        x0 = max(0, int(math.floor(min(ax, bx) - hw - 1)))
        x1 = min(C - 1, int(math.ceil(max(ax, bx) + hw + 1)))
        y0 = max(0, int(math.floor(min(ay, by) - hw - 1)))
        y1 = min(R - 1, int(math.ceil(max(ay, by) + hw + 1)))
        if x1 < x0 or y1 < y0:
            continue
        X = np.arange(x0, x1 + 1, dtype=np.float32)[None, :]
        Y = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        if L2 > 1e-9:
            t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0.0, 1.0)
        else:
            t = np.zeros((1, 1), dtype=np.float32)
        d = np.hypot(X - ax - t * dx, Y - ay - t * dy)
        a = np.clip(hw + 0.5 - d, 0.0, 1.0)
        sub = cov[y0 : y1 + 1, x0 : x1 + 1]
        np.maximum(sub, a, out=sub)


ROAD_M = {"motorway": 22, "trunk": 20, "primary": 17, "secondary": 15, "tertiary": 12, "residential": 9,
          "unclassified": 9, "living_street": 6, "pedestrian": 7, "service": 4.5, "motorway_link": 9, "trunk_link": 9,
          "primary_link": 9, "secondary_link": 8}
PARK_LEISURE = {"park", "garden", "common", "dog_park", "nature_reserve"}
PARK_LANDUSE = {"grass", "recreation_ground", "cemetery", "village_green"}


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


# Neutral greys under white card: the streets a shade darker than the blocks, the parks a pale sage.
CREAM, STREET, PARK, PITCH, RAIL = (hexrgb(c) for c in ("#e9e7e1", "#d3d0c9", "#cdd7bf", "#bccdaa", "#c7c4bd"))

t0 = time.time()
park = np.zeros((TEX, TEX), dtype=bool)
pitch = np.zeros((TEX, TEX), dtype=bool)
for e in PARKS:
    t = e.get("tags", {})
    kind = None
    if t.get("leisure") == "pitch":
        kind = pitch
    elif t.get("leisure") in PARK_LEISURE or t.get("landuse") in PARK_LANDUSE:
        kind = park
    if kind is None:
        continue
    rings = rings_of(e, ("outer", ""))
    if rings:
        one = np.zeros_like(kind)
        fill_rings(one, [np.array([tex_xy(*p) for p in r]) for r in rings])
        kind |= one
streets = np.zeros((TEX, TEX), dtype=np.float32)
rail = np.zeros((TEX, TEX), dtype=np.float32)
for e in ROADS:
    t = e.get("tags", {})
    if t.get("tunnel", "no") not in ("no",) or t.get("layer", "0").startswith("-") or t.get("location") == "underground":
        continue
    g = [tex_xy(*p) for p in pts_of(e.get("geometry") or [])]
    if len(g) < 2:
        continue
    hw = t.get("highway")
    if hw in ROAD_M:
        stroke(streets, g, ROAD_M[hw] * PX_PER_M)
    elif t.get("railway") == "rail" and t.get("service") not in ("spur",):
        stroke(rail, g, 2.2 * PX_PER_M)
rgb = np.empty((TEX, TEX, 3), dtype=np.float32)
rgb[:] = CREAM
for m, col in ((park.astype(np.float32), PARK), (pitch.astype(np.float32), PITCH), (rail, RAIL), (streets, STREET)):
    a = m[..., None]
    rgb = rgb * (1 - a) + col * a
half = rgb.reshape(TEX // 2, 2, TEX // 2, 2, 3).mean(axis=(1, 3))
print(f"print: parks {park.mean():.3f}, pitches {pitch.mean():.4f}, streets {streets.mean():.3f} ({time.time() - t0:.1f} s)")

# ---------- build ----------

D.reset()
K.make_materials({
    "Card": dict(color="#fbfaf7", roughness=0.72),
    "Ground": dict(color="#e9e7e1", roughness=0.86),
    "GroundEdge": dict(color="#d9d6cf", roughness=0.9),
    "Water": dict(color="#94abb9", roughness=0.25),
    "Bridge": dict(color="#eceae4", roughness=0.85),
})
MATS = K.MATS

# The print as an image on the ground material (Blender's pixel rows run bottom-up).
S = TEX // 2
img = bpy.data.images.new("EngwPrint", S, S, alpha=False)
rgba = np.ones((S, S, 4), dtype=np.float32)
rgba[..., :3] = np.clip(half[::-1], 0, 1)
img.pixels.foreach_set(rgba.ravel())
img.filepath_raw = os.path.join(CACHE, "print.png")
img.file_format = "PNG"
img.save()
nt = MATS["Ground"].node_tree
tex_node = nt.nodes.new("ShaderNodeTexImage")
tex_node.image = img
nt.links.new(tex_node.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])


def clamp01(v):
    return min(1.0, max(0.0, v))


def slab(name, loops, z0, z1, top_role, side_role, uv=True):
    """A flat piece cut to loops (outer and holes, even-odd), z0 to z1; planar UVs over the map on its top."""
    cu = bpy.data.curves.new(name + "Curve", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = (z1 - z0) / 2
    for p in loops:
        sp = cu.splines.new("POLY")
        sp.points.add(len(p) - 1)
        for i, (x, y) in enumerate(p):
            sp.points[i].co = (float(x), float(y), 0.0, 1.0)
        sp.use_cyclic_u = True
    tmp = D.link(bpy.data.objects.new(name + "Tmp", cu))
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    ob = D.link(bpy.data.objects.new(name, me))
    ob.location.z = (z0 + z1) / 2
    me.materials.append(MATS[top_role])
    me.materials.append(MATS[side_role])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context="FACES")
    uvl = bm.loops.layers.uv.verify() if uv else None
    for f in bm.faces:
        top = f.normal.z > 0.5
        f.material_index = 0 if top else 1
        f.smooth = False
        if uvl is not None:
            for lp in f.loops:
                co = lp.vert.co
                lp[uvl].uv = (clamp01((co.x + W_CM / 2) / W_CM), clamp01((co.y + H_CM / 2) / H_CM)) if top else (0.0, 0.0)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return ob


t0 = time.time()
land = blur((~WATER_MASK).astype(np.float64), 0.7)
loops = [resample(lp, SPACING) for lp in contours(land, 0.5)]
loops = [p for p in loops if area(p) >= 0.02]
ground = slab("Ground", loops, WATER_Z + WATER_CM, GROUND, "Ground", "GroundEdge")
rect = np.array([(-W_CM / 2, -H_CM / 2), (W_CM / 2, -H_CM / 2), (W_CM / 2, H_CM / 2), (-W_CM / 2, H_CM / 2)])
water = slab("Water", [rect], WATER_Z, WATER_Z + WATER_CM, "Water", "Water", uv=False)
print(f"ground: {len(loops)} loops, {len(ground.data.polygons)} tris ({time.time() - t0:.1f} s)")

# ---------- bridges: decks where roads and railways cross the water ----------


def water_at(x, y):
    """Whether model point (x, y) is over water."""
    c = int(round((x + W_CM / 2) * M_PER_CM / CELL_M - 0.5))
    r = int(round((H_CM / 2 - y) * M_PER_CM / CELL_M - 0.5))
    if 0 <= r < ROWS and 0 <= c < COLS:
        return bool(WATER_MASK[r, c])
    return False


bm = bmesh.new()
n_bridges = 0
for e in ROADS:
    t = e.get("tags", {})
    if t.get("bridge", "no") == "no":
        continue
    hw = t.get("highway")
    width_m = ROAD_M.get(hw) or (8.0 if t.get("railway") in ("rail", "light_rail", "subway") else 0)
    if not width_m:
        continue
    pts = [model_xy(*p) for p in pts_of(e.get("geometry") or [])]
    if len(pts) < 2:
        continue
    wet = [any(water_at(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) for k in (0.1, 0.3, 0.5, 0.7, 0.9))
           for a, b in zip(pts[:-1], pts[1:])]
    if not any(wet):
        continue
    n_bridges += 1
    hw_cm = width_m / M_PER_CM / 2
    for (a, b), w in zip(zip(pts[:-1], pts[1:]), wet):
        # Only the segments over the water, a little past each end so they land on the card.
        d = Vector((b[0] - a[0], b[1] - a[1], 0))
        if not w or d.length < 1e-6:
            continue
        d.normalize()
        s = Vector((-d.y, d.x, 0)) * hw_cm
        A = Vector((a[0], a[1], 0)) - d * 0.05
        Bv = Vector((b[0], b[1], 0)) + d * 0.05
        z0, z1 = GROUND - 0.09, GROUND + 0.012
        q = [A - s, Bv - s, Bv + s, A + s]
        lo = [bm.verts.new((p.x, p.y, z0)) for p in q]
        hi = [bm.verts.new((p.x, p.y, z1)) for p in q]
        bm.faces.new(hi)
        for i in range(4):
            bm.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
me = bpy.data.meshes.new("Bridges")
bm.to_mesh(me)
bm.free()
bridges = D.link(bpy.data.objects.new("Bridges", me))
me.materials.append(MATS["Bridge"])
print(f"bridges: {n_bridges} ways, {len(me.polygons)} faces")

# ---------- buildings ----------


def metres(v):
    """An OSM length: plain metres, '12 m', or feet ('40 ft', 40')."""
    if v is None:
        return None
    s = str(v).strip().lower().replace(",", ".")
    try:
        if s.endswith("ft") or s.endswith("'"):
            return float(re.sub(r"[^\d.]", "", s)) * 0.3048
        return float(re.sub(r"[^\d.]", "", s.split()[0]) or "x")
    except ValueError:
        return None


def number(v):
    try:
        return float(str(v).split(";")[0])
    except (TypeError, ValueError):
        return None


TYPICAL_M = {"house": 10, "detached": 9, "semidetached_house": 10, "terrace": 13, "residential": 13, "apartments": 15,
             "dormitory": 16, "garage": 3.5, "garages": 3.5, "shed": 3, "carport": 3, "kiosk": 3, "hut": 3,
             "church": 18, "cathedral": 25, "commercial": 12, "retail": 8, "office": 18, "university": 15,
             "college": 15, "school": 12, "hospital": 20, "hotel": 25, "train_station": 12, "parking": 12,
             "industrial": 9, "warehouse": 9, "stadium": 25, "grandstand": 15, "construction": 6}


def heights(t, inherit=None):
    """(bottom, top) in metres: OSM's height and min_height, else storeys, else the outline's, else a typical height."""
    top = metres(t.get("height"))
    if top is None and number(t.get("building:levels")) is not None:
        top = number(t["building:levels"]) * LEVEL_M + (number(t.get("roof:levels")) or 0) * LEVEL_M * 0.5
    if top is None and inherit is not None:
        top = inherit
    if top is None:
        kind = t.get("building") if t.get("building") not in (None, "yes") else t.get("building:part")
        top = TYPICAL_M.get(kind or "yes", 11.0)
    bottom = metres(t.get("min_height"))
    if bottom is None and number(t.get("building:min_level")) is not None:
        bottom = number(t["building:min_level"]) * LEVEL_M
    bottom = bottom or 0.0
    top = max(top, bottom + 2.0, 2.5)
    return bottom, top


def simplify(p, tol):
    """Douglas-Peucker on an open polyline (numpy N x 2)."""
    if len(p) < 3:
        return p
    keep = np.zeros(len(p), dtype=bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(p) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        a, b = p[i], p[j]
        ab = b - a
        L = math.hypot(*ab)
        seg = p[i + 1 : j]
        if L < 1e-12:
            d = np.hypot(*(seg - a).T)
        else:
            d = np.abs(ab[0] * (seg[:, 1] - a[1]) - ab[1] * (seg[:, 0] - a[0])) / L
        k = int(np.argmax(d))
        if d[k] > tol:
            m = i + 1 + k
            keep[m] = True
            stack += [(i, m), (m, j)]
    return p[keep]


def clip_rect(p):
    """Sutherland-Hodgman: a polygon cut to the map's rectangle (the card's edge)."""
    hw, hh = W_CM / 2, H_CM / 2
    out = [tuple(v) for v in p]
    for axis, lim, keep_below in ((0, hw, True), (0, -hw, False), (1, hh, True), (1, -hh, False)):
        if not out:
            break
        src, out = out, []
        for i, cur in enumerate(src):
            prev = src[i - 1]
            ci = cur[axis] <= lim if keep_below else cur[axis] >= lim
            pi = prev[axis] <= lim if keep_below else prev[axis] >= lim
            if ci != pi:
                t = (lim - prev[axis]) / (cur[axis] - prev[axis])
                out.append((prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])))
            if ci:
                out.append(cur)
    return np.array(out) if len(out) >= 3 else None


def footprint(ring):
    """A closed lon/lat ring to a simplified counter-clockwise polygon in model cm, cut to the map, or None if too
    small."""
    p = np.array([model_xy(lon, lat) for lon, lat in ring[:-1]])
    if len(p) < 3:
        return None
    if np.abs(p[:, 0]).max() > W_CM / 2 or np.abs(p[:, 1]).max() > H_CM / 2:
        p = clip_rect(p)
        if p is None:
            return None
    # Simplify as a closed ring: split at the point farthest from the first.
    far = int(np.argmax(np.hypot(*(p - p[0]).T)))
    tol = SIMPLIFY_M / M_PER_CM
    a = simplify(np.vstack([p[: far + 1]]), tol)
    b = simplify(np.vstack([p[far:], p[:1]]), tol)
    q = np.vstack([a, b[1:-1]])
    # Drop repeats.
    keep = [0]
    for i in range(1, len(q)):
        if np.hypot(*(q[i] - q[keep[-1]])) > 1e-5:
            keep.append(i)
    q = q[keep]
    if len(q) >= 2 and np.hypot(*(q[-1] - q[0])) < 1e-5:
        q = q[:-1]
    if len(q) < 3:
        return None
    x, y = q[:, 0], q[:, 1]
    sa = 0.5 * (np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
    if abs(sa) * M_PER_CM * M_PER_CM < MIN_AREA_M2:
        return None
    return q if sa > 0 else q[::-1]


def inside(px, py, poly):
    x, y = poly[:, 0], poly[:, 1]
    xn, yn = np.roll(x, -1), np.roll(y, -1)
    cross = (y > py) != (yn > py)
    with np.errstate(divide="ignore", invalid="ignore"):
        xc = x + (py - y) * (xn - x) / (yn - y)
    return bool(np.sum(cross & (px < xc)) % 2)


t0 = time.time()
outlines, parts = [], []
for e in BUILDINGS:
    t = e.get("tags", {})
    b, p = t.get("building"), t.get("building:part")
    if (b in (None, "no", "roof", "carport") and p in (None, "no", "roof")) or t.get("location") == "underground":
        continue
    for ring in rings_of(e, ("outer", "")):
        q = footprint(ring)
        if q is None:
            continue
        item = {"id": e["id"], "tags": t, "poly": q, "c": q.mean(axis=0), "lo": q.min(axis=0), "hi": q.max(axis=0)}
        (parts if p not in (None, "no") and b in (None, "no") else outlines).append(item)
# An outline drawn as parts is built from its parts (OSM's simple 3D buildings).
has_parts = set()
for pt in parts:
    cx, cy = pt["c"]
    pt["outline"] = None
    for o in outlines:
        if o["lo"][0] <= cx <= o["hi"][0] and o["lo"][1] <= cy <= o["hi"][1] and inside(cx, cy, o["poly"]):
            pt["outline"] = o
            has_parts.add(id(o))
            break
solids = []
for o in outlines:
    if id(o) in has_parts:
        continue
    solids.append((o, heights(o["tags"])))
for pt in parts:
    inherit = heights(pt["outline"]["tags"])[1] if pt["outline"] is not None and (
        "height" in pt["outline"]["tags"] or "building:levels" in pt["outline"]["tags"]) else None
    solids.append((pt, heights(pt["tags"], inherit)))
print(f"buildings: {len(outlines)} outlines ({len(has_parts)} drawn as parts), {len(parts)} parts -> {len(solids)} solids "
      f"({time.time() - t0:.1f} s)")


def build_order(cx, cy, key):
    """Each building's place in the build, 0 to 1: a sweep from the north-west corner, with a little scatter."""
    s = ((cx / W_CM + 0.5) + (0.5 - cy / H_CM)) / 2
    h = ((key * 2654435761) % 4294967296) / 4294967296.0
    return clamp01(0.86 * s + 0.14 * h)


verts, faces, face_u = [], [], []
tallest = (0.0, "")
for item, (lo_m, hi_m) in solids:
    q = item["poly"]
    z0 = GROUND + lo_m / M_PER_CM
    z1 = GROUND + hi_m / M_PER_CM
    if hi_m > tallest[0]:
        tallest = (hi_m, item["tags"].get("name", str(item["id"])))
    n = len(q)
    base = len(verts)
    verts.extend((float(x), float(y), z0) for x, y in q)
    verts.extend((float(x), float(y), z1) for x, y in q)
    u = build_order(item["c"][0], item["c"][1], item["id"])
    for i in range(n):
        j = (i + 1) % n
        faces.append((base + i, base + j, base + n + j, base + n + i))
        face_u.append(u)
    faces.append(tuple(base + n + i for i in range(n)))
    face_u.append(u)
    if lo_m > 0.5:
        faces.append(tuple(base + i for i in reversed(range(n))))
        face_u.append(u)
me = bpy.data.meshes.new("City")
me.from_pydata(verts, [], faces)
me.validate()
me.materials.append(MATS["Card"])
uv_layer = me.uv_layers.new(name="UVMap")
loop_u = np.repeat(np.array(face_u, dtype=np.float32), [len(f) for f in faces])
uvs = np.zeros((len(loop_u), 2), dtype=np.float32)
uvs[:, 0] = loop_u
uvs[:, 1] = 0.5
uv_layer.data.foreach_set("uv", uvs.ravel())
city = D.link(bpy.data.objects.new("City", me))
tris_city = sum(len(p.vertices) - 2 for p in me.polygons)
print(f"city: {len(solids)} solids, {len(verts)} verts, {tris_city} tris; tallest {tallest[1]} at {tallest[0]:.0f} m "
      f"({tallest[0] / M_PER_CM:.2f} cm)")

# ---------- anchors: where each site's flag stands ----------

bpy.context.view_layer.update()
DG = bpy.context.evaluated_depsgraph_get()
SCN = bpy.context.scene


def top_at(x, y):
    hit, loc, *_ = SCN.ray_cast(DG, Vector((x, y, 60.0)), Vector((0, 0, -1)))
    return loc.z if hit else GROUND


def snap_to_street(x, y, name, limit_cm=1.0):
    """The nearest point on the named street's centre line, if it is within limit_cm."""
    best = None
    for e in ROADS:
        if e.get("tags", {}).get("name") != name:
            continue
        g = [model_xy(*p) for p in pts_of(e.get("geometry") or [])]
        for (ax, ay), (bx, by) in zip(g[:-1], g[1:]):
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            t = clamp01(((x - ax) * dx + (y - ay) * dy) / L2) if L2 > 0 else 0.0
            px, py = ax + t * dx, ay + t * dy
            d = math.hypot(px - x, py - y)
            if best is None or d < best[0]:
                best = (d, px, py)
    if best is None or best[0] > limit_cm:
        raise SystemExit(f"no {name} within {limit_cm} cm of ({x:.2f}, {y:.2f})")
    return best[1], best[2], best[0]


# The finish line's slide gives its address as Boylston Street, but its point falls on a roof on the street's north
# side: its flag stands on the street's centre line, the nearest point to the slide's.
SNAP = {"finish": "Boylston Street"}

sites = read_sites()
anchors = {}
for sid, (slide, lon, lat) in sorted(sites.items(), key=lambda kv: kv[1][0]):
    x, y = model_xy(lon, lat)
    if sid in SNAP:
        x, y, moved = snap_to_street(x, y, SNAP[sid])
        print(f"site {sid}: moved {moved * M_PER_CM:.0f} m onto {SNAP[sid]}")
    z = top_at(x, y)
    anchors[sid] = (x, y, z)
    print(f"site {slide} {sid:14s} ({x:7.2f}, {y:7.2f}) stands at {z:.2f} ({(z - GROUND) * M_PER_CM:.0f} m above the street)")

# ---------- export ----------


def y_up(p):
    """Blender (x, y north, z up) to three.js (x, y up, z south)."""
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


info = {
    "scale": SCALE, "widthCm": round(W_CM, 3), "heightCm": round(H_CM, 3), "groundCm": GROUND, "waterCm": WATER_CM,
    "buildings": len(solids), "triangles": tris_city, "tallestCm": round(tallest[0] / M_PER_CM, 2),
    "anchors": {k: y_up(v) for k, v in anchors.items()}, "bbox": [WEST, SOUTH, EAST, NORTH],
}
out_json = os.path.join(D.REPO, "src", "components", "v5", "scenes", "engw", "map.json")
os.makedirs(os.path.dirname(out_json), exist_ok=True)
json.dump(info, open(out_json, "w"), indent=1)
print("WROTE", out_json)

objs = [water, ground, bridges, city]
raw = os.path.join(D.REPO, ".cache", "v5", "models", "engw-boston.glb")
os.makedirs(os.path.dirname(raw), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=raw, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                          export_materials="EXPORT", export_texcoords=True, export_normals=False, export_tangents=False,
                          export_image_format="WEBP", export_image_quality=88)
print("EXPORTED", raw, os.path.getsize(raw), "bytes")
K.compress(raw, os.path.join(D.REPO, "public", "v5", "models", "engw-boston.glb"))
print(f"done in {time.time() - t_start:.0f} s")

if PREVIEW:
    for ob in objs:
        for p in ob.data.polygons:
            p.use_smooth = False
    studio = K.Studio(samples=48, exposure=0.3)
    tiles = []
    shots = [
        (8, 50, None),
        (-20, 32, ((-34, 6, 0), (-8, 36, 5))),
        (15, 30, ((20, 22, 0), (40, 40, 5))),
        (-10, 28, ((-8, -16, 0), (12, 6, 6))),
    ]
    for i, (az, el, box) in enumerate(shots):
        path = os.path.join(D.REPO, ".cache", "v5", f"engw-tile-{i}.png")
        studio.shoot(objs, path, size=(900, 640), az=az, el=el, box=box, margin=0.92 if box is None else 0.98)
        tiles.append(path)
    K.compose(tiles, os.path.join(D.REPO, ".cache", "v5", "engw-sheet.png"), cols=2)

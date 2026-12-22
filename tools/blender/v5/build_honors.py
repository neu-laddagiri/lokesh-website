"""
HONR 1102's Honors StoryMap as a map table: eastern Massachusetts as a laser-cut contour model on a birch-ply base,
cut along the state line, with the second movement's strings draped over it.

Data:
- Elevation: tools/v5/geo/terrain.mjs (Terrarium tiles), run first as
      node tools/v5/geo/terrain.mjs honors -71.64 41.765 -70.465 42.44 11 100
- Coast and state line: OpenStreetMap through the Overpass API (ODbL), fetched here into .cache/v5/honors/. The
  Terrarium sea is not reliable on this coast (a checkerboard off Plymouth), so the land is OSM's coastline and the
  terrain only sets heights inside it. The map stops at the Massachusetts state line.
- Places: src/lib/v5/honors.ts (this script reads every pin's lon and lat from it).

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_honors.py [-- --preview]

Model: 1 cm = KM_PER_CM km across (true proportions); one STEP_M contour per LAYER_CM of card, so the land's height
is exaggerated. Blender Z-up, 1 unit = 1 cm; the exporter writes glTF Y-up. Objects: "Base" (birch ply; Ply on top,
PlyEdge on the sides), "Sea" (Sea on top, CardEdge on the sides), "Layer_00" up (Card on top, CardEdge on the cut
sides), "String_<from>" (Thread; UV.x runs 0 to 1 from the hometown to the hospital). Tops carry planar UVs over the
map (the base's over the base). Writes the anchors and sizes to src/components/v5/scenes/honors/map.json.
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

CACHE = os.path.join(D.REPO, ".cache", "v5", "honors")
META = json.load(open(os.path.join(CACHE, "terrain.json")))
WEST, SOUTH, EAST, NORTH = META["west"], META["south"], META["east"], META["north"]
M_LON, M_LAT = META["mPerLon"], META["mPerLat"]
WIDTH_M, HEIGHT_M = META["widthMetres"], META["heightMetres"]

KM_PER_CM = 1.35
STEP_M = 30.0
LAYER_CM = 0.4
SEA_CM = 0.3
BASE_CM = 1.2
MARGIN_CM = 4.0
CELL_M = 50.0  # the working grid
SIGMA_ELEV_M = 560.0  # broad landforms: the drumlins merge into the hills they sit on
SIGMA_COAST_M = 70.0
SPACING = 0.18  # cm between contour vertices
MIN_LOOP_CM2 = 0.3  # drop specks smaller than this (about half a square kilometre)
STRING_H = 0.55  # where a string is tied on a pin's needle, above the card
THREAD_R = 0.065

W_CM = WIDTH_M / (KM_PER_CM * 1000)
H_CM = HEIGHT_M / (KM_PER_CM * 1000)
SEA_TOP = BASE_CM + SEA_CM

# Two pins at one address stand apart (cm, model x and y): the StoryMap puts the lab at the hospital.
NUDGE = {"dwl": (-0.98, -0.28)}
STRINGS = [("weymouth", "bch"), ("milford", "bch")]


def model_xy(lon, lat):
    """Lon and lat to model cm, centred on the map, north = +Y."""
    x = ((lon - WEST) * M_LON - WIDTH_M / 2) / (KM_PER_CM * 1000)
    y = ((lat - SOUTH) * M_LAT - HEIGHT_M / 2) / (KM_PER_CM * 1000)
    return x, y


def read_places():
    src = open(os.path.join(D.REPO, "src", "lib", "v5", "honors.ts"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r'id: "(\w+)"[^}]*?kind: "(\w+)", lon: (-?[\d.]+), lat: (-?[\d.]+)', src):
        out[m.group(1)] = (m.group(2), float(m.group(3)), float(m.group(4)))
    if not out:
        raise SystemExit("no places found in src/lib/v5/honors.ts")
    return out


# ---------- OpenStreetMap ----------

ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
             "https://overpass.kumi.systems/api/interpreter"]


def overpass(name, query):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        body = urllib.parse.urlencode({"data": query}).encode()
        wait = 5
        for attempt in range(6):
            ep = ENDPOINTS[attempt % len(ENDPOINTS)]
            try:
                req = urllib.request.Request(ep, data=body, headers={"User-Agent": "site-model-builder/1.0"})
                raw = urllib.request.urlopen(req, timeout=180).read()
                if raw.lstrip()[:1] == b"{":
                    open(path, "wb").write(raw)
                    break
            except Exception as e:  # busy servers answer 429/504: back off and try the next
                print("overpass", ep, e)
            time.sleep(wait)
            wait *= 2
        else:
            raise SystemExit(f"Overpass failed for {name}")
    return json.load(open(path, encoding="utf-8"))["elements"]


BOX = f"({SOUTH},{WEST},{NORTH},{EAST})"
coast_ways = overpass("osm-coast.json", f'[out:json][timeout:120];way["natural"="coastline"]{BOX};out geom;')
coast_ways = [w for w in coast_ways if w.get("tags", {}).get("natural") == "coastline"]
line_ways = overpass("osm-state-line.json", '[out:json][timeout:120];rel["boundary"="administrative"]["admin_level"="4"]'
                     f'["name"="Rhode Island"];way(r){BOX};out geom;')
print(f"{len(coast_ways)} coastline ways, {len(line_ways)} state-line ways")


def chain(ways):
    """Join ways that share end points into one polyline, starting from the westernmost end."""
    segs = [[(g["lon"], g["lat"]) for g in w["geometry"]] for w in ways]
    ends = [(i, s[0]) for i, s in enumerate(segs)] + [(i, s[-1]) for i, s in enumerate(segs)]
    i0, p0 = min(ends, key=lambda e: e[1][0])
    line = list(segs[i0]) if segs[i0][0] == p0 else list(reversed(segs[i0]))
    used = {i0}
    while len(used) < len(segs):
        tail = line[-1]
        best = None
        for i, s in enumerate(segs):
            if i in used:
                continue
            for flip, q in ((False, s[0]), (True, s[-1])):
                d = (q[0] - tail[0]) ** 2 + (q[1] - tail[1]) ** 2
                if best is None or d < best[0]:
                    best = (d, i, flip)
        if best[0] > 1e-8:
            break
        _, i, flip = best
        used.add(i)
        s = segs[i][::-1] if flip else segs[i]
        line.extend(s[1:])
    return line


STATE_LINE = chain(line_ways)  # Massachusetts to the north and east, Rhode Island to the south and west
print(f"state line: {len(STATE_LINE)} points from {STATE_LINE[0]} to {STATE_LINE[-1]}")

# ---------- the working grid: land, state, height ----------

COLS = int(round(WIDTH_M / CELL_M)) + 1
ROWS = int(round(HEIGHT_M / CELL_M)) + 1
LONS = WEST + np.arange(COLS) / (COLS - 1) * (EAST - WEST)
LATS = NORTH - np.arange(ROWS) / (ROWS - 1) * (NORTH - SOUTH)
CELL_CM = W_CM / (COLS - 1)
print(f"grid {COLS} x {ROWS} at {CELL_M:.0f} m; model {W_CM:.2f} x {H_CM:.2f} cm")


def coast_land():
    """Land from the coastline's direction (OSM keeps land on the left): along each row, a crossing heading north
    leaves land behind to the west, one heading south has land to the east. Only crossings inside the map count, since
    the query returns every coastline way that touches it."""
    a = []
    for w in coast_ways:
        g = w["geometry"]
        for p, q in zip(g[:-1], g[1:]):
            if p["lat"] != q["lat"]:
                a.append((p["lon"], p["lat"], q["lon"], q["lat"]))
    a = np.array(a)
    x0, y0, x1, y1 = a.T
    lo, hi = np.minimum(y0, y1), np.maximum(y0, y1)
    land = np.zeros((ROWS, COLS), dtype=bool)
    unknown = []
    for i, y in enumerate(LATS):
        s = (lo <= y) & (hi > y)
        xc = x0[s] + (y - y0[s]) * (x1[s] - x0[s]) / (y1[s] - y0[s])
        north = (y1[s] - y0[s]) > 0
        inside = (xc >= WEST) & (xc <= EAST)
        xc, north = xc[inside], north[inside]
        if len(xc) == 0:
            unknown.append(i)
            continue
        o = np.argsort(xc)
        xc, north = xc[o], north[o]
        k = np.searchsorted(xc, LONS)
        left = np.clip(k - 1, 0, len(xc) - 1)
        # After a crossing: north-heading leaves sea to the east, south-heading leaves land.
        after = ~north[left]
        # Before the first crossing: west of a north-heading one is land.
        before = north[0]
        land[i] = np.where(k > 0, after, before)
    for i in unknown:
        land[i] = land[i - 1] if i else land[i + 1]
    print(f"coast: {len(a)} segments, {len(unknown)} rows without a crossing")
    return land


def polygon_fill(poly):
    """Even-odd fill of a closed lon/lat polygon on the grid."""
    p = np.array(poly + [poly[0]])
    x0, y0, x1, y1 = p[:-1, 0], p[:-1, 1], p[1:, 0], p[1:, 1]
    keep = y0 != y1
    x0, y0, x1, y1 = x0[keep], y0[keep], x1[keep], y1[keep]
    lo, hi = np.minimum(y0, y1), np.maximum(y0, y1)
    out = np.zeros((ROWS, COLS), dtype=bool)
    for i, y in enumerate(LATS):
        s = (lo <= y) & (hi > y)
        xc = np.sort(x0[s] + (y - y0[s]) * (x1[s] - x0[s]) / (y1[s] - y0[s]))
        out[i] = (np.searchsorted(xc, LONS) % 2) == 1
    return out


# Rhode Island, inside the map: the state line closed round the south-west corner.
RI_POLY = STATE_LINE + [(WEST - 1.0, SOUTH - 1.0)]
OUTSIDE = polygon_fill(RI_POLY)


def blur(a, sigma_cells):
    """Separable Gaussian blur with edge padding."""
    r = max(1, int(math.ceil(sigma_cells * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma_cells) ** 2)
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


def elevation():
    """The Terrarium grid resampled onto the working grid (bilinear)."""
    g = np.fromfile(os.path.join(CACHE, "terrain.f32"), dtype=np.float32).reshape(META["rows"], META["cols"]).astype(np.float64)
    R, C = g.shape
    fc = (LONS - WEST) / (EAST - WEST) * (C - 1)
    fr = (NORTH - LATS) / (NORTH - SOUTH) * (R - 1)
    c0 = np.clip(np.floor(fc).astype(int), 0, C - 2)
    r0 = np.clip(np.floor(fr).astype(int), 0, R - 2)
    ax = (fc - c0)[None, :]
    ay = (fr - r0)[:, None]
    a = g[np.ix_(r0, c0)]
    b = g[np.ix_(r0, c0 + 1)]
    c = g[np.ix_(r0 + 1, c0)]
    d = g[np.ix_(r0 + 1, c0 + 1)]
    return (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay


t0 = time.time()
LAND = coast_land() & ~OUTSIDE
LAND_F = blur(LAND.astype(np.float64), SIGMA_COAST_M / CELL_M)
ELEV = blur(np.maximum(elevation(), 0.0), SIGMA_ELEV_M / CELL_M)
# Heights live only on land, a little inside the coast, so every layer stands on the one below.
ELEV_ON_LAND = np.where(LAND_F > 0.85, ELEV, -1e3)
print(f"land {LAND.mean():.3f} of the map, max height {ELEV[LAND].max():.0f} m ({time.time() - t0:.1f} s)")

# ---------- contours (marching squares, as tools/blender/v5/build_terrain.py) ----------


def to_model(col, row):
    return (col * CELL_CM - W_CM / 2, (ROWS - 1 - row) * CELL_CM - H_CM / 2)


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


def resample(loop, spacing):
    pts = np.array([to_model(c, r) for c, r in loop])
    seg = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)
    total = seg.sum()
    n = max(8, int(total / spacing))
    cum = np.concatenate([[0], np.cumsum(seg)])
    closed = np.vstack([pts, pts[:1]])
    t = np.linspace(0, total, n, endpoint=False)
    out = np.stack([np.interp(t, cum, closed[:, 0]), np.interp(t, cum, closed[:, 1])], axis=1)
    out = (np.roll(out, 1, 0) + 2 * out + np.roll(out, -1, 0)) / 4
    return out


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


# ---------- build ----------

D.reset()
K.make_materials({
    "Card": dict(color="#f2eee6", roughness=0.86),
    "CardEdge": dict(color="#d9ccb4", roughness=0.9),
    "Sea": dict(color="#a9bac4", roughness=0.8),
    "Ply": dict(color="#dcc6a2", roughness=0.66),
    "PlyEdge": dict(color="#cdb38a", roughness=0.7),
    "Thread": dict(color="#c8372d", roughness=0.75),
})
MATS = K.MATS


def clamp01(v):
    # Texcoords strictly inside 0 to 1, so the compressor can quantize them.
    return min(1.0, max(0.0, v))


def slab(name, loops, z0, z1, top_role, side_role, uv_w, uv_h):
    """A flat piece cut to loops (outer and holes, even-odd), z0 to z1; planar UVs on its top."""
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
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        top = f.normal.z > 0.5
        f.material_index = 0 if top else 1
        f.smooth = False
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = (clamp01((co.x + uv_w / 2) / uv_w), clamp01((co.y + uv_h / 2) / uv_h)) if top else (0.0, 0.0)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return ob


# The land, a layer of card per contour.
levels = [(LAND_F, 0.5)] + [(ELEV_ON_LAND, STEP_M * k) for k in range(1, int(ELEV[LAND].max() // STEP_M) + 1)]
layers = []
tri_total = 0
for k, (field, lev) in enumerate(levels):
    t1 = time.time()
    loops = [resample(lp, SPACING) for lp in contours(field, lev)]
    loops = [p for p in loops if area(p) >= MIN_LOOP_CM2]
    if not loops:
        continue
    z0 = SEA_TOP + k * LAYER_CM
    lay = slab(f"Layer_{k:02d}", loops, z0, z0 + LAYER_CM, "Card", "CardEdge", W_CM, H_CM)
    tris = len(lay.data.polygons)
    tri_total += tris
    layers.append(lay)
    print(f"layer {k:02d} at {lev:6.1f}: {len(loops)} loops, {tris} tris ({time.time() - t1:.1f} s)")
print(f"{len(layers)} layers, {tri_total} triangles")


def clip_to_map(line):
    """The state line inside the map: where it enters (west edge) and leaves (south edge), with the points between."""
    pts = [model_xy(lon, lat) for lon, lat in line]
    inside = [abs(x) <= W_CM / 2 + 1e-6 and abs(y) <= H_CM / 2 + 1e-6 for x, y in pts]
    i0 = inside.index(True)
    i1 = len(inside) - 1 - inside[::-1].index(True)

    def cross(p, q):
        # Where the segment from p (outside) to q (inside) enters the map: the last edge it crosses.
        t = 0.0
        for axis, lim in ((0, -W_CM / 2), (0, W_CM / 2), (1, -H_CM / 2), (1, H_CM / 2)):
            if (lim < 0 and p[axis] < lim) or (lim > 0 and p[axis] > lim):
                t = max(t, (lim - p[axis]) / (q[axis] - p[axis]))
        return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))

    a = cross(pts[i0 - 1], pts[i0]) if i0 > 0 else pts[i0]
    b = cross(pts[i1 + 1], pts[i1]) if i1 + 1 < len(pts) else pts[i1]
    return [a] + pts[i0 : i1 + 1] + [b]


# The sea board: the map's rectangle, less Rhode Island.
inner = clip_to_map(STATE_LINE)
hw, hh = W_CM / 2, H_CM / 2
print(f"state line enters at {inner[0]}, leaves at {inner[-1]}")
sea_outline = [(-hw, hh), (hw, hh), (hw, -hh), (inner[-1][0], -hh)] + inner[::-1][1:-1] + [(-hw, inner[0][1])]
sea = slab("Sea", [np.array(sea_outline)], BASE_CM, SEA_TOP, "Sea", "CardEdge", W_CM, H_CM)

# The base: birch ply, a margin all round.
BW, BH = W_CM + 2 * MARGIN_CM, H_CM + 2 * MARGIN_CM
p = K.P("Ply", "PlyEdge")
p.box(-BW / 2, BW / 2, -BH / 2, BH / 2, 0.0, BASE_CM, role="Ply")
base = K.piece(p, "Base", bevel=0.12, segs=2, smooth=40)
bm = bmesh.new()
bm.from_mesh(base.data)
uv = bm.loops.layers.uv.verify()
for f in bm.faces:
    top = f.normal.z > 0.7
    f.material_index = 0 if top else 1
    for lp in f.loops:
        co = lp.vert.co
        if top:
            lp[uv].uv = (clamp01((co.x + BW / 2) / BW), clamp01((co.y + BH / 2) / BH))
        else:
            # The sides: u along the side, v up the ply (0 to 1 over its thickness).
            u = (co.x + BW / 2) / BW if abs(f.normal.y) > abs(f.normal.x) else (co.y + BH / 2) / BH
            lp[uv].uv = (clamp01(u), clamp01(co.z / BASE_CM))
bm.to_mesh(base.data)
bm.free()

# ---------- anchors: the card's top under each place ----------

bpy.context.view_layer.update()
DG = bpy.context.evaluated_depsgraph_get()
SCN = bpy.context.scene


def top_at(x, y):
    hit, loc, *_ = SCN.ray_cast(DG, Vector((x, y, 50.0)), Vector((0, 0, -1)))
    return loc.z if hit else BASE_CM


places = read_places()
anchors = {}
for pid, (kind, lon, lat) in places.items():
    x, y = model_xy(lon, lat)
    dx, dy = NUDGE.get(pid, (0.0, 0.0))
    x, y = x + dx, y + dy
    z = top_at(x, y)
    anchors[pid] = (x, y, z)
    print(f"anchor {pid:12s} ({x:7.2f}, {y:7.2f}) top {z:.2f}  {kind}")

# Beyond Massachusetts: two pins in the frame's margin, south of the map.
mz = -(hh + MARGIN_CM * 0.5)
anchors["jed"] = (-9.5, mz, BASE_CM)
anchors["ctl"] = (-3.5, mz, BASE_CM)
anchors["beyond"] = (-6.5, mz, BASE_CM)
anchors["massachusetts"] = (*model_xy(-71.23, 42.06), 0.0)
anchors["massachusetts"] = (anchors["massachusetts"][0], anchors["massachusetts"][1], top_at(*anchors["massachusetts"][:2]))

# ---------- strings: from each hometown's pin to the hospital's, draped where the land rises ----------


def thread_path(a, b):
    """Taut from needle to needle with a little sag, resting on the card wherever the land stands higher."""
    ax, ay, az = a
    bx, by, bz = b
    length = math.hypot(bx - ax, by - ay)
    n = max(40, int(length / 0.06))
    us = np.linspace(0, 1, n)
    xs, ys = ax + (bx - ax) * us, ay + (by - ay) * us
    za, zb = az + STRING_H, bz + STRING_H
    sag = 0.004 * length
    line = za + (zb - za) * us - sag * 4 * us * (1 - us)
    ground = np.array([top_at(x, y) for x, y in zip(xs, ys)]) + THREAD_R + 0.015
    z = np.maximum(line, ground)
    for _ in range(6):
        z[1:-1] = (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
        z = np.maximum(z, ground)
    z[0], z[-1] = za, zb
    return xs, ys, z, us, length


def thread(name, path):
    xs, ys, z, us, length = path
    n = len(xs)
    ax, ay, bx, by = xs[0], ys[0], xs[-1], ys[-1]
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.verify()
    seg = 8
    d = Vector((bx - ax, by - ay, 0)).normalized()
    side = Vector((-d.y, d.x, 0))
    rings = []
    for i in range(n):
        c = Vector((xs[i], ys[i], z[i]))
        rings.append([bm.verts.new(c + side * (THREAD_R * math.cos(2 * math.pi * k / seg)) +
                                   Vector((0, 0, THREAD_R * math.sin(2 * math.pi * k / seg)))) for k in range(seg)])
    for i in range(n - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            f = bm.faces.new((rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]))
            for lp, (u, v) in zip(f.loops, ((us[i], k / seg), (us[i], (k + 1) / seg), (us[i + 1], (k + 1) / seg), (us[i + 1], k / seg))):
                lp[uvl].uv = (u, v)
            f.smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    me.materials.append(MATS["Thread"])
    run = float(np.sum(np.sqrt(np.diff(xs) ** 2 + np.diff(ys) ** 2 + np.diff(z) ** 2)))
    print(f"{name}: {length:.2f} cm across the map, {run:.2f} cm of thread, highest {z.max():.2f}")
    return ob, length


# Every path is measured against the card alone, before any thread exists to be hit.
paths = [(frm, thread_path(anchors[frm], anchors[to])) for frm, to in STRINGS]
threads = []
string_len = {}
for frm, path in paths:
    ob, ln = thread(f"String_{frm}", path)
    threads.append(ob)
    string_len[frm] = round(ln, 2)

# ---------- export ----------


def y_up(p):
    """Blender (x, y north, z up) to three.js (x, y up, z south)."""
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


info = {
    "widthCm": round(W_CM, 3), "heightCm": round(H_CM, 3), "marginCm": MARGIN_CM, "baseCm": BASE_CM, "seaCm": SEA_CM,
    "layerCm": LAYER_CM, "stepMetres": STEP_M, "kmPerCm": KM_PER_CM, "layers": len(layers), "triangles": tri_total,
    "stringCm": STRING_H, "anchors": {k: y_up(v) for k, v in anchors.items()}, "strings": string_len,
    "bbox": [WEST, SOUTH, EAST, NORTH],
}
out_json = os.path.join(D.REPO, "src", "components", "v5", "scenes", "honors", "map.json")
os.makedirs(os.path.dirname(out_json), exist_ok=True)
json.dump(info, open(out_json, "w"), indent=1)
print("WROTE", out_json)

objs = [base, sea] + layers + threads
raw = os.path.join(D.REPO, ".cache", "v5", "models", "honors-map.glb")
os.makedirs(os.path.dirname(raw), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=raw, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                          export_materials="EXPORT", export_texcoords=True, export_normals=True, export_tangents=False)
print("EXPORTED", raw, os.path.getsize(raw), "bytes")
K.compress(raw, os.path.join(D.REPO, "public", "v5", "models", "honors-map.glb"))

if "--preview" in sys.argv:
    studio = K.Studio(samples=64, exposure=0.4)
    sheet = os.path.join(D.REPO, ".cache", "v5", "honors-sheet.png")
    tiles = []
    for i, (az, el, box) in enumerate([
        (12, 48, None),
        (-24, 34, ((-14, 12, 0), (4, 25, 4))),
        (10, 30, ((-33, -2, 0), (12, 24, 4))),
        (-30, 34, ((14, -27, 0), (36, -10, 4))),
    ]):
        path = os.path.join(D.REPO, ".cache", "v5", f"honors-tile-{i}.png")
        studio.shoot(objs, path, size=(900, 640), az=az, el=el, box=box, margin=0.9 if box is None else 0.98)
        tiles.append(path)
    K.compose(tiles, sheet, cols=2)

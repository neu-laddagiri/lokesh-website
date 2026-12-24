"""
A region as a laser-cut contour model: stacked card layers cut from real elevation, plus a route laid on top as tape.

Data comes from tools/v5/geo/terrain.mjs (elevation grid) and tools/v5/geo/osm-route.mjs (the road).
Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_terrain.py -- chile 68
    blender --background --factory-startup --python tools/blender/v5/build_terrain.py -- athens

A region with no road (the places on /greece-2026) comes out as one mesh, all its layers joined, with its anchors.

Model scale: 1 cm = KM_PER_CM km across, one STEP_M contour interval per LAYER_CM of card. Blender Z-up, 1 unit = 1 cm;
the exporter writes glTF Y-up. Each layer is its own mesh ("Layer_00" up) with two materials: "Print" on its top
(planar UVs over the whole region, so one painted map covers every layer) and "Edge" on its cut sides. The route is
"Route" (UV.x runs 0 to 1 along the road, for drawing it in). Empties named "Anchor_*" mark places on the top surface.
"""

import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from desk_common import REPO, args, assign, export_glb, link, material, reset, srgb, studio_preview  # noqa: E402

A = args()
NAME = A[0] if A else "chile"
REF = A[1] if len(A) > 1 and not A[1].startswith("--") else None
CACHE = os.path.join(REPO, ".cache", "v5", NAME)
META = json.load(open(os.path.join(CACHE, "terrain.json")))

# km across per cm, metres per layer, cm per layer, contour on every n-th cell, cm between contour vertices, and the
# smallest loop kept (cm2).
REGIONS = {
    "chile": (2.0, 250.0, 0.3, 2, 0.2, 0.06),
    "athens": (0.2, 10.0, 0.16, 1, 0.16, 0.08),
    "santorini": (0.8, 35.0, 0.16, 1, 0.13, 0.03),
    "crete": (3.0, 160.0, 0.16, 1, 0.13, 0.03),
    "rome": (0.34, 8.0, 0.16, 1, 0.16, 0.12),
}
KM_PER_CM, STEP_M, LAYER_CM, DOWN, SPACING, MIN_LOOP_CM2 = REGIONS[NAME]

# Places marked on the model (lon, lat). The warehouse and cross-dock are schematic: the plan names western Greater
# Santiago and the Ruta 68 corridor, not a parcel.
GREECE = {
    "athens": {"acropolis": (23.7265, 37.9715), "plaka": (23.7272, 37.9750), "lycabettus": (23.7431, 37.9819),
               "filopappou": (23.7214, 37.9675), "areopagus": (23.7235, 37.9723)},
    "santorini": {"oia": (25.3753, 36.4615)},
    "crete": {"chania": (24.0177, 35.5170), "seitan": (24.1935, 35.5515), "elafonissi": (23.5415, 35.2720)},
    "rome": {"colosseum": (12.4922, 41.8902), "forum": (12.4853, 41.8925), "pantheon": (12.4769, 41.8986),
             "navona": (12.4731, 41.8992), "angelo": (12.4663, 41.9031), "peters": (12.4539, 41.9022)},
}
ANCHORS = GREECE.get(NAME) or {
    "Warehouse": (-70.765, -33.478),
    "CrossDock": (-70.872, -33.432),
    "Port": (-71.626, -33.036),
    "Santiago": (-70.650, -33.438),
    "Valparaiso": (-71.612, -33.047),
}


def load_grid():
    g = np.fromfile(os.path.join(CACHE, "terrain.f32"), dtype=np.float32).reshape(META["rows"], META["cols"])
    # Light blur so contours read as cut curves, not pixel noise.
    k = np.array([1, 4, 6, 4, 1], dtype=np.float64)
    k /= k.sum()
    g = g.astype(np.float64)
    for axis in (0, 1):
        g = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 2, mode="edge"), k, mode="valid"), axis, g)
    g = g[::DOWN, ::DOWN]
    return g


GRID = load_grid()
ROWS, COLS = GRID.shape
CELL_CM = META["cellMetres"] * DOWN / 1000.0 / KM_PER_CM
W_CM = (COLS - 1) * CELL_CM
H_CM = (ROWS - 1) * CELL_CM
print(f"grid {COLS}x{ROWS}, cell {CELL_CM:.3f} cm, model {W_CM:.1f} x {H_CM:.1f} cm")


def to_model(col, row):
    """Grid position to model cm, centred on the region, north = +Y."""
    return (col * CELL_CM - W_CM / 2, (ROWS - 1 - row) * CELL_CM - H_CM / 2)


def lonlat_to_grid(lon, lat):
    col = (lon - META["west"]) / (META["east"] - META["west"]) * (COLS - 1)
    row = (META["north"] - lat) / (META["north"] - META["south"]) * (ROWS - 1)
    return col, row


def height_at(col, row):
    c0 = int(np.clip(math.floor(col), 0, COLS - 2))
    r0 = int(np.clip(math.floor(row), 0, ROWS - 2))
    ax, ay = col - c0, row - r0
    g = GRID
    return (g[r0, c0] * (1 - ax) + g[r0, c0 + 1] * ax) * (1 - ay) + (g[r0 + 1, c0] * (1 - ax) + g[r0 + 1, c0 + 1] * ax) * ay


def layer_top_at(col, row, reach=0.0):
    """Top of the highest layer under this point (0 = the sea board). With reach (in cells), the highest layer within
    that distance: tape laid near a cut edge sits on the upper card, never under it."""
    best = -1
    offs = [(0.0, 0.0)] if reach <= 0 else [(dx * reach, dy * reach) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
    for dx, dy in offs:
        h = height_at(col + dx, row + dy)
        k = int(math.floor(h / STEP_M)) if h >= 1 else -1
        best = max(best, k)
    return (best + 1) * LAYER_CM


# ---------- marching squares on the padded grid ----------

def contours(level):
    g = np.pad(GRID, 1, mode="constant", constant_values=-1e9)
    R, C = g.shape
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
    bits = (a >= level) * 8 + (b >= level) * 4 + (c >= level) * 2 + (d >= level) * 1
    centre = (a + b + c + d) / 4 >= level
    # Edge ids: horizontal edge (i, j) joins (i, j)-(i, j+1); vertical edge (i, j) joins (i, j)-(i+1, j).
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
    segs = [s for s in segs if len(s)]
    if not segs:
        return []
    segs = np.concatenate(segs)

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
        chain = [start, cur]
        while cur != start:
            nxt = [k for k in adj.get(int(cur), []) if not used[k]]
            if not nxt:
                break
            k = nxt[0]
            used[k] = True
            e0, e1 = segs[k]
            cur = e1 if e0 == cur else e0
            chain.append(cur)
        if len(chain) > 3:
            loops.append([point(e) for e in chain[:-1]])
    return loops


def resample(loop, spacing):
    pts = np.array([to_model(c, r) for c, r in loop])
    seg = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)
    total = seg.sum()
    n = max(8, int(total / spacing))
    cum = np.concatenate([[0], np.cumsum(seg)])
    closed = np.vstack([pts, pts[:1]])
    t = np.linspace(0, total, n, endpoint=False)
    x = np.interp(t, cum, closed[:, 0])
    y = np.interp(t, cum, closed[:, 1])
    out = np.stack([x, y], axis=1)
    # One pass of neighbour averaging: cut curves, not stair steps.
    out = (np.roll(out, 1, 0) + 2 * out + np.roll(out, -1, 0)) / 4
    return out


def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


# ---------- build ----------

reset()
print_mat = material("Print", srgb("#efe9dc"), roughness=0.82)
edge_mat = material("Edge", srgb("#b99d78"), roughness=0.9)
sea_mat = material("Sea", srgb("#9fb3bf"), roughness=0.7)
route_mat = material("Route", srgb("#d6402e"), roughness=0.6)

top = META["max"]
levels = [1.0] + [STEP_M * k for k in range(1, int(top // STEP_M) + 1)]
layers = []
tri_total = 0
for k, lev in enumerate(levels):
    loops = [resample(l, SPACING) for l in contours(lev)]
    loops = [p for p in loops if area(p) >= MIN_LOOP_CM2]
    if not loops:
        continue
    cu = bpy.data.curves.new(f"LayerCurve_{k:02d}", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = LAYER_CM / 2
    for p in loops:
        sp = cu.splines.new("POLY")
        sp.points.add(len(p) - 1)
        for i, (x, y) in enumerate(p):
            sp.points[i].co = (float(x), float(y), 0.0, 1.0)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(f"LayerCurve_{k:02d}", cu))
    ob.location.z = k * LAYER_CM + LAYER_CM / 2
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    lay = link(bpy.data.objects.new(f"Layer_{k:02d}", me))
    lay.location.z = k * LAYER_CM + LAYER_CM / 2
    lay.data.materials.append(print_mat)
    lay.data.materials.append(edge_mat)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context="FACES")
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        is_top = f.normal.z > 0.5
        f.material_index = 0 if is_top else 1
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = ((co.x + W_CM / 2) / W_CM, (co.y + H_CM / 2) / H_CM) if is_top else (0.0, 0.0)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    tris = len(bm.faces)
    tri_total += tris
    bm.to_mesh(me)
    bm.free()
    layers.append(lay)
    print(f"layer {k:02d} at {lev:6.0f} m: {len(loops)} loops, {tris} tris")
print(f"{len(layers)} layers, {tri_total} triangles")

# The sea board under everything.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.15))
board = bpy.context.active_object
board.name = "Board"
board.scale = (W_CM, H_CM, 0.3)
bpy.ops.object.transform_apply(scale=True)
board.data.materials.append(sea_mat)
board.data.materials.append(edge_mat)
bm = bmesh.new()
bm.from_mesh(board.data)
uv = bm.loops.layers.uv.verify()
for f in bm.faces:
    f.material_index = 0 if f.normal.z > 0.5 else 1
    for lp in f.loops:
        co = lp.vert.co
        lp[uv].uv = ((co.x + W_CM / 2) / W_CM, (co.y + H_CM / 2) / H_CM)
bm.to_mesh(board.data)
bm.free()

# ---------- no road: one mesh and its anchors ----------

if REF is None:
    anchors = []
    for key, (lon, lat) in ANCHORS.items():
        c, r = lonlat_to_grid(lon, lat)
        x, y = to_model(c, r)
        e = link(bpy.data.objects.new(f"Anchor_{key}", None))
        e.location = (x, y, layer_top_at(c, r))
        anchors.append(e)
        print(f"anchor {key}: ({x:.2f}, {y:.2f}, {e.location.z:.2f}) elevation {height_at(c, r):.0f} m")
    bpy.ops.object.select_all(action="DESELECT")
    for o in layers:
        o.select_set(True)
    bpy.context.view_layer.objects.active = layers[0]
    bpy.ops.object.transform_apply(location=True)
    bpy.ops.object.join()
    land = bpy.context.active_object
    land.name = "Land"
    out = os.path.join(REPO, ".cache", "v5", "models", f"{NAME}-terrain.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [land, board] + anchors:
        o.select_set(True)
    bpy.context.view_layer.objects.active = land
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_materials="EXPORT", export_texcoords=False, export_normals=False)
    print("EXPORTED", out, os.path.getsize(out), "bytes")
    if "--preview" in sys.argv:
        studio_preview(os.path.join(CACHE, "terrain-render.png"), [land, board], size=(1200, 800), samples=24, zoom=0.62)
    sys.exit(0)

# ---------- the route as tape ----------

route = json.load(open(os.path.join(CACHE, f"route-{REF}.json")))
pts = []
for lon, lat in route:
    c, r = lonlat_to_grid(lon, lat)
    x, y = to_model(c, r)
    pts.append((x, y, layer_top_at(c, r)))
# Even spacing along the road.
P = np.array(pts)
seg = np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1)
cum = np.concatenate([[0], np.cumsum(seg)])
n = int(cum[-1] / 0.08)
tt = np.linspace(0, cum[-1], n)
xs, ys = np.interp(tt, cum, P[:, 0]), np.interp(tt, cum, P[:, 1])
for _ in range(3):
    xs[1:-1] = (xs[:-2] + 2 * xs[1:-1] + xs[2:]) / 4
    ys[1:-1] = (ys[:-2] + 2 * ys[1:-1] + ys[2:]) / 4
zs = []
for x, y in zip(xs, ys):
    c = (x + W_CM / 2) / CELL_CM
    r = (ROWS - 1) - (y + H_CM / 2) / CELL_CM
    zs.append(layer_top_at(c, r, reach=1.5) + 0.012)
WIDTH = 0.22
bm = bmesh.new()
uvl = bm.loops.layers.uv.verify()
rows = []
for i in range(n):
    x0, y0 = xs[max(0, i - 1)], ys[max(0, i - 1)]
    x1, y1 = xs[min(n - 1, i + 1)], ys[min(n - 1, i + 1)]
    dx, dy = x1 - x0, y1 - y0
    ln = math.hypot(dx, dy) or 1
    nx, ny = -dy / ln * WIDTH / 2, dx / ln * WIDTH / 2
    u = tt[i] / tt[-1]
    zprev = zs[i - 1] if i else zs[i]
    if i and abs(zs[i] - zprev) > 1e-6:
        # A riser: the tape climbs (or drops) the card's cut edge.
        rows.append((bm.verts.new((xs[i] - nx, ys[i] - ny, zprev)), bm.verts.new((xs[i] + nx, ys[i] + ny, zprev)), u))
    rows.append((bm.verts.new((xs[i] - nx, ys[i] - ny, zs[i])), bm.verts.new((xs[i] + nx, ys[i] + ny, zs[i])), u))
for (a0, a1, ua), (b0, b1, ub) in zip(rows[:-1], rows[1:]):
    f = bm.faces.new((a0, b0, b1, a1))
    for lp, uvv in zip(f.loops, ((ua, 0), (ub, 0), (ub, 1), (ua, 1))):
        lp[uvl].uv = uvv
me = bpy.data.meshes.new("Route")
bm.to_mesh(me)
bm.free()
route_ob = link(bpy.data.objects.new("Route", me))
route_ob.data.materials.append(route_mat)
print(f"route: {len(rows)} rows, {cum[-1]:.1f} cm of tape")

# ---------- anchors ----------

anchors = []
for key, (lon, lat) in ANCHORS.items():
    c, r = lonlat_to_grid(lon, lat)
    x, y = to_model(c, r)
    e = link(bpy.data.objects.new(f"Anchor_{key}", None))
    e.location = (x, y, layer_top_at(c, r))
    anchors.append(e)
    print(f"anchor {key}: ({x:.2f}, {y:.2f}, {e.location.z:.2f}) elevation {height_at(c, r):.0f} m")

info = {"widthCm": W_CM, "heightCm": H_CM, "layerCm": LAYER_CM, "stepMetres": STEP_M, "kmPerCm": KM_PER_CM,
        "layers": len(layers), "triangles": tri_total, "routeCm": float(cum[-1]),
        "bbox": [META["west"], META["south"], META["east"], META["north"]]}
json.dump(info, open(os.path.join(CACHE, "model.json"), "w"), indent=1)

def export_lean(objs, path, texcoords):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_materials="EXPORT", export_texcoords=texcoords, export_normals=False)
    print("EXPORTED", path, os.path.getsize(path), "bytes")


models = os.path.join(REPO, ".cache", "v5", "models")
export_lean(layers + [board], os.path.join(models, f"{NAME}-terrain.glb"), texcoords=False)
export_lean([route_ob] + anchors, os.path.join(models, f"{NAME}-route.glb"), texcoords=True)
if "--preview" in sys.argv:
    studio_preview(os.path.join(CACHE, "terrain-render.png"), layers + [board, route_ob], size=(1600, 1000), samples=48, zoom=0.62)

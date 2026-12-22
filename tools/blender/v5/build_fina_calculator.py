"""
The BA II Plus for FINA 2201 (the v5 scroll story on /coursework/fina2201): the course's one named instrument.

Sizes and layout: the current BA II Plus case (2013 and later), measured from Texas Instruments' product render: a
7.6 x 15.38 cm body, nine rows of keys in five columns, the operator column and the digit block on their own pitch.
The measurements live in src/components/v5/scenes/fina/calculator.json, shared with the site. No logos and no print
here: the site paints the legends, the 2nd-function labels and the plain model name at runtime.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_fina_calculator.py -- [--preview]

1 unit = 1 cm, Z up, resting on Z = 0, the display end toward +Y (the far end on the site), the keys toward -Y.
Objects:
  Shell        the grey back shell (the underside, a rim at the top end, the chin at the bottom end)
  Feet         four rubber feet
  Face         the black front shell (the face and the upper sides); its top is Print (planar UV over the body)
  Panel        the grey display surround, a ring around the window; its top is Print
  Frame        the light rim inside the window
  Lcd          the LCD, UV 0..1 (u to the right, v toward the display end); the site paints it
  Key_<id>     one per key, origin at the centre of its footprint on the face (the site presses it along -Z here,
               -Y on the site); its top is Print, its sides its colour role
Every Print surface shares one planar UV over the body, so the site paints the face, the panel and every keycap on
one canvas. Materials are named by role: Print, Shell, Rubber, FaceSide, PanelSide, Frame, Lcd, KeyBlack, KeyWhite,
KeyGrey, KeyCream.
"""

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402

LAYOUT = json.load(open(os.path.join(D.REPO, "src", "components", "v5", "scenes", "fina", "calculator.json"), encoding="utf8"))
B = LAYOUT["body"]
W, L = B["w"], B["l"]

ROLES = {
    # Print shows only in previews: the site replaces it with the painted canvas.
    "Print": dict(color="#3a3a3a", roughness=0.5),
    "Shell": dict(color="#9c9893", roughness=0.55),
    "Rubber": dict(color="#2a2a2a", roughness=0.9),
    "FaceSide": dict(color="#1d1d1e", roughness=0.42),
    "PanelSide": dict(color="#8f8f8d", roughness=0.5),
    "Frame": dict(color="#dcddd8", roughness=0.4),
    "Lcd": dict(color="#c3c9b9", roughness=0.25),
    "KeyBlack": dict(color="#262627", roughness=0.44),
    "KeyWhite": dict(color="#efefec", roughness=0.4),
    "KeyGrey": dict(color="#9c9893", roughness=0.43),
    "KeyCream": dict(color="#e6d6ad", roughness=0.41),
}
KEY_ROLE = {"black": "KeyBlack", "white": "KeyWhite", "grey": "KeyGrey", "cream": "KeyCream"}


def outline(xh, top, bottom, r_top, r_bot, seg=10):
    """A rounded rectangle x -xh..xh, y bottom..top, with one corner radius at the top and another at the bottom,
    counter-clockwise from the bottom right. Every outline has 4 * (seg + 1) points, so two of them pair up point
    for point (for rings)."""
    pts = []
    for cx, cy, r, a0 in (
        (xh - r_bot, bottom + r_bot, r_bot, -90),
        (xh - r_top, top - r_top, r_top, 0),
        (-xh + r_top, top - r_top, r_top, 90),
        (-xh + r_bot, bottom + r_bot, r_bot, 180),
    ):
        for i in range(seg + 1):
            t = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def planar_uv(bm, ox=0.0, oy=0.0):
    """u across the body's width, v along its length (toward the display end); ox, oy: where the mesh's origin is."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            # Clamped: the front shell reaches a hair past the body's width.
            lp[uv].uv = (min(1.0, max(0.0, (co.x + ox + W / 2) / W)), min(1.0, max(0.0, (co.y + oy + L / 2) / L)))


def mesh(name, bm, roles):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    for r in roles:
        me.materials.append(K.MATS[r])
    return ob


def smooth(ob, weighted=True):
    for p in ob.data.polygons:
        p.use_smooth = True
    if weighted:
        m = ob.modifiers.new("WN", "WEIGHTED_NORMAL")
        m.mode = "FACE_AREA"
        m.weight = 50
        m.keep_sharp = True
        D.apply_all(ob)


def slab(name, pts, z0, z1, top_role, side_role, bev_top=0.0, bev_bot=0.0, segs=3, ox=0.0, oy=0.0, bottom=True):
    """A prism on an outline from z0 to z1, its top and bottom edges rounded. Faces looking up (the top and the upper
    part of its rounding) take top_role, the rest side_role. Planar UV over the body."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    if bottom:
        bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev_top > 0:
        edges = [e for e in bm.edges if all(abs(v.co.z - z1) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=edges, offset=bev_top, segments=segs, affect="EDGES", profile=0.5)
    if bev_bot > 0 and bottom:
        edges = [e for e in bm.edges if all(abs(v.co.z - z0) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=edges, offset=bev_bot, segments=segs, affect="EDGES", profile=0.5)
    bm.normal_update()
    roles = [top_role] if top_role == side_role else [top_role, side_role]
    for f in bm.faces:
        f.material_index = 0 if (f.normal.z > 0.6 or len(roles) == 1) else 1
    planar_uv(bm, ox, oy)
    ob = mesh(name, bm, roles)
    smooth(ob)
    return ob


def ring(name, outer, inner, z_top, z_out, z_in, top_role, side_role):
    """A flat ring between two outlines that pair up point for point: its top at z_top, its outer wall down to z_out
    and its inner wall down to z_in (a window)."""
    bm = bmesh.new()
    n = len(outer)
    assert n == len(inner)
    ot = [bm.verts.new((x, y, z_top)) for x, y in outer]
    it = [bm.verts.new((x, y, z_top)) for x, y in inner]
    ob_ = [bm.verts.new((x, y, z_out)) for x, y in outer] if z_out < z_top - 1e-6 else None
    ib = [bm.verts.new((x, y, z_in)) for x, y in inner] if z_in < z_top - 1e-6 else None
    tops, walls = [], []
    for i in range(n):
        j = (i + 1) % n
        tops.append(bm.faces.new((ot[i], ot[j], it[j], it[i])))
        if ob_:
            walls.append(bm.faces.new((ob_[i], ob_[j], ot[j], ot[i])))
        if ib:
            walls.append(bm.faces.new((it[i], it[j], ib[j], ib[i])))
    one = top_role == side_role
    for f in tops:
        f.material_index = 0
    for f in walls:
        f.material_index = 0 if one else 1
    planar_uv(bm)
    o = mesh(name, bm, [top_role] if one else [top_role, side_role])
    smooth(o, weighted=False)
    # Hard where the flat top meets a wall.
    bm2 = bmesh.new()
    bm2.from_mesh(o.data)
    for e in bm2.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(40))
    bm2.to_mesh(o.data)
    bm2.free()
    return o


def lcd(name, o, z):
    """The LCD: a flat face on its outline with UVs 0..1 over its bounding box."""
    pts = outline(o["x"], o["top"], o["bottom"], o["r"], o["r"], seg=8)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            u = (co.x + o["x"]) / (2 * o["x"])
            v = (co.y - o["bottom"]) / (o["top"] - o["bottom"])
            lp[uv].uv = (min(1.0, max(0.0, u)), min(1.0, max(0.0, v)))
    ob = mesh(name, bm, ["Lcd"])
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def key(k):
    s = LAYOUT["shapes"][k["shape"]]
    cx = LAYOUT["cols"][k["col"]]
    cy = k["y"]
    w, d, r = s["w"], s["d"], s["r"]
    pts = outline(w / 2, d / 2, -d / 2, r, r, seg=6)
    ob = slab(f"Key_{k['id']}", pts, 0.0, B["keyH"], "Print", KEY_ROLE[k["color"]], bev_top=0.055, segs=3, ox=cx, oy=cy,
              bottom=False)
    ob.location = (cx, cy, B["face"])
    return ob


def build():
    D.reset()
    K.make_materials(ROLES)
    objs = []
    sh = LAYOUT["shell"]
    shell = slab("Shell", outline(sh["x"], sh["top"], sh["bottom"], sh["rTop"], sh["rBottom"], seg=14), B["feet"],
                 B["shellTop"], "Shell", "Shell", bev_top=0.16, bev_bot=0.34, segs=4)
    objs.append(shell)

    feet = bmesh.new()
    for fx in (-2.75, 2.75):
        for fy in (-6.3, 6.3):
            bmesh.ops.create_cone(feet, cap_ends=True, segments=20, radius1=0.34, radius2=0.3, depth=B["feet"] + 0.04,
                                  matrix=Matrix.Translation((fx, fy, (B["feet"] + 0.04) / 2)))
    objs.append(mesh("Feet", feet, ["Rubber"]))

    fp = LAYOUT["faceplate"]
    # The black front shell: the face and the sides down to the grey back shell; it stops short of the body's ends,
    # where the grey shows (a thin rim at the top, the chin at the bottom).
    face = slab("Face", outline(fp["x"], fp["top"], fp["bottom"], fp["rTop"], fp["rBottom"], seg=14), B["frontShell"],
                B["face"], "Print", "FaceSide", bev_top=0.05, segs=3, bottom=False)
    objs.append(face)

    p, fr = LAYOUT["panel"], LAYOUT["frame"]
    outer = outline(p["x"], p["top"], p["bottom"], p["r"], p["r"], seg=8)
    inner = outline(fr["x"], fr["top"], fr["bottom"], fr["r"], fr["r"], seg=8)
    objs.append(ring("Panel", outer, inner, B["panelTop"], B["face"] - 0.01, B["frameTop"], "Print", "PanelSide"))
    lc = LAYOUT["lcd"]
    lcd_pts = outline(lc["x"], lc["top"], lc["bottom"], lc["r"], lc["r"], seg=8)
    objs.append(ring("Frame", inner, lcd_pts, B["frameTop"], B["frameTop"], B["lcdZ"], "Frame", "Frame"))
    objs.append(lcd("Lcd", lc, B["lcdZ"]))

    keys = [key(k) for k in LAYOUT["keys"]]
    objs += keys
    return objs, keys


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_materials="EXPORT", export_texcoords=True, export_normals=True)
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def preview(objs, keys):
    """A contact sheet: the keys' tops take their colour role (the site paints the real print), from four views."""
    for k in keys:
        k.data.materials[0] = k.data.materials[1]
    lo_mat = K.MATS["FaceSide"]
    for o in objs:
        if o.name in ("Face", "Panel") and o.data.materials[0].name == "Print":
            o.data.materials[0] = lo_mat if o.name == "Face" else K.MATS["PanelSide"]
    cache = os.path.join(D.REPO, ".cache", "v5", "fina-tiles")
    os.makedirs(cache, exist_ok=True)
    st = K.Studio(samples=64, exposure=0.5)
    meshes = [o for o in objs if o.type == "MESH"]
    shots = [
        ("01  three-quarter front", dict(az=24, el=48)),
        ("02  top", dict(az=0, el=89)),
        ("03  side, low", dict(az=90, el=8)),
        ("04  keys close-up", dict(az=18, el=40, box=((-3.4, -7.0, 1.0), (3.4, -0.5, 1.6)))),
        ("05  display close-up", dict(az=10, el=55, box=((-3.6, 2.2, 1.1), (3.6, 7.0, 1.4)))),
        ("06  bottom corner", dict(az=-150, el=20)),
    ]
    paths = []
    for i, (label, kw) in enumerate(shots):
        paths.append(st.shoot(meshes, os.path.join(cache, f"{i + 1:02d}.png"), size=(640, 520), label=label, **kw))
    K.compose(paths, os.path.join(D.REPO, ".cache", "v5", "fina-calculator-sheet.png"), cols=3)


def main():
    argv = D.args()
    objs, keys = build()
    tris = sum(K.tris(o) for o in objs if o.type == "MESH")
    print(f"CALCULATOR {len(objs)} objects, {len(keys)} keys, {tris} tris")
    raw = os.path.join(D.REPO, ".cache", "v5", "models", "fina-calculator.glb")
    if "--no-export" not in argv:
        export(objs, raw)
        K.compress(raw, os.path.join(D.REPO, "public", "v5", "models", "fina-calculator.glb"))
    if "--preview" in argv:
        preview(objs, keys)


main()

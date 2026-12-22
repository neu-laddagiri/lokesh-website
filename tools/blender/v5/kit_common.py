"""
Shared helpers for the v5 model kits (the Costco kit and the map pin).

- P: a bmesh under construction for one piece of a part (boxes, prisms, cylinders, bars, lofts, spheres).
- piece(): turns a P into an object, applies its bevel, and marks hard edges by angle.
- finish(): joins the pieces into one object and bakes weighted normals, so big faces stay flat and the
  small bevels read as rounded edges.
- contact_sheet(): renders every part in its own tile, framed to fit and lit like
  desk_common.studio_preview (the rig is scaled to each part), labels it, and pastes the tiles into one PNG.

Blender is Z-up; the glTF exporter writes Y-up. Materials are named by role so the site can swap its own.
"""

import math
import os
import shutil
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402

REPO = D.REPO
MATS = {}

# Role materials. Every one differs from the others, or gltf-transform's dedup() would merge them by value.
ROLES = {
    "White": dict(color="#f1efe9", roughness=0.62),
    "Graphite": dict(color="#4a4e55", roughness=0.46, metallic=0.25),
    "Concrete": dict(color="#cdc8bd", roughness=0.9),
    "Glass": dict(color="#7c96a5", roughness=0.07),
    "Solar": dict(color="#1b2537", roughness=0.16, metallic=0.2),
    "Rubber": dict(color="#252629", roughness=0.92),
    "Accent": dict(color="#f2b31a", roughness=0.42),
    "Metal": dict(color="#b8bcc1", roughness=0.3, metallic=1.0),
}


def make_materials(roles=ROLES):
    for name, s in roles.items():
        MATS[name] = D.material(
            name,
            D.srgb(s["color"]),
            metallic=s.get("metallic", 0.0),
            roughness=s.get("roughness", 0.5),
            coat=s.get("coat", 0.0),
            coat_roughness=s.get("coat_roughness", 0.05),
        )
    return MATS


# ---------- geometry ----------


def frame(d, up=None):
    """Two unit vectors perpendicular to d (and each other)."""
    d = Vector(d).normalized()
    up = Vector(up) if up is not None else Vector((0, 0, 1))
    if abs(d.dot(up.normalized())) > 0.999:
        up = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
    a = d.cross(up).normalized()
    b = a.cross(d).normalized()
    return a, b


def _map(axis, u, v, a):
    if axis == "Z":
        return (u, v, a)
    if axis == "X":
        return (a, u, v)
    return (u, a, v)  # "Y": profile in (x, z)


def rrect(w, h, r, seg=3, cx=0.0, cy=0.0):
    """A rounded rectangle, counter-clockwise, as 2D points."""
    pts = []
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    for qx, qy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        ox, oy = cx + qx * (w / 2 - r), cy + qy * (h / 2 - r)
        for i in range(seg + 1):
            t = math.radians(a0 + 90 * i / seg)
            pts.append((ox + r * math.cos(t), oy + r * math.sin(t)))
    return pts


class P:
    """One piece: a bmesh plus the roles its faces use."""

    def __init__(self, *roles):
        self.bm = bmesh.new()
        self.roles = list(roles)

    def mi(self, role):
        if role is None:
            return 0
        if role not in self.roles:
            self.roles.append(role)
        return self.roles.index(role)

    def _done(self, faces, role, fix=True):
        if fix and faces:
            bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        i = self.mi(role)
        for f in faces:
            f.material_index = i
        return faces

    def prism(self, pts, a0, a1, axis="Z", role=None, caps=(True, True), fix=True):
        bm = self.bm
        lo = [bm.verts.new(_map(axis, u, v, a0)) for u, v in pts]
        hi = [bm.verts.new(_map(axis, u, v, a1)) for u, v in pts]
        n = len(pts)
        faces = [bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])) for i in range(n)]
        if caps[0]:
            faces.append(bm.faces.new(lo[::-1]))
        if caps[1]:
            faces.append(bm.faces.new(hi))
        return self._done(faces, role, fix)

    def box(self, x0, x1, y0, y1, z0, z1, role=None, bottom=True, top=True):
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        return self.prism(pts, z0, z1, "Z", role, caps=(bottom, top))

    def boxc(self, cx, cy, cz, sx, sy, sz, role=None, bottom=True, top=True):
        return self.box(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2, role, bottom, top)

    def ring_pts(self, base, d, r, n, ry=None, phase=0.0, up=None):
        a, b = frame(d, up)
        ry = r if ry is None else ry
        return [base + a * (r * math.cos(phase + 2 * math.pi * i / n)) + b * (ry * math.sin(phase + 2 * math.pi * i / n)) for i in range(n)]

    def cyl(self, base, r, h, n=16, axis=(0, 0, 1), r2=None, caps=(True, True), role=None, phase=None, ry=None, up=None):
        """A cylinder (or frustum) from base along axis for length h."""
        base, d = Vector(base), Vector(axis).normalized()
        phase = math.pi / n if phase is None else phase
        r2 = r if r2 is None else r2
        k = r2 / r
        lo = self.ring_pts(base, d, r, n, ry, phase, up)
        hi = self.ring_pts(base + d * h, d, r2, n, None if ry is None else ry * k, phase, up)
        return self.loft([lo, hi], caps=caps, role=role)

    def bar(self, p0, p1, w, h=None, up=None, n=4, caps=False, role=None):
        """A bar between two points: square/rectangular (n=4) or round (n>4) section."""
        p0, p1 = Vector(p0), Vector(p1)
        d = (p1 - p0).normalized()
        a, b = frame(d, up)
        h = w if h is None else h
        if n == 4:
            ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            lo = [p0 + a * (x * w / 2) + b * (y * h / 2) for x, y in ring]
        else:
            lo = [p0 + a * (w / 2 * math.cos(2 * math.pi * i / n + math.pi / n)) + b * (h / 2 * math.sin(2 * math.pi * i / n + math.pi / n)) for i in range(n)]
        hi = [p + (p1 - p0) for p in lo]
        return self.loft([lo, hi], caps=(caps, caps), role=role)

    def loft(self, rings, caps=(True, True), role=None, closed=True, fix=True):
        bm = self.bm
        rows = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
        n = len(rows[0])
        faces = []
        for A, B in zip(rows[:-1], rows[1:]):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                faces.append(bm.faces.new((A[i], A[j], B[j], B[i])))
        if caps[0]:
            faces.append(bm.faces.new(rows[0][::-1]))
        if caps[1]:
            faces.append(bm.faces.new(rows[-1]))
        return self._done(faces, role, fix)

    def tube(self, path, r, n=6, caps=(True, True), role=None, ry=None, radii=None):
        """Sweep a round (or elliptical) section along a polyline, with parallel-transported frames (no twist).
        radii: optional per-point scale of the section (for tapers)."""
        path = [Vector(p) for p in path]
        ry = r if ry is None else ry
        radii = radii or [1.0] * len(path)
        rings = []
        a = None
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if a is None:
                a, _ = frame(t)
            else:
                a = (a - t * a.dot(t)).normalized()
            b = t.cross(a).normalized()
            sc = radii[i]
            rings.append([p + a * (sc * r * math.cos(2 * math.pi * k / n)) + b * (sc * ry * math.sin(2 * math.pi * k / n)) for k in range(n)])
        return self.loft(rings, caps=caps, role=role)

    def quad(self, pts, role=None):
        f = self.bm.faces.new([self.bm.verts.new(Vector(p)) for p in pts])
        return self._done([f], role, fix=False)

    def uvsphere(self, centre, radii, seg=8, rings=5, role=None):
        M = Matrix.Translation(Vector(centre)) @ Matrix.Diagonal((*radii, 1.0))
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=M)
        faces = list({f for v in res["verts"] for f in v.link_faces})
        return self._done(faces, role)

    def geodesic(self, centre, radii, freq=3, role=None, rot=None):
        """A frequency-n geodesic sphere (20 * n^2 triangles), stretched to radii."""
        t = (1 + 5 ** 0.5) / 2
        V0 = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
              (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
        F0 = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6),
              (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10),
              (8, 6, 7), (9, 8, 1)]
        R = rot if rot is not None else Vector(V0[5]).normalized().rotation_difference(Vector((0, 0, 1))).to_matrix()
        c = Vector(centre)
        cache = {}

        def vert(p):
            p = (R @ p).normalized()
            key = (round(p.x, 5), round(p.y, 5), round(p.z, 5))
            if key not in cache:
                cache[key] = self.bm.verts.new(c + Vector((p.x * radii[0], p.y * radii[1], p.z * radii[2])))
            return cache[key]

        faces = []
        for i, j, k in F0:
            A, B, C = Vector(V0[i]), Vector(V0[j]), Vector(V0[k])

            def g(a, b):
                return vert(A + (B - A) * (a / freq) + (C - A) * (b / freq))

            for a in range(freq):
                for b in range(freq - a):
                    faces.append(self.bm.faces.new((g(a, b), g(a + 1, b), g(a, b + 1))))
                    if b < freq - a - 1:
                        faces.append(self.bm.faces.new((g(a + 1, b), g(a + 1, b + 1), g(a, b + 1))))
        return self._done(faces, role)

    def weights(self, pred, w=1.0):
        """Bevel weight on the edges where pred(edge) is true (for limit='WEIGHT' bevels)."""
        lay = self.bm.edges.layers.float.get("bevel_weight_edge") or self.bm.edges.layers.float.new("bevel_weight_edge")
        for e in self.bm.edges:
            if pred(e):
                e[lay] = w


def along(axis, tol=0.995):
    """Edge predicate: the edge runs along a world axis."""
    k = "XYZ".index(axis)

    def pred(e):
        d = e.verts[1].co - e.verts[0].co
        return d.length > 1e-9 and abs(d.normalized()[k]) > tol

    return pred


def piece(p, name="piece", bevel=None, segs=2, limit="ANGLE", angle=30, smooth=35, profile=0.5, clamp=True, mat_sharp=False):
    """A P to an object: optional bevel (applied), then hard edges above `smooth` degrees (and, with mat_sharp, where
    the material changes), all faces smooth."""
    me = bpy.data.meshes.new(name)
    p.bm.normal_update()
    p.bm.to_mesh(me)
    p.bm.free()
    ob = D.link(bpy.data.objects.new(name, me))
    for r in p.roles:
        me.materials.append(MATS[r])
    if bevel:
        m = ob.modifiers.new("Bevel", "BEVEL")
        m.width = bevel
        m.segments = segs
        m.limit_method = limit
        m.angle_limit = math.radians(angle)
        m.use_clamp_overlap = clamp
        m.profile = profile
        m.miter_outer = "MITER_ARC"
        D.apply_all(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(smooth)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) < lim
        if mat_sharp and e.smooth and e.link_faces[0].material_index != e.link_faces[1].material_index:
            e.smooth = False
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def finish(name, objs, normals="weighted"):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    if normals == "weighted":
        m = ob.modifiers.new("WN", "WEIGHTED_NORMAL")
        m.mode = "FACE_AREA"
        m.weight = 50
        m.keep_sharp = True
        D.apply_all(ob)
    ob.data.validate()
    return ob


def soft_facets(ob, pick, blend=0.5):
    """Custom normals that keep each facet readable but soft: a blend of the face normal and the smooth vertex normal,
    on the polygons pick(poly) selects. Other corners keep their current normals."""
    me = ob.data
    vn = {}
    for p in me.polygons:
        if pick(p):
            for v in p.vertices:
                vn[v] = vn.get(v, Vector()) + p.normal * p.area
    cur = [Vector(c.vector) for c in me.corner_normals]
    out = []
    for p in me.polygons:
        sel = pick(p)
        for li in p.loop_indices:
            if sel:
                v = me.loops[li].vertex_index
                out.append((p.normal * blend + vn[v].normalized() * (1 - blend)).normalized())
            else:
                out.append(cur[li])
    me.normals_split_custom_set([tuple(n) for n in out])


def catmull(pts, per=4):
    """A Catmull-Rom spline through pts, `per` samples per span."""
    pts = [Vector(p) for p in pts]
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(per):
            t = k / per
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    out.append(pts[-1])
    return out


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def bounds(objs):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


# ---------- export ----------


def export(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
    )
    print("EXPORTED", path, os.path.getsize(path), "bytes")


def compress(src, dst):
    node = shutil.which("node")
    if not node:
        print("node not found: run  node tools/v5/compress.mjs", src, dst)
        return
    r = subprocess.run([node, os.path.join("tools", "v5", "compress.mjs"), src, dst], cwd=REPO, capture_output=True, text=True)
    print(r.stdout.strip(), r.stderr.strip())


# ---------- contact sheet ----------

STAMP_OFF = ["use_stamp_camera", "use_stamp_date", "use_stamp_filename", "use_stamp_frame", "use_stamp_frame_range",
             "use_stamp_hostname", "use_stamp_labels", "use_stamp_lens", "use_stamp_marker", "use_stamp_memory",
             "use_stamp_render_time", "use_stamp_scene", "use_stamp_sequencer_strip", "use_stamp_time"]


class Studio:
    """studio_preview's rig (grey world, paper floor, key + fill area lights, 85 mm camera), rescaled per subject."""

    REF = 30.0  # studio_preview lights a desk object about this big

    def __init__(self, samples=64, exposure=0.0):
        self.scn = D.gpu_cycles(samples)
        scn = self.scn
        scn.render.film_transparent = False
        scn.view_settings.view_transform = "AgX"
        scn.view_settings.exposure = exposure
        scn.render.image_settings.file_format = "PNG"
        scn.render.image_settings.color_mode = "RGB"
        world = bpy.data.worlds.new("Studio")
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.82, 1)
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
        scn.world = world
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
        self.floor = bpy.context.active_object
        self.floor.name = "StudioFloor"
        D.assign(self.floor, D.material("Desk", D.srgb("#e8e6df"), roughness=0.85))
        self.key = D.link(bpy.data.objects.new("Key", bpy.data.lights.new("Key", "AREA")))
        self.key.rotation_euler = (math.radians(40), 0, math.radians(-40))
        self.fill = D.link(bpy.data.objects.new("Fill", bpy.data.lights.new("Fill", "AREA")))
        self.fill.rotation_euler = (math.radians(-35), math.radians(30), 0)
        self.cam = D.link(bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")))
        self.cam.data.lens = 85
        scn.camera = self.cam

    def shoot(self, objs, path, size=(480, 380), az=38, el=26, label=None, margin=0.84, floor=True, box=None, floor_z=None):
        """Render objs framed to fit (or to fit box = (lo, hi), for close-ups). The floor sits at their lowest point
        unless floor_z is given."""
        scn = self.scn
        scn.render.resolution_x, scn.render.resolution_y = size
        lo, hi = bounds(objs)
        flo = lo.z if floor_z is None else floor_z
        if box:
            lo, hi = Vector(box[0]), Vector(box[1])
        c = (lo + hi) / 2
        span = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, 1e-3)
        k = span / self.REF
        base = Vector((c.x, c.y, flo))
        self.floor.hide_render = not floor
        self.floor.location = base
        self.floor.scale = (400 * k, 400 * k, 1)
        self.key.location = base + Vector((-60, -70, 90)) * k
        self.key.data.size = 60 * k
        self.key.data.energy = 9000 * k * k
        self.fill.location = base + Vector((70, 40, 60)) * k
        self.fill.data.size = 80 * k
        self.fill.data.energy = 2500 * k * k
        # Camera: fixed direction, distance and lens shift solved so the box fills the frame.
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        q = d.to_track_quat("Z", "Y")
        self.cam.rotation_euler = q.to_euler()
        R = q.to_matrix()
        Rt = R.transposed()
        cam = self.cam.data
        cam.sensor_fit = "AUTO"
        tx = (cam.sensor_width / 2) / cam.lens
        aspect = size[0] / size[1]
        if aspect >= 1:
            tx_, ty_ = tx, tx / aspect
        else:
            tx_, ty_ = tx * aspect, tx
        corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
        r = span * 4
        for _ in range(8):
            loc = c + d * r
            us, vs = [], []
            for p in corners:
                v = Rt @ (p - loc)
                us.append(v.x / -v.z)
                vs.append(v.y / -v.z)
            s = max((max(us) - min(us)) / 2 / (margin * tx_), (max(vs) - min(vs)) / 2 / (margin * ty_))
            r *= s
        loc = c + d * r
        us, vs = [], []
        for p in corners:
            v = Rt @ (p - loc)
            us.append(v.x / -v.z)
            vs.append(v.y / -v.z)
        self.cam.location = loc
        big = max(tx_, ty_)
        cam.shift_x = (max(us) + min(us)) / 2 / (2 * big)
        cam.shift_y = (max(vs) + min(vs)) / 2 / (2 * big)
        cam.clip_start = r * 0.005
        cam.clip_end = r * 20
        rd = scn.render
        rd.use_stamp = bool(label)
        if label:
            for at in STAMP_OFF:
                if hasattr(rd, at):
                    setattr(rd, at, False)
            rd.use_stamp_note = True
            rd.stamp_note_text = label
            rd.stamp_font_size = max(12, int(size[1] * 0.04))
            rd.stamp_foreground = (0.1, 0.1, 0.1, 1)
            rd.stamp_background = (0.97, 0.97, 0.95, 0.85)
        rd.filepath = path
        bpy.ops.render.render(write_still=True)
        return path


def compose(paths, out, cols, gap=4, bg=0.97):
    """Paste equal-sized tiles into a grid, left to right, top to bottom."""
    imgs = [bpy.data.images.load(p, check_existing=False) for p in paths]
    w, h = imgs[0].size
    rows = math.ceil(len(imgs) / cols)
    W, H = cols * w + (cols + 1) * gap, rows * h + (rows + 1) * gap
    sheet = np.full((H, W, 4), bg, dtype=np.float32)
    sheet[..., 3] = 1
    for i, im in enumerate(imgs):
        px = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(h, w, 4)
        r, c = divmod(i, cols)
        y0 = H - gap - (r + 1) * h - r * gap  # pixel rows run bottom-up
        x0 = gap + c * (w + gap)
        sheet[y0 : y0 + h, x0 : x0 + w] = px
        bpy.data.images.remove(im)
    img = bpy.data.images.new("sheet", W, H, alpha=False)
    img.pixels.foreach_set(sheet.ravel())
    img.filepath_raw = out
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    print("SHEET", out, W, "x", H)

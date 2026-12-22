"""
His laptop: ASUS ROG Zephyrus G14 (2025, GA403), Platinum White. No logos or words anywhere.

Sizes: ASUS's spec page (31.1 x 22.0 x 1.59-1.63 cm) and its product photos (keyboard, trackpad, grilles, the lid's
diagonal light strip). The keyboard comes from src/components/v5/laptop/keyboard.json, shared with the site.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_laptop.py -- [--preview]

1 unit = 1 cm, Z up, resting on Z = 0, the front edge toward -Y, the hinge at +Y. Parts the site moves or paints are
their own objects:
  Base, Feet, Well, Trackpad, Power, GrilleL/GrilleR (dot texture painted by the site), Ports
  Key_<code>   one per key; top faces share a planar UV over the keyboard (the site paints all legends at once)
  Lid          origin on the hinge axis, modelled closed; rotate about X to open
    Bezel, Screen (UV 0..1, v up the screen when open), Slash (LED dashes, UV.x = position along the strip)
"""

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from desk_common import REPO, link, material, reset, srgb, studio_preview  # noqa: E402

W, D = 31.1, 22.0
FEET = 0.1
DECK = 0.98  # top of the base
LID_T = 0.6
HINGE_Y = 10.55
LAYOUT = json.load(open(os.path.join(REPO, "src", "components", "v5", "laptop", "keyboard.json"), encoding="utf8"))
PITCH = LAYOUT["pitch"]
GAP = LAYOUT["gap"]
KB_W = 14.5 * PITCH
KB_D = 6.32 * PITCH
KB_X0 = -KB_W / 2
KB_Y0 = 9.33  # back edge of the media row


def mats():
    return {
        "Shell": material("Shell", srgb("#e7e7e4"), metallic=0.55, roughness=0.34),
        "Keycap": material("Keycap", srgb("#f4f4f1"), roughness=0.55),
        "KeycapSide": material("KeycapSide", srgb("#e4e4e0"), roughness=0.6),
        "Well": material("Well", srgb("#d9d9d5"), roughness=0.7),
        "Trackpad": material("Trackpad", srgb("#ecece9"), roughness=0.22, coat=0.6),
        "Bezel": material("Bezel", srgb("#0d0d0f"), roughness=0.12, coat=1.0),
        "Screen": material("Screen", srgb("#101418"), roughness=0.08, coat=1.0),
        "Slash": material("Slash", srgb("#f2f2f2"), roughness=0.3),
        "SlashHousing": material("SlashHousing", srgb("#9a9a98"), metallic=0.4, roughness=0.4),
        "Grille": material("Grille", srgb("#dededa"), metallic=0.4, roughness=0.45),
        "Feet": material("Feet", srgb("#cfcfcb"), roughness=0.8),
        "Port": material("Port", srgb("#1a1a1c"), roughness=0.5),
        "Power": material("Power", srgb("#dcdcd8"), metallic=0.5, roughness=0.3),
        "PowerRing": material("PowerRing", srgb("#b9b9b6"), metallic=0.6, roughness=0.3),
        "Plaque": material("Plaque", srgb("#cfcfcc"), metallic=0.7, roughness=0.22),
        "Board": material("Board", srgb("#1d2420"), roughness=0.55),
        "Silicon": material("Silicon", srgb("#3a3f46"), metallic=0.6, roughness=0.18),
        "Chip": material("Chip", srgb("#141416"), roughness=0.45),
        "Copper": material("Copper", srgb("#c47a4a"), metallic=1.0, roughness=0.3),
        "Fan": material("Fan", srgb("#2a2b2e"), roughness=0.5),
        "Battery": material("Battery", srgb("#2c2e33"), roughness=0.6),
        "Label": material("Label", srgb("#e9e9e4"), roughness=0.7),
        "Pcb": material("Pcb", srgb("#1f3a2a"), roughness=0.5),
    }


def rounded_box(name, w, d, h, r_plan, r_top=0.0, r_bottom=0.0, segs=10, z0=0.0, x=0.0, y=0.0):
    """A box with rounded plan corners (r_plan), then rounded top and bottom edges."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z0 + h / 2), verts=bm.verts)
    bm.edges.ensure_lookup_table()
    vertical = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().z) > 0.99]
    if r_plan > 0:
        bmesh.ops.bevel(bm, geom=vertical, offset=r_plan, segments=segs, affect="EDGES", profile=0.5)
    top_z = z0 + h
    if r_top > 0:
        top = [e for e in bm.edges if abs(e.verts[0].co.z - top_z) < 1e-4 and abs(e.verts[1].co.z - top_z) < 1e-4]
        bmesh.ops.bevel(bm, geom=top, offset=r_top, segments=max(3, segs // 2), affect="EDGES", profile=0.5)
    if r_bottom > 0:
        bot = [e for e in bm.edges if abs(e.verts[0].co.z - z0) < 1e-4 and abs(e.verts[1].co.z - z0) < 1e-4]
        bmesh.ops.bevel(bm, geom=bot, offset=r_bottom, segments=max(3, segs // 2), affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    for p in me.polygons:
        p.use_smooth = True
    return ob


def assign(ob, *names, M):
    for n in names:
        ob.data.materials.append(M[n])


def plane(name, w, d, x, y, z, normal_down=False):
    bm = bmesh.new()
    s = -1 if normal_down else 1
    vs = [bm.verts.new((x - w / 2, y - d / 2, z)), bm.verts.new((x + w / 2, y - d / 2, z)), bm.verts.new((x + w / 2, y + d / 2, z)), bm.verts.new((x - w / 2, y + d / 2, z))]
    f = bm.faces.new(vs if s > 0 else list(reversed(vs)))
    uv = bm.loops.layers.uv.verify()
    for lp in f.loops:
        co = lp.vert.co
        lp[uv].uv = ((co.x - (x - w / 2)) / w, (co.y - (y - d / 2)) / d)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def build():
    reset()
    M = mats()
    objs = []

    # ---------- the base ----------
    # The base in two shells that meet at a seam: the top case (deck) and the bottom cover, so it comes apart.
    SEAM = 0.42
    base = rounded_box("Base", W, D, DECK - SEAM, r_plan=0.95, r_top=0.12, r_bottom=0.0, segs=12, z0=SEAM)
    assign(base, "Shell", M=M)
    objs.append(base)
    cover = rounded_box("BottomCover", W, D, SEAM - FEET, r_plan=0.95, r_top=0.0, r_bottom=0.32, segs=12, z0=FEET)
    assign(cover, "Shell", M=M)
    objs.append(cover)

    # Two long rubber feet, front and back.
    for i, yy in enumerate((-D / 2 + 1.6, D / 2 - 1.6)):
        f = rounded_box(f"Foot{i}", W - 6, 0.7, FEET + 0.05, r_plan=0.34, r_top=0.0, r_bottom=0.04, segs=6, z0=0.0, y=yy)
        assign(f, "Feet", M=M)
        objs.append(f)

    # The keyboard well: a slightly darker plate under the keys, showing in the gaps.
    well = rounded_box("Well", KB_W + 0.35, KB_D + 0.35, 0.02, r_plan=0.25, z0=DECK - 0.005, y=KB_Y0 - KB_D / 2)
    assign(well, "Well", M=M)
    objs.append(well)

    # Speaker grilles either side of the keyboard (the site paints the perforations).
    for side, xx in (("L", -14.6), ("R", 14.6)):
        g = plane(f"Grille{side}", 1.25, 10.3, xx, 2.95, DECK + 0.003)
        assign(g, "Grille", M=M)
        objs.append(g)

    # Trackpad: 12.7 x 7.8 cm, just under the keyboard.
    tp = rounded_box("Trackpad", 12.7, 7.8, 0.03, r_plan=0.45, z0=DECK - 0.012, y=-2.5 - 3.9)
    assign(tp, "Trackpad", M=M)
    objs.append(tp)

    # Power key (top right): a round fingerprint button inside a hexagon frame, as on the 2025 G14.
    px, py = 11.0, 9.1
    pw = rounded_box("Power", 1.05, 1.05, 0.05, r_plan=0.52, r_top=0.02, segs=16, z0=DECK - 0.01, x=px, y=py)
    assign(pw, "Power", M=M)
    objs.append(pw)
    hb = bmesh.new()
    outer, inner = 0.82, 0.68
    ring_o = [hb.verts.new((px + outer * math.cos(math.pi / 6 + k * math.pi / 3), py + outer * math.sin(math.pi / 6 + k * math.pi / 3), DECK + 0.004)) for k in range(6)]
    ring_i = [hb.verts.new((px + inner * math.cos(math.pi / 6 + k * math.pi / 3), py + inner * math.sin(math.pi / 6 + k * math.pi / 3), DECK + 0.004)) for k in range(6)]
    for k in range(6):
        hb.faces.new((ring_o[k], ring_o[(k + 1) % 6], ring_i[(k + 1) % 6], ring_i[k]))
    me = bpy.data.meshes.new("PowerRing")
    hb.to_mesh(me)
    hb.free()
    ring = link(bpy.data.objects.new("PowerRing", me))
    assign(ring, "PowerRing", M=M)
    objs.append(ring)

    # Ports: left (power, HDMI, USB-C, USB-A, audio) and right (microSD, USB-A, USB-C), as dark inserts.
    ports = bmesh.new()
    def port(x, y, w, h, z=0.55):
        a = 0.02
        for vs in (
            [(x - a, y - w / 2, z - h / 2), (x - a, y + w / 2, z - h / 2), (x - a, y + w / 2, z + h / 2), (x - a, y - w / 2, z + h / 2)],
        ):
            ports.faces.new([ports.verts.new(v) for v in (vs if x > 0 else list(reversed(vs)))])
    for y, w, h in ((6.5, 0.7, 0.32), (4.2, 1.5, 0.45), (2.2, 0.85, 0.3), (0.2, 1.25, 0.45), (-2.2, 0.45, 0.45)):
        port(-W / 2 + 0.0, y, w, h)
    for y, w, h in ((-1.0, 1.1, 0.2), (1.4, 1.25, 0.45), (3.6, 0.85, 0.3)):
        port(W / 2 - 0.0, y, w, h)
    me = bpy.data.meshes.new("Ports")
    ports.to_mesh(me)
    ports.free()
    po = link(bpy.data.objects.new("Ports", me))
    assign(po, "Port", M=M)
    objs.append(po)

    # ---------- keys ----------
    keys = []
    for row in LAYOUT["rows"]:
        rh = row["h"]
        for k in row["keys"]:
            kh = k.get("h", rh)
            dy = k.get("dy", 0.0)
            w = k["w"] * PITCH - GAP
            d = kh * PITCH - GAP
            cx = KB_X0 + (k["x"] + k["w"] / 2) * PITCH
            cy = KB_Y0 - (row["y"] + dy + kh / 2) * PITCH
            h = 0.12
            ob = rounded_box(f"Key_{k['code']}", w, d, h, r_plan=min(0.16, w / 4, d / 4), r_top=0.035, segs=6, z0=DECK, x=cx, y=cy)
            ob.data.materials.append(M["Keycap"])
            ob.data.materials.append(M["KeycapSide"])
            # Tops: material 0 and a planar UV over the whole keyboard (u across, v from front to back).
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            uv = bm.loops.layers.uv.verify()
            for f in bm.faces:
                top = f.normal.z > 0.6
                f.material_index = 0 if top else 1
                for lp in f.loops:
                    co = lp.vert.co
                    lp[uv].uv = ((co.x - KB_X0) / KB_W, (co.y - (KB_Y0 - KB_D)) / KB_D)
            bm.to_mesh(ob.data)
            bm.free()
            # Origin at the key's centre bottom, so the site presses it along -Z.
            ob.data.transform(Matrix.Translation((-cx, -cy, -DECK)))
            ob.location = (cx, cy, DECK)
            keys.append(ob)
    objs += keys

    # ---------- inside: between the bottom cover and the top case ----------
    inside = []

    def part(name, w, d, h, x, y, z0, mat, r=0.05, rt=0.02):
        ob = rounded_box(name, w, d, h, r_plan=r, r_top=rt, segs=4, z0=z0, x=x, y=y)
        assign(ob, mat, M=M)
        inside.append(ob)
        return ob

    floor = FEET + 0.12
    # The battery across the front half (73 Wh).
    part("Battery", 24.0, 8.6, 0.55, 0, -5.6, floor, "Battery", r=0.3)
    part("BatteryLabel", 9.0, 3.2, 0.01, -5.0, -5.6, floor + 0.55, "Label", r=0.1, rt=0.0)
    # The main board across the back half.
    board_z = floor + 0.05
    part("Board", 22.5, 8.2, 0.12, 0, 5.3, board_z, "Board", r=0.25)
    top = board_z + 0.12
    # CPU and GPU packages with their dies.
    part("CpuPkg", 2.6, 2.2, 0.08, -4.2, 5.0, top, "Pcb")
    part("CpuDie", 1.5, 1.1, 0.05, -4.2, 5.0, top + 0.08, "Silicon")
    part("GpuPkg", 3.2, 3.2, 0.08, 3.6, 5.2, top, "Pcb")
    part("GpuDie", 2.0, 2.0, 0.05, 3.6, 5.2, top + 0.08, "Silicon")
    # Soldered memory: four packages beside the CPU.
    for i, (mx, my) in enumerate(((-7.6, 6.6), (-7.6, 4.6), (-1.2, 7.4), (-1.2, 2.6))):
        part(f"Ram{i}", 1.4, 1.2, 0.09, mx, my, top, "Chip")
    # Two fans at the back corners, with copper fin stacks behind them and heat pipes from the chips.
    for side, fx in (("L", -9.6), ("R", 10.0)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=2.9, depth=0.42, location=(fx, 5.6, top + 0.21))
        housing_f = bpy.context.active_object
        housing_f.name = f"Fan{side}"
        assign(housing_f, "Fan", M=M)
        inside.append(housing_f)
        # Blades: thin curved slats around a hub.
        hub_r = 0.9
        for k in range(17):
            ang = k / 17 * math.tau
            bpy.ops.mesh.primitive_cube_add(size=1, location=(fx + math.cos(ang) * 1.85, 5.6 + math.sin(ang) * 1.85, top + 0.36))
            blade = bpy.context.active_object
            blade.scale = (1.85, 0.07, 0.05)
            blade.rotation_euler = (0, 0, ang + 0.55)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            blade.name = f"Blade{side}{k}"
            assign(blade, "Fan", M=M)
            inside.append(blade)
        # The hub's top stays under the deck (it showed between the keys when it reached 1.01 cm).
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=hub_r, depth=0.12, location=(fx, 5.6, top + 0.4))
        hub = bpy.context.active_object
        hub.name = f"Hub{side}"
        assign(hub, "Fan", M=M)
        inside.append(hub)
        part(f"Fins{side}", 5.6, 0.9, 0.55, fx, 9.6, top, "Copper", r=0.05, rt=0.0)
    # Heat pipes: flattened copper tubes from the dies to the fin stacks.
    def pipe(name, pts, z):
        cu = bpy.data.curves.new(name, "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = 0.16
        cu.bevel_resolution = 3
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (px, py) in enumerate(pts):
            sp.points[i].co = (px, py, z, 1)
        ob = link(bpy.data.objects.new(name, cu))
        ob.scale = (1, 1, 0.45)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bpy.data.objects.remove(ob)
        out = link(bpy.data.objects.new(name, me))
        out.scale = (1, 1, 0.45)
        out.location.z = z * (1 - 0.45)
        assign(out, "Copper", M=M)
        inside.append(out)
    pz = top + 0.2
    pipe("PipeA", [(-4.2, 5.0), (-6.5, 7.2), (-9.6, 9.3)], pz)
    pipe("PipeB", [(3.6, 5.2), (0.0, 6.8), (-6.0, 8.6), (-9.0, 9.4)], pz)
    pipe("PipeC", [(3.6, 5.2), (7.0, 7.6), (10.0, 9.3)], pz)
    pipe("PipeD", [(-4.2, 5.0), (1.5, 8.2), (9.4, 9.5)], pz)
    # The SSD (M.2 2280) and the Wi-Fi card (M.2 2230).
    part("Ssd", 2.2, 8.0, 0.1, -12.6, 2.2, floor + 0.05, "Pcb", r=0.08)
    for i in range(3):
        part(f"SsdChip{i}", 1.6, 1.4 if i else 2.0, 0.12, -12.6, 4.6 - i * 2.4, floor + 0.15, "Chip")
    part("Wifi", 2.2, 3.0, 0.1, 12.6, 1.0, floor + 0.05, "Pcb", r=0.08)
    part("WifiShield", 1.8, 1.9, 0.08, 12.6, 1.2, floor + 0.15, "Power")
    # Speakers by the front corners.
    part("SpeakerL", 3.0, 1.6, 0.4, -13.2, -8.6, floor, "Fan", r=0.2)
    part("SpeakerR", 3.0, 1.6, 0.4, 13.2, -8.6, floor, "Fan", r=0.2)
    objs += inside

    # Anchors for the words on the parts (the home page names each part as it lands; /projects when it comes apart).
    anchors = {}
    for key, (ax, ay, az) in {
        "Cpu": (-4.2, 5.0, top + 0.2),
        "Gpu": (3.6, 5.2, top + 0.2),
        "Ram": (-7.6, 6.6, top + 0.15),
        "Ssd": (-12.6, 2.2, floor + 0.3),
        "Wifi": (12.6, 1.0, floor + 0.3),
        "Battery": (0, -5.6, floor + 0.6),
        "Fans": (10.0, 5.6, top + 0.6),
        "Cooling": (-2.0, 8.4, top + 0.4),
        "Speakers": (-13.2, -8.6, floor + 0.45),
        "Board": (8.0, 3.2, top + 0.05),
    }.items():
        e = link(bpy.data.objects.new(f"Anchor_{key}", None))
        e.location = (ax, ay, az)
        anchors[key] = e
    objs += list(anchors.values())

    bpy.context.view_layer.update()

    def parent_keep(child, parent):
        mw = child.matrix_world.copy()
        child.parent = parent
        child.matrix_world = mw

    def centre_of(members):
        lo = Vector((1e9, 1e9, 1e9))
        hi = Vector((-1e9, -1e9, -1e9))
        for m in members:
            if m.type != "MESH":
                continue
            for c in m.bound_box:
                w = m.matrix_world @ Vector(c)
                lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)))
                hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
        return (lo + hi) / 2

    def part_group(name, members, extra=()):
        """A part the site flies in on its own: an empty at its centre, its meshes (and anchors) under it."""
        g = link(bpy.data.objects.new(f"Part_{name}", None))
        g.location = centre_of(members)
        bpy.context.view_layer.update()
        for m in list(members) + list(extra):
            parent_keep(m, g)
        objs.append(g)
        return g

    def group(name, members):
        g = link(bpy.data.objects.new(name, None))
        bpy.context.view_layer.update()
        for m in members:
            parent_keep(m, g)
        objs.append(g)
        return g

    by = {o.name: o for o in objs}
    named = lambda *ns: [by[n] for n in ns]
    starts = lambda pre: [o for o in objs if o.name.startswith(pre)]
    feet = starts("Foot")
    bottom = part_group("BottomCover", [cover] + feet)
    inside_parts = [
        part_group("Battery", named("Battery", "BatteryLabel"), [anchors["Battery"]]),
        part_group("Board", named("Board", "CpuPkg", "CpuDie", "GpuPkg", "GpuDie") + starts("Ram"), [anchors["Board"], anchors["Cpu"], anchors["Gpu"], anchors["Ram"]]),
        part_group("Ssd", [by["Ssd"]] + starts("SsdChip"), [anchors["Ssd"]]),
        part_group("Wifi", named("Wifi", "WifiShield"), [anchors["Wifi"]]),
        part_group("Cooling", starts("Pipe") + starts("Fins"), [anchors["Cooling"]]),
        part_group("FanL", [by["FanL"], by["HubL"]] + starts("BladeL")),
        part_group("FanR", [by["FanR"], by["HubR"]] + starts("BladeR"), [anchors["Fans"]]),
        part_group("Speakers", named("SpeakerL", "SpeakerR"), [anchors["Speakers"]]),
    ]
    top_case = part_group("TopCase", [base, well, pw, ring, po] + starts("Grille"))
    touchpad = part_group("Touchpad", [tp])
    keyboard = group("Part_Keyboard", keys)
    group("BottomGroup", [bottom])
    group("InsideGroup", inside_parts)
    group("TopGroup", [top_case, touchpad, keyboard])

    # ---------- the lid (modelled closed; origin on the hinge axis) ----------
    lid_d = 21.6
    lid_y = HINGE_Y + 0.45 - lid_d / 2  # centre of the lid in Y when closed
    # The lid closes just above the keycaps (0.12 tall), its screen face 0.15 over the deck.
    LIFT = 0.15
    lid = rounded_box("Lid", W, lid_d, LID_T, r_plan=0.95, r_top=0.18, r_bottom=0.05, segs=12, z0=DECK + LIFT, y=lid_y)
    assign(lid, "Shell", M=M)

    # The screen face (underside when closed): black glass bezel, and the panel itself.
    sw, sh = 30.15, 18.85  # 14-inch 16:10
    top_bezel = 0.95  # at the lid's free edge (camera)
    sy = (lid_y - lid_d / 2) + top_bezel + sh / 2  # screen centre in Y (closed)
    bezel = plane("Bezel", W - 0.5, lid_d - 0.5, 0, lid_y, DECK + LIFT - 0.03, normal_down=True)
    assign(bezel, "Bezel", M=M)
    screen = plane("Screen", sw, sh, 0, sy, DECK + LIFT - 0.06, normal_down=True)
    # UV: u left to right as seen when open, v up the screen (toward the free edge, -Y when closed).
    bm = bmesh.new()
    bm.from_mesh(screen.data)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for lp in f.loops:
            co = lp.vert.co
            lp[uv].uv = ((co.x + sw / 2) / sw, ((sy + sh / 2) - co.y) / sh)
    bm.to_mesh(screen.data)
    bm.free()
    assign(screen, "Screen", M=M)

    # The light strip on the outer face: a dark housing and ~60 LED dashes from the front right to the hinge on
    # the left (measured from ASUS's lid photo).
    top_z = DECK + LIFT + LID_T + 0.004
    a = Vector((12.0, lid_y - 7.9, top_z))
    b = Vector((-11.5, lid_y + 7.9, top_z))
    along = (b - a).normalized()
    across = Vector((-along.y, along.x, 0))
    length = (b - a).length
    hb = bmesh.new()
    hw = 0.3
    hv = [hb.verts.new(p) for p in (a - across * hw, a + across * hw, b + across * hw, b - across * hw)]
    hb.faces.new(hv)
    me = bpy.data.meshes.new("SlashHousing")
    hb.to_mesh(me)
    hb.free()
    housing = link(bpy.data.objects.new("SlashHousing", me))
    housing.location.z = 0.0005
    assign(housing, "SlashHousing", M=M)

    sb = bmesh.new()
    suv = sb.loops.layers.uv.verify()
    n = 60
    dash = Vector((1, 0.18, 0)).normalized()  # dashes run nearly across the lid
    dperp = Vector((-dash.y, dash.x, 0))
    for i in range(n):
        c = a + along * (length * (i + 0.5) / n)
        c.z = top_z + 0.0015
        half_l, half_w = 0.24, 0.045
        vs = [sb.verts.new(c + dash * sx * half_l + dperp * sy_ * half_w) for sx, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = sb.faces.new(vs)
        for lp in f.loops:
            lp[suv].uv = ((i + 0.5) / n, 0.5)
    me = bpy.data.meshes.new("Slash")
    sb.to_mesh(me)
    sb.free()
    slash = link(bpy.data.objects.new("Slash", me))
    assign(slash, "Slash", M=M)

    # The small plaque near the hinge on the right of the lid's outer face (as ASUS photographs it), left blank: no
    # logo or words.
    pq = bmesh.new()
    qx, qy, qw, qd = 9.2, lid_y + lid_d / 2 - 1.85, 6.2, 1.05
    pv = [pq.verts.new((qx + dx * qw / 2, qy + dy * qd / 2, top_z + 0.001)) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    pq.faces.new(pv)
    me = bpy.data.meshes.new("Plaque")
    pq.to_mesh(me)
    pq.free()
    plaque = link(bpy.data.objects.new("Plaque", me))
    assign(plaque, "Plaque", M=M)

    # The hinge bar along the back of the base, where the lid turns.
    hb_ob = rounded_box("HingeBar", W - 6.0, 0.9, 0.62, r_plan=0.3, r_top=0.28, r_bottom=0.1, segs=8, z0=DECK - 0.12, y=HINGE_Y + 0.1)
    assign(hb_ob, "Shell", M=M)
    objs.append(hb_ob)
    hinge_part = part_group("Hinge", [hb_ob])
    # The hinge bar belongs to the top case group, so it moves with the deck when the laptop comes apart.
    parent_keep(hinge_part, bpy.data.objects["TopGroup"])

    # Parent the lid's parts to an empty on the hinge axis: the cover (shell, slash, plaque), the panel, the bezel.
    hinge = link(bpy.data.objects.new("LidHinge", None))
    hinge.location = (0, HINGE_Y, DECK + LIFT)
    # The hinge's world matrix must be current before parenting, or the lid jumps by the hinge's offset.
    bpy.context.view_layer.update()
    objs += [hinge, lid, bezel, screen, housing, slash, plaque]
    cover_part = part_group("LidCover", [lid, housing, slash, plaque])
    panel_part = part_group("Panel", [screen])
    bezel_part = part_group("Bezel", [bezel])
    for part in (cover_part, panel_part, bezel_part):
        parent_keep(part, hinge)
    return objs, M


objs, M = build()
bpy.context.view_layer.update()

out_raw = os.path.join(REPO, ".cache", "v5", "models", "laptop.glb")
os.makedirs(os.path.dirname(out_raw), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=out_raw, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_materials="EXPORT")
print("EXPORTED", out_raw, os.path.getsize(out_raw))
tris = sum(len(o.data.polygons) for o in objs if o.type == "MESH")
print("faces", tris, "keys", sum(1 for o in objs if o.name.startswith("Key_")))

if "--preview" in sys.argv:
    meshes = [o for o in objs if o.type == "MESH"]
    hinge = bpy.data.objects["LidHinge"]
    if "--exploded" in sys.argv:
        bpy.data.objects["TopGroup"].location.z = 7.0
        bpy.data.objects["InsideGroup"].location.z = 3.2
        hinge.location.z += 12.0
        hinge.rotation_euler.x = math.radians(-100)
        bpy.context.view_layer.update()
        studio_preview(os.path.join(REPO, ".cache", "v5", "laptop-exploded.png"), meshes, size=(1400, 1000), samples=48, zoom=1.2)
    elif "--closed" in sys.argv:
        studio_preview(os.path.join(REPO, ".cache", "v5", "laptop-closed.png"), meshes, size=(1400, 1000), samples=48, top=True, zoom=0.55)
    else:
        # Open the lid for the look.
        hinge.rotation_euler.x = math.radians(-118)
        bpy.context.view_layer.update()
        studio_preview(os.path.join(REPO, ".cache", "v5", "laptop-preview.png"), meshes, size=(1400, 1000), samples=48, zoom=1.25)

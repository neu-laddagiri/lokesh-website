"""
The Costco warehouse kit for the v5 scroll story: one white presentation-model part per object, built in
Blender at real size (1 unit = 1 m; the site scales the kit by 1/500), Z-up here and Y-up in the glTF.

Every part is one object named Proto_<Name> at the world origin, transforms and modifiers applied, with its
origin at the centre of its footprint on Z = 0 unless its builder says otherwise. Materials are named by role
(White, Graphite, Concrete, Glass, Solar, Rubber, Accent, Metal) so the site can swap in its own.

Run from the repo root:
    blender --background --factory-startup --python tools/blender/v5/build_costco_kit.py -- [options]

Options:
    --no-sheet          skip the contact sheet
    --only A,B          build everything, but render only these parts (bigger tiles, in .cache/v5/kit-tiles/)
    --size WxH          tile size for --only (default 1200x900)
    --box x0,y0,z0,x1,y1,z1   with --only: frame this box instead of the whole part (close-ups)
    --view az,el        camera azimuth (from -Y toward +X) and elevation, in degrees
    --no-export         skip the GLB export and compression
    --nofloor           with --only: no studio floor (for views from below)

Outputs: .cache/v5/models/costco-kit.glb, public/v5/models/costco-kit.glb (meshopt, via tools/v5/compress.mjs),
.cache/v5/costco-kit-sheet.png (every part, labelled, in the order of PARTS).
"""

import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import desk_common as D  # noqa: E402
import kit_common as K  # noqa: E402
import parts_structure as S  # noqa: E402

# (builder, triangle budget). Instanced small parts get 300, the rest 3,000; the whole kit stays under 40,000.
PARTS = [
    (S.column, 3000),
    (S.joist, 3000),
    (S.girder, 3000),
    (S.wall_panel, 3000),
    (S.wall_panel_dock, 3000),
    (S.wall_panel_entry, 3000),
    (S.roof_strip, 3000),
    (S.solar_panel, 300),
]
for mod in ("parts_site", "parts_vehicles", "parts_crane"):
    try:
        m = __import__(mod)
        PARTS += m.PARTS
    except ModuleNotFoundError:
        pass

KIT_BUDGET = 40000

# Sheet and export order: the brief's numbering.
ORDER = ["Column", "Joist", "Girder", "WallPanel", "WallPanelDock", "WallPanelEntry", "RoofStrip", "SolarPanel", "HVAC",
         "Skylight", "Canopy", "FoodTable", "LockerBank", "Checkout", "RackBay", "Pallet", "Cooler", "Tank", "EVCharger",
         "Tree", "Car", "Truck", "Figure", "Stake", "StallStop", "CraneMast", "CraneJib", "CraneHook"]

# Sheet camera per part (azimuth from -Y toward +X, elevation), where the default 3/4 front view hides the point.
VIEWS = {
    "SolarPanel": (150, 30),  # the module faces north (+Y)
}


def assemblies(built, studio, tiles, start):
    """Extra sheet tiles that check fits and scale with linked copies of the parts: a structure bay, a truck backed
    up to the dock door (with a figure and a car), and the crane assembled."""
    import math

    import parts_crane as C

    by = {o.name: o for o in built}
    made = []

    def put(name, loc, rz=0.0):
        src = by[name]
        o = src.copy()
        bpy.context.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (0, 0, math.radians(rz))
        o.hide_render = False
        made.append(o)
        return o

    shots = []
    # Structure bay: columns at the corners, girders on the cap plates, joists on the girders, half a roof strip.
    for x in (-7.25, 7.25):
        for y in (-6.25, 6.25):
            put("Proto_Column", (x, y, 0))
    for y in (-6.25, 6.25):
        put("Proto_Girder", (0, y, 10.5))
    zj = 10.5 + 0.8 - S.JOIST_SEAT_Z
    for k in range(8):
        put("Proto_Joist", (-6.3 + k * 1.8, 0, zj), 90)
    put("Proto_RoofStrip", (7.25, 0, zj + 0.9))
    shots.append(("structure bay: columns, girders, joists, roof strip", list(made), (38, 24)))
    first = len(made)
    put("Proto_WallPanelDock", (0, 0, 0))
    put("Proto_Truck", (0, -8.35, 0), -90)
    put("Proto_Figure", (2.6, -1.2, 0), 20)
    put("Proto_Car", (6.5, -6.0, 0), 90)
    put("Proto_Pallet", (-2.6, -0.9, 0))
    shots.append(("scale check: truck at the dock door, figure, car, pallet", made[first:], (-35, 20)))
    first = len(made)
    put("Proto_CraneMast", (0, 0, 0))
    put("Proto_CraneJib", (0, 0, C.MAST_TOP), 20)
    hook = put("Proto_CraneHook", (0, 0, 0))
    a = math.radians(20)
    hook.location = (30 * math.cos(a), 30 * math.sin(a), C.MAST_TOP + C.HOOK_Z)
    hook.rotation_euler = (0, 0, a)
    shots.append(("crane: mast, jib slewed 20 degrees, hook at 30 m", made[first:], (38, 18)))
    paths = []
    for i, (label, objs, (az, el)) in enumerate(shots):
        for o in made:
            o.hide_render = o not in objs
        paths.append(studio.shoot(objs, os.path.join(tiles, f"{start + i:02d}-assembly.png"), size=(480, 380),
                                  label=f"{start + i:02d}  {label}", az=az, el=el))
    for o in made:
        bpy.data.objects.remove(o)
    return paths


def build_all():
    D.reset()
    K.make_materials()
    built = []
    for fn, budget in PARTS:
        ob = fn()
        n = K.tris(ob)
        lo, hi = K.bounds([ob])
        dims = hi - lo
        flag = "" if n <= budget else "  OVER BUDGET"
        print(f"PART {ob.name:24s} {n:6d} tris  {dims.x:7.3f} x {dims.y:7.3f} x {dims.z:7.3f}  "
              f"z {lo.z:7.3f}..{hi.z:7.3f}  mats {[m.name for m in ob.data.materials]}{flag}")
        built.append(ob)
    built.sort(key=lambda o: ORDER.index(o.name.replace("Proto_", "")))
    return built


def main():
    argv = D.args()
    only = []
    size = (1200, 900)
    if "--only" in argv:
        only = argv[argv.index("--only") + 1].split(",")
    box = None
    if "--box" in argv:
        v = [float(t) for t in argv[argv.index("--box") + 1].split(",")]
        box = (v[:3], v[3:])
    view = None
    if "--view" in argv:
        view = [float(t) for t in argv[argv.index("--view") + 1].split(",")]
    if "--size" in argv:
        size = tuple(int(v) for v in argv[argv.index("--size") + 1].split("x"))

    built = build_all()
    total = sum(K.tris(o) for o in built)
    print(f"KIT {len(built)} parts, {total} tris" + ("  OVER BUDGET" if total > KIT_BUDGET else ""))

    cache = os.path.join(K.REPO, ".cache", "v5")
    src = os.path.join(cache, "models", "costco-kit.glb")
    if "--no-export" not in argv:
        K.export(built, src)
        K.compress(src, os.path.join(K.REPO, "public", "v5", "models", "costco-kit.glb"))

    if "--no-sheet" in argv:
        return
    for o in built:
        o.hide_render = True
    studio = K.Studio(samples=64, exposure=0.6)
    tiles = os.path.join(cache, "kit-tiles")
    os.makedirs(tiles, exist_ok=True)
    paths = []
    for i, o in enumerate(built):
        short = o.name.replace("Proto_", "")
        if only and short not in only:
            continue
        o.hide_render = False
        label = f"{i + 1:02d}  {o.name}  {K.tris(o)} tris"
        az, el = view or VIEWS.get(short, (38, 26))
        if only:
            studio.shoot([o], os.path.join(tiles, f"detail-{short}.png"), size=size, label=label, box=box, az=az, el=el,
                         floor="--nofloor" not in argv)
        else:
            paths.append(studio.shoot([o], os.path.join(tiles, f"{i + 1:02d}-{short}.png"), size=(480, 380), label=label,
                                      az=az, el=el))
        o.hide_render = True
    if paths:
        paths += assemblies(built, studio, tiles, len(built) + 1)
        K.compose(paths, os.path.join(cache, "costco-kit-sheet.png"), cols=6)


if __name__ == "__main__":
    main()

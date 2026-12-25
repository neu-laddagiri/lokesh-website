"""
The footer's Boston skyline: real buildings at their real width, height and place, seen from the Cambridge side of the
Charles and from far enough away that nothing gets smaller with distance. One scale both ways, 1 unit = 1 metre.

  python tools/skyline/build.py <osm.json> [preview.png]      writes src/components/v4/shell/skyline/skyline.json

osm.json comes from https://overpass-api.de/api/interpreter with the query in tools/skyline/query.txt. Shapes and heights
are (c) OpenStreetMap contributors (ODbL), which the footer says next to the drawing.
"""
import json, math, random, re, sys
from pathlib import Path

LAT0, LON0 = 42.3525, -71.0675
KY = 111132.0
KX = 111320.0 * math.cos(math.radians(LAT0))
LOOK = math.radians(125)  # which way the viewer looks, from north
VX, VY = math.sin(LOOK), math.cos(LOOK)
RX, RY = VY, -VX  # to the viewer's right
LEFT, RIGHT = -1900, 1640  # the part of the city that is drawn
TALL = 38  # from here on a building is drawn by itself; lower ones make one long roofline
NAMED = 100  # from here on a building with a name in the map tells it when it is pointed at
NAMES = {
    "Millenium Tower": "Millennium Tower",
    "Four Seasons Hotel One Dalton": "One Dalton",
    "111 Huntington Ave": "111 Huntington Avenue",
    "The Berkeley Building": "Berkeley Building",
    "New England Telephone & Telegraph Co. Building": "New England Telephone Building",
    "Federal Reserve Bank of Boston": "Federal Reserve Bank",
    "45 Province Boston Condos": "45 Province",
    "Raffles": "Raffles Boston",
}
# The map keeps this name apart from the shape.
UNNAMED = {(1373, 226): "One Dalton"}
OUT = Path(__file__).resolve().parents[2] / "src/components/v4/shell/skyline/skyline.json"
random.seed(7)


def metres(s):
    m = re.match(r"\s*([\d.]+)", str(s or ""))
    return float(m[1]) * (0.3048 if re.search("ft|'", str(s)) else 1) if m else None


def feet(h):
    return 5 * round(h * 3.28084 / 5)


def place(p):
    x, y = (p["lon"] - LON0) * KX, (p["lat"] - LAT0) * KY
    return x * RX + y * RY, x * VX + y * VY


def shore(x):
    """How far away Boston's bank of the river is; whatever is nearer stands in Cambridge, behind the viewer's feet."""
    return -828 - (x + 600) * 0.398 if x > -600 else -828 + (x + 600) * 0.06


def area(p):
    return abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2


def inside(q, p):
    hit = False
    for i in range(len(p)):
        (x1, y1), (x2, y2) = p[i - 1], p[i]
        if (y1 > q[1]) != (y2 > q[1]) and q[0] < (x2 - x1) * (q[1] - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def front(p):
    """The corners that can be seen from the front, left to right: the near side of the hull."""
    pts = sorted(set((round(a, 2), round(b, 2)) for a, b in p))
    hull = []
    for q in pts:
        while len(hull) > 1 and (hull[-1][0] - hull[-2][0]) * (q[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0]) <= 0:
            hull.pop()
        hull.append(q)
    return hull


def load(path):
    whole, parts = [], []
    for e in json.load(open(path, encoding="utf8"))["elements"]:
        t = e.get("tags", {})
        rings = [e["geometry"]] if e["type"] == "way" else [m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and "geometry" in m]
        for ring in rings:
            p = [place(q) for q in ring if q]
            if len(p) < 3:
                continue
            is_part = "building:part" in t and t.get("building:part") != "no"
            levels = metres(t.get("building:levels"))
            h = metres(t.get("height")) or (levels * 3.4 + 2 if levels else None if is_part else 12)
            if not h or h < 3:
                continue
            lo = metres(t.get("min_height")) or 0
            b = dict(p=p, h=h, lo=lo if lo < h else 0, x0=min(q[0] for q in p), x1=max(q[0] for q in p), near=min(q[1] for q in p), roof=t.get("roof:shape"), rise=metres(t.get("roof:height")) or 0, name=t.get("name", ""), told=metres(t.get("height")), a=area(p))
            b["name"] = UNNAMED.get((round(b["x0"]), round(h)), b["name"])
            if t.get("building:part") == "pier":
                continue  # the Zakim Bridge's towers, drawn below
            if b["x1"] < LEFT - 60 or b["x0"] > RIGHT + 60 or b["near"] < shore((b["x0"] + b["x1"]) / 2) - 45:
                continue
            (parts if is_part else whole).append(b)
    # A building mapped in parts is its parts: the outline round them would hide their steps.
    for w in whole:
        if w["h"] < 25:
            continue
        inner = [q for q in parts if q["x0"] >= w["x0"] - 2 and q["x1"] <= w["x1"] + 2 and inside((sum(c[0] for c in q["p"]) / len(q["p"]), sum(c[1] for c in q["p"]) / len(q["p"])), w["p"])]
        if sum(q["a"] for q in inner if q["lo"] < 2) > 0.45 * w["a"]:
            w["skip"] = True
    # A part answers to the name, and to the height, of the smallest outline round it that has a name.
    for w in sorted((b for b in whole + parts if b["name"]), key=lambda b: -b["a"]):
        for q in parts:
            if q is not w and q["x0"] >= w["x0"] - 2 and q["x1"] <= w["x1"] + 2 and inside((sum(c[0] for c in q["p"]) / len(q["p"]), sum(c[1] for c in q["p"]) / len(q["p"])), w["p"]):
                q["name"], q["told"] = w["name"], w["told"] or q["told"]
    return [w for w in whole if not w.get("skip")] + parts


STEP = 0.5
COLS = int((RIGHT - LEFT) / STEP) + 1
col = lambda x: max(0, min(COLS - 1, round((x - LEFT) / STEP)))


def main():
    city = load(sys.argv[1])
    low = [b for b in city if b["h"] < TALL]
    tall = sorted((b for b in city if b["h"] >= TALL), key=lambda b: b["near"])

    # The low roofs, as one line.
    top = [0.0] * COLS
    for b in low:
        for i in range(col(b["x0"]), col(b["x1"]) + 1):
            top[i] = max(top[i], b["h"])
    roofs, wide = [], 11
    x = LEFT
    while x < RIGHT:
        w = wide * random.uniform(0.7, 1.6)
        seen = sorted(top[col(x) : col(min(RIGHT, x + w)) + 1])
        roofs.append([x, min(RIGHT, x + w), seen[int(len(seen) * 0.55)]])
        x += w
    line = [roofs[0]]
    for r in roofs[1:]:
        if abs(r[2] - line[-1][2]) < 2.2:
            line[-1][1] = r[1]
        else:
            line.append(r)
    cover = [0.0] * COLS
    for a, b, h in line:
        for i in range(col(a), col(b) + 1):
            cover[i] = h

    strokes, hatches, panes, named = [], [], [], {}
    for b in tall:
        a0, a1 = max(LEFT, b["x0"]), min(RIGHT, b["x1"])
        if a1 - a0 < 1.5:
            continue
        i0, i1 = col(a0), col(a1)
        peak = b["roof"] in ("pyramidal", "dome", "round", "hipped", "gabled") and b["rise"] > 2
        eave = b["h"] - b["rise"] if peak else b["h"]
        mid = (a0 + a1) / 2

        def edge(x):
            if not peak:
                return b["h"]
            u = min(1, abs(x - mid) / max(0.5, (a1 - a0) / 2))
            return eave + b["rise"] * (math.sqrt(max(0, 1 - u * u)) if b["roof"] in ("dome", "round") else 1 - u)

        # The outline, wherever nothing nearer hides it.
        run = []
        for i in range(i0, i1 + 2):
            x = LEFT + i * STEP
            free = i <= i1 and edge(x) > cover[i] + 0.8
            if free:
                run.append((x, edge(x)))
            elif run:
                if run[-1][0] - run[0][0] >= 2:
                    pts = [run[0], run[-1]]
                    if peak:
                        n = 9 if b["roof"] in ("dome", "round") else 3
                        pts = [run[round(k * (len(run) - 1) / (n - 1))] for k in range(n)]
                    s = list(pts)
                    if abs(run[0][0] - a0) < 0.6 and a0 > LEFT + 1:
                        s = [(a0, max(b["lo"], cover[i0]))] + s
                    if abs(run[-1][0] - a1) < 0.6 and a1 < RIGHT - 1:
                        s = s + [(a1, max(b["lo"], cover[i1]))]
                    strokes.append((s, b["h"]))
                run = []
        # Its near corners, and shade on the sides that look to the right.
        f = front(b["p"])
        for (x1, d1), (x2, d2) in zip(f, f[1:]):
            if x2 - x1 > 5 and x2 < b["x1"] - 5 and LEFT < x2 < RIGHT and edge(x2) > cover[col(x2)] + 6:
                strokes.append(([(x2, edge(x2)), (x2, max(b["lo"], cover[col(x2)]))], b["h"] - 0.1))
            face = x2 - x1
            if face < 5:
                continue
            shaded = d2 > d1 + 0.12 * face
            gap = 3.4 if b["h"] < 120 else 4.2
            k = x1 + gap * 0.7
            while k < x2 - gap * 0.4:
                if LEFT < k < RIGHT:
                    g0, g1 = max(b["lo"], cover[col(k)]) + 0.8, edge(k) - 1.6
                    if shaded and g1 - g0 > 5:
                        hatches.append(((k, g1 - random.uniform(0, 2)), (k + random.uniform(-0.5, 0.5), g0 + random.uniform(0, min(9, (g1 - g0) * 0.3)))))
                    if not shaded and b["h"] > 50:
                        y = max(cover[col(k)] + 5, b["lo"] + 3)
                        while y < edge(k) - 6:
                            if random.random() < 0.06:
                                panes.append((round(k), round(y)))
                            y += 4.2
                k += gap
        # What can be seen of a building with a name: from where to where, column by column.
        # (Only one whose height the map knows, not one worked out from its floors.)
        if b["name"] and b["told"]:
            seen = named.setdefault(b["name"], {"h": 0, "at": {}})
            seen["h"] = max(seen["h"], b["told"])
            for i in range(i0, i1 + 1):
                if edge(LEFT + i * STEP) > cover[i] + 3:
                    lo, hi = seen["at"].get(i, (cover[i], 0))
                    seen["at"][i] = (min(lo, cover[i]), max(hi, edge(LEFT + i * STEP)))
        for i in range(i0, i1 + 1):
            cover[i] = max(cover[i], edge(LEFT + i * STEP))

    # The Zakim Bridge: two towers, 98 m in the map, that part into legs above the road, and their fans of cables.
    for x, near, far in ((-1717.5, -1766, -1689), (-1659, -1687, -1607)):
        strokes += [([(x, 98), (x, 60)], 98), ([(x, 60), (x - 8, 0)], 98), ([(x, 60), (x + 8, 0)], 98)]
        for k in range(8):
            y = 95 - k * 4.4
            for end in (near, far):
                hatches.append(((x, y), (end + (x - end) * k / 8.6, 15)))
    strokes.append(([(-1790, 15), (-1590, 15)], 15))
    # The Prudential's mast, 276 m with it (907 ft to the tip: en.wikipedia.org/wiki/Prudential_Tower).
    strokes.append(([(1193, 229), (1193, 276)], 276))

    towers = []
    for name, t in named.items():
        blocks = []
        for i in sorted(t["at"]):
            lo, hi = t["at"][i]
            if blocks and blocks[-1][1] == i - 1 and abs(blocks[-1][2] - lo) < 4 and abs(blocks[-1][3] - hi) < 4:
                blocks[-1][1] = i
            else:
                blocks.append([i, i, lo, hi])
        blocks = [[LEFT + a * STEP, LEFT + b * STEP, lo, hi] for a, b, lo, hi in blocks if (b - a) * STEP > 4 and hi - lo > 8]
        if t["h"] >= NAMED and sum((b - a) * (hi - lo) for a, b, lo, hi in blocks) > 700:
            towers.append((NAMES.get(name, name), t["h"], blocks))
    towers.sort(key=lambda t: t[2][0][0])

    random.shuffle(panes)
    data = dict(left=LEFT, right=RIGHT, roofs=line, strokes=strokes, hatches=hatches, panes=panes, cover=cover)
    r = lambda v: round(v)
    # What stands in front of the sky, in steps: the sun, the moon and the stars go behind it.
    hide = []
    for i in range(0, COLS, 4):
        h = r(max(cover[max(0, i - 2) : i + 3]))
        if not hide or abs(h - hide[-1][1]) > 1:
            hide.append((r(LEFT + i * STEP), h))
    out = dict(
        x=[LEFT, RIGHT],
        roofs=[v for a, b, h in line for v in (r(a), r(h))] + [r(line[-1][1])],
        lines=[[v for p in s for v in (r(p[0]), r(p[1]))] for s, _ in sorted(strokes, key=lambda s: s[0][0][0])],
        shade=[v for a, b in sorted(hatches) for v in (r(a[0]), r(a[1]), r(b[0]), r(b[1]))],
        lit=[v for p in panes for v in p],
        hide=[v for p in hide for v in p],
        # In feet to the nearest five: the map has whole metres.
        towers=[[name, feet(h), [r(v) for b in blocks for v in b]] for name, h, blocks in towers],
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, separators=(",", ":")), encoding="utf8")
    print(OUT.name, round(OUT.stat().st_size / 1024, 1), "KB")
    print(", ".join(f"{n} {feet(h)} ft" for n, h, _ in towers))
    print(len(city), "buildings,", len(tall), "tall,", len(line), "roofs,", len(strokes), "strokes,", len(hatches), "hatches,", len(panes), "windows")
    if len(sys.argv) > 2:
        preview(sys.argv[2], data)
    return data


def preview(path, d, s=0.42, k=2):
    from PIL import Image, ImageDraw
    z = s * k
    w, h = int((RIGHT - LEFT) * z), int(330 * z)
    im = Image.new("RGB", (w, h), (19, 19, 19))
    g = ImageDraw.Draw(im)
    at = lambda p: ((p[0] - LEFT) * z, h - 4 - p[1] * z)
    for a, b in d["hatches"]:
        g.line([at(a), at(b)], fill=(110, 108, 102), width=1)
    pts = [q for a, b, t in d["roofs"] for q in ((a, t), (b, t))]
    g.line([at(p) for p in pts], fill=(239, 236, 229), width=2)
    for p, _ in d["strokes"]:
        g.line([at(q) for q in p], fill=(239, 236, 229), width=2, joint="curve")
    for x, y in d["panes"]:
        a = at((x, y))
        g.rectangle((a[0], a[1] - 2, a[0] + 1, a[1]), fill=(255, 210, 31))
    im.save(path)


if __name__ == "__main__":
    main()

"""
The co-op video's captions and posters.

  - public/v5/video/coop-search.vtt: every word the video shows, timed to when it appears (both cuts share one
    timeline), plus the illustrative note and the map credit. Words come from coop_facts.py; times from the
    events file build.py writes.
  - public/v5/video/coop-search.webp and coop-search-phone.webp: a rendered frame of each cut (the title, set).

Run with any Python that has Pillow (Anaconda), from the repo root, after the frames are rendered:
    python tools/blender/v5/coop_video/finish.py [--poster-frame 61]
"""

import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import coop_facts as F  # noqa: E402

CACHE = os.path.join(F.REPO, ".cache", "v5", "coop_video")
OUT = os.path.join(F.REPO, "public", "v5", "video")
ARGS = sys.argv[1:]
POSTER_FRAME = int(ARGS[ARGS.index("--poster-frame") + 1]) if "--poster-frame" in ARGS else 61


def ts(t):
    t = max(0.0, t)
    m, s = divmod(t, 60)
    return f"{int(m):02d}:{s:06.3f}"


def captions():
    E = json.load(open(os.path.join(CACHE, "events-wide.json"), encoding="utf-8"))
    st = E["stats"]
    stats = {label: (kind, value) for kind, value, label in F.STATS}

    def stat(label):
        kind, value = stats[label]
        return f"{value}: {label}" if kind == "date" else f"{value} {label}"

    labels = [s[2] for s in F.STATS]
    o = {oid: (n, label) for oid, n, label in F.OUTCOMES}
    steps = [f"{s['date']}: {s['label']}" for s in F.STEPS]
    cues = [
        (E["title"], st[0], " ".join(F.TITLE_LINES)),
        (st[0], st[1], f"{stat(labels[0])}\n[Each ticket: Co-op, Fall {F.SEARCH_YEAR}]"),
        (st[1], st[3], f"{stat(labels[1])}\n{stat(labels[2])}"),
        (st[3], st[5], f"{stat(labels[3])}\n{stat(labels[4])}"),
        (st[5], E["invites"], stat(labels[5])),
        (E["invites"], E["labels"], f"{F.INVITES} {F.INVITES_LABEL}\n[Stamp: Interview]"),
        (E["labels"], E["note"], f"{o['rejected'][0]} {o['rejected'][1]}, {o['withdrawn'][0]} {o['withdrawn'][1]},\n"
                                 f"{o['pending'][0]} {o['pending'][1]}, {o['yes'][0]} {o['yes'][1]}"),
        (E["note"], E["steps"][0], F.NOTE),
        (E["steps"][0], E["steps"][1], steps[0]),
        (E["steps"][1], E["steps"][2], steps[1]),
        (E["steps"][2], E["steps"][4], f"{steps[2]}\n{steps[3]}"),
        (E["steps"][4], E["athens_pin"], f"{steps[4]}\n{F.DAYS_TO_OFFER} {F.DAYS_LABEL}"),
        (E["athens_pin"], E["fly"][1], f"{F.ORIGIN_CITY}\n{F.CAPTION_FROM}"),
        (E["fly"][1], E["badge"], f"{F.OFFICE_LABEL}\n{F.CAPTION_TO}"),
        (E["badge"], E["duration"], f"[Badge: Co-op, LA]\n{F.COMPANY}, {F.ROLE}\n{F.CITY}, {F.DATES}"),
    ]
    credit = (E["athens_pin"], E["badge"], F.MAP_CREDIT)

    lines = [
        "WEBVTT",
        "",
        "NOTE",
        "Captions for the co-op search video (coop-search.mp4 and coop-search-phone.mp4, one timeline). Every word",
        "on screen, in order. Which ticket lands in which tray is illustrative; the counts are exact.",
        f"The map's land and sea floor steps: {F.MAP_CREDIT[len('Map data: '):]}, naturalearthdata.com.",
        "",
    ]
    for n, (a, b, text) in enumerate(cues, 1):
        lines += [str(n), f"{ts(a)} --> {ts(b)}", text, ""]
    a, b, text = credit
    lines += ["map-credit", f"{ts(a)} --> {ts(b)} line:6% align:center", text, ""]
    body = "\n".join(lines)
    for bad in ("\u2014", "\u2013"):
        assert bad not in body, "dash in captions"
    path = os.path.join(OUT, "coop-search.vtt")
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(body)
    print("wrote", path, os.path.getsize(path), "bytes,", len(cues) + 1, "cues")


def posters():
    for variant, name in (("wide", "coop-search.webp"), ("tall", "coop-search-phone.webp")):
        src = os.path.join(CACHE, "frames", f"final-{variant}", f"f_{POSTER_FRAME:04d}.png")
        if not os.path.exists(src):
            print("missing", src)
            continue
        dst = os.path.join(OUT, name)
        Image.open(src).convert("RGB").save(dst, "WEBP", quality=84, method=6)
        print("wrote", dst, os.path.getsize(dst), "bytes from", os.path.basename(src))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    captions()
    posters()

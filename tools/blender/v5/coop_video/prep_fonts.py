"""
Static cuts of the site's two typefaces, for Blender's text objects (Blender reads only a variable font's default).

The site sets headlines in Archivo (variable width and weight) and labels in Geist Mono, both SIL Open Font
License fonts from Google Fonts. This downloads the variable fonts once and writes the static instances the
video uses into .cache/v5/coop_video/fonts/.

Run with any Python that has fontTools (Anaconda has it), from the repo root:
    python tools/blender/v5/coop_video/prep_fonts.py
"""

import os
import urllib.request

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
OUT = os.path.join(REPO, ".cache", "v5", "coop_video", "fonts")

SOURCES = {
    "Archivo-VF.ttf": "https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth,wght%5D.ttf",
    "GeistMono-VF.ttf": "https://github.com/google/fonts/raw/main/ofl/geistmono/GeistMono%5Bwght%5D.ttf",
}

# name: (source, axes). Archivo 900 at width 62 is the site's condensed display cut.
CUTS = {
    "Archivo-BlackCond": ("Archivo-VF.ttf", {"wght": 900, "wdth": 62}),
    "Archivo-BlackNarrow": ("Archivo-VF.ttf", {"wght": 900, "wdth": 75}),
    "Archivo-ExtraBoldCond": ("Archivo-VF.ttf", {"wght": 800, "wdth": 70}),
    "Archivo-Bold": ("Archivo-VF.ttf", {"wght": 700, "wdth": 100}),
    "Archivo-SemiBold": ("Archivo-VF.ttf", {"wght": 600, "wdth": 100}),
    "Archivo-Medium": ("Archivo-VF.ttf", {"wght": 500, "wdth": 100}),
    "GeistMono-Medium": ("GeistMono-VF.ttf", {"wght": 500}),
    "GeistMono-SemiBold": ("GeistMono-VF.ttf", {"wght": 600}),
    "GeistMono-Bold": ("GeistMono-VF.ttf", {"wght": 700}),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, url in SOURCES.items():
        path = os.path.join(OUT, name)
        if not os.path.exists(path):
            print("downloading", url)
            urllib.request.urlretrieve(url, path)
    for name, (src, axes) in CUTS.items():
        font = TTFont(os.path.join(OUT, src))
        cut = instancer.instantiateVariableFont(font, axes, updateFontNames=False)
        # A family name per cut, so Blender keeps them apart.
        for rec in cut["name"].names:
            if rec.nameID in (1, 4, 6, 16):
                rec.string = name
        cut.save(os.path.join(OUT, name + ".ttf"))
        print("wrote", name)


if __name__ == "__main__":
    main()

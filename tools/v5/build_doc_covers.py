"""
The published documents' first pages as one texture atlas, for the portfolio model (v5).

Reads the list of published documents from src/lib/course-documents.ts (the same list the site counts), renders each
PDF's first page into a cell of a 2048 x 2048 atlas, and writes:
  public/v5/textures/doc-covers.jpg      the atlas
  public/v5/textures/resume-cover.jpg    the resume's first page, too small to read (only its link is pointed at)
  src/components/v5/scenes/portfolio/covers.ts   each document's course, label, page count, orientation and atlas cell,
                                                 and where the resume's link sits on its page

A first page with almost nothing on it gives way to the next page that has content. The one file that is not a PDF (the ACCT 1201 workbook) gets a plain label card: no made-up cells.

Run from the repo root:  python tools/v5/build_doc_covers.py
"""

import json
import os
import re
import sys

import fitz  # PyMuPDF

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DOCS = os.path.join(ROOT, "public", "documents")
OUT_TEX = os.path.join(ROOT, "public", "v5", "textures")
OUT_TS = os.path.join(ROOT, "src", "components", "v5", "scenes", "portfolio", "covers.ts")

ATLAS = 2048
COLS, ROWS = 6, 5
CW, CH = ATLAS // COLS, ATLAS // ROWS  # 341 x 409 cells


# A document whose first page is not its own first page (a worksheet ahead of the paper) names its cover page (1-based).
COVER_PAGE = {"GBST Tourism Group.pdf": 8}
# Documents shown by a plain title card instead of a page image.
LABEL_ONLY = {"acct1201-deliverable-2.pdf"}
# Nothing on a cover may be about AI tools: the site never mentions them. The build stops if a chosen page does.
AI_WORDS = re.compile(r"\b(AI|A\.I\.|ChatGPT|ChatPT|GPT|generative|LLM|Claude|Gemini|Copilot)\b", re.I)


def label_card(page, d, cx, cy, ext=None):
    aspect = 612 / 792
    pw, ph = (CH - 6) * aspect, CH - 6
    r = fitz.Rect(cx + (CW - pw) / 2, cy + 3, cx + (CW + pw) / 2, cy + 3 + ph)
    page.draw_rect(r, color=(0.75, 0.75, 0.72), fill=(0.99, 0.98, 0.95), width=1)
    lines = [d["course"], "", d["label"]] + (["", ext] if ext else [])
    page.insert_textbox(fitz.Rect(r.x0 + 18, r.y0 + 40, r.x1 - 18, r.y1 - 20), "\n".join(lines), fontsize=22, fontname="helv", align=0)
    return r, aspect


def published():
    src = open(os.path.join(ROOT, "src", "lib", "course-documents.ts"), encoding="utf8").read()
    block = src[src.index("export const COURSE_DOCUMENTS") :]
    out, course = [], None
    for line in block.splitlines():
        m = re.match(r'\s*"([A-Z]+ \d+)": \[', line)
        if m:
            course = m.group(1)
        for label, f in re.findall(r'pdf\("([^"]+)",\s*"([^"]+)"\)', line):
            out.append(dict(course=course, label=label, file=f))
        m2 = re.search(r'label: "([^"]+)", href: "/documents/([^"]+)", format: "xlsx"', line)
        if m2:
            out.append(dict(course=course, label=m2.group(1), file=m2.group(2)))
    return out


def main():
    docs = published()
    if len(docs) > COLS * ROWS:
        sys.exit(f"{len(docs)} documents do not fit a {COLS}x{ROWS} atlas")
    atlas = fitz.open()
    page = atlas.new_page(width=ATLAS, height=ATLAS)
    page.draw_rect(page.rect, color=None, fill=(0.95, 0.94, 0.91))
    entries = []
    for k, d in enumerate(docs):
        cx, cy = (k % COLS) * CW, (k // COLS) * CH
        path = os.path.join(DOCS, d["file"])
        if d["file"].endswith(".pdf") and d["file"] not in LABEL_ONLY:
            src = fitz.open(path)
            if d["file"] in COVER_PAGE:
                first = src[COVER_PAGE[d["file"]] - 1]
            else:
                # The first page with something on it.
                first = next((pg for pg in src if len(pg.get_text().strip()) > 40 or pg.get_images()), src[0])
            if AI_WORDS.search(first.get_text()):
                sys.exit(f"{d['file']}: its cover page mentions AI tools; pick another page or use a label card")
            w, h = first.rect.width, first.rect.height
            pages = src.page_count
            landscape = w > h
            # Fit the page into the cell, keeping its shape.
            s = min((CW - 6) / w, (CH - 6) / h)
            pw, ph = w * s, h * s
            r = fitz.Rect(cx + (CW - pw) / 2, cy + (CH - ph) / 2, cx + (CW + pw) / 2, cy + (CH + ph) / 2)
            pix = first.get_pixmap(matrix=fitz.Matrix(s * 2, s * 2), alpha=False)
            page.insert_image(r, pixmap=pix)
            aspect = w / h
        elif d["file"].endswith(".pdf"):
            # A title card; its thickness is still the document's page count.
            pages, landscape = fitz.open(path).page_count, False
            r, aspect = label_card(page, d, cx, cy)
        else:
            # The workbook: a label card, nothing invented.
            pages, landscape = 1, False
            r, aspect = label_card(page, d, cx, cy, ".xlsx")
        entries.append(
            dict(
                course=d["course"],
                label=d["label"],
                file=d["file"],
                pages=pages,
                landscape=landscape,
                aspect=round(aspect, 4),
                # Atlas cell in UV space (v up), inset to the drawn page.
                uv=[round(r.x0 / ATLAS, 5), round(1 - r.y1 / ATLAS, 5), round(r.x1 / ATLAS, 5), round(1 - r.y0 / ATLAS, 5)],
            )
        )
    os.makedirs(OUT_TEX, exist_ok=True)
    pix = page.get_pixmap(alpha=False)
    pix.save(os.path.join(OUT_TEX, "doc-covers.jpg"), jpg_quality=82)

    # The resume: small enough that its lines cannot be read; only its link is shown, by the scene.
    res = fitz.open(os.path.join(DOCS, "lokesh-addagiri-resume.pdf"))
    rp = res[0]
    scale = 300 / rp.rect.width
    rp.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False).save(os.path.join(OUT_TEX, "resume-cover.jpg"), jpg_quality=70)
    hits = rp.search_for("lokeshaddagiri.com")
    link = None
    if hits:
        b = hits[0]
        W, H = rp.rect.width, rp.rect.height
        link = [round(b.x0 / W, 4), round(b.y0 / H, 4), round(b.x1 / W, 4), round(b.y1 / H, 4)]

    ts = [
        "/* Generated by tools/v5/build_doc_covers.py from src/lib/course-documents.ts and public/documents. Do not edit. */",
        "",
        "export type Cover = {",
        "  course: string;",
        "  label: string;",
        "  file: string;",
        "  pages: number;",
        "  landscape: boolean;",
        "  aspect: number;",
        "  /** The first page's rectangle in the atlas, in UV space: u0, v0, u1, v1. */",
        "  uv: readonly [number, number, number, number];",
        "};",
        "",
        f"export const COVERS: readonly Cover[] = {json.dumps(entries, indent=2)};",
        "",
        "/** Where lokeshaddagiri.com sits on the resume's first page: x0, y0, x1, y1 as fractions, y down. */",
        f"export const RESUME_LINK = {json.dumps(link)} as const;",
        "",
    ]
    os.makedirs(os.path.dirname(OUT_TS), exist_ok=True)
    open(OUT_TS, "w", encoding="utf8").write("\n".join(ts))
    print(f"{len(entries)} covers, atlas {os.path.getsize(os.path.join(OUT_TEX, 'doc-covers.jpg')) // 1024} KB, link {link}")


if __name__ == "__main__":
    main()

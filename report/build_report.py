#!/usr/bin/env python3
"""Build the Dawa research report (Chapters 1-4) as a Word document.

Usage:  python3 report/build_report.py

Reads (never writes) the Markdown chapters, figures and bibliography under
docs/, and writes report/Dawa_Research_Report_Ch1-4.docx.  Requires
python-docx (tested with 1.2.0).  The finished IEEE reference list is
printed to stdout for review.
"""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor

# ---------------------------------------------------------------------------
# Formatting constants (edit here)
# ---------------------------------------------------------------------------
FONT_NAME = "Times New Roman"
BLACK = RGBColor(0x00, 0x00, 0x00)

BODY_PT = 12
BODY_LINE_SPACING = 1.5          # multiple
BODY_SPACE_AFTER_PT = 6

HEADING_PT = 14                  # all heading levels, chapter titles included
HEADING_SPACE_BEFORE_PT = 12
HEADING_SPACE_AFTER_PT = 6

CAPTION_PT = 12
CAPTION_LINE_SPACING = 1.0
CAPTION_SPACE_BEFORE_PT = 6
CAPTION_SPACE_AFTER_PT = 6

TABLE_FONT_PT = 10               # switch to 12 if the marker insists
TABLE_LINE_SPACING = 1.0         # switch to 1.5 if the marker insists
TABLE_WIDE_FONT_PT = 9           # tables with TABLE_WIDE_MIN_COLS+ columns
TABLE_WIDE_MIN_COLS = 7
TABLE_NOTE_PT = 10
TABLE_HEADER_FILL = "D9D9D9"
TABLE_BORDER_SZ = 4              # eighths of a point (4 = 0.5 pt)
TABLE_CELL_MARGIN_LR_IN = 0.08
TABLE_CELL_MARGIN_TB_IN = 0.03

COVER_TITLE_PT = 17
FOOTER_PT = 12

REF_HANGING_IN = 0.4
REF_LINE_SPACING = 1.5

PAGE_WIDTH_CM = 21.0             # A4
PAGE_HEIGHT_CM = 29.7
MARGIN_CM = 2.54

FIG_WIDTH_IN = 6.0               # chapter 4 figures
FLOWCHART_WIDTH_IN = 5.6         # fig3_1, fits with its caption on one page

LANDSCAPE_TABLES = {"2.1"}       # table numbers placed in a landscape section

# ---------------------------------------------------------------------------
# Paths and cover text
# ---------------------------------------------------------------------------
ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
OUT = ROOT / "report" / "Dawa_Research_Report_Ch1-4.docx"
CHAPTERS = [
    DOCS / "chapter1-introduction.md",
    DOCS / "chapter2-literature-review.md",
    DOCS / "chapter3-materials-and-methods.md",
    DOCS / "chapter4-results-and-discussion.md",
]
BIB = DOCS / "references.bib"
CURATED = DOCS / "literature-review.md"
CURATED_KEYS = [
    "hamid2017medmaps", "abisha2023blockchain", "devi2025pharmatrack",
    "yu2024flexit", "wang2025gapso", "benchihaoui2019dss", "zhang2023canoe",
    "ueda2024pubsubmls", "phua2018nfc", "abuzaid2023iot",
]

COVER = {
    "course": "SCMP 405 — Group Research Report (Chapters 1–4)",
    "title": ("A Privacy-Preserving Reverse-Broadcast Architecture for Locating "
              "Scarce Pharmaceuticals and Redistributing Near-Expiry Inventory "
              "in Independent Pharmacy Networks"),
    "subtitle": "Pilot setting: Sulaymaniyah, Kurdistan Region of Iraq",
    "authors": ["Ahmed Emad Tariq", "Lawand Bestoon Taha"],
    "supervisor": "Dr. Bestoon Hussien",
    "degree": "B.Sc. Computer Engineering — Graduation Research",
    "date": "December 2026",
}
FIELD_PLACEHOLDER = "Right-click and choose Update Field if this list is empty."

WARNINGS: list[str] = []


def warn(msg: str) -> None:
    WARNINGS.append(msg)


# ===========================================================================
# BibTeX parsing and IEEE formatting
# ===========================================================================
MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.",
          "Sep.", "Oct.", "Nov.", "Dec."]


def parse_bib(text: str) -> dict[str, dict]:
    """Minimal BibTeX parser: nested braces, quoted values, bare macros."""
    text = "\n".join(l for l in text.splitlines() if not l.lstrip().startswith("%"))
    entries: dict[str, dict] = {}
    i, n = 0, len(text)
    while True:
        at = text.find("@", i)
        if at < 0:
            break
        m = re.match(r"@(\w+)\s*\{\s*([^,\s]+)\s*,", text[at:])
        if not m:
            i = at + 1
            continue
        etype, key = m.group(1).lower(), m.group(2)
        j = at + m.end()
        fields: dict[str, str] = {}
        while j < n:
            while j < n and text[j] in " \t\r\n,":
                j += 1
            if j >= n or text[j] == "}":
                j += 1
                break
            fm = re.match(r"(\w+)\s*=\s*", text[j:])
            if not fm:
                raise ValueError(f"bib parse error in {key} near {text[j:j+40]!r}")
            name = fm.group(1).lower()
            j += fm.end()
            if text[j] == "{":
                depth, k = 0, j
                while k < n:
                    if text[k] == "\\":
                        k += 2
                        continue
                    if text[k] == "{":
                        depth += 1
                    elif text[k] == "}":
                        depth -= 1
                        if depth == 0:
                            break
                    k += 1
                value, j = text[j + 1:k], k + 1
            elif text[j] == '"':
                k = j + 1
                while k < n and text[k] != '"':
                    k += 2 if text[k] == "\\" else 1
                value, j = text[j + 1:k], k + 1
            else:
                vm = re.match(r"[^,}\s]+", text[j:])
                value, j = vm.group(0), j + vm.end()
            fields[name] = " ".join(value.split())
        entries[key] = {"type": etype, "key": key, **fields}
        i = j
    return entries


def clean(s: str) -> str:
    """LaTeX-ish markup to plain Unicode; quotes become straight quotes."""
    s = s.replace("\\&", "&").replace("---", "—").replace("--", "–")
    s = s.replace("``", '"').replace("''", '"')
    s = s.replace("{", "").replace("}", "")
    return " ".join(s.split())


def split_top(s: str, sep: str) -> list[str]:
    out, depth, cur, i = [], 0, "", 0
    while i < len(s):
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
        if depth == 0 and s.startswith(sep, i):
            out.append(cur)
            cur, i = "", i + len(sep)
            continue
        cur += s[i]
        i += 1
    out.append(cur)
    return [x.strip() for x in out]


def initials(given: str) -> str:
    parts = []
    for word in given.split():
        sub = [w for w in word.split("-") if w]
        parts.append("-".join(w[0] + "." for w in sub))
    return " ".join(parts)


def format_author(a: str) -> str:
    a = a.strip()
    if a.startswith("{") and a.endswith("}"):
        return clean(a)                       # corporate author
    if "," in a:
        sur, given = [x.strip() for x in a.split(",", 1)]
    else:
        bits = a.split()
        sur, given = bits[-1], " ".join(bits[:-1])
    sur, given = clean(sur), clean(given)
    return f"{initials(given)} {sur}".strip()


def format_authors(field: str):
    """Return list of segments [(text, italic)] for the author list."""
    raw = split_top(field, " and ")
    et_al = any(r.strip() == "others" for r in raw)
    names = [format_author(r) for r in raw if r.strip() != "others"]
    if len(names) > 6:
        names, et_al = names[:1], True
    if et_al:
        return [(names[0] + " ", False), ("et al.", True)]
    if len(names) == 1:
        return [(names[0], False)]
    if len(names) == 2:
        return [(f"{names[0]} and {names[1]}", False)]
    return [(", ".join(names[:-1]) + ", and " + names[-1], False)]


def quoted_title(title: str) -> str:
    t = clean(title)
    # nested double quotes inside a quoted title become single quotes
    t = re.sub(r'"([^"]*)"', r"'\1'", t)
    return f'"{t}"' if t[-1:] in "?!" else f'"{t},"'


def pages_part(p: str) -> str:
    p = clean(p)
    return f"pp. {p}" if "–" in p else f"Art. no. {p}"


def ieee_from_bib(e: dict):
    """Format one bib entry as IEEE; returns list of (text, italic) segments."""
    segs: list[tuple[str, bool]] = []
    t = e["type"]
    if "author" in e:
        segs += format_authors(e["author"])
        segs.append((", ", False))
    if t == "article":
        segs.append((quoted_title(e["title"]) + " ", False))
        segs.append((clean(e["journal"]), True))
        tail = []
        if "volume" in e:
            tail.append(f"vol. {e['volume']}")
        if "number" in e:
            tail.append(f"no. {e['number']}")
        if "pages" in e:
            tail.append(pages_part(e["pages"]))
        if "year" in e:
            tail.append(e["year"])
        if "doi" in e:
            tail.append(f"doi: {e['doi']}")
        segs.append(((", " + ", ".join(tail)) if tail else "", False))
        segs.append((".", False))
    elif t == "book":
        segs.append((clean(e["title"]), True))
        if "edition" in e:
            segs.append((f", {clean(e['edition'])} ed. ", False))
        else:
            segs.append((". ", False))
        place = clean(e.get("address", ""))
        pub = clean(e.get("publisher", ""))
        s = f"{place}: {pub}" if place and pub else (place or pub)
        segs.append((", ".join(x for x in [s, e.get("year", "")] if x) + ".", False))
    elif t in ("inproceedings", "incollection"):
        segs.append((quoted_title(e["title"]) + " in ", False))
        book = clean(e["booktitle"])
        if t == "inproceedings" and not book.startswith("Proc."):
            book = "Proc. " + book
        segs.append((book, True))
        if t == "incollection":
            if "editor" in e:
                eds = "".join(x for x, _ in format_authors(e["editor"]))
                n_eds = len(split_top(e["editor"], " and "))
                segs.append((f", {eds}, {'Eds.' if n_eds > 1 else 'Ed.'}", False))
            place = clean(e.get("address", ""))
            pub = clean(e.get("publisher", ""))
            s = f"{place}: {pub}" if place and pub else (place or pub)
            tail = [x for x in [e.get("year", "")] if x]
            if "pages" in e:
                tail.append(pages_part(e["pages"]))
            segs.append(((" " + s + ", " if s else ", ") + ", ".join(tail), False))
        else:
            tail = [x for x in [e.get("year", "")] if x]
            if "pages" in e:
                tail.append(pages_part(e["pages"]))
            if "doi" in e:
                tail.append(f"doi: {e['doi']}")
            segs.append((", " + ", ".join(tail), False))
        segs.append((".", False))
    elif t in ("misc", "online"):
        segs.append((quoted_title(e["title"]) + " ", False))
        bits = [clean(e[k]) for k in ("howpublished", "year") if k in e]
        segs.append((", ".join(bits) + ".", False))
        if "urldate" in e:
            y, mo, d = e["urldate"].split("-")
            segs.append((f" Accessed: {MONTHS[int(mo) - 1]} {int(d)}, {y}.", False))
        if "url" in e:
            segs.append((f" [Online]. Available: {e['url']}", False))
    else:
        raise ValueError(f"unsupported bib type {t} for {e['key']}")
    # merge adjacent segments of equal style
    merged: list[tuple[str, bool]] = []
    for txt, it in segs:
        if not txt:
            continue
        if merged and merged[-1][1] == it:
            merged[-1] = (merged[-1][0] + txt, it)
        else:
            merged.append((txt, it))
    return merged


def parse_curated(text: str) -> dict[str, list[tuple[str, bool]]]:
    sec = text.split("## 9. References", 1)
    if len(sec) != 2:
        raise SystemExit("curated reference section '## 9. References' not found")
    found = {}
    for line in sec[1].splitlines():
        m = re.match(r"\[(\d+)\]\s+(.*)$", line.strip())
        if m and 1 <= int(m.group(1)) <= 10:
            found[int(m.group(1))] = m.group(2)
    if sorted(found) != list(range(1, 11)):
        raise SystemExit(f"curated entries missing: {sorted(set(range(1, 11)) - set(found))}")
    out = {}
    for n, key in enumerate(CURATED_KEYS, 1):
        segs = []
        for k, part in enumerate(re.split(r"\*", found[n])):
            if part:
                segs.append((part, k % 2 == 1))
        out[key] = segs
    return out


# ===========================================================================
# Markdown parsing
# ===========================================================================
CITE_RE = re.compile(r"\[(@[^\]]+)\]")
CAPTION_RE = re.compile(r"^\*\*(Table|Figure) (\d+)\.(\d+)\.\*\*\s*(.*)$")
IMAGE_RE = re.compile(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$")
NOTE_RE = re.compile(r"^\*[^*]+\*$")
BULLET_RE = re.compile(r"^(\s*)- (.*)$")
NUMBER_RE = re.compile(r"^(\s*)(\d+)\. (.*)$")


def parse_markdown(text: str, src: str) -> list[dict]:
    lines = text.splitlines()
    blocks: list[dict] = []
    i = 0
    para: list[str] = []

    def flush():
        nonlocal para
        if para:
            blocks.append({"t": "para", "text": " ".join(s.strip() for s in para)})
            para = []

    while i < len(lines):
        line = lines[i]
        if not line.strip():
            flush()
            i += 1
            continue
        hm = re.match(r"^(#{1,6}) (.*)$", line)
        if hm:
            flush()
            lvl = len(hm.group(1))
            if lvl > 3:
                warn(f"{src}:{i+1}: heading level {lvl} rendered as level 3")
            blocks.append({"t": "heading", "level": min(lvl, 3), "text": hm.group(2).strip()})
            i += 1
            continue
        if line.lstrip().startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].lstrip().startswith("|"):
                rows.append(lines[i].strip())
                i += 1
            if len(rows) < 2 or not re.match(r"^\|[\s:|-]+\|$", rows[1]):
                warn(f"{src}: table without separator row: {rows[0][:60]}")
                body = rows
            else:
                body = [rows[0]] + rows[2:]
            cells = []
            for r in body:
                parts = [c.strip() for c in r.strip().strip("|").split("|")]
                cells.append(parts)
            ncol = len(cells[0])
            for k, r in enumerate(cells):
                if len(r) != ncol:
                    warn(f"{src}: table row {k} has {len(r)} cells, header has {ncol}: {r[0][:40]}")
                    r += [""] * (ncol - len(r))
                    del r[ncol:]
            blocks.append({"t": "table", "rows": cells})
            continue
        im = IMAGE_RE.match(line)
        if im:
            flush()
            blocks.append({"t": "image", "alt": im.group(1), "path": im.group(2)})
            i += 1
            continue
        if BULLET_RE.match(line) or NUMBER_RE.match(line):
            flush()
            items: list[dict] = []
            while i < len(lines):
                l = lines[i]
                bm, nm = BULLET_RE.match(l), NUMBER_RE.match(l)
                if bm or nm:
                    indent = len((bm or nm).group(1))
                    kind = "bullet" if bm else "number"
                    txt = bm.group(2) if bm else nm.group(3)
                    level = 1 if indent >= 2 else 0
                    items.append({"kind": kind, "level": level, "paras": [txt]})
                    i += 1
                    continue
                if not l.strip():
                    # blank: list continues only if next non-blank is indented or a marker of the same list
                    k = i
                    while k < len(lines) and not lines[k].strip():
                        k += 1
                    if k < len(lines) and (lines[k].startswith("  ") or
                                           (BULLET_RE.match(lines[k]) and items[0]["kind"] == "bullet") or
                                           (NUMBER_RE.match(lines[k]) and items[0]["kind"] == "number")):
                        if lines[k].startswith("  ") and not (BULLET_RE.match(lines[k]) or NUMBER_RE.match(lines[k])):
                            # indented continuation paragraph
                            buf = []
                            while k < len(lines) and lines[k].strip() and not BULLET_RE.match(lines[k]) and not NUMBER_RE.match(lines[k]):
                                buf.append(lines[k].strip())
                                k += 1
                            items[-1]["paras"].append(" ".join(buf))
                        i = k
                        continue
                    break
                if l.startswith(" ") or not re.match(r"^(#|\||!\[)", l):
                    # lazy continuation line of the current item
                    items[-1]["paras"][-1] += " " + l.strip()
                    i += 1
                    continue
                break
            blocks.append({"t": "list", "items": items})
            continue
        para.append(line)
        i += 1
    flush()

    # classify captions and table notes
    for k, b in enumerate(blocks):
        if b["t"] != "para":
            continue
        cm = CAPTION_RE.match(b["text"])
        if cm:
            b["t"] = "caption"
            b["kind"] = cm.group(1)
            b["num"] = f"{cm.group(2)}.{cm.group(3)}"
            continue
        if NOTE_RE.match(b["text"]) and k > 0 and blocks[k - 1]["t"] == "table":
            b["t"] = "note"
            b["text"] = b["text"][1:-1]
    # sanity: table captions precede tables; figure captions follow images
    for k, b in enumerate(blocks):
        if b["t"] == "caption" and b["kind"] == "Table":
            if k + 1 >= len(blocks) or blocks[k + 1]["t"] != "table":
                warn(f"{src}: Table {b['num']} caption is not followed by a table")
        if b["t"] == "caption" and b["kind"] == "Figure":
            if k == 0 or blocks[k - 1]["t"] != "image":
                warn(f"{src}: Figure {b['num']} caption does not follow an image")
        if b["t"] == "table" and (k == 0 or blocks[k - 1]["t"] != "caption"):
            warn(f"{src}: table without caption: {b['rows'][0]}")
        if b["t"] == "image" and (k + 1 >= len(blocks) or blocks[k + 1]["t"] != "caption"):
            warn(f"{src}: image without caption: {b['path']}")
    return blocks


def iter_texts(blocks):
    for b in blocks:
        if b["t"] in ("para", "caption", "note", "heading"):
            yield b["text"]
        elif b["t"] == "list":
            for it in b["items"]:
                yield from it["paras"]
        elif b["t"] == "table":
            for r in b["rows"]:
                yield from r


class Citations:
    def __init__(self, known: set[str]):
        self.known = known
        self.order: list[str] = []
        self.num: dict[str, int] = {}

    def scan(self, text: str):
        for m in CITE_RE.finditer(text):
            for key in self.keys(m.group(1)):
                if key not in self.num:
                    if key not in self.known:
                        warn(f"citation key not in bib: {key}")
                    self.order.append(key)
                    self.num[key] = len(self.order)

    @staticmethod
    def keys(inner: str) -> list[str]:
        out = []
        for part in inner.split(";"):
            part = part.strip()
            if not part.startswith("@"):
                warn(f"malformed citation item: {part!r}")
            out.append(part.lstrip("@").strip())
        return out

    def render(self, inner: str) -> str:
        nums = sorted({self.num[k] for k in self.keys(inner)})
        groups, run = [], [nums[0]]
        for x in nums[1:]:
            if x == run[-1] + 1:
                run.append(x)
            else:
                groups.append(run)
                run = [x]
        groups.append(run)
        out = []
        for g in groups:
            if len(g) >= 3:
                out.append(f"[{g[0]}]–[{g[-1]}]")
            else:
                out.extend(f"[{x}]" for x in g)
        return ", ".join(out)

    def sub(self, text: str) -> str:
        return CITE_RE.sub(lambda m: self.render(m.group(1)), text)


TOKEN_RE = re.compile(r"(`[^`]*`|\*\*|\*|</?sub>|</?sup>)")


def inline_segments(text: str, where: str = ""):
    """Tokenize the Markdown subset; yields (text, bold, italic, sub, sup)."""
    bold = ital = sub = sup = False
    segs = []
    for tok in TOKEN_RE.split(text):
        if not tok:
            continue
        if tok == "**":
            bold = not bold
        elif tok == "*":
            ital = not ital
        elif tok == "<sub>":
            sub = True
        elif tok == "</sub>":
            sub = False
        elif tok == "<sup>":
            sup = True
        elif tok == "</sup>":
            sup = False
        else:
            if tok.startswith("`") and tok.endswith("`") and len(tok) >= 2:
                tok = tok[1:-1]
            segs.append((tok, bold, ital, sub, sup))
    if bold or ital or sub or sup:
        warn(f"unbalanced inline markup ({where}): {text[:80]!r}")
    return segs


# ===========================================================================
# docx helpers
# ===========================================================================
def set_rfonts(rpr, name=FONT_NAME):
    rf = rpr.find(qn("w:rFonts"))
    if rf is None:
        rf = OxmlElement("w:rFonts")
        rpr.insert(0, rf)
    for att in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if rf.get(qn(att)) is not None:
            del rf.attrib[qn(att)]
    for att in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rf.set(qn(att), name)


def style_font(style, size=None, bold=None, italic=None):
    f = style.font
    f.name = FONT_NAME
    f.color.rgb = BLACK
    if size is not None:
        f.size = Pt(size)
    if bold is not None:
        f.bold = bold
    if italic is not None:
        f.italic = italic
    rpr = style.element.get_or_add_rPr()
    set_rfonts(rpr)
    col = rpr.find(qn("w:color"))
    for att in ("w:themeColor", "w:themeShade", "w:themeTint"):
        if col is not None and col.get(qn(att)) is not None:
            del col.attrib[qn(att)]
    if size is not None:
        szcs = rpr.find(qn("w:szCs"))
        if szcs is None:
            szcs = OxmlElement("w:szCs")
            rpr.find(qn("w:sz")).addnext(szcs)
        szcs.set(qn("w:val"), str(int(size * 2)))


def para_fmt(style, align=None, line=None, before=None, after=None,
             keep_next=None, widow=True, left_in=None, hanging_in=None):
    pf = style.paragraph_format
    if align is not None:
        pf.alignment = align
    if line is not None:
        pf.line_spacing = line
    if before is not None:
        pf.space_before = Pt(before)
    if after is not None:
        pf.space_after = Pt(after)
    if keep_next is not None:
        pf.keep_with_next = keep_next
    pf.widow_control = widow
    pf.first_line_indent = None if hanging_in is None else Inches(-hanging_in)
    if left_in is not None:
        pf.left_indent = Inches(left_in)


def get_style(doc, name, base="Normal", stype=WD_STYLE_TYPE.PARAGRAPH):
    try:
        return doc.styles[name]
    except KeyError:
        s = doc.styles.add_style(name, stype)
        if base:
            s.base_style = doc.styles[base]
        s.quick_style = True
        return s


def setup_styles(doc):
    st = doc.styles
    # document defaults: explicit Times New Roman, no theme fonts
    defaults = st.element.find(qn("w:docDefaults"))
    rpr = defaults.find(qn("w:rPrDefault")).find(qn("w:rPr"))
    set_rfonts(rpr)
    rpr.find(qn("w:sz")).set(qn("w:val"), str(BODY_PT * 2))
    rpr.find(qn("w:szCs")).set(qn("w:val"), str(BODY_PT * 2))

    normal = st["Normal"]
    style_font(normal, BODY_PT)
    para_fmt(normal, WD_ALIGN_PARAGRAPH.JUSTIFY, BODY_LINE_SPACING, 0, BODY_SPACE_AFTER_PT)
    normal.paragraph_format.first_line_indent = Inches(0)

    for lvl in (1, 2, 3):
        h = st[f"Heading {lvl}"]
        style_font(h, HEADING_PT, bold=True, italic=False)
        para_fmt(h, WD_ALIGN_PARAGRAPH.LEFT, BODY_LINE_SPACING,
                 HEADING_SPACE_BEFORE_PT, HEADING_SPACE_AFTER_PT, keep_next=True)
        h.paragraph_format.keep_together = True
    for name in ("Heading 1 Char", "Heading 2 Char", "Heading 3 Char"):
        style_font(st[name], HEADING_PT, bold=True, italic=False)

    for name in ("List Bullet", "List Bullet 2", "List Number", "List Number 2",
                 "List Continue", "List Continue 2"):
        s = st[name]
        style_font(s, BODY_PT)
        para_fmt(s, WD_ALIGN_PARAGRAPH.JUSTIFY, BODY_LINE_SPACING, 0, BODY_SPACE_AFTER_PT)
        # contextualSpacing would suppress the 6 pt after between items
        cs = s.element.pPr.find(qn("w:contextualSpacing"))
        if cs is not None:
            s.element.pPr.remove(cs)
    st["List Continue"].paragraph_format.left_indent = Inches(0.25)
    st["List Continue 2"].paragraph_format.left_indent = Inches(0.5)

    fh = get_style(doc, "Front Matter Heading")
    style_font(fh, HEADING_PT, bold=True, italic=False)
    para_fmt(fh, WD_ALIGN_PARAGRAPH.LEFT, BODY_LINE_SPACING,
             HEADING_SPACE_BEFORE_PT, HEADING_SPACE_AFTER_PT, keep_next=True)

    for name, align, keep in (("Table Caption", WD_ALIGN_PARAGRAPH.LEFT, True),
                              ("Figure Caption", WD_ALIGN_PARAGRAPH.CENTER, False)):
        s = get_style(doc, name)
        style_font(s, CAPTION_PT, bold=False, italic=False)
        para_fmt(s, align, CAPTION_LINE_SPACING, CAPTION_SPACE_BEFORE_PT,
                 CAPTION_SPACE_AFTER_PT if name == "Table Caption" else 12, keep_next=keep)
        s.paragraph_format.keep_together = True

    fig = get_style(doc, "Figure")
    style_font(fig, BODY_PT)
    para_fmt(fig, WD_ALIGN_PARAGRAPH.CENTER, 1.0, 12, 0, keep_next=True)

    for name, size in (("Table Text", TABLE_FONT_PT), ("Table Text Small", TABLE_WIDE_FONT_PT)):
        s = get_style(doc, name)
        style_font(s, size)
        para_fmt(s, WD_ALIGN_PARAGRAPH.LEFT, TABLE_LINE_SPACING, 0, 0)

    note = get_style(doc, "Table Note")
    style_font(note, TABLE_NOTE_PT, italic=True)
    para_fmt(note, WD_ALIGN_PARAGRAPH.LEFT, 1.0, 3, 12)

    ref = get_style(doc, "Reference")
    style_font(ref, BODY_PT)
    para_fmt(ref, WD_ALIGN_PARAGRAPH.LEFT, REF_LINE_SPACING, 0, BODY_SPACE_AFTER_PT,
             left_in=REF_HANGING_IN, hanging_in=REF_HANGING_IN)
    ref.paragraph_format.tab_stops.add_tab_stop(Inches(REF_HANGING_IN), WD_TAB_ALIGNMENT.LEFT)

    for name, size, bold in (("Cover Text", BODY_PT, False), ("Cover Title", COVER_TITLE_PT, True)):
        s = get_style(doc, name)
        style_font(s, size, bold=bold)
        para_fmt(s, WD_ALIGN_PARAGRAPH.CENTER, 1.15, 0, 6)

    for name in ("Header", "Footer"):
        s = st[name]
        style_font(s, FOOTER_PT)
        para_fmt(s, WD_ALIGN_PARAGRAPH.CENTER, 1.0, 0, 0)

    for lvl in (1, 2, 3):
        s = get_style(doc, f"TOC {lvl}")
        s.element.find(qn("w:name")).set(qn("w:val"), f"toc {lvl}")  # built-in name
        style_font(s, BODY_PT, bold=False)
        para_fmt(s, WD_ALIGN_PARAGRAPH.LEFT, 1.15, 0, 4,
                 left_in=0.25 * (lvl - 1))
        s.paragraph_format.tab_stops.add_tab_stop(
            Cm(PAGE_WIDTH_CM - 2 * MARGIN_CM) - Cm(0.01), WD_TAB_ALIGNMENT.RIGHT,
            WD_TAB_LEADER.DOTS)

    hl = get_style(doc, "Hyperlink", base="Default Paragraph Font", stype=WD_STYLE_TYPE.CHARACTER)
    style_font(hl)

    # Drop the template's unused coloured table styles (they carry theme colours)
    for s in st.element.findall(qn("w:style")):
        if s.get(qn("w:type")) == "table" and s.get(qn("w:styleId")) not in ("TableNormal", "TableGrid"):
            st.element.remove(s)
    # Any remaining theme-coloured borders/shading (e.g. Title) become black
    theme_atts = ("w:themeColor", "w:themeShade", "w:themeTint",
                  "w:themeFill", "w:themeFillShade", "w:themeFillTint")
    for el in st.element.iter():
        hit = False
        for att in theme_atts:
            if el.get(qn(att)) is not None:
                del el.attrib[qn(att)]
                hit = True
        if hit and el.get(qn("w:color")) is not None:
            el.set(qn("w:color"), "000000")

    # Scrub every style: Times New Roman everywhere, no theme colours/fonts
    for s in st.element.findall(qn("w:style")):
        rpr = s.find(qn("w:rPr"))
        if rpr is None:
            continue
        if rpr.find(qn("w:rFonts")) is not None:
            set_rfonts(rpr)
        for col in rpr.findall(qn("w:color")):
            col.set(qn("w:val"), "000000")
            for att in ("w:themeColor", "w:themeShade", "w:themeTint"):
                if col.get(qn(att)) is not None:
                    del col.attrib[qn(att)]


def patch_theme(doc):
    """Point the theme's major/minor Latin fonts at Times New Roman too."""
    for rel in doc.part.rels.values():
        if rel.reltype.endswith("/theme"):
            part = rel.target_part
            xml = part.blob.decode("utf-8")
            xml = re.sub(r'(<a:(?:major|minor)Font>\s*<a:latin typeface=")[^"]*"',
                         r'\1' + FONT_NAME + '"', xml)
            part._blob = xml.encode("utf-8")


# Schema order: elements that must FOLLOW the inserted element.
SETTINGS_AFTER_UPDATEFIELDS = [
    "hdrShapeDefaults", "footnotePr", "endnotePr", "compat", "docVars", "rsids",
    "mathPr", "attachedSchema", "themeFontLang", "clrSchemeMapping",
    "doNotIncludeSubdocsInStats", "doNotAutoCompressPictures", "forceUpgrade",
    "captions", "readModeInkLockDown", "smartTagType", "schemaLibrary",
    "shapeDefaults", "doNotEmbedSmartTags", "decimalSymbol", "listSeparator"]
SECTPR_AFTER_PGNUMTYPE = [
    "cols", "formProt", "vAlign", "noEndnote", "titlePg", "textDirection",
    "bidi", "rtlGutter", "docGrid", "printerSettings"]


def insert_before(parent, el, followers):
    names = {qn(f"w:{f}") for f in followers}
    for child in parent:
        if child.tag in names:
            child.addprevious(el)
            return
    parent.append(el)


def set_update_fields(doc):
    settings = doc.settings.element
    uf = settings.find(qn("w:updateFields"))
    if uf is None:
        uf = OxmlElement("w:updateFields")
        insert_before(settings, uf, SETTINGS_AFTER_UPDATEFIELDS)
    uf.set(qn("w:val"), "true")
    zoom = settings.find(qn("w:zoom"))   # template omits the required w:percent
    if zoom is not None and zoom.get(qn("w:percent")) is None:
        zoom.set(qn("w:percent"), "100")


def add_field(paragraph, instr, placeholder=""):
    def fld(kind):
        r = paragraph.add_run()
        fc = OxmlElement("w:fldChar")
        fc.set(qn("w:fldCharType"), kind)
        if kind == "begin":
            fc.set(qn("w:dirty"), "true")
        r._r.append(fc)
        return r
    fld("begin")
    r = paragraph.add_run()
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = f" {instr} "
    r._r.append(it)
    fld("separate")
    if placeholder:
        pr = paragraph.add_run(placeholder)
        pr.font.color.rgb = BLACK
    fld("end")


def set_pgnum(section, fmt=None, start=None):
    sectPr = section._sectPr
    pg = sectPr.find(qn("w:pgNumType"))
    if pg is None:
        pg = OxmlElement("w:pgNumType")
        insert_before(sectPr, pg, SECTPR_AFTER_PGNUMTYPE)
    for att in ("w:fmt", "w:start"):
        if pg.get(qn(att)) is not None:
            del pg.attrib[qn(att)]
    if fmt:
        pg.set(qn("w:fmt"), fmt)
    if start is not None:
        pg.set(qn("w:start"), str(start))


def set_orientation(section, landscape: bool):
    w, h = Cm(PAGE_WIDTH_CM), Cm(PAGE_HEIGHT_CM)
    section.orientation = WD_ORIENT.LANDSCAPE if landscape else WD_ORIENT.PORTRAIT
    section.page_width, section.page_height = (h, w) if landscape else (w, h)
    for side in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(section, side, Cm(MARGIN_CM))
    section.header_distance = Cm(1.25)
    section.footer_distance = Cm(1.25)


def text_width_in(section) -> float:
    return (section.page_width - section.left_margin - section.right_margin) / 914400


def add_runs(paragraph, segs, size=None):
    for txt, bold, ital, sub, sup in segs:
        r = paragraph.add_run(txt)
        if bold:
            r.bold = True
        if ital:
            r.italic = True
        if sub:
            r.font.subscript = True
        if sup:
            r.font.superscript = True
        if size:
            r.font.size = Pt(size)


# ---------------------------------------------------------------------------
# Tables
# ---------------------------------------------------------------------------
def plain(text: str) -> str:
    return re.sub(r"</?su[bp]>|\*\*|\*|`", "", text)


def column_widths(rows, total_in, font_pt):
    """CSS-style auto layout: min = longest word, max = longest cell."""
    char_in = 0.5 * font_pt / 72.0
    pad = 2 * TABLE_CELL_MARGIN_LR_IN + 0.02
    ncol = len(rows[0])
    mins, maxs = [0.0] * ncol, [0.0] * ncol
    for ri, r in enumerate(rows):
        f = 1.1 if ri == 0 else 1.0
        for c, cell in enumerate(r):
            t = plain(cell)
            words = t.split() or [""]
            mins[c] = max(mins[c], max(len(w) for w in words) * char_in * f + pad)
            # headers are expected to wrap onto about two lines
            share = 0.5 if ri == 0 else 1.0
            maxs[c] = max(maxs[c], len(t) * char_in * f * share + pad)
    smin, smax = sum(mins), sum(maxs)
    if smax <= total_in:
        widths = [m * total_in / smax for m in maxs]
    elif smin >= total_in:
        widths = [m * total_in / smin for m in mins]
    else:
        k = (total_in - smin) / (smax - smin)
        widths = [mn + (mx - mn) * k for mn, mx in zip(mins, maxs)]
    return widths


def add_table(doc, rows, total_in, cites, where):
    ncol = len(rows[0])
    wide = ncol >= TABLE_WIDE_MIN_COLS
    style = "Table Text Small" if wide else "Table Text"
    font_pt = TABLE_WIDE_FONT_PT if wide else TABLE_FONT_PT
    table = doc.add_table(rows=len(rows), cols=ncol)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl = table._tbl
    tblPr = tbl.tblPr
    # width = text width
    tblW = tblPr.find(qn("w:tblW"))
    if tblW is None:
        tblW = OxmlElement("w:tblW")
        tblPr.append(tblW)
    tblW.set(qn("w:type"), "dxa")
    tblW.set(qn("w:w"), str(int(round(total_in * 1440))))
    borders = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        b = OxmlElement(f"w:{side}")
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), str(TABLE_BORDER_SZ))
        b.set(qn("w:space"), "0")
        b.set(qn("w:color"), "000000")
        borders.append(b)
    tblPr.append(borders)
    mar = OxmlElement("w:tblCellMar")
    for side, val in (("top", TABLE_CELL_MARGIN_TB_IN), ("left", TABLE_CELL_MARGIN_LR_IN),
                      ("bottom", TABLE_CELL_MARGIN_TB_IN), ("right", TABLE_CELL_MARGIN_LR_IN)):
        m = OxmlElement(f"w:{side}")
        m.set(qn("w:w"), str(int(round(val * 1440))))
        m.set(qn("w:type"), "dxa")
        mar.append(m)
    tblPr.append(mar)
    look = tblPr.find(qn("w:tblLook"))
    if look is not None:
        tblPr.remove(look)

    widths = column_widths([[cites.sub(c) for c in r] for r in rows], total_in, font_pt)
    grid = tbl.tblGrid
    for gc, w in zip(grid.findall(qn("w:gridCol")), widths):
        gc.set(qn("w:w"), str(int(round(w * 1440))))
    for ri, r in enumerate(rows):
        row = table.rows[ri]
        trPr = row._tr.get_or_add_trPr()
        trPr.append(OxmlElement("w:cantSplit"))
        if ri == 0:
            trPr.append(OxmlElement("w:tblHeader"))
        for ci, cell_text in enumerate(r):
            cell = row.cells[ci]
            cell.width = Inches(widths[ci])
            if ri == 0:
                shd = OxmlElement("w:shd")
                shd.set(qn("w:val"), "clear")
                shd.set(qn("w:color"), "auto")
                shd.set(qn("w:fill"), TABLE_HEADER_FILL)
                cell._tc.get_or_add_tcPr().append(shd)
            p = cell.paragraphs[0]
            p.style = doc.styles[style]
            if ri == 0:
                p.paragraph_format.keep_with_next = True
            segs = inline_segments(cites.sub(cell_text), where)
            if ri == 0:
                segs = [(t, True, i, s, u) for t, b, i, s, u in segs]
            add_runs(p, segs)
    return table


# ===========================================================================
# Build
# ===========================================================================
def build():
    bib = parse_bib(BIB.read_text(encoding="utf-8"))
    curated = parse_curated(CURATED.read_text(encoding="utf-8"))
    chapters = [parse_markdown(p.read_text(encoding="utf-8"), p.name) for p in CHAPTERS]

    cites = Citations(set(bib))
    for blocks in chapters:
        for t in iter_texts(blocks):
            cites.scan(t)

    doc = Document()
    setup_styles(doc)
    patch_theme(doc)
    set_update_fields(doc)
    core = doc.core_properties
    core.title = COVER["title"]
    core.author = "; ".join(COVER["authors"])
    core.subject = "SCMP 405 Group Research Report (Chapters 1-4)"

    # --- Section 1: cover -------------------------------------------------
    sec = doc.sections[0]
    set_orientation(sec, False)

    def cover(text, style="Cover Text", before=0, bold=False):
        p = doc.add_paragraph(style=style)
        p.paragraph_format.space_before = Pt(before)
        r = p.add_run(text)
        if bold:
            r.bold = True
        return p

    cover(COVER["course"], before=36)
    cover(COVER["title"], style="Cover Title", before=96)
    cover(COVER["subtitle"], before=18)
    cover("Prepared by:", before=96, bold=True)
    for name in COVER["authors"]:
        cover(name)
    cover("Supervisor:", before=24, bold=True)
    cover(COVER["supervisor"])
    cover(COVER["degree"], before=96)
    cover(COVER["date"], before=12)

    # --- Section 2: front matter (roman) -----------------------------------
    sec = doc.add_section(WD_SECTION.NEW_PAGE)
    set_orientation(sec, False)
    set_pgnum(sec, "lowerRoman", 1)
    sec.footer.is_linked_to_previous = False
    fp = sec.footer.paragraphs[0]
    fp.style = doc.styles["Footer"]
    add_field(fp, "PAGE")

    for k, (title, instr) in enumerate((
            ("Table of Contents", 'TOC \\o "1-3" \\h \\z \\u'),
            ("List of Tables", 'TOC \\h \\z \\t "Table Caption,1"'),
            ("List of Figures", 'TOC \\h \\z \\t "Figure Caption,1"'))):
        h = doc.add_paragraph(title, style="Front Matter Heading")
        if k > 0:
            h.paragraph_format.page_break_before = True
        p = doc.add_paragraph(style="Normal")
        add_field(p, instr, FIELD_PLACEHOLDER)

    # --- Section 3+: chapters (arabic) --------------------------------------
    sec = doc.add_section(WD_SECTION.NEW_PAGE)
    set_orientation(sec, False)
    set_pgnum(sec, "decimal", 1)
    portrait_w = text_width_in(sec)

    for ci, blocks in enumerate(chapters):
        src = CHAPTERS[ci].name
        landscape = False
        for bi, b in enumerate(blocks):
            t = b["t"]
            if t == "heading":
                p = doc.add_paragraph(style=f"Heading {b['level']}")
                if b["level"] == 1 and ci > 0:
                    p.paragraph_format.page_break_before = True
                add_runs(p, inline_segments(cites.sub(b["text"]), src))
            elif t == "para":
                p = doc.add_paragraph(style="Normal")
                add_runs(p, inline_segments(cites.sub(b["text"]), src))
            elif t == "list":
                num_id = None
                for it in b["items"]:
                    lvl = it["level"]
                    if it["kind"] == "bullet":
                        style = "List Bullet" if lvl == 0 else "List Bullet 2"
                    else:
                        style = "List Number" if lvl == 0 else "List Number 2"
                    p = doc.add_paragraph(style=style)
                    if it["kind"] == "number" and lvl == 0:
                        if num_id is None:
                            num_id = new_numbering_instance(doc, "List Number")
                        set_num(p, num_id)
                    add_runs(p, inline_segments(cites.sub(it["paras"][0]), src))
                    for extra in it["paras"][1:]:
                        cont = "List Continue" if lvl == 0 else "List Continue 2"
                        q = doc.add_paragraph(style=cont)
                        add_runs(q, inline_segments(cites.sub(extra), src))
            elif t == "caption":
                if b["kind"] == "Table" and b["num"] in LANDSCAPE_TABLES:
                    s = doc.add_section(WD_SECTION.NEW_PAGE)
                    set_orientation(s, True)
                    set_pgnum(s, "decimal")
                    landscape = True
                style = "Table Caption" if b["kind"] == "Table" else "Figure Caption"
                p = doc.add_paragraph(style=style)
                add_runs(p, inline_segments(cites.sub(b["text"]), src))
            elif t == "table":
                width = text_width_in(doc.sections[-1])
                add_table(doc, b["rows"], width, cites, src)
                nxt = blocks[bi + 1] if bi + 1 < len(blocks) else None
                if landscape and not (nxt and nxt["t"] == "note"):
                    s = doc.add_section(WD_SECTION.NEW_PAGE)
                    set_orientation(s, False)
                    set_pgnum(s, "decimal")
                    landscape = False
            elif t == "note":
                p = doc.add_paragraph(style="Table Note")
                add_runs(p, inline_segments(cites.sub(b["text"]), src))
                if landscape:
                    s = doc.add_section(WD_SECTION.NEW_PAGE)
                    set_orientation(s, False)
                    set_pgnum(s, "decimal")
                    landscape = False
            elif t == "image":
                path = (CHAPTERS[ci].parent / b["path"]).resolve()
                if not path.exists():
                    raise SystemExit(f"missing figure {path}")
                width = FLOWCHART_WIDTH_IN if "fig3_1" in path.name else FIG_WIDTH_IN
                width = min(width, portrait_w)
                p = doc.add_paragraph(style="Figure")
                run = p.add_run()
                shape = run.add_picture(str(path), width=Inches(width))
                docpr = shape._inline.find(qn("wp:docPr"))
                docpr.set("descr", b["alt"])
            else:
                raise AssertionError(t)

    # --- References --------------------------------------------------------
    h = doc.add_paragraph("References", style="Heading 1")
    h.paragraph_format.page_break_before = True
    printed = []
    for n, key in enumerate(cites.order, 1):
        if key in curated:
            segs = curated[key]
        elif key in bib:
            segs = ieee_from_bib(bib[key])
        else:
            segs = [(f"MISSING REFERENCE {key}", False)]
        p = doc.add_paragraph(style="Reference")
        p.add_run(f"[{n}]\t")
        for txt, it in segs:
            r = p.add_run(txt)
            if it:
                r.italic = True
        printed.append(f"[{n}] " + "".join(t for t, _ in segs))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)

    uncited = sorted(set(bib) - set(cites.order))
    print("=" * 78)
    print(f"Reference list ({len(printed)} entries, numbered by first citation)")
    print("=" * 78)
    for line in printed:
        print(line)
    print("=" * 78)
    print(f"bib entries: {len(bib)}; cited: {len(cites.order)}; uncited: {', '.join(uncited) or 'none'}")
    if WARNINGS:
        print("Parser warnings:")
        for w in WARNINGS:
            print("  -", w)
    else:
        print("Parser warnings: none")
    print(f"Wrote {OUT.relative_to(ROOT)}")


# ---------------------------------------------------------------------------
# numbering (restart each numbered list at 1)
# ---------------------------------------------------------------------------
def new_numbering_instance(doc, style_name):
    numbering = doc.part.numbering_part.element
    style = doc.styles[style_name]
    base_num_id = style.element.pPr.numPr.numId.val
    abstract_id = None
    for num in numbering.findall(qn("w:num")):
        if num.get(qn("w:numId")) == str(base_num_id):
            abstract_id = num.find(qn("w:abstractNumId")).get(qn("w:val"))
    if abstract_id is None:
        raise SystemExit(f"numbering for {style_name} not found")
    ids = [int(n.get(qn("w:numId"))) for n in numbering.findall(qn("w:num"))]
    new_id = max(ids) + 1
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(new_id))
    a = OxmlElement("w:abstractNumId")
    a.set(qn("w:val"), abstract_id)
    num.append(a)
    ov = OxmlElement("w:lvlOverride")
    ov.set(qn("w:ilvl"), "0")
    so = OxmlElement("w:startOverride")
    so.set(qn("w:val"), "1")
    ov.append(so)
    num.append(ov)
    numbering.append(num)
    return new_id


def set_num(paragraph, num_id, ilvl=0):
    pPr = paragraph._p.get_or_add_pPr()
    numPr = pPr.get_or_add_numPr()
    numPr.get_or_add_ilvl().val = ilvl
    numPr.get_or_add_numId().val = num_id


if __name__ == "__main__":
    build()

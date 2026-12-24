#!/usr/bin/env python3
"""Structural checks on report/Dawa_Research_Report_Ch1-4.docx.

Usage:  python3 report/verify_docx.py [path.docx]
Exits 1 if any check fails.
"""

from __future__ import annotations

import re
import sys
import zipfile
from pathlib import Path

from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W,
      "wp": "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
      "a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
FONT = "Times New Roman"
ROOT = Path(__file__).resolve().parent.parent
DEFAULT = ROOT / "report" / "Dawa_Research_Report_Ch1-4.docx"

TITLE = ("A Privacy-Preserving Reverse-Broadcast Architecture for Locating Scarce "
         "Pharmaceuticals and Redistributing Near-Expiry Inventory in Independent "
         "Pharmacy Networks")
NAMES = ["Ahmed Emad Tariq", "Lawand Bestoon Taha"]
SUPERVISOR = "Dr. Bestoon Hussien"
HEADING_STYLES = {"Heading1", "Heading2", "Heading3", "FrontMatterHeading"}
BODY_STYLES = {"Normal", "ListBullet", "ListBullet2", "ListNumber", "ListNumber2",
               "ListContinue", "ListContinue2"}


def q(tag):
    p, t = tag.split(":")
    return f"{{{NS[p]}}}{t}"


def wattr(el, name):
    return None if el is None else el.get(f"{{{W}}}{name}")


class Styles:
    def __init__(self, root):
        self.by_id = {s.get(q("w:styleId")): s for s in root.findall("w:style", NS)}
        self.defaults_rpr = root.find("w:docDefaults/w:rPrDefault/w:rPr", NS)
        self.defaults_ppr = root.find("w:docDefaults/w:pPrDefault/w:pPr", NS)
        self.default_para = next((sid for sid, s in self.by_id.items()
                                  if s.get(q("w:type")) == "paragraph" and wattr(s, "default") == "1"),
                                 "Normal")

    def chain(self, sid):
        seen = []
        while sid and sid in self.by_id and sid not in seen:
            seen.append(sid)
            b = self.by_id[sid].find("w:basedOn", NS)
            sid = wattr(b, "val")
        return seen

    def name(self, sid):
        s = self.by_id.get(sid)
        n = s.find("w:name", NS) if s is not None else None
        return wattr(n, "val") or sid

    def rprop(self, sid, getter):
        for s in self.chain(sid):
            v = getter(self.by_id[s].find("w:rPr", NS))
            if v is not None:
                return v, s
        return getter(self.defaults_rpr), "docDefaults"

    def pprop(self, sid, getter):
        for s in self.chain(sid):
            v = getter(self.by_id[s].find("w:pPr", NS))
            if v is not None:
                return v, s
        return getter(self.defaults_ppr), "docDefaults"


def g_font(rpr):
    if rpr is None:
        return None
    rf = rpr.find("w:rFonts", NS)
    if rf is None:
        return None
    for att in ("asciiTheme", "hAnsiTheme"):
        if wattr(rf, att):
            return f"theme:{wattr(rf, att)}"
    return wattr(rf, "ascii")


def g_all_fonts(rpr):
    if rpr is None:
        return None
    rf = rpr.find("w:rFonts", NS)
    if rf is None:
        return None
    return tuple(wattr(rf, a) for a in ("ascii", "hAnsi", "eastAsia", "cs"))


def g_sz(rpr):
    if rpr is None:
        return None
    el = rpr.find("w:sz", NS)
    return None if el is None else int(wattr(el, "val"))


def g_bool(tag):
    def f(rpr):
        if rpr is None:
            return None
        el = rpr.find(f"w:{tag}", NS)
        if el is None:
            return None
        return wattr(el, "val") not in ("0", "false", "off")
    return f


def g_color(rpr):
    if rpr is None:
        return None
    el = rpr.find("w:color", NS)
    if el is None:
        return None
    return (wattr(el, "val") or "").upper() + ("|theme" if wattr(el, "themeColor") else "")


def g_line(ppr):
    if ppr is None:
        return None
    sp = ppr.find("w:spacing", NS)
    if sp is None or wattr(sp, "line") is None:
        return None
    return (int(wattr(sp, "line")), wattr(sp, "lineRule") or "auto")


def para_style(p):
    ps = p.find("w:pPr/w:pStyle", NS)
    return wattr(ps, "val") or "Normal"


def para_text(p):
    return "".join(t.text or "" for t in p.iter(q("w:t")))


class Report:
    def __init__(self):
        self.failed = []

    def check(self, num, title, ok, details):
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {num}. {title}")
        for d in details:
            print(f"       {d}")
        if not ok:
            self.failed.append(num)


def main(path: Path) -> int:
    z = zipfile.ZipFile(path)
    doc = etree.fromstring(z.read("word/document.xml"))
    styles = Styles(etree.fromstring(z.read("word/styles.xml")))
    settings = etree.fromstring(z.read("word/settings.xml"))
    hf_parts = {n: etree.fromstring(z.read(n)) for n in z.namelist()
                if re.match(r"word/(header|footer)\d*\.xml$", n)}
    body = doc.find("w:body", NS)
    rep = Report()

    # ---- walk body: sections, chapters, captions --------------------------
    paras_all = list(body.iter(q("w:p")))
    in_table = {id(p) for tbl in body.iter(q("w:tbl")) for p in tbl.iter(q("w:p"))}

    # section index of every top-level block
    sections, current = [], []
    for el in body:
        current.append(el)
        sp = el.find("w:pPr/w:sectPr", NS) if el.tag == q("w:p") else None
        if sp is not None:
            sections.append((current, sp))
            current = []
    sections.append((current, body.find("w:sectPr", NS)))

    # ================= 1. fonts ============================================
    bad_fonts = []
    nruns = 0

    def check_runs(root, label):
        nonlocal nruns
        for p in root.iter(q("w:p")):
            sid = para_style(p)
            for r in p.iter(q("w:r")):
                if r.find("w:t", NS) is None and r.find("w:instrText", NS) is None:
                    continue
                nruns += 1
                rpr = r.find("w:rPr", NS)
                f = g_font(rpr)
                src = "run"
                if f is None and rpr is not None and rpr.find("w:rStyle", NS) is not None:
                    f, src = styles.rprop(wattr(rpr.find("w:rStyle", NS), "val"), g_font)
                if f is None:
                    f, src = styles.rprop(sid, g_font)
                if f != FONT:
                    bad_fonts.append(f"{label}: style={sid} font={f} (from {src}) text={para_text(p)[:50]!r}")

    check_runs(body, "body")
    for n, root in hf_parts.items():
        check_runs(root, n)
    # style definitions themselves (all four slots)
    bad_style_fonts = []
    for sid, s in styles.by_id.items():
        fonts = g_all_fonts(s.find("w:rPr", NS))
        if fonts is not None and any(x != FONT for x in fonts):
            bad_style_fonts.append(f"style {sid}: rFonts={fonts}")
    dfonts = g_all_fonts(styles.defaults_rpr)
    if dfonts is None or any(x != FONT for x in dfonts):
        bad_style_fonts.append(f"docDefaults rFonts={dfonts}")
    for need in ("Normal", "Heading1", "Heading2", "Heading3", "TableCaption", "FigureCaption",
                 "ListBullet", "ListNumber", "TableText", "Footer", "TOC1", "TOC2", "TOC3"):
        if need not in styles.by_id:
            bad_style_fonts.append(f"style {need} missing")
        elif g_all_fonts(styles.by_id[need].find("w:rPr", NS)) != (FONT,) * 4:
            bad_style_fonts.append(f"style {need}: rFonts not explicitly TNR in all four slots")
    rep.check(1, "Every run resolves to Times New Roman", not bad_fonts and not bad_style_fonts,
              [f"{nruns} text runs checked (body + {len(hf_parts)} header/footer parts)",
               f"run exceptions: {len(bad_fonts)}", *bad_fonts[:10],
               f"style exceptions: {len(bad_style_fonts)}", *bad_style_fonts[:10]])

    # ================= 2. heading / body formatting ========================
    bad2, nhead, nbody = [], 0, 0
    for p in paras_all:
        sid = para_style(p)
        if id(p) in in_table:
            continue
        txt = para_text(p)
        if sid in HEADING_STYLES:
            nhead += 1
            sz, _ = styles.rprop(sid, g_sz)
            b, _ = styles.rprop(sid, g_bool("b"))
            it, _ = styles.rprop(sid, g_bool("i"))
            col, _ = styles.rprop(sid, g_color)
            for r in p.iter(q("w:r")):
                rpr = r.find("w:rPr", NS)
                if g_sz(rpr) not in (None, 28) or g_bool("b")(rpr) is False or g_bool("i")(rpr):
                    bad2.append(f"heading run override: {txt[:50]!r}")
            if sz != 28 or not b or it or col != "000000":
                bad2.append(f"heading {sid} sz={sz} bold={b} italic={it} color={col}: {txt[:50]!r}")
        elif sid in BODY_STYLES:
            nbody += 1
            sz, _ = styles.rprop(sid, g_sz)
            line = g_line(p.find("w:pPr", NS)) or styles.pprop(sid, g_line)[0]
            for r in p.iter(q("w:r")):
                rs = g_sz(r.find("w:rPr", NS))
                if rs not in (None, 24):
                    bad2.append(f"body run size {rs}: {txt[:50]!r}")
            if sz != 24 or line != (360, "auto"):
                bad2.append(f"body {sid} sz={sz} line={line}: {txt[:50]!r}")
    rep.check(2, "Headings 14 pt bold black; body 12 pt at 1.5 lines", not bad2,
              [f"{nhead} heading paragraphs, {nbody} body/list paragraphs outside tables",
               f"exceptions: {len(bad2)}", *bad2[:10]])

    # ================= 3. colours ==========================================
    bad3 = []
    parts = {"word/document.xml": doc, "word/styles.xml": etree.fromstring(z.read("word/styles.xml")),
             **hf_parts}
    for n, root in parts.items():
        for c in root.iter(q("w:color")):
            val = (wattr(c, "val") or "").upper()
            if wattr(c, "themeColor"):
                bad3.append(f"{n}: themeColor={wattr(c, 'themeColor')}")
            elif val not in ("000000", "AUTO"):
                bad3.append(f"{n}: color={val}")
    for sid in ("Heading1", "Heading2", "Heading3", "Normal", "TableCaption", "FigureCaption",
                "TOC1", "TOC2", "TOC3", "Hyperlink"):
        if sid in styles.by_id:
            col, _ = styles.rprop(sid, g_color)
            if col not in ("000000",):
                bad3.append(f"style {sid} resolves to colour {col}")
    rep.check(3, "All colours black; no theme colours", not bad3,
              [f"exceptions: {len(bad3)}", *bad3[:10]])

    # ================= 4. leftover markup ==================================
    texts = [para_text(p) for p in paras_all]
    for root in hf_parts.values():
        texts += [para_text(p) for p in root.iter(q("w:p"))]
    bad4 = []
    for t in texts:
        for pat in ("[@", "**", "`", "<sub>", "</sub>", "<sup>", "</sup>", "*"):
            if pat in t:
                bad4.append(f"{pat!r} in {t[:70]!r}")
                break
    rep.check(4, "No leftover Markdown ([@, **, *, backticks, <sub>/<sup>)", not bad4,
              [f"exceptions: {len(bad4)}", *bad4[:10]])

    # locate the References heading
    ref_idx = next(i for i, p in enumerate(paras_all)
                   if para_style(p) == "Heading1" and para_text(p).strip() == "References")
    ref_entries = [p for p in paras_all[ref_idx + 1:] if para_style(p) == "Reference"]
    chapter_starts = {i: para_text(p) for i, p in enumerate(paras_all)
                      if para_style(p) == "Heading1" and para_text(p).startswith("Chapter")}

    # ================= 5. citations ========================================
    body_text = [para_text(p) for i, p in enumerate(paras_all)
                 if i < ref_idx and min(chapter_starts, default=0) <= i]
    seq = []
    cite_re = re.compile(r"\[(\d+)\](?:–\[(\d+)\])?")
    for t in body_text:
        for m in cite_re.finditer(t):
            a = int(m.group(1))
            b = int(m.group(2)) if m.group(2) else a
            seq.extend(range(a, b + 1))
    used = set(seq)
    n_refs = len(ref_entries)
    first = []
    for x in seq:
        if x not in first:
            first.append(x)
    ref_nums = [int(re.match(r"\[(\d+)\]", para_text(p)).group(1)) for p in ref_entries]
    ok5 = (used == set(range(1, n_refs + 1)) and first == sorted(first)
           and ref_nums == list(range(1, n_refs + 1)))
    rep.check(5, "Citations 1..N, first appearances increasing", ok5,
              [f"reference entries N = {n_refs}; distinct numbers cited = {len(used)}; "
               f"citation instances = {len(seq)}",
               f"missing from text: {sorted(set(range(1, n_refs + 1)) - used) or 'none'}; "
               f"out of range: {sorted(used - set(range(1, n_refs + 1))) or 'none'}",
               f"first-appearance order increasing: {first == sorted(first)}",
               f"reference list numbered 1..N: {ref_nums == list(range(1, n_refs + 1))}"])

    # ================= 6. captions =========================================
    caps = {"Table": [], "Figure": []}
    cap_text = {}
    for p in paras_all:
        sid = para_style(p)
        if sid in ("TableCaption", "FigureCaption"):
            m = re.match(r"(Table|Figure) (\d+)\.(\d+)\.", para_text(p))
            if not m:
                caps.setdefault("bad", []).append(para_text(p)[:50])
                continue
            caps[m.group(1)].append((int(m.group(2)), int(m.group(3))))
            cap_text[f"{m.group(1)} {m.group(2)}.{m.group(3)}"] = para_text(p)
    bad6 = list(caps.get("bad", []))
    summary6 = []
    for kind in ("Table", "Figure"):
        by_ch = {}
        for ch, n in caps[kind]:
            by_ch.setdefault(ch, []).append(n)
        for ch, nums in sorted(by_ch.items()):
            summary6.append(f"{kind}s ch{ch}: {nums}")
            if nums != list(range(1, len(nums) + 1)):
                bad6.append(f"{kind} numbers in chapter {ch} not consecutive: {nums}")
    mention_re = re.compile(r"\b(Tables?|Figures?)\s+(\d+\.\d+(?:(?:,\s*|\s+and\s+|\s*–\s*)\d+\.\d+)*)")
    nment = 0
    for i, p in enumerate(paras_all):
        if i >= ref_idx or para_style(p) in ("TableCaption", "FigureCaption"):
            continue
        for m in mention_re.finditer(para_text(p)):
            kind = "Table" if m.group(1).startswith("Table") else "Figure"
            for num in re.findall(r"\d+\.\d+", m.group(2)):
                nment += 1
                if f"{kind} {num}" not in cap_text:
                    bad6.append(f"mention of {kind} {num} has no caption: {para_text(p)[:60]!r}")
    rep.check(6, "Caption numbering consecutive; every mention resolves", not bad6,
              [*summary6, f"in-text mentions checked: {nment}", f"exceptions: {len(bad6)}", *bad6[:10]])

    # ================= 7. counts ===========================================
    blips = list(body.iter(q("a:blip")))
    ch4_start = next(i for i, t in chapter_starts.items() if t.startswith("Chapter 4"))
    ch4_tables = sum(1 for ch, _ in caps["Table"] if ch == 4)
    ch4_figs = sum(1 for ch, _ in caps["Figure"] if ch == 4)
    # count actual table/image objects between Chapter 4 heading and References
    top = list(body)
    ch4_el = paras_all[ch4_start]
    ref_el = paras_all[ref_idx]
    i0, i1 = top.index(ch4_el), top.index(ref_el)
    ch4_tbl_obj = sum(1 for el in top[i0:i1] if el.tag == q("w:tbl"))
    ch4_img_obj = sum(1 for el in top[i0:i1] for _ in el.iter(q("a:blip")))
    all_tables = sum(1 for el in top if el.tag == q("w:tbl"))
    per_ch = {}
    for ch, _ in caps["Table"]:
        per_ch.setdefault(ch, [0, 0])[0] += 1
    for ch, _ in caps["Figure"]:
        per_ch.setdefault(ch, [0, 0])[1] += 1
    ok7 = (len(blips) == 5 and ch4_tables == ch4_tbl_obj == 8 and ch4_figs == ch4_img_obj == 4
           and all_tables == len(caps["Table"]))
    rep.check(7, "Counts of images, tables and figures", ok7,
              [f"images in document: {len(blips)} (expect 5)",
               f"tables in document: {all_tables}; table captions: {len(caps['Table'])}",
               f"Chapter 4: {ch4_tbl_obj} tables / {ch4_tables} captions (expect 8); "
               f"{ch4_img_obj} figures / {ch4_figs} captions (expect 4)",
               "per chapter (tables, figures): " +
               ", ".join(f"ch{c}: {v[0]}T {v[1]}F" for c, v in sorted(per_ch.items()))])

    # ================= 8. cover ============================================
    cover_els, _ = sections[0]
    cover_text = "\n".join(para_text(p) for el in cover_els for p in el.iter(q("w:p")))
    missing = [s for s in [TITLE, *NAMES, SUPERVISOR] if s not in cover_text]
    cover_has_footer = sections[0][1].find("w:footerReference", NS) is not None
    rep.check(8, "Cover page has title, both names and supervisor", not missing and not cover_has_footer,
              [f"missing: {missing or 'none'}",
               f"cover section has its own footer (page number): {cover_has_footer}"])

    # ================= 9. orientation ======================================
    bad9, desc9 = [], []
    for k, (els, sp) in enumerate(sections):
        pgsz = sp.find("w:pgSz", NS)
        w, h = int(wattr(pgsz, "w")), int(wattr(pgsz, "h"))
        orient = wattr(pgsz, "orient") or "portrait"
        landscape = w > h
        txt = " ".join(para_text(p) for el in els for p in el.iter(q("w:p")))
        has_t21 = "Table 2.1." in " ".join(para_text(p) for el in els if el.tag == q("w:p")
                                           for p in [el] if para_style(p) == "TableCaption")
        pgn = sp.find("w:pgNumType", NS)
        desc9.append(f"section {k + 1}: {w}x{h} {orient}; pgNum fmt={wattr(pgn, 'fmt')} "
                     f"start={wattr(pgn, 'start')}; starts {txt[:45]!r}")
        if has_t21 and not (landscape and orient == "landscape"):
            bad9.append(f"section {k + 1} holds Table 2.1 but is not landscape")
        if not has_t21 and (landscape or orient == "landscape"):
            bad9.append(f"section {k + 1} is landscape but does not hold Table 2.1")
        if has_t21:
            tbls = [el for el in els if el.tag == q("w:tbl")]
            if len(tbls) != 1:
                bad9.append(f"landscape section holds {len(tbls)} tables")
    if not any(True for els, _ in sections for el in els if el.tag == q("w:p")
               and para_style(el) == "TableCaption" and para_text(el).startswith("Table 2.1.")):
        bad9.append("Table 2.1 caption not found")
    rep.check(9, "Table 2.1 section landscape; all other sections portrait", not bad9,
              [*desc9, *bad9])

    # ---- extra informational checks --------------------------------------
    uf = settings.find("w:updateFields", NS)
    instr = [t.text.strip() for t in body.iter(q("w:instrText"))]
    extra_ok = (wattr(uf, "val") == "true"
                and 'TOC \\o "1-3" \\h \\z \\u' in instr
                and 'TOC \\h \\z \\t "Table Caption,1"' in instr
                and 'TOC \\h \\z \\t "Figure Caption,1"' in instr)
    rep.check(10, "Fields: TOC, List of Tables, List of Figures; updateFields=true", extra_ok,
              [f"updateFields={wattr(uf, 'val')}", *[f"field: {i}" for i in instr]])

    print()
    if rep.failed:
        print(f"VERIFICATION FAILED: checks {rep.failed}")
        return 1
    print("VERIFICATION PASSED: all checks OK")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT))

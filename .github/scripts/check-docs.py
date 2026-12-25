#!/usr/bin/env python3
"""Checks that the SRS, the SAD and the ADRs agree with each other.

Fails on an undefined ID, a duplicated requirement, a broken relative link, or a
functional requirement that SRS Appendix F does not assign to exactly one stage.
"""
import re
import sys
from collections import Counter
from pathlib import Path

DOCS = Path(__file__).resolve().parents[2] / "docs"
srs = (DOCS / "SRS.md").read_text(encoding="utf-8")
sad = (DOCS / "SAD.md").read_text(encoding="utf-8")
adrs = "\n".join(p.read_text(encoding="utf-8") for p in sorted(DOCS.glob("adr/0*.md")))
sources = {"SRS": srs, "SAD": sad, "ADRs": adrs}
problems: list[str] = []

# Requirements
rows = re.findall(r"^\| ((?:FR|NFR)-[A-Z0-9]+-\d+) \|.*\| [MSCW] \| [^|]*\|\s*$", srs, re.M)
defined = set(rows)
problems += [f"SRS defines {i} {n} times" for i, n in Counter(rows).items() if n > 1]
for name, text in sources.items():
    used = set()
    for prefix, first, last in re.findall(r"\b((?:FR|NFR)-[A-Z0-9]+)-(\d{2,3})(?:…(\d{2,3}))?", text):
        used |= {f"{prefix}-{n}" for n in (first, last) if n}
    problems += [f"{name} uses undefined {i}" for i in sorted(used - defined)]

# Parameters and other IDs
params = set(re.findall(r"^\| (P-\w+) \|", srs, re.M))
for name, text in sources.items():
    used = set(re.findall(r"`(P-\d+[a-z]*)`", text))
    problems += [f"{name} uses undefined parameter {i}" for i in sorted(used - params)]
everything = srs + sad + adrs
for prefix in ("INV", "DR", "TBD", "UC", "BR", "A", "D", "C", "R", "T", "QS", "CR", "G1", "G2"):
    known = set(re.findall(rf"^\| \**({prefix}-\d+)\b", srs + "\n" + sad, re.M))
    used = set(re.findall(rf"(?<![A-Z-])({prefix}-\d+)\b", everything))
    problems += [f"undefined {i}" for i in sorted(used - known)]
for number in sorted(set(re.findall(r"ADR-(\d{4})", everything))):
    if number != "0000" and not list(DOCS.glob(f"adr/{number}-*.md")):
        problems.append(f"ADR-{number} is used but has no file")

# Appendix F: every functional requirement in exactly one stage, and correct counts
section = srs[srs.index("### F.2") : srs.index("### F.3")]
assigned: Counter[str] = Counter()
for stage, count, cell in re.findall(r"^\| ([A-Z][^|]*) \| (\d+) \| (\*\*.*) \|$", section, re.M):
    ids = []
    for part in cell.split(" · "):
        module, numbers = re.match(r"\*\*(\w+)\*\* (.*)", part).groups()
        for item in numbers.split(", "):
            first, _, last = item.partition("…")
            ids += [f"FR-{module}-{n:03d}" for n in range(int(first), int(last or first) + 1)]
    if len(ids) != int(count):
        problems.append(f"Appendix F, {stage}: says {count}, lists {len(ids)}")
    assigned.update(ids)
functional = {i for i in defined if i.startswith("FR-")}
problems += [f"Appendix F does not assign {i}" for i in sorted(functional - set(assigned))]
problems += [f"Appendix F assigns {i} {n} times" for i, n in assigned.items() if n > 1]
problems += [f"Appendix F assigns undefined {i}" for i in sorted(set(assigned) - functional)]

# Relative links
for path in [*DOCS.rglob("*.md"), *DOCS.parent.glob("*.md")]:
    if path.name == "RESEARCH-GUIDE.md":
        continue
    text = re.sub(r"```.*?```", "", path.read_text(encoding="utf-8"), flags=re.S)
    for target in re.findall(r"\]\(([^)#\s]+)(?:#[^)]*)?\)", text):
        if not re.match(r"[a-z]+:", target) and not (path.parent / target).exists():
            problems.append(f"{path.relative_to(DOCS.parent)} links to missing {target}")

for problem in problems:
    print(f"::error::{problem}")
if not problems:
    print(f"{len(defined)} requirements, {len(functional)} assigned to a stage, all IDs defined, all links resolve.")
sys.exit(bool(problems))

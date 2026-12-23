"""Figure 3.1: proposed methodology flowchart (inputs, ordered steps, decisions, outputs)."""
from matplotlib.patches import FancyBboxPatch, Polygon

from style import plt, save

W, H = 6.6, 9.6
fig = plt.figure(figsize=(W, H))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, 100)
ax.set_ylim(0, 145)
ax.axis("off")

INPUT, STEP, DEC, OUT = "#e8f1fc", "#ffffff", "#fff4dc", "#e3f6f0"
EDGE = "#191919"


def box(x, y, w, h, text, fill=STEP, bold=False, rounded=0.8, fs=8.2):
    ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle=f"round,pad=0,rounding_size={rounded}",
                                fc=fill, ec=EDGE, lw=0.9))
    ax.text(x, y, text, ha="center", va="center", fontsize=fs, weight="bold" if bold else "normal", linespacing=1.25)


def diamond(x, y, w, h, text, fs=7.8):
    ax.add_patch(Polygon([(x, y + h / 2), (x + w / 2, y), (x, y - h / 2), (x - w / 2, y)], closed=True,
                         fc=DEC, ec=EDGE, lw=0.9))
    ax.text(x, y, text, ha="center", va="center", fontsize=fs, linespacing=1.2)


def arrow(x1, y1, x2, y2, label=None, lx=0, ly=0):
    ax.annotate("", (x2, y2), (x1, y1), arrowprops=dict(arrowstyle="-|>", lw=0.9, color=EDGE, mutation_scale=9))
    if label:
        ax.text((x1 + x2) / 2 + lx, (y1 + y2) / 2 + ly, label, fontsize=7.6, style="italic", ha="center")


def elbow(points, label=None, lpos=None):
    for (x1, y1), (x2, y2) in zip(points[:-2], points[1:-1]):
        ax.plot([x1, x2], [y1, y2], color=EDGE, lw=0.9)
    arrow(*points[-2], *points[-1])
    if label:
        ax.text(*lpos, label, fontsize=7.6, style="italic", ha="center")


CX = 50
# Inputs
box(CX, 139, 92, 8, "INPUTS: 10 peer-reviewed studies and 3 deployed systems  ·  Sulaymaniyah context\n"
    "SRS v0.2.0 parameters (P-01 … P-59)  ·  formative pharmacy and patient surveys", INPUT, fs=7.8)
arrow(CX, 135, CX, 131.5)
box(CX, 127.5, 70, 7, "Step 1. Literature review and comparison matrix\n→ research gap, MRQ and SQ1–SQ3, objectives O1–O3", bold=False)
arrow(CX, 124, CX, 120.5)
box(CX, 116.5, 70, 7, "Step 2. Formative surveys (pharmacists P1–P36, patients)\n→ evidence for defaults D-02, P-04, P-12, P-14")
arrow(CX, 113, CX, 109.5)
diamond(CX, 103, 40, 13, "Survey supports\nthe defaults?")
elbow([(CX + 20, 103), (88, 103), (88, 116.5), (85, 116.5)])
ax.text(79, 105, "No: revise default\n(change request)", fontsize=7.4, style="italic", ha="center")
arrow(CX, 96.5, CX, 93, "Yes", lx=3)
box(CX, 89, 70, 7, "Step 3. Requirements and architecture (SRS, SAD, ADR-0001…0018)\n→ abuse controls, H3 snapping, Telegram dispatcher")
arrow(CX, 85.5, CX, 82)
box(CX, 75.5, 84, 12, "Step 4. Pre-pilot evaluation (this report, Chapter 4)\n"
    "(a) SQ1 Monte Carlo: phone search vs platform, 15 pharmacies, 20 000 tasks per cell\n"
    "(b) SQ3 leakage simulation: 3 strategies × 3 control levels × 6 budgets × 200 runs\n"
    "(c) Analytical checks: H3 location error, notification load, Telegram budget", fs=7.9)
arrow(CX, 69.5, CX, 66)
diamond(CX, 59.5, 48, 13, "Default controls lower ΔL\nfor every strategy, with < 1 %\nhonest requests rejected?", fs=7.4)
elbow([(CX - 24, 59.5), (4, 59.5), (4, 89), (15, 89)])
ax.text(16.5, 61.5, "No: tune P-06, P-11,\nP-53, P-54", fontsize=7.4, style="italic", ha="center")
arrow(CX, 53, CX, 49.5, "Yes", lx=3)
box(CX, 45.5, 70, 7, "Step 5. Build platform; acceptance tests against NFR-PERF, NFR-SEC,\n"
    "NFR-PRIV; abuse-policy package shared with the simulator (ADR-0017)")
arrow(CX, 42, CX, 38.5)
box(CX, 33, 84, 11, "Step 6. Four-week field pilot, ≥ 15 pharmacies in Sulaymaniyah\n"
    "SQ1: ≥ 100 paired search tasks (phone first or platform first, randomised order)\n"
    "SQ2: event logs → response rate, response time, honour rate, near-expiry use\n"
    "SQ3: rerun Step 4(b) against the deployed abuse-policy code", fs=7.9)
arrow(CX, 27.5, CX, 24)
box(CX, 19.5, 84, 9, "Step 7. Analysis: Wilcoxon signed-rank + Hodges–Lehmann (SQ1); Wilson CIs and\n"
    "GEE logistic model (SQ2); two-way ANOVA on ΔL with HC3 errors (SQ3)", fs=7.9)
arrow(CX, 15, CX, 11.5)
box(CX, 6.5, 92, 9, "OUTPUTS: answers to SQ1–SQ3 and the MRQ  ·  recommended parameter defaults\n"
    "anonymised dataset and scripts  ·  limitations and plan for Iraq-wide scaling", OUT, fs=7.8)

save(fig, "fig3_1_methodology_flowchart.png")

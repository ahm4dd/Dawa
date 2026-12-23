"""Independent checks of the pre-pilot computations (Chapter 3, Section 3.4.6).

Each check compares a simulated or computed value with a value worked out another way.
Writes output/verification.txt and exits non-zero if any check fails.
"""
import sys

import numpy as np
import pandas as pd
from scipy import integrate, stats

from discovery_sim import PARAMS, lognorm_params
from style import OUT_DIR

checks = []


def check(name, got, expected, tol):
    ok = abs(got - expected) <= tol
    checks.append((name, got, expected, tol, ok))


# 1. Latency model reproduces its inputs (median 10 min, 80th percentile 35 min).
mu, sigma = lognorm_params(*PARAMS["latency"]["A (Phua-based)"])
check("Scenario A lognormal median (min)", np.exp(mu), 10.0, 1e-9)
check("Scenario A lognormal 80th percentile (min)", np.exp(mu + sigma * stats.norm.ppf(0.8)), 35.0, 1e-9)

# 2. Bayesian update, single product, worked by hand: prior 0.5, r = 0.6, v = 1.
#    P(held | no visible answer) = 0.5*0.4 / (0.5*0.4 + 0.5*1) = 0.2/0.7 = 0.285714...
prior, rv = 0.5, 0.6
post = prior * (1 - rv) / (prior * (1 - rv) + (1 - prior))
check("Posterior after one unanswered single-product probe", post, 2 / 7, 1e-12)

# 3. Prior-only recall: E[pi * 1(pi >= 0.5)] / E[pi] for the clipped Beta(0.9, 1.1) popularity.
f = stats.beta(0.9, 1.1)
num = integrate.quad(lambda x: np.clip(x, 0.02, 0.98) * f.pdf(x), 0.5, 1)[0]
den = integrate.quad(lambda x: np.clip(x, 0.02, 0.98) * f.pdf(x), 0, 1)[0]
summ = pd.read_csv(OUT_DIR / "sq3_summary.csv")
check("Prior-only recall: simulation mean vs integral", summ.recall_prior.mean(), num / den, 0.01)

# 4. Full-disclosure validity check: controls off, multi-line probing, q >= 400.
fd = summ[(summ.controls == "Off") & (summ.strategy.str.startswith("S2")) & (summ.q >= 400)]
# Not exactly 1: a product can change state on the last day after it was probed.
check("Recall with controls off, S2, q >= 400", fd.recall.min(), 1.0, 1e-3)
check("Precision with controls off, S2, q >= 400", fd.precision.min(), 1.0, 1e-3)

# 5. Hexagon model: mean distance from centre, regular hexagon of side s, by direct integration.
#    By symmetry, integrate over one of the 12 right triangles (apothem a = s*sqrt(3)/2).
s = 1.0
a = s * np.sqrt(3) / 2
mean_r = integrate.dblquad(lambda y, x: np.hypot(x, y), 0, a, 0, lambda x: x / np.sqrt(3))[0] / (a * a / (2 * np.sqrt(3)))
loc = pd.read_csv(OUT_DIR / "location_error.csv")
for _, row in loc.iterrows():
    check(f"H3 res {int(row.resolution)}: mean error / edge vs integral", row.mean_error_km / row.edge_km, mean_r, 0.003)
# Model edge length vs published H3 average edge length (H3 documentation).
published_edge = {7: 1.406475763, 8: 0.531414010, 9: 0.200786148}
for _, row in loc.iterrows():
    check(f"H3 res {int(row.resolution)}: model edge vs published (km)", row.edge_km,
          published_edge[int(row.resolution)], 0.01 * published_edge[int(row.resolution)])

# 6. Wilson interval example used in Section 3.4.5 (8 of 12 pharmacies -> about 39-86%).
k, n, z = 8, 12, stats.norm.ppf(0.975)
p = k / n
centre = (p + z * z / (2 * n)) / (1 + z * z / n)
half = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
check("Wilson lower bound, 8 of 12", centre - half, 0.39, 0.01)
check("Wilson upper bound, 8 of 12", centre + half, 0.86, 0.01)

# 7. Telegram budget formula (SAD 15.4.2): 60 requests/min x 30 pharmacies x 2 calls = 60 calls/s.
lb = pd.read_csv(OUT_DIR / "load_budget.csv")
check("Design burst Telegram calls per second", lb.loc[lb.scenario == "Design burst minute (60/min)",
                                                        "telegram_calls_per_s"].item(), 60.0, 1e-9)

# 8. Monte Carlo standard error of each SQ3 cell mean stays below 0.005 (Chapter 3 target).
check("Largest Monte Carlo SE of a dL cell mean", summ.dL_se.max(), 0.0, 0.005)

lines = [f"{'PASS' if ok else 'FAIL'}  {name}: got {got:.6g}, expected {exp:.6g} (tolerance {tol:g})"
         for name, got, exp, tol, ok in checks]
(OUT_DIR / "verification.txt").write_text("\n".join(lines) + "\n")
print("\n".join(lines))
sys.exit(0 if all(c[-1] for c in checks) else 1)

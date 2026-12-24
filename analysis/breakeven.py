"""Break-even response rate: the r at which the platform's median time equals phone search's.

The difference of medians is used, not the median of paired differences, because many
pairs where both searches fail tie at zero and make the latter stick at 0."""
import numpy as np
import pandas as pd

from discovery_sim import PARAMS, simulate
from style import OUT_DIR

rng = np.random.default_rng(424242)
rows = []
for scen in PARAMS["latency"]:
    for r in np.round(np.arange(0.20, 0.71, 0.05), 2):
        parts = [simulate(6000, q, rng, response_rate=r, scenario=scen) for q in PARAMS["strata"].values()]
        ph, phf, pl, plf = (np.concatenate(x) for x in zip(*parts))
        rows.append({"scenario": scen, "r": r, "median_diff": float(np.median(ph - pl)),
                     "platform_median": float(np.median(pl)), "phone_median": float(np.median(ph)),
                     "platform_fill": plf.mean(), "phone_fill": phf.mean()})
df = pd.DataFrame(rows)
df.to_csv(OUT_DIR / "sq1_breakeven.csv", index=False)
for scen, g in df.groupby("scenario"):
    # Linear interpolation of the first sign change of the median paired difference.
    g = g.sort_values("r")
    gap = (g.phone_median - g.platform_median).to_numpy()
    s = np.sign(gap)
    i = np.where(np.diff(s) > 0)[0]
    if len(i):
        a, b = g.iloc[i[0]], g.iloc[i[0] + 1]
        ga, gb = gap[i[0]], gap[i[0] + 1]
        be = a.r + (0 - ga) * (b.r - a.r) / (gb - ga)
        print(f"{scen}: break-even r ~ {be:.2f}")
    else:
        print(f"{scen}: platform median already below phone at r = {g.r.min():.2f}")
print(df.round(3).to_string())

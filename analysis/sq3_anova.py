"""Two-way ANOVA on excess leakage at q = 100 (strategy x controls), from sq3_runs.csv.

The design is balanced (3 x 3 cells, 200 runs each). Because the same seed is reused
for a run across the three control settings (common random numbers), run is a block
nested in strategy; its sum of squares is removed from the error term.
"""
import numpy as np
import pandas as pd
from scipy import stats

from style import OUT_DIR

df = pd.read_csv(OUT_DIR / "sq3_runs.csv")
d = df[df.q == 100].copy()
y = d.dL.to_numpy()
gm = y.mean()
a = d.groupby("strategy").dL.transform("mean")
b = d.groupby("controls").dL.transform("mean")
ab = d.groupby(["strategy", "controls"]).dL.transform("mean")
blk = d.groupby(["strategy", "rep"]).dL.transform("mean")

ss_a = ((a - gm) ** 2).sum()
ss_b = ((b - gm) ** 2).sum()
ss_ab = ((ab - a - b + gm) ** 2).sum()
ss_blk = ((blk - a) ** 2).sum()
ss_tot = ((y - gm) ** 2).sum()
ss_err = ss_tot - ss_a - ss_b - ss_ab - ss_blk
na, nb, nr = d.strategy.nunique(), d.controls.nunique(), d.rep.nunique()
df_a, df_b, df_ab, df_blk = na - 1, nb - 1, (na - 1) * (nb - 1), na * (nr - 1)
df_err = len(y) - 1 - df_a - df_b - df_ab - df_blk
ms_err = ss_err / df_err
rows = []
for name, ss, dof in (("Strategy", ss_a, df_a), ("Controls", ss_b, df_b), ("Strategy × controls", ss_ab, df_ab),
                      ("Run (block, within strategy)", ss_blk, df_blk), ("Residual", ss_err, df_err)):
    if name == "Residual":
        rows.append({"source": name, "df": dof, "SS": ss, "F": np.nan, "p": np.nan, "partial_eta2": np.nan})
        continue
    f = (ss / dof) / ms_err
    rows.append({"source": name, "df": dof, "SS": ss, "F": f, "p": stats.f.sf(f, dof, df_err),
                 "partial_eta2": ss / (ss + ss_err)})
res = pd.DataFrame(rows)
res.to_csv(OUT_DIR / "sq3_anova_q100.csv", index=False)
lev = stats.levene(*[g.dL.to_numpy() for _, g in d.groupby(["strategy", "controls"])])
cell_sd = d.groupby(["strategy", "controls"]).dL.std()
print(res.to_string())
print(f"Levene W={lev.statistic:.2f}, p={lev.pvalue:.3g}; cell SD range {cell_sd.min():.4f}-{cell_sd.max():.4f}")
